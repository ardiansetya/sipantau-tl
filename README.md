# SiPantau TL — Sistem Pemantauan Tindak Lanjut Temuan Audit

Aplikasi web untuk mencatat penugasan audit, temuan (kondisi, kriteria, sebab, akibat), rekomendasi, dan memantau tindak lanjutnya sampai selesai, dengan audit trail append-only. Proyek portofolio; **seluruh data, instansi, dan pengguna fiktif**.

Spesifikasi lengkap: [PRD.md](PRD.md).

## Stack

Next.js 16 (App Router, Server Actions, `proxy.ts`) · MySQL 8 · Prisma 7 (adapter MariaDB) · Auth.js v5 (Credentials, JWT) · Tailwind CSS 4 + shadcn/ui · Recharts · @react-pdf/renderer · Zod · Vitest · Playwright

## Menjalankan secara lokal

```bash
docker compose up -d          # MySQL 8 di localhost:3307
cp .env.example .env          # isi AUTH_SECRET (npx auth secret)
npm install                   # juga menjalankan prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev                   # http://localhost:3000
```

## Akun demo

Semua akun memakai password `Password123!`.

| Email | Role | Catatan |
| --- | --- | --- |
| admin@demo.test | Admin | Kelola pengguna, unit, audit log |
| ketua@demo.test | Ketua Tim | Ketua di kedua penugasan demo |
| auditor@demo.test | Auditor | Penyusun temuan demo |
| auditee@demo.test | Auditee | Unit DPK |
| auditee2@demo.test | Auditee | Unit BKD |
| pimpinan@demo.test | Pimpinan | Read-only |

## Alur demo (kriteria selesai MVP)

1. **auditor** → Penugasan → PGS-2026-001 → *Temuan Baru* (unggah bukti) → tab Rekomendasi → *Tambah* → *Ajukan ke Ketua Tim*
2. **ketua** → buka temuan → *Setujui* (penyusun tidak bisa menyetujui temuannya sendiri)
3. **auditee** → Tindak Lanjut → rekomendasi → *Kirim Tanggapan* + bukti
4. **auditor** → rekomendasi → *Penilaian Awal* (usulan Sesuai)
5. **ketua** → rekomendasi → *Tetapkan Status* Sesuai
6. Tab **Riwayat** di temuan/rekomendasi, atau **admin** → Audit Log, menampilkan setiap langkah (siapa, kapan, sebelum/sesudah, IP)

## Kontrol keamanan

- **Otorisasi berlapis:** `src/proxy.ts` memblokir route per role; setiap halaman dan server action memanggil `requireUser()` (membaca ulang user dari DB sehingga akun nonaktif langsung tertolak) dan memakai scope query dari `src/lib/permissions.ts`.
- **Isolasi auditee:** setiap query temuan/rekomendasi/file memakai `findingScope()`, yang membatasi auditee pada temuan *Disetujui* untuk `unitId` miliknya.
- **Pemisahan tugas:** penyusun tidak bisa menyetujui temuannya sendiri; hanya ketua tim penugasan yang menyetujui temuan dan menetapkan status akhir; auditee tidak pernah menilai.
- **Audit trail:** `logAudit()` adalah satu-satunya penulis `AuditLog` dan selalu dipanggil di dalam `prisma.$transaction` yang sama dengan perubahan datanya. Tidak ada kode yang mengubah atau menghapus log. Lapisan DB opsional: [prisma/sql/auditlog-append-only.sql](prisma/sql/auditlog-append-only.sql).
- **Login:** bcrypt; maksimal 5 gagal per email per 15 menit (dihitung dari `AuditLog`); login berhasil/gagal tercatat beserta IP.
- **Unggahan:** cek ekstensi + MIME + magic bytes, maks. 10 MB, nama file acak, disimpan di luar `public/` dan hanya bisa diunduh lewat `/api/files/[id]` dengan scope yang sama.
- **Temuan terkunci** setelah diajukan/disetujui; perubahan hanya lewat *Buka Revisi* oleh ketua tim (tercatat dengan catatan).

## Pengujian

```bash
npm test                      # unit test: permissions + validasi file
npm run build && npx prisma db seed && npx playwright test   # e2e alur 4 role
```

## Struktur

```text
src/
  proxy.ts                    # gate route per role
  actions/                    # server actions: admin, assignment, finding, followup, auth
  app/(auth)/login            # login
  app/(app)/...               # dashboard, penugasan, temuan, rekomendasi, tindak-lanjut, laporan, admin
  app/api/files/[id]          # unduh lampiran (dengan cek akses)
  app/api/laporan/[id]/pdf    # ekspor PDF rekap
  lib/permissions.ts          # aturan akses & transisi status (pure, di-unit-test)
  lib/audit-log.ts            # pencatat audit trail
  lib/auth.ts                 # Auth.js + requireUser
prisma/                       # schema, migrasi, seed
e2e/                          # Playwright
```

## Batasan yang diketahui

- File disimpan di folder lokal `uploads/`; di Vercel perlu diganti ke UploadThing/Cloudinary/S3.
- Formulir memakai Server Actions + `useActionState` (tanpa React Hook Form); tabel memakai komponen Table shadcn dengan paginasi server (tanpa TanStack Table).
