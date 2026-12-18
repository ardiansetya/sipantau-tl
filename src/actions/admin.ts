"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { fail, parseForm, run, type ActionState } from "@/lib/action";

const ROLES = ["ADMIN", "KETUA_TIM", "AUDITOR", "AUDITEE", "PIMPINAN"] as const;

const userSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.email("Email tidak valid.").max(150),
  role: z.enum(ROLES, "Role wajib dipilih."),
  unitId: z.string().optional(),
  password: z.string().optional(),
});

const publicUser = { id: true, name: true, email: true, role: true, unitId: true, isActive: true } as const;

export async function saveUser(_: ActionState, formData: FormData) {
  return run(async () => {
    const admin = await requireUser("ADMIN");
    const d = parseForm(userSchema, formData);
    const unitId = d.role === "AUDITEE" ? d.unitId || fail("Auditee wajib terikat ke satu unit.") : null;
    if (!d.id && (d.password ?? "").length < 8) fail("Password minimal 8 karakter.");
    if (d.password && d.password.length < 8) fail("Password minimal 8 karakter.");
    const data = {
      name: d.name, email: d.email.toLowerCase(), role: d.role, unitId,
      ...(d.password ? { passwordHash: await bcrypt.hash(d.password, 10) } : {}),
    };
    await prisma.$transaction(async (tx) => {
      if (d.id) {
        const before = await tx.user.findUniqueOrThrow({ where: { id: d.id }, select: publicUser });
        const after = await tx.user.update({ where: { id: d.id }, data, select: publicUser });
        await logAudit(tx, admin.id, d.password ? "UPDATE_PASSWORD" : "UPDATE", "User", d.id, before, after);
      } else {
        const after = await tx.user.create({ data: { ...data, passwordHash: data.passwordHash! }, select: publicUser });
        await logAudit(tx, admin.id, "CREATE", "User", after.id, null, after);
      }
    });
    revalidatePath("/admin/pengguna");
    return "Pengguna tersimpan.";
  });
}

/** Deactivate/reactivate; users are never hard-deleted so their history stays intact (F-03). */
export async function toggleUserActive(_: ActionState, formData: FormData) {
  return run(async () => {
    const admin = await requireUser("ADMIN");
    const id = String(formData.get("id"));
    if (id === admin.id) fail("Tidak bisa menonaktifkan akun sendiri.");
    await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id }, select: publicUser });
      const after = await tx.user.update({ where: { id }, data: { isActive: !before.isActive }, select: publicUser });
      await logAudit(tx, admin.id, after.isActive ? "ACTIVATE" : "DEACTIVATE", "User", id, before, after);
    });
    revalidatePath("/admin/pengguna");
    return "Status pengguna diubah.";
  });
}

const unitSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(2, "Kode minimal 2 karakter.").max(20).toUpperCase(),
  name: z.string().trim().min(3, "Nama minimal 3 karakter.").max(150),
  address: z.string().trim().max(255).optional(),
});

export async function saveUnit(_: ActionState, formData: FormData) {
  return run(async () => {
    const admin = await requireUser("ADMIN");
    const { id, ...data } = parseForm(unitSchema, formData);
    await prisma.$transaction(async (tx) => {
      if (id) {
        const before = await tx.unit.findUniqueOrThrow({ where: { id } });
        const after = await tx.unit.update({ where: { id }, data });
        await logAudit(tx, admin.id, "UPDATE", "Unit", id, before, after);
      } else {
        const after = await tx.unit.create({ data });
        await logAudit(tx, admin.id, "CREATE", "Unit", after.id, null, after);
      }
    });
    revalidatePath("/admin/unit");
    return "Unit tersimpan.";
  });
}
