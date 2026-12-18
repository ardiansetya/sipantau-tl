# PRD Sistem Pemantauan Tindak Lanjut Temuan Audit

Dec 18, 2026 · @Michelle

## Ringkasan produk

Aplikasi web untuk mencatat penugasan audit, temuan, rekomendasi, dan memantau tindak lanjutnya sampai selesai, dengan jejak perubahan (audit trail) yang tidak bisa dihapus. Dibangun dengan Next.js, MySQL, Prisma, Tailwind CSS, dan shadcn/ui sebagai project portofolio untuk posisi Auditor TI.

**Masalah yang diselesaikan:** temuan audit sering dipantau lewat spreadsheet dan email. Status tindak lanjut sulit dilacak, bukti tercecer, dan tidak jelas siapa mengubah apa.

**Tujuan MVP**

- Satu tempat untuk penugasan, temuan, rekomendasi, dan bukti tindak lanjut
- Status tindak lanjut tiap rekomendasi terlihat jelas dan bertenggat
- Setiap perubahan data tercatat: siapa, kapan, apa yang berubah
- Dashboard persentase penyelesaian tindak lanjut per auditee

**Catatan:** seluruh data, nama instansi, dan pengguna bersifat fiktif. Tidak memakai logo atau nama instansi asli.

## Pengguna dan role

Empat role utama dan satu role opsional, masing-masing dengan hak akses berbeda. Satu pengguna punya satu role; auditee terikat ke satu unit (instansi fiktif).

| Role | Siapa | Boleh melakukan | Tidak boleh |
| --- | --- | --- | --- |
| Admin | Pengelola sistem | Kelola pengguna, role, unit auditee, lihat semua data dan audit trail | Mengubah isi temuan atau menilai tindak lanjut |
| Ketua Tim | Pemimpin penugasan | Buat penugasan, tetapkan anggota, setujui temuan, nilai tindak lanjut, tutup rekomendasi | Mengakses penugasan tim lain |
| Auditor | Anggota tim | Susun draf temuan dan rekomendasi, unggah bukti audit, beri penilaian awal tindak lanjut | Menyetujui temuan sendiri, menutup rekomendasi |
| Auditee | Pihak yang diaudit | Lihat temuan untuk unitnya, unggah bukti dan tanggapan tindak lanjut | Melihat unit lain, mengubah temuan, menilai status |
| Pimpinan (opsional) | Pengawas | Lihat dashboard dan laporan semua penugasan (read-only) | Mengubah data apa pun |

Pemisahan tugas (segregation of duties): auditor yang menyusun temuan tidak boleh menyetujuinya, dan auditee tidak pernah menilai tindak lanjutnya sendiri.

## Ruang lingkup

**Masuk MVP**

- Login email dan password, akses berbasis role
- Master data: pengguna, unit auditee
- Penugasan audit dan anggota tim
- Temuan dengan struktur kondisi, kriteria, sebab, akibat
- Rekomendasi per temuan, dengan penanggung jawab dan tenggat
- Tindak lanjut: tanggapan dan bukti dari auditee, penilaian dari auditor
- Audit trail untuk semua perubahan data
- Dashboard ringkas dan daftar rekomendasi lewat tenggat
- Ekspor laporan rekapitulasi tindak lanjut ke PDF

**Di luar MVP (pengembangan berikutnya)**

- Notifikasi email atau WhatsApp saat tenggat mendekat
- Modul deteksi anomali transaksi dari file CSV atau Excel
- Kertas kerja audit (working paper) lengkap dan program kerja audit
- Tanda tangan elektronik dan SSO
- Aplikasi mobile

## Kebutuhan fungsional

Setiap kebutuhan diberi kode agar mudah dirujuk saat menulis task dan pengujian.

### Autentikasi dan pengguna

- **F-01** Login dengan email dan password; password di-hash (bcrypt atau argon2)
- **F-02** Middleware membatasi halaman dan server action sesuai role
- **F-03** Admin membuat, mengubah, dan menonaktifkan pengguna (tanpa hapus permanen)
- **F-04** Admin mengelola unit auditee (nama, kode, alamat fiktif)

### Penugasan audit

- **F-05** Ketua tim membuat penugasan: judul, jenis (audit, reviu, evaluasi, pemantauan), unit auditee, periode, tanggal mulai dan selesai
- **F-06** Ketua tim menambah dan mengeluarkan anggota tim
- **F-07** Nomor penugasan dibuat otomatis, misalnya `PGS-2026-001`
- **F-08** Status penugasan: Perencanaan, Pelaksanaan, Pelaporan, Selesai

### Temuan

- **F-09** Auditor membuat temuan dengan kolom judul, kondisi, kriteria, sebab, akibat, kategori risiko (Rendah, Sedang, Tinggi)
- **F-10** Auditor melampirkan bukti audit (PDF, gambar, Excel; maksimal 10 MB per file)
- **F-11** Alur persetujuan temuan: Draf → Diajukan → Disetujui atau Dikembalikan (dengan catatan)
- **F-12** Temuan yang sudah disetujui terkunci; perubahan hanya lewat revisi yang tercatat
- **F-13** Auditee hanya melihat temuan yang sudah disetujui untuk unitnya

### Rekomendasi dan tindak lanjut

- **F-14** Satu temuan punya satu atau lebih rekomendasi, masing-masing dengan penanggung jawab dan tenggat
- **F-15** Auditee mengirim tanggapan dan bukti tindak lanjut; bisa lebih dari sekali
- **F-16** Auditor memberi penilaian awal, ketua tim menetapkan status akhir
- **F-17** Status rekomendasi: Belum Ditindaklanjuti, Dalam Proses, Belum Sesuai, Sesuai, Tidak Dapat Ditindaklanjuti
- **F-18** Status “Tidak Dapat Ditindaklanjuti” wajib disertai alasan
- **F-19** Rekomendasi yang lewat tenggat dan belum Sesuai ditandai “Lewat Tenggat”

### Audit trail

- **F-20** Setiap create, update, perubahan status, dan login tercatat: pengguna, waktu, entitas, nilai sebelum dan sesudah, alamat IP
- **F-21** Log hanya bisa ditambah (append-only); tidak ada endpoint ubah atau hapus
- **F-22** Halaman riwayat per temuan dan per rekomendasi, serta halaman log lengkap untuk admin dengan filter

### Dashboard dan laporan

- **F-23** Kartu ringkas: jumlah temuan, rekomendasi per status, persentase selesai
- **F-24** Grafik status tindak lanjut per unit auditee
- **F-25** Daftar rekomendasi lewat tenggat, diurutkan dari yang paling lama
- **F-26** Ekspor rekapitulasi tindak lanjut per penugasan ke PDF

## Alur dan status

Temuan harus disetujui ketua tim sebelum auditee melihatnya, dan rekomendasi hanya dianggap selesai jika ketua tim menilainya Sesuai.

*Diagram: Rekomendasi baru selesai setelah ketua tim menilainya Sesuai (alur status temuan dan rekomendasi)*

Setiap panah pada diagram adalah perubahan status yang dicatat di audit trail. Status Lewat Tenggat bukan status tersendiri, melainkan penanda untuk rekomendasi yang melewati tenggat dan belum Sesuai.

## Skema database

Sembilan tabel inti di MySQL 8, dikelola dengan Prisma. Teks panjang memakai `@db.Text`; nilai sebelum dan sesudah di audit trail disimpan sebagai JSON.

| Tabel | Isi | Relasi utama |
| --- | --- | --- |
| User | Akun dan role | Milik satu Unit jika auditee |
| Unit | Instansi atau unit auditee fiktif | Punya banyak User dan Assignment |
| Assignment | Penugasan audit | Satu Unit, banyak anggota dan Finding |
| AssignmentMember | Anggota tim per penugasan | User + Assignment |
| Finding | Temuan (kondisi, kriteria, sebab, akibat) | Satu Assignment, banyak Recommendation |
| Recommendation | Rekomendasi, PIC, tenggat, status | Satu Finding, banyak FollowUp |
| FollowUp | Tanggapan auditee dan penilaian auditor | Satu Recommendation |
| Attachment | File bukti audit atau tindak lanjut | Ke Finding atau FollowUp |
| AuditLog | Jejak perubahan, append-only | Ke User |

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  ADMIN
  KETUA_TIM
  AUDITOR
  AUDITEE
  PIMPINAN
}

enum AssignmentType {
  AUDIT
  REVIU
  EVALUASI
  PEMANTAUAN
}

enum AssignmentStatus {
  PERENCANAAN
  PELAKSANAAN
  PELAPORAN
  SELESAI
}

enum FindingStatus {
  DRAF
  DIAJUKAN
  DIKEMBALIKAN
  DISETUJUI
}

enum RiskLevel {
  RENDAH
  SEDANG
  TINGGI
}

enum RecStatus {
  BELUM_DITINDAKLANJUTI
  DALAM_PROSES
  BELUM_SESUAI
  SESUAI
  TIDAK_DAPAT_DITINDAKLANJUTI
}

model User {
  id           String             @id @default(cuid())
  name         String
  email        String             @unique
  passwordHash String
  role         Role
  isActive     Boolean            @default(true)
  unitId       String?
  unit         Unit?              @relation(fields: [unitId], references: [id])
  memberships  AssignmentMember[]
  findings     Finding[]          @relation("FindingAuthor")
  followUps    FollowUp[]
  logs         AuditLog[]
  createdAt    DateTime           @default(now())
  updatedAt    DateTime           @updatedAt
}

model Unit {
  id          String       @id @default(cuid())
  code        String       @unique
  name        String
  address     String?
  users       User[]
  assignments Assignment[]
}

model Assignment {
  id        String             @id @default(cuid())
  number    String             @unique
  title     String
  type      AssignmentType
  status    AssignmentStatus   @default(PERENCANAAN)
  period    String
  startDate DateTime
  endDate   DateTime
  unitId    String
  unit      Unit               @relation(fields: [unitId], references: [id])
  members   AssignmentMember[]
  findings  Finding[]
  createdAt DateTime           @default(now())
  updatedAt DateTime           @updatedAt
}

model AssignmentMember {
  assignmentId String
  userId       String
  isLeader     Boolean    @default(false)
  assignment   Assignment @relation(fields: [assignmentId], references: [id])
  user         User       @relation(fields: [userId], references: [id])

  @@id([assignmentId, userId])
}

model Finding {
  id              String           @id @default(cuid())
  number          String           @unique
  title           String
  condition       String           @db.Text
  criteria        String           @db.Text
  cause           String           @db.Text
  effect          String           @db.Text
  risk            RiskLevel
  status          FindingStatus    @default(DRAF)
  reviewNote      String?          @db.Text
  assignmentId    String
  assignment      Assignment       @relation(fields: [assignmentId], references: [id])
  authorId        String
  author          User             @relation("FindingAuthor", fields: [authorId], references: [id])
  recommendations Recommendation[]
  attachments     Attachment[]
  approvedAt      DateTime?
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt

  @@index([assignmentId, status])
}

model Recommendation {
  id          String     @id @default(cuid())
  text        String     @db.Text
  pic         String
  dueDate     DateTime
  status      RecStatus  @default(BELUM_DITINDAKLANJUTI)
  closeReason String?    @db.Text
  findingId   String
  finding     Finding    @relation(fields: [findingId], references: [id])
  followUps   FollowUp[]
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  @@index([status, dueDate])
}

model FollowUp {
  id               String         @id @default(cuid())
  response         String         @db.Text
  auditorNote      String?        @db.Text
  proposedStatus   RecStatus?
  recommendationId String
  recommendation   Recommendation @relation(fields: [recommendationId], references: [id])
  submittedById    String
  submittedBy      User           @relation(fields: [submittedById], references: [id])
  attachments      Attachment[]
  createdAt        DateTime       @default(now())
}

model Attachment {
  id         String    @id @default(cuid())
  fileName   String
  fileUrl    String
  mimeType   String
  sizeBytes  Int
  findingId  String?
  finding    Finding?  @relation(fields: [findingId], references: [id])
  followUpId String?
  followUp   FollowUp? @relation(fields: [followUpId], references: [id])
  uploadedAt DateTime  @default(now())
}

model AuditLog {
  id         String   @id @default(cuid())
  action     String
  entityType String
  entityId   String
  before     Json?
  after      Json?
  ipAddress  String?
  userId     String?
  user       User?    @relation(fields: [userId], references: [id])
  createdAt  DateTime @default(now())

  @@index([entityType, entityId])
  @@index([createdAt])
}
```

Agar AuditLog benar-benar append-only, aplikasi hanya memanggil `create` pada tabel ini. Untuk lapisan tambahan, buat user database terpisah yang hanya punya hak `INSERT` dan `SELECT` pada tabel `AuditLog`.

## Struktur halaman

Memakai App Router dengan route group `(auth)` untuk login dan `(app)` untuk halaman setelah login.

| Route | Halaman | Role | Komponen shadcn utama |
| --- | --- | --- | --- |
| `/login` | Login | Semua | Card, Form, Input, Button |
| `/dashboard` | Ringkasan, grafik, rekomendasi lewat tenggat | Semua (auditee hanya unitnya) | Card, Chart, Table, Badge |
| `/penugasan` | Daftar penugasan dengan filter dan pencarian | Admin, Ketua Tim, Auditor, Pimpinan | Data Table, Select, Input |
| `/penugasan/baru` | Form penugasan baru | Ketua Tim | Form, Date Picker, Combobox |
| `/penugasan/[id]` | Detail penugasan, anggota, daftar temuan | Tim terkait, Pimpinan | Tabs, Table, Badge |
| `/penugasan/[id]/temuan/baru` | Form temuan dan unggah bukti | Auditor, Ketua Tim | Form, Textarea, Select |
| `/temuan/[id]` | Detail temuan, rekomendasi, persetujuan, riwayat | Tim terkait, Auditee unitnya | Tabs, Dialog, Alert Dialog |
| `/tindak-lanjut` | Daftar rekomendasi yang perlu ditindaklanjuti | Auditee | Data Table, Badge |
| `/rekomendasi/[id]` | Kirim tanggapan, unggah bukti, penilaian | Auditee, Auditor, Ketua Tim | Form, Sheet, Timeline sederhana |
| `/laporan` | Rekap tindak lanjut dan ekspor PDF | Ketua Tim, Pimpinan, Admin | Table, Button |
| `/admin/pengguna` | Kelola pengguna | Admin | Data Table, Dialog, Form |
| `/admin/unit` | Kelola unit auditee | Admin | Data Table, Dialog, Form |
| `/admin/audit-log` | Log aktivitas dengan filter | Admin | Data Table, Date Range Picker |

Struktur folder yang disarankan:

```text
src/
  app/
    (auth)/login/page.tsx
    (app)/layout.tsx          # sidebar + header
    (app)/dashboard/page.tsx
    (app)/penugasan/...
    (app)/temuan/[id]/page.tsx
    (app)/rekomendasi/[id]/page.tsx
    (app)/admin/...
    api/upload/route.ts
    api/laporan/[id]/pdf/route.ts
  components/ui/              # komponen shadcn
  components/                 # komponen fitur
  lib/prisma.ts
  lib/auth.ts
  lib/audit-log.ts            # helper pencatat audit trail
  lib/permissions.ts          # aturan akses per role
  lib/validations/            # skema Zod
  actions/                    # server actions per modul
prisma/
  schema.prisma
  seed.ts                     # data dummy
middleware.ts
```

## Tech stack dan arsitektur

Satu aplikasi Next.js full-stack: Server Components untuk membaca data, Server Actions untuk menulis data, dan Prisma ke MySQL. Tidak perlu backend terpisah.

| Lapisan | Pilihan | Catatan |
| --- | --- | --- |
| Framework | Next.js (App Router, TypeScript) | Server Components + Server Actions |
| Database | MySQL 8 | Lokal lewat Docker; hosting bisa Railway, Aiven, atau TiDB Cloud |
| ORM | Prisma | Migrasi dengan `prisma migrate`, data dummy lewat `prisma db seed` |
| UI | Tailwind CSS + shadcn/ui | Data Table memakai TanStack Table |
| Grafik | shadcn Chart (Recharts) | Dashboard status tindak lanjut |
| Form dan validasi | React Hook Form + Zod | Skema Zod dipakai ulang di server action |
| Autentikasi | Auth.js (Credentials provider) | Session JWT berisi id, role, unitId |
| Unggah file | UploadThing, Cloudinary, atau folder lokal | Validasi tipe dan ukuran di server |
| PDF | @react-pdf/renderer | Laporan rekap per penugasan |
| Deploy | Vercel | Database di layanan MySQL terpisah |

**Pola penulisan data (setiap server action):**

1. Ambil session dan cek role lewat `lib/permissions.ts`
2. Validasi input dengan Zod
3. Jalankan perubahan dan pencatatan audit log dalam satu `prisma.$transaction`
4. `revalidatePath` halaman terkait

Dengan pola ini, tidak ada perubahan data yang lolos tanpa tercatat di audit trail.

## Kebutuhan non-fungsional dan keamanan

Karena ini aplikasi pengawasan, kontrol keamanannya sendiri harus bisa ditunjukkan saat wawancara.

**Keamanan**

- Otorisasi dicek di server (server action dan route handler), bukan hanya disembunyikan di UI
- Auditee hanya bisa mengakses data dengan `unitId` miliknya; cek ini ada di setiap query
- Password di-hash; batasi percobaan login (misalnya 5 kali per 15 menit)
- Unggahan file: cek MIME type dan ekstensi, batas 10 MB, nama file diganti acak
- Semua input divalidasi Zod; Prisma mencegah SQL injection lewat query terparameter
- Rahasia (DATABASE\_URL, AUTH\_SECRET) hanya di environment variable

**Integritas data**

- Temuan yang disetujui terkunci
- Pengguna dinonaktifkan, tidak dihapus, agar riwayatnya tetap utuh
- Audit trail append-only dan ditulis dalam transaksi yang sama dengan perubahan datanya

**Kinerja dan kegunaan**

- Daftar memakai paginasi di server (20 baris per halaman)
- Tampilan responsif sampai lebar ponsel
- Bahasa antarmuka Indonesia; format tanggal `dd MMM yyyy` zona Asia/Jakarta

**Pengujian**

- Unit test untuk `lib/permissions.ts` dan aturan transisi status
- Uji end-to-end (Playwright) untuk alur temuan sampai rekomendasi Sesuai
- Seed data: 3 unit, 6 pengguna (satu per role, ditambah auditee kedua), 2 penugasan, 8 temuan

## Tahapan pengembangan

Dikerjakan berurutan; tiap tahap selesai dengan fitur yang bisa didemokan. Estimasi waktu sengaja tidak ditulis, sesuaikan dengan waktu luangmu.

1. **Fondasi:** setup Next.js, Tailwind, shadcn, Prisma + MySQL (Docker), skema, seed data, layout dengan sidebar
2. **Autentikasi dan akses:** Auth.js, middleware, `lib/permissions.ts`, helper audit log, kelola pengguna dan unit
3. **Penugasan:** CRUD penugasan, anggota tim, nomor otomatis, status penugasan
4. **Temuan:** form kondisi, kriteria, sebab, akibat; unggah bukti; alur persetujuan dan penguncian
5. **Rekomendasi dan tindak lanjut:** rekomendasi per temuan, tanggapan auditee, penilaian auditor dan ketua tim, penanda lewat tenggat
6. **Audit trail:** halaman riwayat per temuan dan rekomendasi, log admin dengan filter
7. **Dashboard dan laporan:** kartu ringkas, grafik per unit, daftar lewat tenggat, ekspor PDF
8. **Rilis:** pengujian, README dengan akun demo per role, deploy ke Vercel, video demo singkat untuk portofolio

**Kriteria selesai MVP:** satu temuan bisa dibawa dari Draf sampai rekomendasinya berstatus Sesuai oleh empat role berbeda, dan seluruh langkahnya terlihat di audit trail.
