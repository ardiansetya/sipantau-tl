import { prisma } from "@/lib/prisma";
import { fmtDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

/** Changed fields only, so a long text update does not drown the timeline. */
function diff(before: unknown, after: unknown) {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .filter((k) => !["updatedAt", "createdAt", "passwordHash"].includes(k) && JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => ({ key: k, from: b[k], to: a[k] }));
}

const show = (v: unknown) => (v == null ? "∅" : typeof v === "string" ? v : JSON.stringify(v));

export async function AuditHistory({ entities }: { entities: { type: string; id: string }[] }) {
  if (!entities.length) return null;
  const logs = await prisma.auditLog.findMany({
    where: { OR: entities.map((e) => ({ entityType: e.type, entityId: e.id })) },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  if (!logs.length)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Belum ada riwayat perubahan</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  return (
    <ol className="flex flex-col gap-3">
      {logs.map((log) => (
        <li key={log.id} className="rounded-lg border p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{log.action}</Badge>
            <span className="font-medium">{log.user?.name ?? "Sistem"}</span>
            <span className="text-muted-foreground">
              {fmtDateTime(log.createdAt)} · {log.entityType} · IP {log.ipAddress ?? "-"}
            </span>
          </div>
          <ul className="mt-2 flex flex-col gap-1 text-muted-foreground">
            {diff(log.before, log.after).map((d) => (
              <li key={d.key} className="break-words">
                <span className="font-mono text-foreground">{d.key}</span>: {show(d.from)} → {show(d.to)}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
