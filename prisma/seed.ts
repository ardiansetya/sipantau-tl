import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { RecStatus, FindingStatus, RiskLevel } from "../src/generated/prisma/enums";

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });
const day = (offset: number) => new Date(Date.now() + offset * 86400_000);

async function main() {
  // Dev-only reset. A production DB user without DELETE on AuditLog would (rightly) refuse this.
  await prisma.auditLog.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.recommendation.deleteMany();
  await prisma.finding.deleteMany();
  await prisma.assignmentMember.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.user.deleteMany();
  await prisma.unit.deleteMany();

  const [u1, u2] = await Promise.all([
    prisma.unit.create({ data: { code: "DPK", name: "Dinas Pelayanan Kota Fiktif", address: "Jl. Contoh No. 1, Kota Fiktif" } }),
    prisma.unit.create({ data: { code: "BKD", name: "Badan Keuangan Daerah Fiktif", address: "Jl. Contoh No. 2, Kota Fiktif" } }),
    prisma.unit.create({ data: { code: "DKI", name: "Dinas Komunikasi dan Informatika Fiktif", address: "Jl. Contoh No. 3, Kota Fiktif" } }),
  ]);

  const passwordHash = await bcrypt.hash("Password123!", 10);
  const mk = (name: string, email: string, role: "ADMIN" | "KETUA_TIM" | "AUDITOR" | "AUDITEE" | "PIMPINAN", unitId?: string) =>
    prisma.user.create({ data: { name, email, role, passwordHash, unitId } });
  const [, ketua, auditor, auditee1, auditee2] = await Promise.all([
    mk("Ani Admin", "admin@demo.test", "ADMIN"),
    mk("Budi Ketua", "ketua@demo.test", "KETUA_TIM"),
    mk("Citra Auditor", "auditor@demo.test", "AUDITOR"),
    mk("Dedi Auditee", "auditee@demo.test", "AUDITEE", u1.id),
    mk("Eka Auditee", "auditee2@demo.test", "AUDITEE", u2.id),
    mk("Fajar Pimpinan", "pimpinan@demo.test", "PIMPINAN"),
  ]);

  const assignments = await Promise.all(
    [
      { number: "PGS-2026-001", title: "Audit TI atas Sistem Layanan Perizinan Online", type: "AUDIT" as const, status: "PELAPORAN" as const, unitId: u1.id },
      { number: "PGS-2026-002", title: "Reviu Pengendalian Akses Sistem Keuangan", type: "REVIU" as const, status: "PELAKSANAAN" as const, unitId: u2.id },
    ].map((a) =>
      prisma.assignment.create({
        data: {
          ...a, period: "TA 2026", startDate: day(-90), endDate: day(-30),
          members: { create: [{ userId: ketua.id, isLeader: true }, { userId: auditor.id }] },
        },
      }),
    ),
  );

  type Seed = { title: string; risk: RiskLevel; status: FindingStatus; recs: [string, number, RecStatus][] };
  const findings: Seed[][] = [
    [
      { title: "Akun pegawai yang sudah mutasi masih aktif", risk: "TINGGI", status: "DISETUJUI", recs: [["Menonaktifkan akun pegawai mutasi dan menetapkan prosedur offboarding", -20, "DALAM_PROSES"], ["Melakukan reviu hak akses berkala tiap triwulan", 30, "BELUM_DITINDAKLANJUTI"]] },
      { title: "Backup basis data tidak pernah diuji pemulihannya", risk: "TINGGI", status: "DISETUJUI", recs: [["Melaksanakan uji restore backup minimal sekali per semester", -45, "BELUM_DITINDAKLANJUTI"]] },
      { title: "Log aplikasi tidak disimpan terpusat", risk: "SEDANG", status: "DISETUJUI", recs: [["Menerapkan log terpusat dengan retensi 1 tahun", -5, "SESUAI"]] },
      { title: "Kebijakan password belum mewajibkan kompleksitas", risk: "SEDANG", status: "DISETUJUI", recs: [["Menerapkan kebijakan password minimal 12 karakter", 15, "BELUM_SESUAI"]] },
      { title: "Dokumentasi perubahan sistem tidak lengkap", risk: "RENDAH", status: "DIAJUKAN", recs: [["Menyusun prosedur manajemen perubahan", 60, "BELUM_DITINDAKLANJUTI"]] },
    ],
    [
      { title: "Pemisahan tugas input dan otorisasi pembayaran lemah", risk: "TINGGI", status: "DISETUJUI", recs: [["Memisahkan peran input dan otorisasi pada aplikasi keuangan", -10, "BELUM_DITINDAKLANJUTI"]] },
      { title: "Akun bersama digunakan oleh beberapa operator", risk: "SEDANG", status: "DRAF", recs: [["Membuat akun individual untuk setiap operator", 45, "BELUM_DITINDAKLANJUTI"]] },
      { title: "Server aplikasi belum diperbarui patch keamanannya", risk: "SEDANG", status: "DIKEMBALIKAN", recs: [["Menyusun jadwal patch bulanan", 30, "BELUM_DITINDAKLANJUTI"]] },
    ],
  ];

  for (const [ai, list] of findings.entries()) {
    for (const [fi, f] of list.entries()) {
      await prisma.finding.create({
        data: {
          number: `${assignments[ai].number}-T${String(fi + 1).padStart(2, "0")}`,
          title: f.title,
          condition: `Hasil pengujian menunjukkan: ${f.title.toLowerCase()}.`,
          criteria: "Kebijakan keamanan informasi internal (fiktif) dan praktik baik ISO/IEC 27001.",
          cause: "Belum ada prosedur baku dan pemantauan berkala.",
          effect: "Meningkatkan risiko akses tidak sah dan gangguan layanan.",
          risk: f.risk, status: f.status, assignmentId: assignments[ai].id, authorId: auditor.id,
          reviewNote: f.status === "DIKEMBALIKAN" ? "Lengkapi bukti hasil pengujian." : null,
          approvedAt: f.status === "DISETUJUI" ? day(-40) : null,
          recommendations: {
            create: f.recs.map(([text, due, status]) => ({
              text, pic: "Kepala Bidang TI", dueDate: day(due), status,
              followUps: status === "BELUM_DITINDAKLANJUTI" ? undefined : {
                create: [{
                  response: "Sudah kami tindak lanjuti, bukti terlampir.",
                  submittedById: (ai === 0 ? auditee1 : auditee2).id,
                  auditorNote: status === "DALAM_PROSES" ? null : "Bukti telah diperiksa.",
                  proposedStatus: status === "DALAM_PROSES" ? null : status,
                }],
              },
            })),
          },
        },
      });
    }
  }
  console.log("Seed selesai. Semua akun demo memakai password: Password123!");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
