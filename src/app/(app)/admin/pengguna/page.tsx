import { ActionForm } from "@/components/action-form";
import { FormDialog } from "@/components/form-dialog";
import { FormSelect } from "@/components/form-select";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pager, pageOf } from "@/components/pager";
import { saveUser, toggleUserActive } from "@/actions/admin";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { label } from "@/lib/format";

const ROLE_OPTIONS = ["ADMIN", "KETUA_TIM", "AUDITOR", "AUDITEE", "PIMPINAN"].map((r) => ({ value: r, label: label(r) }));

function UserFields({ units, user }: { units: { value: string; label: string }[]; user?: { id: string; name: string; email: string; role: string; unitId: string | null } }) {
  return (
    <FieldGroup>
      {user && <input type="hidden" name="id" value={user.id} />}
      <Field>
        <FieldLabel htmlFor="name">Nama</FieldLabel>
        <Input id="name" name="name" defaultValue={user?.name} required />
      </Field>
      <Field>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input id="email" name="email" type="email" defaultValue={user?.email} required />
      </Field>
      <Field>
        <FieldLabel htmlFor="role">Role</FieldLabel>
        <FormSelect id="role" name="role" options={ROLE_OPTIONS} defaultValue={user?.role} />
      </Field>
      <Field>
        <FieldLabel htmlFor="unitId">Unit (wajib untuk auditee)</FieldLabel>
        <FormSelect id="unitId" name="unitId" options={units} defaultValue={user?.unitId ?? undefined} placeholder="Tanpa unit" />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required={!user} />
        {user && <FieldDescription>Kosongkan jika tidak diubah.</FieldDescription>}
      </Field>
    </FieldGroup>
  );
}

export default async function UsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  await requireUser("ADMIN");
  const sp = (await searchParams) as { page?: string; q?: string };
  const { page, skip, take } = pageOf(sp);
  const where = sp.q ? { OR: [{ name: { contains: sp.q } }, { email: { contains: sp.q } }] } : {};
  const [users, total, units] = await Promise.all([
    prisma.user.findMany({ where, include: { unit: true }, orderBy: { name: "asc" }, skip, take }),
    prisma.user.count({ where }),
    prisma.unit.findMany({ orderBy: { name: "asc" } }),
  ]);
  const unitOptions = units.map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` }));

  return (
    <>
      <PageHeader title="Kelola Pengguna" description="Pengguna dinonaktifkan, tidak dihapus, agar riwayatnya tetap utuh.">
        <FormDialog trigger="Tambah Pengguna" title="Pengguna Baru" action={saveUser}>
          <UserFields units={unitOptions} />
        </FormDialog>
      </PageHeader>
      <form className="flex max-w-sm gap-2">
        <Input name="q" placeholder="Cari nama atau email" defaultValue={sp.q} />
      </form>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{label(u.role)}</TableCell>
                  <TableCell>{u.unit?.code ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={u.isActive ? "default" : "outline"}>{u.isActive ? "Aktif" : "Nonaktif"}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <FormDialog trigger="Ubah" triggerVariant="outline" title={`Ubah ${u.name}`} action={saveUser}>
                        <UserFields units={unitOptions} user={u} />
                      </FormDialog>
                      <ActionForm action={toggleUserActive} submitLabel={u.isActive ? "Nonaktifkan" : "Aktifkan"} variant="ghost" className="flex">
                        <input type="hidden" name="id" value={u.id} />
                      </ActionForm>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pager page={page} total={total} params={{ q: sp.q }} />
    </>
  );
}
