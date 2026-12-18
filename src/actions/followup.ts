"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { membership } from "@/lib/access";
import { fail, parseForm, run, type ActionState } from "@/lib/action";
import { REC_CLOSED, recommendationScope, statusAfterResponse, validateFinalStatus } from "@/lib/permissions";
import { saveUploads } from "@/lib/upload";

const REC_STATUSES = ["BELUM_DITINDAKLANJUTI", "DALAM_PROSES", "BELUM_SESUAI", "SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"] as const;

/** F-15: auditee sends a response with evidence; repeatable until the recommendation is closed. */
export async function submitResponse(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("AUDITEE");
    const { recId, response } = parseForm(
      z.object({ recId: z.string(), response: z.string().trim().min(10, "Tanggapan minimal 10 karakter.").max(20000) }),
      formData,
    );
    const rec = await prisma.recommendation.findFirst({ where: { id: recId, ...recommendationScope(user) } });
    if (!rec) fail("Rekomendasi tidak ditemukan.");
    if (REC_CLOSED.includes(rec.status)) fail("Rekomendasi sudah ditutup.");
    const up = await saveUploads(formData);
    if ("error" in up) fail(up.error);
    await prisma.$transaction(async (tx) => {
      const fu = await tx.followUp.create({
        data: { response, recommendationId: recId, submittedById: user.id, attachments: { create: up.files } },
        include: { attachments: true },
      });
      await logAudit(tx, user.id, "CREATE", "FollowUp", fu.id, null, fu);
      const next = statusAfterResponse(rec.status);
      if (next !== rec.status) {
        const after = await tx.recommendation.update({ where: { id: recId }, data: { status: next } });
        await logAudit(tx, user.id, "STATUS_CHANGE", "Recommendation", recId, rec, after);
      }
    });
    revalidatePath(`/rekomendasi/${recId}`);
    return "Tanggapan terkirim.";
  });
}

async function recForTeam(recId: string, userId: string) {
  const rec = await prisma.recommendation.findUnique({ where: { id: recId }, include: { finding: true } });
  if (!rec) fail("Rekomendasi tidak ditemukan.");
  if (rec.finding.status !== "DISETUJUI") fail("Temuan belum disetujui.");
  return { rec, ...(await membership(rec.finding.assignmentId, userId)) };
}

/** F-16: auditor's initial assessment of one follow-up. */
export async function assessFollowUp(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("AUDITOR", "KETUA_TIM");
    const d = parseForm(
      z.object({
        followUpId: z.string(),
        auditorNote: z.string().trim().min(5, "Catatan penilaian minimal 5 karakter.").max(10000),
        proposedStatus: z.enum(["BELUM_SESUAI", "SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"], "Usulan status wajib dipilih."),
      }),
      formData,
    );
    const fu = await prisma.followUp.findUnique({ where: { id: d.followUpId } });
    if (!fu) fail("Tindak lanjut tidak ditemukan.");
    const { rec, isMember } = await recForTeam(fu.recommendationId, user.id);
    if (!isMember) fail("Anda bukan anggota tim penugasan ini.");
    if (REC_CLOSED.includes(rec.status)) fail("Rekomendasi sudah ditutup.");
    await prisma.$transaction(async (tx) => {
      const after = await tx.followUp.update({
        where: { id: fu.id },
        data: { auditorNote: d.auditorNote, proposedStatus: d.proposedStatus },
      });
      await logAudit(tx, user.id, "ASSESS", "FollowUp", fu.id, fu, after);
    });
    revalidatePath(`/rekomendasi/${rec.id}`);
    return "Penilaian awal tersimpan.";
  });
}

/** F-16..F-18: only the team leader sets the final status; TDTL requires a reason. */
export async function setFinalStatus(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("KETUA_TIM");
    const d = parseForm(
      z.object({ recId: z.string(), status: z.enum(REC_STATUSES, "Status wajib dipilih."), closeReason: z.string().trim().max(10000).optional() }),
      formData,
    );
    const { rec, isLeader } = await recForTeam(d.recId, user.id);
    if (!isLeader) fail("Hanya ketua tim penugasan ini yang menetapkan status akhir.");
    const err = validateFinalStatus(d.status, d.closeReason);
    if (err) fail(err);
    if (d.status === rec.status) fail("Status tidak berubah.");
    await prisma.$transaction(async (tx) => {
      const before = { ...rec, finding: undefined };
      const after = await tx.recommendation.update({
        where: { id: rec.id },
        data: { status: d.status, closeReason: d.status === "TIDAK_DAPAT_DITINDAKLANJUTI" ? d.closeReason : null },
      });
      await logAudit(tx, user.id, "FINAL_STATUS", "Recommendation", rec.id, before, after);
    });
    revalidatePath(`/rekomendasi/${rec.id}`);
    return "Status rekomendasi ditetapkan.";
  });
}
