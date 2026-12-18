import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { FileField, FindingFields } from "@/components/finding-fields";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { createFinding } from "@/actions/finding";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function NewFindingPage({ params }: PageProps<"/penugasan/[id]/temuan/baru">) {
  const user = await requireUser("AUDITOR", "KETUA_TIM");
  const { id } = await params;
  const a = await prisma.assignment.findFirst({ where: { id, members: { some: { userId: user.id } } } });
  if (!a) notFound();
  return (
    <>
      <PageHeader title="Temuan Baru" description={`${a.number} · ${a.title}. Temuan disimpan sebagai Draf.`} />
      <Card className="max-w-3xl">
        <CardContent>
          <ActionForm action={createFinding} submitLabel="Simpan Draf" resetOnSuccess={false}>
            <input type="hidden" name="assignmentId" value={a.id} />
            <FindingFields />
            <FileField />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
