"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { requireLeader } from "@/lib/access";
import { fail, parseForm, run, type ActionState } from "@/lib/action";
import { parseDateInput } from "@/lib/format";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.");

const assignmentSchema = z
  .object({
    title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(190),
    type: z.enum(["AUDIT", "REVIU", "EVALUASI", "PEMANTAUAN"], "Jenis wajib dipilih."),
    unitId: z.string().min(1, "Unit auditee wajib dipilih."),
    period: z.string().trim().min(2, "Periode wajib diisi.").max(50),
    startDate: dateStr,
    endDate: dateStr,
  })
  .refine((d) => d.endDate >= d.startDate, "Tanggal selesai tidak boleh sebelum tanggal mulai.");

export async function createAssignment(_: ActionState, formData: FormData) {
  let id = "";
  const res = await run(async () => {
    const user = await requireUser("KETUA_TIM");
    const d = parseForm(assignmentSchema, formData);
    const start = parseDateInput(d.startDate);
    const year = start.getUTCFullYear();
    id = await prisma.$transaction(async (tx) => {
      // F-07: PGS-YYYY-NNN. The unique index on `number` rejects a concurrent duplicate.
      const last = await tx.assignment.findFirst({
        where: { number: { startsWith: `PGS-${year}-` } },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      const seq = last ? Number(last.number.split("-")[2]) + 1 : 1;
      const created = await tx.assignment.create({
        data: {
          number: `PGS-${year}-${String(seq).padStart(3, "0")}`,
          title: d.title, type: d.type, unitId: d.unitId, period: d.period,
          startDate: start, endDate: parseDateInput(d.endDate),
          members: { create: { userId: user.id, isLeader: true } },
        },
      });
      await logAudit(tx, user.id, "CREATE", "Assignment", created.id, null, created);
      return created.id;
    });
  });
  if (res?.error) return res;
  redirect(`/penugasan/${id}`);
}

export async function addMember(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("KETUA_TIM");
    const { assignmentId, userId } = parseForm(z.object({ assignmentId: z.string(), userId: z.string().min(1, "Pilih anggota.") }), formData);
    await requireLeader(assignmentId, user.id);
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target?.isActive || !["AUDITOR", "KETUA_TIM"].includes(target.role)) fail("Anggota harus auditor atau ketua tim yang aktif.");
    await prisma.$transaction(async (tx) => {
      const m = await tx.assignmentMember.create({ data: { assignmentId, userId } });
      await logAudit(tx, user.id, "ADD_MEMBER", "Assignment", assignmentId, null, { ...m, name: target.name });
    });
    revalidatePath(`/penugasan/${assignmentId}`);
    return "Anggota ditambahkan.";
  });
}

export async function removeMember(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("KETUA_TIM");
    const { assignmentId, userId } = parseForm(z.object({ assignmentId: z.string(), userId: z.string() }), formData);
    await requireLeader(assignmentId, user.id);
    await prisma.$transaction(async (tx) => {
      const m = await tx.assignmentMember.findUniqueOrThrow({ where: { assignmentId_userId: { assignmentId, userId } } });
      if (m.isLeader) fail("Ketua tim tidak bisa dikeluarkan.");
      await tx.assignmentMember.delete({ where: { assignmentId_userId: { assignmentId, userId } } });
      await logAudit(tx, user.id, "REMOVE_MEMBER", "Assignment", assignmentId, m, null);
    });
    revalidatePath(`/penugasan/${assignmentId}`);
    return "Anggota dikeluarkan.";
  });
}

export async function setAssignmentStatus(_: ActionState, formData: FormData) {
  return run(async () => {
    const user = await requireUser("KETUA_TIM");
    const { id, status } = parseForm(
      z.object({ id: z.string(), status: z.enum(["PERENCANAAN", "PELAKSANAAN", "PELAPORAN", "SELESAI"], "Status tidak valid.") }),
      formData,
    );
    await requireLeader(id, user.id);
    await prisma.$transaction(async (tx) => {
      const before = await tx.assignment.findUniqueOrThrow({ where: { id } });
      if (before.status === status) fail("Status tidak berubah.");
      const after = await tx.assignment.update({ where: { id }, data: { status } });
      await logAudit(tx, user.id, "STATUS_CHANGE", "Assignment", id, before, after);
    });
    revalidatePath(`/penugasan/${id}`);
    return "Status penugasan diubah.";
  });
}
