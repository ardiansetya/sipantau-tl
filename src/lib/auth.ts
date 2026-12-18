import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { fail } from "@/lib/action";
import type { SessionUser } from "@/lib/permissions";

declare module "next-auth" {
  interface User {
    role: Role;
    unitId: string | null;
  }
  interface Session {
    user: { id: string; name: string; email: string; role: Role; unitId: string | null };
  }
}

class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

export function clientIp(headers: Headers): string | null {
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip");
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const ipAddress = clientIp(request.headers);

        // Rate limit from the append-only log itself: failed logins per email in the window.
        const fails = await prisma.auditLog.count({
          where: { action: "LOGIN_FAILED", entityType: "User", entityId: email, createdAt: { gte: new Date(Date.now() - WINDOW_MS) } },
        });
        if (fails >= MAX_FAILS) throw new RateLimited();

        const user = await prisma.user.findUnique({ where: { email } });
        const ok = user?.isActive && (await bcrypt.compare(password, user.passwordHash));
        if (!user || !ok) {
          await prisma.auditLog.create({
            data: { action: "LOGIN_FAILED", entityType: "User", entityId: email, ipAddress, userId: user?.id },
          });
          return null;
        }
        await prisma.auditLog.create({
          data: { action: "LOGIN", entityType: "User", entityId: user.id, ipAddress, userId: user.id },
        });
        return { id: user.id, name: user.name, email: user.email, role: user.role, unitId: user.unitId };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) Object.assign(token, { id: user.id, role: user.role, unitId: user.unitId });
      return token;
    },
    session({ session, token }) {
      Object.assign(session.user, { id: token.id, role: token.role, unitId: token.unitId });
      return session;
    },
  },
});

/**
 * Server-side gate for pages and actions. Re-reads the user so a deactivated
 * account or changed role takes effect immediately, not when the JWT expires.
 */
export async function requireUser(...roles: Role[]): Promise<SessionUser & { name: string }> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, unitId: true, isActive: true },
  });
  if (!user?.isActive) redirect("/login");
  if (roles.length && !roles.includes(user.role)) fail("Akses ditolak untuk role Anda.");
  return { id: user.id, name: user.name, role: user.role, unitId: user.unitId };
}
