import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { loginAction } from "@/actions/auth";

export default function LoginPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>SiPantau TL</CardTitle>
          <CardDescription>Sistem Pemantauan Tindak Lanjut Temuan Audit</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={loginAction} submitLabel="Masuk" resetOnSuccess={false}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" name="email" type="email" autoComplete="username" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" name="password" type="password" autoComplete="current-password" required />
              </Field>
            </FieldGroup>
          </ActionForm>
        </CardContent>
        <CardFooter className="text-xs text-muted-foreground">
          Akun demo: admin / ketua / auditor / auditee / auditee2 / pimpinan @demo.test, password Password123!
        </CardFooter>
      </Card>
    </main>
  );
}
