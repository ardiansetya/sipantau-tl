import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { StatusBadge } from "@/components/badges";
import { FormSelect } from "@/components/form-select";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addMember, removeMember, setAssignmentStatus } from "@/actions/assignment";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignmentScope } from "@/lib/permissions";
import { fmtDate, label } from "@/lib/format";

export default async function AssignmentDetailPage({ params }: PageProps<"/penugasan/[id]">) {
  const user = await requireUser("ADMIN", "KETUA_TIM", "AUDITOR", "PIMPINAN");
  const { id } = await params;
  const a = await prisma.assignment.findFirst({
    where: { id, ...assignmentScope(user) },
    include: {
      unit: true,
      members: { include: { user: true }, orderBy: { isLeader: "desc" } },
      findings: { include: { _count: { select: { recommendations: true } } }, orderBy: { number: "asc" } },
    },
  });
  if (!a) notFound();
  const me = a.members.find((m) => m.userId === user.id);
  const isLeader = !!me?.isLeader;
  const canWriteFinding = !!me && (user.role === "AUDITOR" || user.role === "KETUA_TIM");
  const candidates = isLeader
    ? await prisma.user.findMany({
        where: { isActive: true, role: { in: ["AUDITOR", "KETUA_TIM"] }, id: { notIn: a.members.map((m) => m.userId) } },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <>
      <PageHeader
        title={a.title}
        description={
          <>
            {a.number} · {label(a.type)} · {a.unit.name} · {a.period} · {fmtDate(a.startDate)} – {fmtDate(a.endDate)}
          </>
        }
      >
        <StatusBadge value={a.status} />
        {canWriteFinding && (
          <Button asChild>
            <Link href={`/penugasan/${a.id}/temuan/baru`}>Temuan Baru</Link>
          </Button>
        )}
      </PageHeader>

      {isLeader && (
        <Card>
          <CardHeader>
            <CardTitle>Status Penugasan</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={setAssignmentStatus} submitLabel="Ubah Status" className="flex flex-wrap items-start gap-2" resetOnSuccess={false}>
              <input type="hidden" name="id" value={a.id} />
              <div className="w-56">
                <FormSelect name="status" defaultValue={a.status} options={["PERENCANAAN", "PELAKSANAAN", "PELAPORAN", "SELESAI"].map((s) => ({ value: s, label: label(s) }))} />
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="temuan">
        <TabsList>
          <TabsTrigger value="temuan">Temuan ({a.findings.length})</TabsTrigger>
          <TabsTrigger value="anggota">Anggota Tim ({a.members.length})</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat</TabsTrigger>
        </TabsList>
        <TabsContent value="temuan">
          <Card>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nomor</TableHead>
                    <TableHead>Judul</TableHead>
                    <TableHead>Risiko</TableHead>
                    <TableHead>Rekomendasi</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {a.findings.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-mono text-xs">{f.number}</TableCell>
                      <TableCell>
                        <Link href={`/temuan/${f.id}`} className="font-medium hover:underline">{f.title}</Link>
                      </TableCell>
                      <TableCell><StatusBadge value={f.risk} /></TableCell>
                      <TableCell>{f._count.recommendations}</TableCell>
                      <TableCell><StatusBadge value={f.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="anggota" className="flex flex-col gap-4">
          <Card>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Posisi</TableHead>
                    {isLeader && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {a.members.map((m) => (
                    <TableRow key={m.userId}>
                      <TableCell>{m.user.name}</TableCell>
                      <TableCell>{label(m.user.role)}</TableCell>
                      <TableCell>{m.isLeader ? <Badge>Ketua Tim</Badge> : "Anggota"}</TableCell>
                      {isLeader && (
                        <TableCell className="text-right">
                          {!m.isLeader && (
                            <ActionForm action={removeMember} submitLabel="Keluarkan" variant="ghost" className="flex justify-end">
                              <input type="hidden" name="assignmentId" value={a.id} />
                              <input type="hidden" name="userId" value={m.userId} />
                            </ActionForm>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {isLeader && candidates.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Tambah Anggota</CardTitle>
                <CardDescription>Hanya auditor atau ketua tim yang aktif.</CardDescription>
              </CardHeader>
              <CardContent>
                <ActionForm action={addMember} submitLabel="Tambah" className="flex flex-wrap items-start gap-2">
                  <input type="hidden" name="assignmentId" value={a.id} />
                  <div className="w-64">
                    <FormSelect name="userId" options={candidates.map((c) => ({ value: c.id, label: `${c.name} (${label(c.role)})` }))} />
                  </div>
                </ActionForm>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        <TabsContent value="riwayat">
          <AuditHistory entities={[{ type: "Assignment", id: a.id }]} />
        </TabsContent>
      </Tabs>
    </>
  );
}
