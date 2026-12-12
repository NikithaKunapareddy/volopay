"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Download,
  FilePlus2,
  Kanban,
  LayoutList,
  Play,
  Search,
  Table2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  TiltCard3D,
  TiltAccent,
} from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { BuyerProfile, InvoiceSummary } from "@/types";

const STATUS_PILLS = [
  { key: "", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "BLOCKED", label: "Blocked" },
  { key: "READY_FOR_SUBMISSION", label: "Ready" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "ACKNOWLEDGED", label: "Acknowledged" },
  { key: "PAID", label: "Paid" },
];

const KANBAN_COLS: { key: string; label: string; dot: string; accent: TiltAccent }[] = [
  { key: "DRAFT", label: "Draft", dot: "bg-[#8B5CF6]", accent: "violet" },
  { key: "BLOCKED", label: "Blocked", dot: "bg-[#F16A73]", accent: "red" },
  { key: "READY_FOR_SUBMISSION", label: "Ready", dot: "bg-[#10B981]", accent: "emerald" },
  { key: "SUBMITTED", label: "Submitted", dot: "bg-[#3578F6]", accent: "blue" },
  { key: "PAID", label: "Paid", dot: "bg-[#F97316]", accent: "orange" },
];

export default function InvoicesWorkspacePage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"compact" | "kanban" | "grid">("compact");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const { data: buyers } = useQuery({
    queryKey: ["buyers-filter"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: allInvoices = [] } = useQuery({
    queryKey: ["invoices-all-counts"],
    queryFn: () => apiFetch<InvoiceSummary[]>("/api/v1/invoices"),
  });

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["invoices", search, buyerId, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (buyerId) params.set("buyer_id", buyerId);
      if (statusFilter) params.set("status", statusFilter);
      return apiFetch<InvoiceSummary[]>(`/api/v1/invoices?${params.toString()}`);
    },
  });

  const validateMut = useMutation({
    mutationFn: (invoiceId: string) =>
      apiFetch(`/api/v1/invoices/${invoiceId}/validate`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["invoices-all-counts"] });
    },
  });

  const bulkValidateMut = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch("/api/v1/invoices/bulk-validate", {
        method: "POST",
        body: JSON.stringify({ invoice_ids: ids }),
      }),
    onSuccess: () => {
      setSelectedIds({});
      qc.invalidateQueries({ queryKey: ["invoices"] });
    },
  });

  const selectedList = Object.entries(selectedIds)
    .filter(([, v]) => v)
    .map(([k]) => k);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { "": allInvoices.length };
    for (const inv of allInvoices) {
      map[inv.status] = (map[inv.status] || 0) + 1;
    }
    return map;
  }, [allInvoices]);

  const columns = useMemo<ColumnDef<InvoiceSummary>[]>(
    () => [
      {
        id: "select",
        header: () => (
          <input
            type="checkbox"
            checked={invoices.length > 0 && selectedList.length === invoices.length}
            onChange={(e) => {
              const next: Record<string, boolean> = {};
              if (e.target.checked) invoices.forEach((i) => (next[i.id] = true));
              setSelectedIds(next);
            }}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={Boolean(selectedIds[row.original.id])}
            onChange={(e) =>
              setSelectedIds((p) => ({ ...p, [row.original.id]: e.target.checked }))
            }
          />
        ),
      },
      {
        accessorKey: "invoice_number",
        header: "Invoice #",
        cell: ({ row }) => (
          <Link
            href={`/invoices/${row.original.id}`}
            className="font-mono font-bold text-[#101828] hover:text-[#3568F5] dark:text-white"
          >
            {row.original.invoice_number}
          </Link>
        ),
      },
      { accessorKey: "buyer_name", header: "Buyer" },
      {
        accessorKey: "po_number",
        header: "PO Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-500">
            {row.original.po_number || row.original.po_reference_text || "—"}
          </span>
        ),
      },
      {
        accessorKey: "total_amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="tabular-nums font-bold">
            {formatCurrency(row.original.total_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Readiness",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <button
              onClick={() => validateMut.mutate(row.original.id)}
              className="rounded p-1 text-slate-500 hover:bg-blue-50 hover:text-[#3568F5]"
              title="Run validation"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
            <Link
              href={`/invoices/${row.original.id}`}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold hover:bg-[#3568F5] hover:text-white dark:bg-slate-800"
            >
              Inspect
            </Link>
          </div>
        ),
      },
    ],
    [invoices, selectedIds, selectedList.length, validateMut]
  );

  const table = useReactTable({
    data: invoices,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <AppShell>
      <PageHeader
        title="Invoice Workspace"
        subtitle="Pipeline tracking, readiness inspection, and batch validation across corporate buyers."
        actions={
          <>
            {selectedList.length > 0 && (
              <Button
                variant="emerald"
                size="sm"
                onClick={() => bulkValidateMut.mutate(selectedList)}
              >
                <Play className="h-3.5 w-3.5" /> Validate ({selectedList.length})
              </Button>
            )}
            <Link href="/invoices/new">
              <Button variant="spectrum" size="sm">
                <FilePlus2 className="h-3.5 w-3.5" /> Create Invoice Case
              </Button>
            </Link>
          </>
        }
      />

      {/* Pipeline Navigation + View Mode Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_PILLS.map((p) => (
            <button
              key={p.key}
              onClick={() => setStatusFilter(p.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                statusFilter === p.key
                  ? "bg-[#101629] text-white dark:bg-[#3568F5]"
                  : "bg-white text-slate-600 shadow-sm hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span>{p.label}</span>
              <span className="tabular-nums opacity-70">{countsByStatus[p.key] || 0}</span>
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 shadow-sm dark:bg-slate-900">
          {(
            [
              ["compact", "List", LayoutList],
              ["kanban", "Kanban", Kanban],
              ["grid", "Grid", Table2],
            ] as const
          ).map(([mode, lbl, Icon]) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                viewMode === mode
                  ? "bg-[#101629] text-white dark:bg-[#3568F5]"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Filter Strip */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="bg-white pl-9 shadow-sm dark:bg-slate-900"
            placeholder="Search invoice #, supplier, or PO..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          className="bg-white shadow-sm dark:bg-slate-900"
          value={buyerId}
          onChange={(e) => setBuyerId(e.target.value)}
        >
          <option value="">All Corporate Buyers</option>
          {buyers?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/40" />
      ) : viewMode === "kanban" ? (
        <div className="grid gap-4 overflow-x-auto pb-4 lg:grid-cols-5">
          {KANBAN_COLS.map((col) => {
            const items = invoices.filter((i) => i.status === col.key);
            return (
              <div
                key={col.key}
                className="flex min-h-[420px] flex-col rounded-2xl bg-slate-100/80 p-3 dark:bg-slate-900/60"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    <span className="text-xs font-bold text-slate-800 dark:text-white">
                      {col.label}
                    </span>
                  </div>
                  <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.map((inv) => (
                    <TiltCard3D key={inv.id} accent={col.accent} className="p-3.5 shadow-sm">
                      <Link href={`/invoices/${inv.id}`} className="block">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#101828] dark:text-white">
                            {inv.invoice_number}
                          </span>
                          {inv.is_overdue && (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-500">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-[#9DAEC3]">
                          {inv.buyer_name}
                        </p>
                        <p className="tabular-nums mt-2 text-sm font-bold text-[#101828] dark:text-white">
                          {formatCurrency(inv.total_amount, inv.currency)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                          <span>{inv.po_number || "No PO"}</span>
                          <span>Due {formatDate(inv.due_date)}</span>
                        </div>
                      </Link>
                    </TiltCard3D>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === "compact" ? (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-slate-800 dark:bg-slate-900">
          {invoices.map((inv) => {
            const accent =
              inv.status === "BLOCKED"
                ? "border-l-[#E45B68]"
                : inv.status === "READY_FOR_SUBMISSION"
                  ? "border-l-[#0DAA91]"
                  : "border-l-transparent";
            return (
              <div
                key={inv.id}
                className={`flex flex-wrap items-center justify-between gap-4 border-l-4 px-5 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${accent}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="font-mono text-sm font-bold text-[#101828] hover:text-[#3568F5] dark:text-white"
                    >
                      {inv.invoice_number}
                    </Link>
                    <StatusBadge status={inv.status} />
                    {inv.open_error_count > 0 && (
                      <span className="text-[11px] font-semibold text-[#E45B68]">
                        {inv.open_error_count} blocker(s)
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {inv.buyer_name} • PO: {inv.po_number || inv.po_reference_text || "None"} • Due{" "}
                    {formatDate(inv.due_date)}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="tabular-nums text-sm font-bold text-[#101828] dark:text-white">
                    {formatCurrency(inv.total_amount, inv.currency)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => validateMut.mutate(inv.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#3568F5]"
                      title="Run Validation"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        downloadProtectedFile(
                          `/api/v1/invoices/${inv.id}/report?format=pdf`,
                          `firstpass-evidence-${inv.invoice_number}.pdf`
                        )
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Download Evidence PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <Link href={`/invoices/${inv.id}`}>
                      <Button variant="violet" size="sm">
                        Investigate
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-4 py-3"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="inline-flex cursor-pointer items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getCanSort() && <ArrowUpDown className="h-3 w-3 opacity-40" />}
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
