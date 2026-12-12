"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";

type ReportTab = "outstanding" | "exceptions" | "buyer-summary" | "validation-history";

export default function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("outstanding");

  const { data: outstanding } = useQuery({
    queryKey: ["report-outstanding"],
    queryFn: () => apiFetch<{ items: Record<string, unknown>[] }>("/api/v1/reports/outstanding"),
  });

  const { data: exceptions } = useQuery({
    queryKey: ["report-exceptions"],
    queryFn: () => apiFetch<{ items: Record<string, unknown>[] }>("/api/v1/reports/exceptions"),
  });

  const { data: buyerSummary } = useQuery({
    queryKey: ["report-buyer-summary"],
    queryFn: () => apiFetch<{ items: Record<string, unknown>[] }>("/api/v1/reports/buyer-summary"),
  });

  const { data: valHistory } = useQuery({
    queryKey: ["report-validation-history"],
    queryFn: () =>
      apiFetch<{ items: Record<string, unknown>[] }>("/api/v1/reports/validation-history"),
  });

  const handleCsvExport = () => {
    downloadProtectedFile(`/api/v1/reports/${tab}?format=csv`, `firstpass-${tab}.csv`);
  };

  return (
    <AppShell>
      <PageHeader
        title="Reports & Exports"
        subtitle="Generate CSV and printable readiness reports directly from live workspace records."
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print View
            </Button>
            <Button onClick={handleCsvExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["outstanding", "Outstanding Invoices"],
            ["exceptions", "Open Exceptions"],
            ["buyer-summary", "Buyer-wise Summary"],
            ["validation-history", "Validation History"],
          ] as [ReportTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === key
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {tab === "outstanding" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">PO Ref</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(outstanding?.items || []).map((r) => (
                  <tr key={String(r.invoice_id)}>
                    <td className="px-4 py-3 font-semibold text-blue-600">
                      <Link href={`/invoices/${r.invoice_id}`}>{String(r.invoice_number)}</Link>
                    </td>
                    <td className="px-4 py-3">{String(r.buyer_name)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{String(r.po_number || "—")}</td>
                    <td className="px-4 py-3">{formatDate(String(r.due_date || ""))}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(String(r.total_amount), String(r.currency))}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={String(r.status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "exceptions" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Finding</th>
                  <th className="px-4 py-3">Expected vs Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(exceptions?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      No open exceptions across workspace invoices.
                    </td>
                  </tr>
                ) : (
                  (exceptions?.items || []).map((r) => (
                    <tr key={String(r.finding_id)}>
                      <td className="px-4 py-3 font-semibold text-blue-600">
                        <Link href={`/invoices/${r.invoice_id}`}>{String(r.invoice_number)}</Link>
                      </td>
                      <td className="px-4 py-3">{String(r.buyer_name)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={String(r.severity)} />
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{String(r.title)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        Expected: {String(r.expected_value || "—")} | Actual:{" "}
                        {String(r.actual_value || "—")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "buyer-summary" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3 text-right">Total Cases</th>
                  <th className="px-4 py-3 text-right">Blocked</th>
                  <th className="px-4 py-3 text-right">Ready</th>
                  <th className="px-4 py-3 text-right">Submitted</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(buyerSummary?.items || []).map((r) => (
                  <tr key={String(r.buyer_id)}>
                    <td className="px-4 py-3 font-semibold text-blue-600">
                      <Link href={`/buyers/${r.buyer_id}`}>{String(r.buyer_name)}</Link>
                    </td>
                    <td className="px-4 py-3 text-right">{String(r.total_invoices)}</td>
                    <td className="px-4 py-3 text-right text-red-700">{String(r.blocked_count)}</td>
                    <td className="px-4 py-3 text-right text-teal-700">{String(r.ready_count)}</td>
                    <td className="px-4 py-3 text-right">{String(r.submitted_count)}</td>
                    <td className="px-4 py-3 text-right">{String(r.paid_count)}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(String(r.total_value), String(r.currency))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "validation-history" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Run #</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Checks Passed</th>
                  <th className="px-4 py-3">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(valHistory?.items || []).map((r) => (
                  <tr key={String(r.run_id)}>
                    <td className="px-4 py-3 font-semibold text-blue-600">
                      <Link href={`/invoices/${r.invoice_id}`}>{String(r.invoice_number)}</Link>
                    </td>
                    <td className="px-4 py-3">{String(r.buyer_name)}</td>
                    <td className="px-4 py-3">#{String(r.run_number)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={String(r.overall_status)} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {String(r.passed_checks)} / {String(r.total_checks)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(String(r.completed_at))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
