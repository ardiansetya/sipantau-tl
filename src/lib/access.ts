import { prisma } from "@/lib/prisma";
import { fail } from "@/lib/action";

/** Team position of a user in an assignment. */
export async function membership(assignmentId: string, userId: string) {
  const m = await prisma.assignmentMember.findUnique({ where: { assignmentId_userId: { assignmentId, userId } } });
  return { isMember: !!m, isLeader: !!m?.isLeader };
}

export async function requireLeader(assignmentId: string, userId: string) {
  const m = await membership(assignmentId, userId);
  if (!m.isLeader) fail("Hanya ketua tim penugasan ini yang boleh melakukan aksi ini.");
}
