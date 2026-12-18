import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Pager, pageOf } from "@/components/pager";
import { StatusBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignmentScope, isOverdue } from "@/lib/permissions";

export default async function ReportPage({ searchParams }: PageProps<"/laporan">) {
  const user = await requireUser("ADMIN", "KETUA_TIM", "PIMPINAN");
  const sp = (await searchParams) as { page?: string };
  const { page, skip, take } = pageOf(sp);
  const where = assignmentScope(user);
  const [rows, total] = await Promise.all([
    prisma.assignment.findMany({
      where,
      include: {
        unit: true,
        findings: { where: { status: "DISETUJUI" }, select: { recommendations: { select: { status: true, dueDate: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip, take,
    }),
    prisma.assignment.count({ where }),
  ]);

  return (
    <>
      <PageHeader title="Laporan Rekapitulasi Tindak Lanjut" description="Rekap per penugasan atas temuan yang telah disetujui." />
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Penugasan</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Temuan</TableHead>
                <TableHead>Rekomendasi</TableHead>
                <TableHead>Sesuai</TableHead>
                <TableHead>Lewat Tenggat</TableHead>
                <TableHead>% Selesai</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => {
                const recs = a.findings.flatMap((f) => f.recommendations);
                const done = recs.filter((r) => r.status === "SESUAI").length;
                const late = recs.filter((r) => isOverdue(r)).length;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="max-w-xs whitespace-normal">
                      <div className="font-mono text-xs">{a.number}</div>
                      {a.title}
                    </TableCell>
                    <TableCell>{a.unit.code}</TableCell>
                    <TableCell>{a.findings.length}</TableCell>
                    <TableCell>{recs.length}</TableCell>
                    <TableCell>{done}</TableCell>
                    <TableCell>{late}</TableCell>
                    <TableCell>{recs.length ? Math.round((done / recs.length) * 100) : 0}%</TableCell>
                    <TableCell><StatusBadge value={a.status} /></TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/api/laporan/${a.id}/pdf`} target="_blank" prefetch={false}>Ekspor PDF</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pager page={page} total={total} params={{}} />
    </>
  );
}
