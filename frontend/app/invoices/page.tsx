"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FilePlus2, Play, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Input, PageHeader, Select, StatusBadge } from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { BuyerProfile, InvoiceSummary } from "@/types";

export default function InvoicesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: buyers } = useQuery({
    queryKey: ["buyers-filter"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["invoices", search, buyerId, statusFilter, dateFrom, dateTo],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (buyerId) params.set("buyer_id", buyerId);
      if (statusFilter) params.set("status", statusFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      return apiFetch<InvoiceSummary[]>(`/api/v1/invoices?${params.toString()}`);
    },
  });

  const validateMut = useMutation({
    mutationFn: (invoiceId: string) =>
      apiFetch(`/api/v1/invoices/${invoiceId}/validate`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  return (
    <AppShell>
      <PageHeader
        title="Invoice Cases"
        subtitle="Track readiness, run deterministic checks, and resolve exceptions across all buyers."
        actions={
          <Link href="/invoices/new">
            <Button>
              <FilePlus2 className="h-4 w-4" />
              Create Invoice Case
            </Button>
          </Link>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search invoice #, supplier, PO..."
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
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {[
              "DRAFT",
              "BLOCKED",
              "NEEDS_REVIEW",
              "READY_FOR_SUBMISSION",
              "SUBMITTED",
              "ACKNOWLEDGED",
              "DISPUTED",
              "PAID",
            ].map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            title="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            type="date"
            title="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">PO Ref</th>
                <th className="px-4 py-3">Invoice Date</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Readiness</th>
                <th className="px-4 py-3">Submission</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    Loading invoice cases...
                  </td>
                </tr>
              ) : !invoices || invoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    No invoice cases match the selected filters.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600"
                      >
                        {inv.invoice_number}
                      </Link>
                      <p className="text-[11px] text-slate-500">{inv.supplier_name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{inv.buyer_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {inv.po_number || inv.po_reference_text || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(inv.invoice_date)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(inv.due_date)}
                      {inv.is_overdue && (
                        <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                          OVERDUE
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(inv.total_amount, inv.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.latest_validation_status || inv.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.submission_status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(inv.updated_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => validateMut.mutate(inv.id)}
                          title="Run deterministic validation"
                          className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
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
                          title="Download PDF Evidence Report"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-600 hover:text-white"
                        >
                          Open
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
