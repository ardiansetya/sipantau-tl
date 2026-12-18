// Pure access rules: no DB, no session. Every server action and page calls these.
import type { FindingStatus, RecStatus, Role } from "@/generated/prisma/enums";

export type SessionUser = { id: string; role: Role; unitId: string | null };

const ALL: Role[] = ["ADMIN", "KETUA_TIM", "AUDITOR", "AUDITEE", "PIMPINAN"];

// Most specific prefix first.
const ROUTES: [RegExp, Role[]][] = [
  [/^\/admin(\/|$)/, ["ADMIN"]],
  [/^\/penugasan\/baru$/, ["KETUA_TIM"]],
  [/^\/penugasan\/[^/]+\/temuan\/baru$/, ["AUDITOR", "KETUA_TIM"]],
  [/^\/penugasan(\/|$)/, ["ADMIN", "KETUA_TIM", "AUDITOR", "PIMPINAN"]],
  [/^\/tindak-lanjut(\/|$)/, ["AUDITEE"]],
  [/^\/(laporan|api\/laporan)(\/|$)/, ["ADMIN", "KETUA_TIM", "PIMPINAN"]],
  [/^\/(dashboard|temuan|rekomendasi|api\/files)(\/|$)/, ALL],
];

export function canAccessPath(role: Role, pathname: string): boolean {
  const rule = ROUTES.find(([re]) => re.test(pathname));
  return rule ? rule[1].includes(role) : true;
}

// Prisma `where` fragments. Every list/detail query goes through these, so an auditee
// can never read another unit and a team member never reads another team's work.
export function assignmentScope(user: SessionUser) {
  if (user.role === "ADMIN" || user.role === "PIMPINAN") return {};
  if (user.role === "AUDITEE") return { id: "__none__" };
  return { members: { some: { userId: user.id } } };
}

export function findingScope(user: SessionUser) {
  if (user.role === "AUDITEE")
    return { status: "DISETUJUI" as const, assignment: { unitId: user.unitId ?? "__none__" } };
  return { assignment: assignmentScope(user) };
}

export function recommendationScope(user: SessionUser) {
  return { finding: findingScope(user) };
}

// --- Finding workflow (F-11, F-12) ---
export const FINDING_EDITABLE: FindingStatus[] = ["DRAF", "DIKEMBALIKAN"];

export type FindingAction = "submit" | "approve" | "return" | "revise";

const FINDING_FLOW: Record<FindingAction, { from: FindingStatus[]; to: FindingStatus; leaderOnly: boolean }> = {
  submit: { from: ["DRAF", "DIKEMBALIKAN"], to: "DIAJUKAN", leaderOnly: false },
  approve: { from: ["DIAJUKAN"], to: "DISETUJUI", leaderOnly: true },
  return: { from: ["DIAJUKAN"], to: "DIKEMBALIKAN", leaderOnly: true },
  revise: { from: ["DISETUJUI"], to: "DRAF", leaderOnly: true },
};

/** Returns the next status, or an error message. */
export function findingTransition(
  action: FindingAction,
  current: FindingStatus,
  actor: { isMember: boolean; isLeader: boolean; isAuthor: boolean },
): { to: FindingStatus } | { error: string } {
  const rule = FINDING_FLOW[action];
  if (!rule.from.includes(current)) return { error: `Temuan berstatus ${current} tidak bisa di-${action}.` };
  if (!actor.isMember) return { error: "Anda bukan anggota tim penugasan ini." };
  if (rule.leaderOnly && !actor.isLeader) return { error: "Hanya ketua tim yang boleh melakukan ini." };
  // Segregation of duties: the author never approves their own finding.
  if (action === "approve" && actor.isAuthor) return { error: "Penyusun temuan tidak boleh menyetujui temuannya sendiri." };
  return { to: rule.to };
}

// --- Recommendation workflow (F-15..F-19) ---
export const REC_CLOSED: RecStatus[] = ["SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"];

/** Status after an auditee submits a response. */
export function statusAfterResponse(current: RecStatus): RecStatus {
  return current === "BELUM_DITINDAKLANJUTI" || current === "BELUM_SESUAI" ? "DALAM_PROSES" : current;
}

export function validateFinalStatus(to: RecStatus, reason: string | null | undefined): string | null {
  if (to === "BELUM_DITINDAKLANJUTI") return "Status akhir tidak boleh kembali ke Belum Ditindaklanjuti.";
  if (to === "TIDAK_DAPAT_DITINDAKLANJUTI" && !reason?.trim())
    return "Status Tidak Dapat Ditindaklanjuti wajib disertai alasan.";
  return null;
}

export function isOverdue(rec: { dueDate: Date; status: RecStatus }, now = new Date()): boolean {
  return rec.status !== "SESUAI" && rec.dueDate.getTime() < now.getTime();
}
