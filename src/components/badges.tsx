import { Badge } from "@/components/ui/badge";
import { label } from "@/lib/format";
import { isOverdue } from "@/lib/permissions";
import type { RecStatus } from "@/generated/prisma/enums";

type Variant = React.ComponentProps<typeof Badge>["variant"];

const VARIANT: Record<string, Variant> = {
  DISETUJUI: "default", SESUAI: "default", SELESAI: "default",
  DIKEMBALIKAN: "destructive", BELUM_SESUAI: "destructive", TINGGI: "destructive",
  DIAJUKAN: "secondary", DALAM_PROSES: "secondary", SEDANG: "secondary", PELAKSANAAN: "secondary", PELAPORAN: "secondary",
};

export function StatusBadge({ value }: { value: string }) {
  return <Badge variant={VARIANT[value] ?? "outline"}>{label(value)}</Badge>;
}

export function RecStatusBadges({ rec }: { rec: { status: RecStatus; dueDate: Date } }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <StatusBadge value={rec.status} />
      {isOverdue(rec) && <Badge variant="destructive">Lewat Tenggat</Badge>}
    </span>
  );
}
