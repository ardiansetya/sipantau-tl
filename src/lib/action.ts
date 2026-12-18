import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

export type ActionState = { error?: string; success?: string } | undefined;

/** An error whose message is safe to show the user. */
export class ActionError extends Error {}

export function fail(message: string): never {
  throw new ActionError(message);
}

/** Zod-parse FormData; throws ActionError with the first issue. */
export function parseForm<T extends z.ZodType>(schema: T, formData: FormData): z.infer<T> {
  const r = schema.safeParse(Object.fromEntries(formData));
  if (!r.success) fail(r.error.issues[0].message);
  return r.data;
}

/** Runs a server action body, turning known errors into form state. */
export async function run(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    return { success: (await fn()) ?? "Tersimpan." };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ActionError) return { error: e.message };
    if ((e as { code?: string }).code === "P2002") return { error: "Data dengan nilai unik yang sama sudah ada." };
    console.error(e);
    return { error: "Terjadi kesalahan pada server." };
  }
}
