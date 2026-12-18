import Link from "next/link";
import { Button } from "@/components/ui/button";

export const PAGE_SIZE = 20;

export function pageOf(searchParams: { page?: string }) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  return { page, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };
}

/** Prev/next links that keep the other query params. */
export function Pager({ page, total, params }: { page: number; total: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => !!e[1]));
    return `?${q}`;
  };
  return (
    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{total} data · halaman {page} dari {pages}</span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" asChild disabled={page <= 1}>
          {page > 1 ? <Link href={href(page - 1)}>Sebelumnya</Link> : <span>Sebelumnya</span>}
        </Button>
        <Button variant="outline" size="sm" asChild disabled={page >= pages}>
          {page < pages ? <Link href={href(page + 1)}>Berikutnya</Link> : <span>Berikutnya</span>}
        </Button>
      </div>
    </div>
  );
}
