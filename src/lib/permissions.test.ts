import { describe, expect, it } from "vitest";
import {
  assignmentScope, canAccessPath, findingScope, findingTransition, isOverdue, statusAfterResponse, validateFinalStatus,
} from "./permissions";

const leader = { isMember: true, isLeader: true, isAuthor: false };
const auditor = { isMember: true, isLeader: false, isAuthor: true };
const outsider = { isMember: false, isLeader: false, isAuthor: false };

describe("canAccessPath", () => {
  it("restricts admin pages to ADMIN", () => {
    expect(canAccessPath("ADMIN", "/admin/pengguna")).toBe(true);
    expect(canAccessPath("KETUA_TIM", "/admin/audit-log")).toBe(false);
  });
  it("only KETUA_TIM creates assignments", () => {
    expect(canAccessPath("KETUA_TIM", "/penugasan/baru")).toBe(true);
    expect(canAccessPath("AUDITOR", "/penugasan/baru")).toBe(false);
    expect(canAccessPath("PIMPINAN", "/penugasan/abc")).toBe(true);
  });
  it("keeps auditee out of assignments and reports", () => {
    expect(canAccessPath("AUDITEE", "/penugasan")).toBe(false);
    expect(canAccessPath("AUDITEE", "/laporan")).toBe(false);
    expect(canAccessPath("AUDITEE", "/api/laporan/x/pdf")).toBe(false);
    expect(canAccessPath("AUDITEE", "/tindak-lanjut")).toBe(true);
    expect(canAccessPath("AUDITOR", "/tindak-lanjut")).toBe(false);
  });
  it("lets auditor and ketua write findings", () => {
    expect(canAccessPath("AUDITOR", "/penugasan/x/temuan/baru")).toBe(true);
    expect(canAccessPath("PIMPINAN", "/penugasan/x/temuan/baru")).toBe(false);
  });
});

describe("scopes", () => {
  it("auditee sees only approved findings of own unit", () => {
    expect(findingScope({ id: "u", role: "AUDITEE", unitId: "unit1" })).toEqual({ status: "DISETUJUI", assignment: { unitId: "unit1" } });
  });
  it("auditee without unit sees nothing", () => {
    expect(findingScope({ id: "u", role: "AUDITEE", unitId: null })).toEqual({ status: "DISETUJUI", assignment: { unitId: "__none__" } });
  });
  it("team roles are limited to their assignments; admin/pimpinan see all", () => {
    expect(assignmentScope({ id: "u1", role: "AUDITOR", unitId: null })).toEqual({ members: { some: { userId: "u1" } } });
    expect(assignmentScope({ id: "u1", role: "PIMPINAN", unitId: null })).toEqual({});
  });
});

describe("findingTransition", () => {
  it("auditor submits a draft", () => {
    expect(findingTransition("submit", "DRAF", auditor)).toEqual({ to: "DIAJUKAN" });
    expect(findingTransition("submit", "DIKEMBALIKAN", auditor)).toEqual({ to: "DIAJUKAN" });
  });
  it("auditor cannot approve", () => {
    expect(findingTransition("approve", "DIAJUKAN", auditor)).toHaveProperty("error");
  });
  it("leader approves or returns a submitted finding", () => {
    expect(findingTransition("approve", "DIAJUKAN", leader)).toEqual({ to: "DISETUJUI" });
    expect(findingTransition("return", "DIAJUKAN", leader)).toEqual({ to: "DIKEMBALIKAN" });
  });
  it("leader cannot approve own finding (segregation of duties)", () => {
    expect(findingTransition("approve", "DIAJUKAN", { ...leader, isAuthor: true })).toHaveProperty("error");
  });
  it("approved finding cannot be resubmitted; only revised by leader", () => {
    expect(findingTransition("submit", "DISETUJUI", auditor)).toHaveProperty("error");
    expect(findingTransition("revise", "DISETUJUI", auditor)).toHaveProperty("error");
    expect(findingTransition("revise", "DISETUJUI", leader)).toEqual({ to: "DRAF" });
  });
  it("non-members can do nothing", () => {
    expect(findingTransition("submit", "DRAF", outsider)).toHaveProperty("error");
  });
  it("cannot approve a draft directly", () => {
    expect(findingTransition("approve", "DRAF", leader)).toHaveProperty("error");
  });
});

describe("recommendation rules", () => {
  it("response moves open/rejected recs to Dalam Proses", () => {
    expect(statusAfterResponse("BELUM_DITINDAKLANJUTI")).toBe("DALAM_PROSES");
    expect(statusAfterResponse("BELUM_SESUAI")).toBe("DALAM_PROSES");
    expect(statusAfterResponse("DALAM_PROSES")).toBe("DALAM_PROSES");
  });
  it("Tidak Dapat Ditindaklanjuti requires a reason", () => {
    expect(validateFinalStatus("TIDAK_DAPAT_DITINDAKLANJUTI", "")).toBeTruthy();
    expect(validateFinalStatus("TIDAK_DAPAT_DITINDAKLANJUTI", "  ")).toBeTruthy();
    expect(validateFinalStatus("TIDAK_DAPAT_DITINDAKLANJUTI", "Sistem sudah dihentikan")).toBeNull();
    expect(validateFinalStatus("SESUAI", null)).toBeNull();
    expect(validateFinalStatus("BELUM_DITINDAKLANJUTI", null)).toBeTruthy();
  });
  it("overdue = past due and not Sesuai", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    const past = new Date("2026-12-01T00:00:00Z");
    expect(isOverdue({ dueDate: past, status: "DALAM_PROSES" }, now)).toBe(true);
    expect(isOverdue({ dueDate: past, status: "SESUAI" }, now)).toBe(false);
    expect(isOverdue({ dueDate: new Date("2027-01-01"), status: "BELUM_SESUAI" }, now)).toBe(false);
  });
});
