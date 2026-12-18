import { PageHeader } from "@/components/page-header";
import { Pager, pageOf } from "@/components/pager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fmtDateTime, parseDateInput } from "@/lib/format";

type SP = { page?: string; action?: string; entityType?: string; user?: string; from?: string; to?: string };

export default async function AuditLogPage({ searchParams }: PageProps<"/admin/audit-log">) {
  await requireUser("ADMIN");
  const sp = (await searchParams) as SP;
  const { page, skip, take } = pageOf(sp);
  const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const where = {
    ...(sp.action && { action: sp.action }),
    ...(sp.entityType && { entityType: sp.entityType }),
    ...(sp.user && { user: { OR: [{ name: { contains: sp.user } }, { email: { contains: sp.user } }] } }),
    createdAt: {
      ...(isDate(sp.from) && { gte: parseDateInput(sp.from!) }),
      ...(isDate(sp.to) && { lt: new Date(parseDateInput(sp.to!).getTime() + 86400_000) }),
    },
  };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.auditLog.count({ where }),
  ]);

  return (
    <>
      <PageHeader title="Audit Log" description="Jejak seluruh perubahan data dan login. Append-only: tidak ada fitur ubah atau hapus." />
      <form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Field>
          <FieldLabel htmlFor="action">Aksi</FieldLabel>
          <Input id="action" name="action" placeholder="mis. APPROVE" defaultValue={sp.action} />
        </Field>
        <Field>
          <FieldLabel htmlFor="entityType">Entitas</FieldLabel>
          <Input id="entityType" name="entityType" placeholder="mis. Finding" defaultValue={sp.entityType} />
        </Field>
        <Field>
          <FieldLabel htmlFor="user">Pengguna</FieldLabel>
          <Input id="user" name="user" defaultValue={sp.user} />
        </Field>
        <Field>
          <FieldLabel htmlFor="from">Dari</FieldLabel>
          <Input id="from" name="from" type="date" defaultValue={sp.from} />
        </Field>
        <Field>
          <FieldLabel htmlFor="to">Sampai</FieldLabel>
          <Input id="to" name="to" type="date" defaultValue={sp.to} />
        </Field>
        <div className="flex items-end">
          <Button type="submit">Filter</Button>
        </div>
      </form>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Pengguna</TableHead>
                <TableHead>Aksi</TableHead>
                <TableHead>Entitas</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</TableCell>
                  <TableCell>{l.user?.name ?? "-"}</TableCell>
                  <TableCell><Badge variant="outline">{l.action}</Badge></TableCell>
                  <TableCell>{l.entityType}</TableCell>
                  <TableCell className="max-w-48 truncate font-mono text-xs">{l.entityId}</TableCell>
                  <TableCell>{l.ipAddress ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pager page={page} total={total} params={{ action: sp.action, entityType: sp.entityType, user: sp.user, from: sp.from, to: sp.to }} />
    </>
  );
}
