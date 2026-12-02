"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { Button, EmptyState, Input } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  getSearchText?: (row: T) => string;
  pageSize?: number;
  toolbar?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  /** Nilai pencarian terkontrol (opsional). */
  searchValue?: string;
  /** Dipakai untuk search terkontrol; memunculkan kotak cari walau tanpa getSearchText. */
  onSearchChange?: (value: string) => void;
  topBarClassName?: string;
  searchWrapperClassName?: string;
  minWidthClassName?: string;
  /** Membuat kolom terakhir (Aksi) menempel di kanan saat tabel di-scroll. */
  stickyLastColumn?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchPlaceholder = "Cari...",
  getSearchText,
  pageSize = 10,
  toolbar,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data yang Anda kelola akan tampil di sini.",
  onRowClick,
  searchValue,
  onSearchChange,
  topBarClassName = "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
  searchWrapperClassName = "w-full sm:max-w-xs",
  minWidthClassName = "min-w-[640px]",
  stickyLastColumn = false,
}: DataTableProps<T>) {
  const [internalQuery, setInternalQuery] = React.useState("");
  const isSearchControlled = searchValue !== undefined;
  const query = isSearchControlled ? searchValue : internalQuery;
  const [sortKey, setSortKey] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const [page, setPage] = React.useState(1);

  function handleSearchChange(value: string) {
    if (!isSearchControlled) setInternalQuery(value);
    onSearchChange?.(value);
    setPage(1);
  }

  const filtered = React.useMemo(() => {
    if (!query.trim() || !getSearchText) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter((row) => getSearchText(row).toLowerCase().includes(q));
  }, [rows, query, getSearchText]);

  const sorted = React.useMemo(() => {
    const column = columns.find((c) => c.key === sortKey);
    if (!sortKey || !column?.sortValue) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = column.sortValue!(a);
      const bv = column.sortValue!(b);
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv), "id")
        : String(bv).localeCompare(String(av), "id");
    });
    return copy;
  }, [filtered, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(column: DataTableColumn<T>) {
    if (!column.sortable && !column.sortValue) return;
    if (sortKey === column.key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(column.key);
      setSortDir("asc");
    }
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <div className={topBarClassName}>
        {getSearchText || onSearchChange ? (
          <div className={searchWrapperClassName}>
            <Input
              icon={Search}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => handleSearchChange(e.target.value)}
              aria-label={searchPlaceholder}
            />
          </div>
        ) : (
          <span />
        )}
        {toolbar}
      </div>

      {sorted.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white shadow-sm">
            <table className={cn("w-full text-left text-sm", minWidthClassName)}>
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  {columns.map((column, index) => {
                    const sortable = Boolean(column.sortable || column.sortValue);
                    const isLast = index === columns.length - 1;
                    return (
                      <th
                        key={column.key}
                        className={cn(
                          "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500",
                          column.headerClassName,
                          stickyLastColumn &&
                            isLast &&
                            "sticky right-0 z-20 border-l border-slate-100 bg-slate-50 shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.35)]",
                        )}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column)}
                            className="inline-flex items-center gap-1 transition hover:text-primary"
                          >
                            {column.header}
                            {sortKey === column.key ? (
                              sortDir === "asc" ? (
                                <ArrowUp className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                            )}
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {paged.map((row) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      "group border-b border-slate-50 last:border-0 hover:bg-slate-50/60",
                      onRowClick && "cursor-pointer",
                    )}
                  >
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3 align-middle text-slate-700",
                          column.className,
                          stickyLastColumn &&
                            index === columns.length - 1 &&
                            "sticky right-0 z-10 border-l border-slate-100 bg-white group-hover:bg-slate-50",
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>
              Menampilkan {paged.length} dari {sorted.length} data
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                >
                  Sebelumnya
                </Button>
                <span className="px-1 text-sm">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
