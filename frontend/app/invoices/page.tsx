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
  LayoutGrid,
  List,
  Play,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Input, PageHeader, Select, StatusBadge } from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { BuyerProfile, InvoiceSummary } from "@/types";

const STATUS_PILLS = [
  { key: "", label: "All" },
  { key: "BLOCKED", label: "Blocked" },
  { key: "NEEDS_REVIEW", label: "Needs Review" },
  { key: "READY_FOR_SUBMISSION", label: "Ready" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "PAID", label: "Paid" },
];

export default function InvoicesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "cards">("grid");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const { data: buyers } = useQuery({
    queryKey: ["buyers-filter"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: allInvoices } = useQuery({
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
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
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
      qc.invalidateQueries({ queryKey: ["invoices-all-counts"] });
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const selectedList = Object.entries(selectedIds)
    .filter(([, v]) => v)
    .map(([k]) => k);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { "": allInvoices?.length || 0 };
    for (const inv of allInvoices || []) {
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
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: e.target.checked }))
            }
          />
        ),
      },
      {
        accessorKey: "invoice_number",
        header: "Invoice #",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/invoices/${row.original.id}`}
              className="font-semibold text-slate-900 hover:text-[#315EF5] dark:text-white"
            >
              {row.original.invoice_number}
            </Link>
            <p className="text-[11px] text-slate-500">{row.original.supplier_name}</p>
          </div>
        ),
      },
      {
        accessorKey: "buyer_name",
        header: "Buyer",
        cell: ({ row }) => <span className="text-slate-700 dark:text-slate-300">{row.original.buyer_name}</span>,
      },
      {
        accessorKey: "po_number",
        header: "PO Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {row.original.po_number || row.original.po_reference_text || "—"}
          </span>
        ),
      },
      {
        accessorKey: "due_date",
        header: "Due Date",
        cell: ({ row }) => (
          <div className="text-xs text-slate-600 dark:text-slate-400">
            {formatDate(row.original.due_date)}
            {row.original.is_overdue && (
              <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                OVERDUE
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "total_amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-slate-900 dark:text-white">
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
          <div className="flex items-center justify-end gap-1">
            <button
              onClick={() => validateMut.mutate(row.original.id)}
              title="Run validation"
              className="rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#315EF5] dark:hover:bg-blue-950/50"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() =>
                downloadProtectedFile(
                  `/api/v1/invoices/${row.original.id}/report?format=pdf`,
                  `firstpass-evidence-${row.original.invoice_number}.pdf`
                )
              }
              title="Download Evidence PDF"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <Link
              href={`/invoices/${row.original.id}`}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-[#315EF5] hover:text-white dark:bg-slate-800 dark:text-slate-200"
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
        title="Invoice Cases"
        subtitle="Validate, investigate, and certify supplier invoices across buyers."
        actions={
          <>
            {selectedList.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => bulkValidateMut.mutate(selectedList)}
                disabled={bulkValidateMut.isPending}
              >
                <Play className="h-3.5 w-3.5" />
                Validate Selected ({selectedList.length})
              </Button>
            )}
            <Link href="/invoices/new">
              <Button size="sm">
                <FilePlus2 className="h-3.5 w-3.5" />
                Create Invoice Case
              </Button>
            </Link>
          </>
        }
      />

      {/* Status Navigation Pills */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.key}
              onClick={() => setStatusFilter(pill.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                statusFilter === pill.key
                  ? "bg-[#315EF5] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  statusFilter === pill.key
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {countsByStatus[pill.key] || 0}
              </span>
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => setViewMode("grid")}
            className={`rounded-md p-1.5 ${
              viewMode === "grid"
                ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                : "text-slate-400"
            }`}
            title="Compact Data Grid"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("cards")}
            className={`rounded-md p-1.5 ${
              viewMode === "cards"
                ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                : "text-slate-400"
            }`}
            title="Visual Workspace Cards"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="mb-5 p-3.5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search by invoice #, supplier, or PO..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={buyerId} onChange={(e) => setBuyerId(e.target.value)}>
            <option value="">All Buyers</option>
            {buyers?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading invoice workspace...</Card>
      ) : viewMode === "grid" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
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
                          {header.column.getCanSort() && (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {table.getRowModel().rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">
                      No invoice cases match the selected filters.
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {invoices.map((inv) => (
            <Card key={inv.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="text-base font-bold text-slate-900 hover:text-[#315EF5] dark:text-white"
                    >
                      {inv.invoice_number}
                    </Link>
                    <p className="text-xs text-slate-500">{inv.buyer_name}</p>
                  </div>
                  <StatusBadge status={inv.status} />
                </div>
                <p className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                  {formatCurrency(inv.total_amount, inv.currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  PO: {inv.po_number || inv.po_reference_text || "None"} • Due{" "}
                  {formatDate(inv.due_date)}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-[11px] text-slate-500">
                  {inv.open_error_count > 0
                    ? `${inv.open_error_count} blocking error(s)`
                    : "No active blockers"}
                </span>
                <Link
                  href={`/invoices/${inv.id}`}
                  className="text-xs font-semibold text-[#315EF5] hover:underline"
                >
                  Open Workspace &rarr;
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
