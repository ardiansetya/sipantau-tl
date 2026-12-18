import { ActionForm } from "@/components/action-form";
import { FormSelect } from "@/components/form-select";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createAssignment } from "@/actions/assignment";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { label } from "@/lib/format";

export default async function NewAssignmentPage() {
  await requireUser("KETUA_TIM");
  const units = await prisma.unit.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Penugasan Baru" description="Nomor penugasan dibuat otomatis. Anda tercatat sebagai ketua tim." />
      <Card className="max-w-2xl">
        <CardContent>
          <ActionForm action={createAssignment} submitLabel="Buat Penugasan" resetOnSuccess={false}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="title">Judul</FieldLabel>
                <Input id="title" name="title" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="type">Jenis</FieldLabel>
                  <FormSelect id="type" name="type" options={["AUDIT", "REVIU", "EVALUASI", "PEMANTAUAN"].map((t) => ({ value: t, label: label(t) }))} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="unitId">Unit Auditee</FieldLabel>
                  <FormSelect id="unitId" name="unitId" options={units.map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` }))} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="period">Periode</FieldLabel>
                  <Input id="period" name="period" placeholder="TA 2026" required />
                </Field>
                <div />
                <Field>
                  <FieldLabel htmlFor="startDate">Tanggal Mulai</FieldLabel>
                  <Input id="startDate" name="startDate" type="date" required />
                </Field>
                <Field>
                  <FieldLabel htmlFor="endDate">Tanggal Selesai</FieldLabel>
                  <Input id="endDate" name="endDate" type="date" required />
                </Field>
              </div>
            </FieldGroup>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
