import { FormSelect } from "@/components/form-select";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type F = { title: string; condition: string; criteria: string; cause: string; effect: string; risk: string };

const AREAS: [keyof F, string, string][] = [
  ["condition", "Kondisi", "Apa yang ditemukan (fakta)."],
  ["criteria", "Kriteria", "Ketentuan atau standar yang seharusnya."],
  ["cause", "Sebab", "Mengapa kondisi terjadi."],
  ["effect", "Akibat", "Dampak atau risiko yang timbul."],
];

export function FindingFields({ finding }: { finding?: F }) {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="title">Judul Temuan</FieldLabel>
        <Input id="title" name="title" defaultValue={finding?.title} required />
      </Field>
      {AREAS.map(([name, lbl, hint]) => (
        <Field key={name}>
          <FieldLabel htmlFor={name}>{lbl}</FieldLabel>
          <Textarea id={name} name={name} rows={3} defaultValue={finding?.[name]} required />
          <FieldDescription>{hint}</FieldDescription>
        </Field>
      ))}
      <Field>
        <FieldLabel htmlFor="risk">Kategori Risiko</FieldLabel>
        <FormSelect id="risk" name="risk" defaultValue={finding?.risk} options={[
          { value: "RENDAH", label: "Rendah" }, { value: "SEDANG", label: "Sedang" }, { value: "TINGGI", label: "Tinggi" },
        ]} />
      </Field>
    </FieldGroup>
  );
}

export function FileField({ label = "Bukti (PDF, gambar, Excel; maks. 10 MB/file, 5 file)" }: { label?: string }) {
  return (
    <Field>
      <FieldLabel htmlFor="files">{label}</FieldLabel>
      <Input id="files" name="files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls" />
    </Field>
  );
}
