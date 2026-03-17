import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

export type SortDirection = "asc" | "desc";

export type ColumnDef<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
};

export function Table<T>({
  rows,
  columns,
  initialSort,
  pageSize = 10,
  empty,
  virtualize = false,
  maxBodyHeight = 520,
}: {
  rows: T[];
  columns: Array<ColumnDef<T>>;
  initialSort?: { key: string; direction: SortDirection };
  pageSize?: number;
  empty?: React.ReactNode;
  virtualize?: boolean;
  maxBodyHeight?: number;
}) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const [sortKey, setSortKey] = React.useState(initialSort?.key ?? "");
  const [sortDir, setSortDir] = React.useState<SortDirection>(
    initialSort?.direction ?? "asc",
  );
  const [page, setPage] = React.useState(0);

  const sorted = React.useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const res =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortDir === "asc" ? res : -res;
    });
    return copy;
  }, [rows, columns, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = React.useMemo(() => {
    const start = page * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, page, pageSize]);

  React.useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);

  function toggleSort(key: string) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
      return;
    }
    setSortDir((d) => (d === "asc" ? "desc" : "asc"));
  }

  const rowVirtualizer = useVirtualizer({
    count: paged.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 56,
    overscan: 8,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();

  if (rows.length === 0) {
    return <>{empty ?? null}</>;
  }

  return (
    <div className="rounded-(--radius) border border-(--color-border) bg-(--color-card)">
      <div
        ref={scrollRef}
        className={cn("overflow-x-auto", virtualize && "overflow-y-auto")}
        style={virtualize ? { maxHeight: maxBodyHeight } : undefined}
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-(--color-border) bg-(--color-secondary)">
            <tr>
              {columns.map((c) => {
                const isSortable = Boolean(c.sortValue);
                const isActive = c.key === sortKey;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(
                      "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-(--color-muted)",
                      c.className,
                    )}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className="inline-flex items-center gap-2 hover:text-(--color-foreground)"
                      >
                        <span>{c.header}</span>
                        {isActive ? (
                          <span className="text-[10px]">
                            {sortDir === "asc" ? "▲" : "▼"}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            className={cn(virtualize && "relative")}
            style={
              virtualize
                ? { height: `${rowVirtualizer.getTotalSize()}px` }
                : undefined
            }
          >
            {virtualize
              ? virtualRows.map((vr) => {
                  const row = paged[vr.index]!;
                  return (
                    <tr
                      key={vr.key}
                      className="absolute left-0 right-0 border-b border-(--color-border) last:border-b-0"
                      style={{ transform: `translateY(${vr.start}px)` }}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className={cn("px-4 py-3", c.className)}>
                          {c.cell(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })
              : paged.map((row, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-(--color-border) last:border-b-0"
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3", c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <p className="text-xs text-(--color-muted)">
          Page {page + 1} of {pageCount}
        </p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Prev
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

