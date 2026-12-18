import { FormDialog } from "@/components/form-dialog";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { saveUnit } from "@/actions/admin";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function UnitFields({ unit }: { unit?: { id: string; code: string; name: string; address: string | null } }) {
  return (
    <FieldGroup>
      {unit && <input type="hidden" name="id" value={unit.id} />}
      <Field>
        <FieldLabel htmlFor="code">Kode</FieldLabel>
        <Input id="code" name="code" defaultValue={unit?.code} required />
      </Field>
      <Field>
        <FieldLabel htmlFor="name">Nama Unit</FieldLabel>
        <Input id="name" name="name" defaultValue={unit?.name} required />
      </Field>
      <Field>
        <FieldLabel htmlFor="address">Alamat (fiktif)</FieldLabel>
        <Input id="address" name="address" defaultValue={unit?.address ?? ""} />
      </Field>
    </FieldGroup>
  );
}

export default async function UnitsPage() {
  await requireUser("ADMIN");
  // Few units by nature; no pagination needed.
  const units = await prisma.unit.findMany({
    orderBy: { code: "asc" },
    include: { _count: { select: { users: true, assignments: true } } },
  });
  return (
    <>
      <PageHeader title="Kelola Unit Auditee" description="Instansi atau unit yang diaudit (fiktif).">
        <FormDialog trigger="Tambah Unit" title="Unit Baru" action={saveUnit}>
          <UnitFields />
        </FormDialog>
      </PageHeader>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Alamat</TableHead>
                <TableHead>Pengguna</TableHead>
                <TableHead>Penugasan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {units.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.code}</TableCell>
                  <TableCell>{u.name}</TableCell>
                  <TableCell>{u.address ?? "-"}</TableCell>
                  <TableCell>{u._count.users}</TableCell>
                  <TableCell>{u._count.assignments}</TableCell>
                  <TableCell className="text-right">
                    <FormDialog trigger="Ubah" triggerVariant="outline" title={`Ubah ${u.code}`} action={saveUnit}>
                      <UnitFields unit={u} />
                    </FormDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
