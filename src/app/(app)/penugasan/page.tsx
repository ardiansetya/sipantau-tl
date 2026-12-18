import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Pager, pageOf } from "@/components/pager";
import { StatusBadge } from "@/components/badges";
import { FormSelect } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignmentScope } from "@/lib/permissions";
import { fmtDate, label } from "@/lib/format";
import type { AssignmentStatus } from "@/generated/prisma/enums";

const STATUSES = ["PERENCANAAN", "PELAKSANAAN", "PELAPORAN", "SELESAI"];

export default async function AssignmentsPage({ searchParams }: PageProps<"/penugasan">) {
  const user = await requireUser("ADMIN", "KETUA_TIM", "AUDITOR", "PIMPINAN");
  const sp = (await searchParams) as { page?: string; q?: string; status?: string };
  const { page, skip, take } = pageOf(sp);
  const where = {
    AND: [
      assignmentScope(user),
      sp.q ? { OR: [{ title: { contains: sp.q } }, { number: { contains: sp.q } }] } : {},
      STATUSES.includes(sp.status ?? "") ? { status: sp.status as AssignmentStatus } : {},
    ],
  };
  const [rows, total] = await Promise.all([
    prisma.assignment.findMany({
      where, include: { unit: true, _count: { select: { findings: true } } }, orderBy: { createdAt: "desc" }, skip, take,
    }),
    prisma.assignment.count({ where }),
  ]);

  return (
    <>
      <PageHeader title="Penugasan Audit" description="Daftar penugasan yang dapat Anda akses.">
        {user.role === "KETUA_TIM" && (
          <Button asChild>
            <Link href="/penugasan/baru">Penugasan Baru</Link>
          </Button>
        )}
      </PageHeader>
      <form className="flex flex-wrap items-center gap-2">
        <Input name="q" placeholder="Cari judul atau nomor" defaultValue={sp.q} className="max-w-xs" />
        <div className="w-48">
          <FormSelect name="status" options={STATUSES.map((s) => ({ value: s, label: label(s) }))} defaultValue={sp.status} placeholder="Semua status" />
        </div>
        <Button type="submit" variant="outline">Filter</Button>
      </form>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nomor</TableHead>
                <TableHead>Judul</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead>Temuan</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-mono text-xs">{a.number}</TableCell>
                  <TableCell>
                    <Link href={`/penugasan/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                    <div className="text-xs text-muted-foreground">{fmtDate(a.startDate)} – {fmtDate(a.endDate)}</div>
                  </TableCell>
                  <TableCell>{label(a.type)}</TableCell>
                  <TableCell>{a.unit.code}</TableCell>
                  <TableCell>{a.period}</TableCell>
                  <TableCell>{a._count.findings}</TableCell>
                  <TableCell><StatusBadge value={a.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pager page={page} total={total} params={{ q: sp.q, status: sp.status }} />
    </>
  );
}
