"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { membership } from "@/lib/access";
import { fail, parseForm, run, type ActionState } from "@/lib/action";
import { FINDING_EDITABLE, findingTransition } from "@/lib/permissions";
import { parseDateInput } from "@/lib/format";
import { saveUploads } from "@/lib/upload";

const text = (name: string) => z.string().trim().min(10, `${name} minimal 10 karakter.`).max(20000);

const findingSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(190),
  condition: text("Kondisi"),
  criteria: text("Kriteria"),
  cause: text("Sebab"),
  effect: text("Akibat"),
  risk: z.enum(["RENDAH", "SEDANG", "TINGGI"], "Kategori risiko wajib dipilih."),
});

/** Team writer (auditor or ketua tim who is a member) of the finding's assignment. */
async function requireWriter(assignmentId: string) {
  const user = await requireUser("AUDITOR", "KETUA_TIM");
  const m = await membership(assignmentId, user.id);
  if (!m.isMember) fail("Anda bukan anggota tim penugasan ini.");
  return { user, ...m };
}

async function editableFinding(findingId: string) {
  const f = await prisma.finding.findUnique({ where: { id: findingId } });
  if (!f) fail("Temuan tidak ditemukan.");
  const ctx = await requireWriter(f.assignmentId);
  // F-12: approved/submitted findings are locked.
  if (!FINDING_EDITABLE.includes(f.status)) fail("Temuan terkunci. Perubahan hanya lewat revisi oleh ketua tim.");
  return { f, ...ctx };
}

export async function createFinding(_: ActionState, formData: FormData) {
  let id = "";
  const res = await run(async () => {
    const assignmentId = String(formData.get("assignmentId"));
    const { user } = await requireWriter(assignmentId);
    const d = parseForm(findingSchema, formData);
    const up = await saveUploads(formData);
    if ("error" in up) fail(up.error);
    id = await prisma.$transaction(async (tx) => {
      const a = await tx.assignment.findUniqueOrThrow({ where: { id: assignmentId }, include: { _count: { select: { findings: true } } } });
      const created = await tx.finding.create({
        data: {
          ...d, assignmentId, authorId: user.id,
          number: `${a.number}-T${String(a._count.findings + 1).padStart(2, "0")}`,
          attachments: { create: up.files },
        },
        include: { attachments: true },
      });
      await logAudit(tx, user.id, "CREATE", "Finding", created.id, null, created);
      return created.id;
    });
  });
  if (res?.error) return res;
  redirect(`/temuan/${id}`);
}

export async function updateFinding(_: ActionState, formData: FormData) {
  return run(async () => {
    const { f, user } = await editableFinding(String(formData.get("id")));
    const d = parseForm(findingSchema, formData);
    await prisma.$transaction(async (tx) => {
      const after = await tx.finding.update({ where: { id: f.id }, data: d });
      await logAudit(tx, user.id, "UPDATE", "Finding", f.id, f, after);
    });
    revalidatePath(`/temuan/${f.id}`);
    return "Temuan diperbarui.";
  });
}

export async function addFindingAttachments(_: ActionState, formData: FormData) {
  return run(async () => {
    const { f, user } = await editableFinding(String(formData.get("id")));
    const up = await saveUploads(formData);
    if ("error" in up) fail(up.error);
    if (!up.files.length) fail("Pilih minimal satu file.");
    await prisma.$transaction(async (tx) => {
      for (const file of up.files) {
        const a = await tx.attachment.create({ data: { ...file, findingId: f.id } });
        await logAudit(tx, user.id, "UPLOAD", "Finding", f.id, null, a);
      }
    });
    revalidatePath(`/temuan/${f.id}`);
    return "Bukti diunggah.";
  });
}

const flowSchema = z.object({
  id: z.string(),
  action: z.enum(["submit", "approve", "return", "revise"]),
  note: z.string().trim().max(5000).optional(),
});

/** F-11/F-12: submit, approve, return (with note), or reopen an approved finding for revision. */
export async function findingFlow(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("AUDITOR", "KETUA_TIM");
    const { id, action, note } = parseForm(flowSchema, formData);
    if ((action === "return" || action === "revise") && !note) fail("Catatan wajib diisi.");
    await prisma.$transaction(async (tx) => {
      const f = await tx.finding.findUniqueOrThrow({ where: { id }, include: { _count: { select: { recommendations: true } } } });
      const m = await tx.assignmentMember.findUnique({ where: { assignmentId_userId: { assignmentId: f.assignmentId, userId: user.id } } });
      const t = findingTransition(action, f.status, { isMember: !!m, isLeader: !!m?.isLeader, isAuthor: f.authorId === user.id });
      if ("error" in t) fail(t.error);
      if (action === "submit" && f._count.recommendations === 0) fail("Tambahkan minimal satu rekomendasi sebelum mengajukan.");
      const after = await tx.finding.update({
        where: { id },
        data: {
          status: t.to,
          reviewNote: action === "submit" ? f.reviewNote : (note ?? null),
          approvedAt: t.to === "DISETUJUI" ? new Date() : t.to === "DRAF" ? null : f.approvedAt,
        },
      });
      await logAudit(tx, user.id, action.toUpperCase(), "Finding", id, f, after);
    });
    revalidatePath(`/temuan/${id}`);
    return "Status temuan diperbarui.";
  });
}

const recSchema = z.object({
  text: z.string().trim().min(10, "Rekomendasi minimal 10 karakter.").max(10000),
  pic: z.string().trim().min(2, "Penanggung jawab wajib diisi.").max(150),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tenggat tidak valid."),
});

/** Add (no recId) or edit a recommendation while its finding is still editable (F-14). */
export async function saveRecommendation(_: ActionState, formData: FormData) {
  return run(async () => {
    const { f, user } = await editableFinding(String(formData.get("findingId")));
    const d = parseForm(recSchema, formData);
    const recId = formData.get("recId") ? String(formData.get("recId")) : null;
    const data = { text: d.text, pic: d.pic, dueDate: parseDateInput(d.dueDate) };
    await prisma.$transaction(async (tx) => {
      if (recId) {
        const before = await tx.recommendation.findFirstOrThrow({ where: { id: recId, findingId: f.id } });
        const after = await tx.recommendation.update({ where: { id: recId }, data });
        await logAudit(tx, user.id, "UPDATE", "Recommendation", recId, before, after);
      } else {
        const after = await tx.recommendation.create({ data: { ...data, findingId: f.id } });
        await logAudit(tx, user.id, "CREATE", "Recommendation", after.id, null, after);
      }
    });
    revalidatePath(`/temuan/${f.id}`);
    return "Rekomendasi tersimpan.";
  });
}
