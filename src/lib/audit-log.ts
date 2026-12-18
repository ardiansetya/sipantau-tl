import { headers } from "next/headers";
import { clientIp } from "@/lib/auth";
import type { Tx } from "@/lib/prisma";

type Entity = "User" | "Unit" | "Assignment" | "AssignmentMember" | "Finding" | "Recommendation" | "FollowUp" | "Attachment";

// JSON round-trip turns Dates into strings so before/after fit a JSON column.
const snap = (v: unknown) => (v == null ? undefined : JSON.parse(JSON.stringify(v)));

/**
 * The only writer of AuditLog. Always called with the transaction client of the
 * change it describes, so data and its log commit or roll back together (F-20, F-21).
 */
export async function logAudit(
  tx: Tx,
  userId: string,
  action: string,
  entityType: Entity,
  entityId: string,
  before?: unknown,
  after?: unknown,
) {
  const ipAddress = clientIp(await headers());
  await tx.auditLog.create({
    data: { userId, action, entityType, entityId, before: snap(before), after: snap(after), ipAddress },
  });
}
