import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findingScope, recommendationScope, type SessionUser } from "@/lib/permissions";
import { UPLOAD_DIR } from "@/lib/upload";

// Files live outside /public, so this handler is the only way to read them and it applies the same scope as the pages.
export async function GET(_: Request, ctx: RouteContext<"/api/files/[id]">) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const dbUser = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!dbUser?.isActive) return new Response("Unauthorized", { status: 401 });
  const user: SessionUser = { id: dbUser.id, role: dbUser.role, unitId: dbUser.unitId };

  const { id } = await ctx.params;
  const file = await prisma.attachment.findFirst({
    where: {
      id,
      OR: [{ finding: findingScope(user) }, { followUp: { recommendation: recommendationScope(user) } }],
    },
  });
  if (!file) return new Response("Not found", { status: 404 });

  const data = await readFile(path.join(UPLOAD_DIR, path.basename(file.fileUrl)));
  return new Response(data, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
