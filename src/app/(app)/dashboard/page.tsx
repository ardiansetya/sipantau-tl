import Link from "next/link";
import { RecStatusBadges } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { UnitChart } from "@/components/unit-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findingScope } from "@/lib/permissions";
import { fmtDate, label } from "@/lib/format";
import type { RecStatus } from "@/generated/prisma/enums";

const STATUSES: RecStatus[] = ["BELUM_DITINDAKLANJUTI", "DALAM_PROSES", "BELUM_SESUAI", "SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"];

export default async function DashboardPage() {
  const user = await requireUser();
  const now = new Date();
  // Only approved findings enter follow-up monitoring.
  const findingWhere = { AND: [findingScope(user), { status: "DISETUJUI" as const }] };
  const recWhere = { finding: findingWhere };

  const [findingCount, recs, overdue] = await Promise.all([
    prisma.finding.count({ where: findingWhere }),
    // shortcut: aggregates in memory; fine for thousands of rows, move to SQL GROUP BY beyond that.
    prisma.recommendation.findMany({
      where: recWhere,
      select: { status: true, finding: { select: { assignment: { select: { unit: { select: { code: true } } } } } } },
    }),
    prisma.recommendation.findMany({
      where: { ...recWhere, status: { not: "SESUAI" }, dueDate: { lt: now } },
      include: { finding: { select: { number: true, assignment: { select: { unit: { select: { code: true } } } } } } },
      orderBy: { dueDate: "asc" },
      take: 20,
    }),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<RecStatus, number>;
  const byUnit = new Map<string, Record<string, string | number>>();
  for (const r of recs) {
    byStatus[r.status]++;
    const unit = r.finding.assignment.unit.code;
    const row = byUnit.get(unit) ?? { unit, ...Object.fromEntries(STATUSES.map((s) => [s, 0])) };
    row[r.status] = (row[r.status] as number) + 1;
    byUnit.set(unit, row);
  }
  const pct = recs.length ? Math.round((byStatus.SESUAI / recs.length) * 100) : 0;
  const days = (d: Date) => Math.floor((now.getTime() - d.getTime()) / 86400_000);

  return (
    <>
      <PageHeader title="Dashboard" description={user.role === "AUDITEE" ? "Ringkasan tindak lanjut unit Anda." : "Ringkasan tindak lanjut penugasan yang dapat Anda akses."} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardDescription>Temuan disetujui</CardDescription><CardTitle className="text-3xl">{findingCount}</CardTitle></CardHeader>
        </Card>
        <Card>
          <CardHeader><CardDescription>Rekomendasi</CardDescription><CardTitle className="text-3xl">{recs.length}</CardTitle></CardHeader>
        </Card>
        <Card>
          <CardHeader><CardDescription>Persentase selesai (Sesuai)</CardDescription><CardTitle className="text-3xl">{pct}%</CardTitle></CardHeader>
        </Card>
        <Card>
          <CardHeader><CardDescription>Lewat tenggat</CardDescription><CardTitle className="text-3xl">{overdue.length === 20 ? "20+" : overdue.length}</CardTitle></CardHeader>
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {STATUSES.map((s) => (
          <Card key={s} size="sm">
            <CardHeader><CardDescription>{label(s)}</CardDescription><CardTitle className="text-2xl">{byStatus[s]}</CardTitle></CardHeader>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Status tindak lanjut per unit auditee</CardTitle>
        </CardHeader>
        <CardContent>
          {byUnit.size ? <UnitChart data={[...byUnit.values()]} /> : <p className="text-sm text-muted-foreground">Belum ada data.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Rekomendasi lewat tenggat</CardTitle>
          <CardDescription>Diurutkan dari yang paling lama.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Temuan</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Rekomendasi</TableHead>
                <TableHead>Tenggat</TableHead>
                <TableHead>Terlambat</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overdue.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.finding.number}</TableCell>
                  <TableCell>{r.finding.assignment.unit.code}</TableCell>
                  <TableCell className="max-w-md whitespace-normal">
                    <Link href={`/rekomendasi/${r.id}`} className="hover:underline">{r.text}</Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{fmtDate(r.dueDate)}</TableCell>
                  <TableCell>{days(r.dueDate)} hari</TableCell>
                  <TableCell><RecStatusBadges rec={r} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
