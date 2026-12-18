import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AttachmentList } from "@/components/attachment-list";
import { AuditHistory } from "@/components/audit-history";
import { RecStatusBadges, StatusBadge } from "@/components/badges";
import { FileField } from "@/components/finding-fields";
import { FormSelect } from "@/components/form-select";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { assessFollowUp, setFinalStatus, submitResponse } from "@/actions/followup";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REC_CLOSED, recommendationScope } from "@/lib/permissions";
import { fmtDate, fmtDateTime, label } from "@/lib/format";

const opts = (vals: string[]) => vals.map((v) => ({ value: v, label: label(v) }));

export default async function RecommendationPage({ params }: PageProps<"/rekomendasi/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const rec = await prisma.recommendation.findFirst({
    where: { id, ...recommendationScope(user) },
    include: {
      finding: { include: { assignment: { include: { members: true, unit: true } } } },
      followUps: { include: { submittedBy: { select: { name: true } }, attachments: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!rec) notFound();

  const me = rec.finding.assignment.members.find((m) => m.userId === user.id);
  const closed = REC_CLOSED.includes(rec.status);
  const approved = rec.finding.status === "DISETUJUI";
  const canAssess = approved && !closed && !!me && (user.role === "AUDITOR" || user.role === "KETUA_TIM");
  const canFinalize = approved && !!me?.isLeader;
  const canRespond = !closed && user.role === "AUDITEE";

  return (
    <>
      <PageHeader
        title="Rekomendasi"
        description={
          <>
            <Link href={`/temuan/${rec.findingId}`} className="hover:underline">{rec.finding.number} · {rec.finding.title}</Link>
            {" "}· {rec.finding.assignment.unit.name}
          </>
        }
      >
        <RecStatusBadges rec={rec} />
      </PageHeader>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <p className="whitespace-pre-line">{rec.text}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>Penanggung jawab: {rec.pic}</span>
            <span>Tenggat: {fmtDate(rec.dueDate)}</span>
          </div>
          {rec.closeReason && (
            <Alert>
              <AlertTitle>Alasan tidak dapat ditindaklanjuti</AlertTitle>
              <AlertDescription>{rec.closeReason}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="tindak-lanjut">
        <TabsList>
          <TabsTrigger value="tindak-lanjut">Tindak Lanjut ({rec.followUps.length})</TabsTrigger>
          {user.role !== "AUDITEE" && <TabsTrigger value="riwayat">Riwayat</TabsTrigger>}
        </TabsList>
        <TabsContent value="tindak-lanjut" className="flex flex-col gap-4">
          {rec.followUps.length === 0 && <p className="text-sm text-muted-foreground">Belum ada tanggapan dari auditee.</p>}
          <ol className="flex flex-col gap-4 border-l pl-4">
            {rec.followUps.map((fu, i) => (
              <li key={fu.id}>
                <Card>
                  <CardHeader>
                    <CardTitle>Tanggapan #{i + 1}</CardTitle>
                    <CardDescription>{fu.submittedBy.name} · {fmtDateTime(fu.createdAt)}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="whitespace-pre-line text-sm">{fu.response}</p>
                    <AttachmentList items={fu.attachments} />
                    <Separator />
                    {fu.auditorNote ? (
                      <div className="flex flex-col gap-1 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                          Penilaian awal auditor {fu.proposedStatus && <StatusBadge value={fu.proposedStatus} />}
                        </div>
                        <p className="whitespace-pre-line text-muted-foreground">{fu.auditorNote}</p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Belum dinilai auditor.</p>
                    )}
                    {canAssess && (
                      <ActionForm action={assessFollowUp} submitLabel="Simpan Penilaian Awal" variant="outline" resetOnSuccess={false}>
                        <input type="hidden" name="followUpId" value={fu.id} />
                        <FieldGroup>
                          <Field>
                            <FieldLabel htmlFor={`note-${fu.id}`}>Catatan penilaian</FieldLabel>
                            <Textarea id={`note-${fu.id}`} name="auditorNote" rows={2} defaultValue={fu.auditorNote ?? ""} required />
                          </Field>
                          <Field>
                            <FieldLabel htmlFor={`ps-${fu.id}`}>Usulan status</FieldLabel>
                            <FormSelect id={`ps-${fu.id}`} name="proposedStatus" defaultValue={fu.proposedStatus ?? undefined}
                              options={opts(["BELUM_SESUAI", "SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"])} />
                          </Field>
                        </FieldGroup>
                      </ActionForm>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>

          {canRespond && (
            <Card>
              <CardHeader>
                <CardTitle>Kirim Tanggapan Tindak Lanjut</CardTitle>
                <CardDescription>Tanggapan bisa dikirim lebih dari sekali sampai rekomendasi dinyatakan Sesuai.</CardDescription>
              </CardHeader>
              <CardContent>
                <ActionForm action={submitResponse} submitLabel="Kirim Tanggapan">
                  <input type="hidden" name="recId" value={rec.id} />
                  <Field>
                    <FieldLabel htmlFor="response">Tanggapan</FieldLabel>
                    <Textarea id="response" name="response" rows={4} required />
                  </Field>
                  <FileField label="Bukti tindak lanjut (PDF, gambar, Excel; maks. 10 MB/file)" />
                </ActionForm>
              </CardContent>
            </Card>
          )}

          {canFinalize && (
            <Card>
              <CardHeader>
                <CardTitle>Penetapan Status Akhir (Ketua Tim)</CardTitle>
                <CardDescription>Rekomendasi dianggap selesai hanya jika dinilai Sesuai.</CardDescription>
              </CardHeader>
              <CardContent>
                <ActionForm action={setFinalStatus} submitLabel="Tetapkan Status" resetOnSuccess={false}>
                  <input type="hidden" name="recId" value={rec.id} />
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="status">Status</FieldLabel>
                      <FormSelect id="status" name="status" defaultValue={rec.status}
                        options={opts(["DALAM_PROSES", "BELUM_SESUAI", "SESUAI", "TIDAK_DAPAT_DITINDAKLANJUTI"])} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="closeReason">Alasan</FieldLabel>
                      <Textarea id="closeReason" name="closeReason" rows={2} defaultValue={rec.closeReason ?? ""} />
                      <FieldDescription>Wajib untuk status Tidak Dapat Ditindaklanjuti.</FieldDescription>
                    </Field>
                  </FieldGroup>
                </ActionForm>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        {user.role !== "AUDITEE" && (
          <TabsContent value="riwayat">
            <AuditHistory entities={[{ type: "Recommendation", id: rec.id }, ...rec.followUps.map((f) => ({ type: "FollowUp", id: f.id }))]} />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
