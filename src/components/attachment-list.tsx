import { PaperclipIcon } from "lucide-react";
import { fmtDateTime } from "@/lib/format";

type A = { id: string; fileName: string; sizeBytes: number; uploadedAt: Date };

export function AttachmentList({ items }: { items: A[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Belum ada lampiran.</p>;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-2">
          <PaperclipIcon className="size-4 text-muted-foreground" />
          <a href={`/api/files/${a.id}`} className="hover:underline" target="_blank" rel="noopener">
            {a.fileName}
          </a>
          <span className="text-muted-foreground">
            {(a.sizeBytes / 1024).toFixed(0)} KB · {fmtDateTime(a.uploadedAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
