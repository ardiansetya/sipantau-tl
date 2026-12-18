const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
});

export const fmtDate = (d: Date) => dateFmt.format(d);
export const fmtDateTime = (d: Date) => dateTimeFmt.format(d);

/** `yyyy-mm-dd` from <input type="date"> as midnight Jakarta time. */
export const parseDateInput = (s: string) => new Date(`${s}T00:00:00+07:00`);
/** Date → `yyyy-mm-dd` in Jakarta time, for <input type="date"> defaults. */
export const toDateInput = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

export const LABEL: Record<string, string> = {
  ADMIN: "Admin", KETUA_TIM: "Ketua Tim", AUDITOR: "Auditor", AUDITEE: "Auditee", PIMPINAN: "Pimpinan",
  AUDIT: "Audit", REVIU: "Reviu", EVALUASI: "Evaluasi", PEMANTAUAN: "Pemantauan",
  PERENCANAAN: "Perencanaan", PELAKSANAAN: "Pelaksanaan", PELAPORAN: "Pelaporan", SELESAI: "Selesai",
  DRAF: "Draf", DIAJUKAN: "Diajukan", DIKEMBALIKAN: "Dikembalikan", DISETUJUI: "Disetujui",
  RENDAH: "Rendah", SEDANG: "Sedang", TINGGI: "Tinggi",
  BELUM_DITINDAKLANJUTI: "Belum Ditindaklanjuti", DALAM_PROSES: "Dalam Proses", BELUM_SESUAI: "Belum Sesuai",
  SESUAI: "Sesuai", TIDAK_DAPAT_DITINDAKLANJUTI: "Tidak Dapat Ditindaklanjuti",
};

export const label = (v: string | null | undefined) => (v ? (LABEL[v] ?? v) : "-");
