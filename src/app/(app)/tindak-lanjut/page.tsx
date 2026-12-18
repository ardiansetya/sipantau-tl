import Link from "next/link";
import { RecStatusBadges } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { Pager, pageOf } from "@/components/pager";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recommendationScope } from "@/lib/permissions";
import { fmtDate } from "@/lib/format";

export default async function FollowUpListPage({ searchParams }: PageProps<"/tindak-lanjut">) {
  const user = await requireUser("AUDITEE");
  const sp = (await searchParams) as { page?: string };
  const { page, skip, take } = pageOf(sp);
  const where = recommendationScope(user);
  const [recs, total] = await Promise.all([
    prisma.recommendation.findMany({
      where,
      include: { finding: { select: { number: true, title: true } }, _count: { select: { followUps: true } } },
      orderBy: [{ dueDate: "asc" }],
      skip, take,
    }),
    prisma.recommendation.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Tindak Lanjut" description="Rekomendasi untuk unit Anda yang perlu ditindaklanjuti." />
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Temuan</TableHead>
                <TableHead>Rekomendasi</TableHead>
                <TableHead>Tenggat</TableHead>
                <TableHead>Tanggapan</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recs.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="max-w-56 whitespace-normal">
                    <div className="font-mono text-xs">{r.finding.number}</div>
                    {r.finding.title}
                  </TableCell>
                  <TableCell className="max-w-md whitespace-normal">
                    <Link href={`/rekomendasi/${r.id}`} className="font-medium hover:underline">{r.text}</Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{fmtDate(r.dueDate)}</TableCell>
                  <TableCell>{r._count.followUps}</TableCell>
                  <TableCell><RecStatusBadges rec={r} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pager page={page} total={total} params={{}} />
    </>
  );
}
