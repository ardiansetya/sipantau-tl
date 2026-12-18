import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AttachmentList } from "@/components/attachment-list";
import { AuditHistory } from "@/components/audit-history";
import { RecStatusBadges, StatusBadge } from "@/components/badges";
import { FileField, FindingFields } from "@/components/finding-fields";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { addFindingAttachments, findingFlow, saveRecommendation, updateFinding } from "@/actions/finding";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FINDING_EDITABLE, findingScope } from "@/lib/permissions";
import { fmtDate, fmtDateTime, toDateInput } from "@/lib/format";

function RecFields({ rec }: { rec?: { id: string; text: string; pic: string; dueDate: Date } }) {
  return (
    <FieldGroup>
      {rec && <input type="hidden" name="recId" value={rec.id} />}
      <Field>
        <FieldLabel htmlFor="text">Rekomendasi</FieldLabel>
        <Textarea id="text" name="text" rows={3} defaultValue={rec?.text} required />
      </Field>
      <Field>
        <FieldLabel htmlFor="pic">Penanggung Jawab</FieldLabel>
        <Input id="pic" name="pic" defaultValue={rec?.pic} placeholder="mis. Kepala Bidang TI" required />
      </Field>
      <Field>
        <FieldLabel htmlFor="dueDate">Tenggat</FieldLabel>
        <Input id="dueDate" name="dueDate" type="date" defaultValue={rec ? toDateInput(rec.dueDate) : undefined} required />
      </Field>
    </FieldGroup>
  );
}

function FlowButton({ id, action, label, withNote, variant }: { id: string; action: string; label: string; withNote?: boolean; variant?: "outline" | "destructive" }) {
  const hidden = (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
    </>
  );
  if (!withNote)
    return <ActionForm action={findingFlow} submitLabel={label} variant={variant} className="flex">{hidden}</ActionForm>;
  return (
    <FormDialog trigger={label} triggerVariant={variant ?? "outline"} title={label} action={findingFlow} submitLabel={label}>
      {hidden}
      <Field>
        <FieldLabel htmlFor="note">Catatan</FieldLabel>
        <Textarea id="note" name="note" rows={4} required />
      </Field>
    </FormDialog>
  );
}

export default async function FindingPage({ params }: PageProps<"/temuan/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const f = await prisma.finding.findFirst({
    where: { id, ...findingScope(user) },
    include: {
      assignment: { include: { unit: true, members: true } },
      author: { select: { name: true } },
      attachments: { orderBy: { uploadedAt: "asc" } },
      recommendations: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!f) notFound();

  const me = f.assignment.members.find((m) => m.userId === user.id);
  const isWriter = !!me && (user.role === "AUDITOR" || user.role === "KETUA_TIM");
  const isLeader = !!me?.isLeader;
  const editable = isWriter && FINDING_EDITABLE.includes(f.status);
  const isAuditee = user.role === "AUDITEE";

  return (
    <>
      <PageHeader
        title={f.title}
        description={
          <>
            {f.number} ·{" "}
            {isAuditee ? f.assignment.title : <Link href={`/penugasan/${f.assignmentId}`} className="hover:underline">{f.assignment.title}</Link>}
            {" "}· {f.assignment.unit.name} · disusun {f.author.name}
            {f.approvedAt && <> · disetujui {fmtDateTime(f.approvedAt)}</>}
          </>
        }
      >
        <StatusBadge value={f.risk} />
        <StatusBadge value={f.status} />
      </PageHeader>

      {f.reviewNote && !isAuditee && (
        <Alert variant={f.status === "DIKEMBALIKAN" ? "destructive" : "default"}>
          <AlertTitle>Catatan ketua tim</AlertTitle>
          <AlertDescription>{f.reviewNote}</AlertDescription>
        </Alert>
      )}

      {(isWriter || isLeader) && (
        <div className="flex flex-wrap gap-2">
          {editable && <FlowButton id={f.id} action="submit" label="Ajukan ke Ketua Tim" />}
          {isLeader && f.status === "DIAJUKAN" && (
            <>
              <FlowButton id={f.id} action="approve" label="Setujui" />
              <FlowButton id={f.id} action="return" label="Kembalikan" withNote variant="destructive" />
            </>
          )}
          {isLeader && f.status === "DISETUJUI" && <FlowButton id={f.id} action="revise" label="Buka Revisi" withNote />}
        </div>
      )}

      <Tabs defaultValue="detail">
        <TabsList>
          <TabsTrigger value="detail">Detail</TabsTrigger>
          <TabsTrigger value="rekomendasi">Rekomendasi ({f.recommendations.length})</TabsTrigger>
          {!isAuditee && <TabsTrigger value="riwayat">Riwayat</TabsTrigger>}
        </TabsList>

        <TabsContent value="detail" className="flex flex-col gap-4">
          <Card>
            <CardContent className="grid gap-4 md:grid-cols-2">
              {([["Kondisi", f.condition], ["Kriteria", f.criteria], ["Sebab", f.cause], ["Akibat", f.effect]] as const).map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium">{k}</h3>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">{v}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Bukti Audit</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <AttachmentList items={f.attachments} />
              {editable && (
                <ActionForm action={addFindingAttachments} submitLabel="Unggah" variant="outline">
                  <input type="hidden" name="id" value={f.id} />
                  <FileField />
                </ActionForm>
              )}
            </CardContent>
          </Card>
          {editable && (
            <Card>
              <CardHeader>
                <CardTitle>Ubah Temuan</CardTitle>
              </CardHeader>
              <CardContent>
                <ActionForm action={updateFinding} submitLabel="Simpan Perubahan" resetOnSuccess={false}>
                  <input type="hidden" name="id" value={f.id} />
                  <FindingFields finding={f} />
                </ActionForm>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="rekomendasi" className="flex flex-col gap-4">
          {editable && (
            <div>
              <FormDialog trigger="Tambah Rekomendasi" title="Rekomendasi Baru" action={saveRecommendation}>
                <input type="hidden" name="findingId" value={f.id} />
                <RecFields />
              </FormDialog>
            </div>
          )}
          <Card>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rekomendasi</TableHead>
                    <TableHead>Penanggung Jawab</TableHead>
                    <TableHead>Tenggat</TableHead>
                    <TableHead>Status</TableHead>
                    {editable && <TableHead />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {f.recommendations.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-md whitespace-normal">
                        <Link href={`/rekomendasi/${r.id}`} className="hover:underline">{r.text}</Link>
                      </TableCell>
                      <TableCell>{r.pic}</TableCell>
                      <TableCell className="whitespace-nowrap">{fmtDate(r.dueDate)}</TableCell>
                      <TableCell><RecStatusBadges rec={r} /></TableCell>
                      {editable && (
                        <TableCell>
                          <FormDialog trigger="Ubah" triggerVariant="outline" title="Ubah Rekomendasi" action={saveRecommendation}>
                            <input type="hidden" name="findingId" value={f.id} />
                            <RecFields rec={r} />
                          </FormDialog>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {!isAuditee && (
          <TabsContent value="riwayat">
            <AuditHistory entities={[{ type: "Finding", id: f.id }, ...f.recommendations.map((r) => ({ type: "Recommendation", id: r.id }))]} />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
