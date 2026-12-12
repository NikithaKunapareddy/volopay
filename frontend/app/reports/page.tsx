"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { useTheme } from "@/lib/theme";

type ReportTab = "outstanding" | "exceptions" | "buyer-summary" | "validation-history";

export default function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("outstanding");
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#1E293B" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#475569";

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

  const buyerChartData = (buyerSummary?.items || []).map((b) => ({
    name: String(b.buyer_name),
    value: Number(b.total_value || 0),
    blocked: Number(b.blocked_count || 0),
    ready: Number(b.ready_count || 0),
  }));

  return (
    <AppShell>
      <PageHeader
        title="Financial Reports & Analytics Studio"
        subtitle="Live buyer-wise performance, open discrepancies, validation history, and CSV/print exports."
        actions={
          <>
            <Button variant="violet" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print View
            </Button>
            <Button
              variant="spectrum"
              size="sm"
              onClick={() =>
                downloadProtectedFile(`/api/v1/reports/${tab}?format=csv`, `firstpass-${tab}.csv`)
              }
            >
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </>
        }
      />

      {/* Analytics Chart Band */}
      <TiltCard3D accent="spectrum" className="mb-6 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Buyer-wise Total Exposure (INR)
        </h2>
        <p className="mb-4 text-xs text-slate-500">Aggregated directly from workspace invoice cases</p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buyerChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} />
              <YAxis tick={{ fontSize: 11, fill: tickColor }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                  borderColor: isDark ? "#1E293B" : "#E2E8F0",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(val) => formatCurrency(Number(val), "INR")}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {buyerChartData.map((_, idx) => (
                  <Cell
                    key={idx}
                    fill={["#3578F6", "#10B981", "#8B5CF6", "#F97316", "#F16A73"][idx % 5]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </TiltCard3D>

      <div className="mb-4 flex flex-wrap gap-2">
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
                ? "bg-[#315EF5] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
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
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">PO Ref</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(outstanding?.items || []).map((r) => (
                  <tr key={String(r.invoice_id)}>
                    <td className="px-4 py-3 font-semibold text-[#315EF5]">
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
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Finding</th>
                  <th className="px-4 py-3">Expected vs Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(exceptions?.items || []).map((r) => (
                  <tr key={String(r.finding_id)}>
                    <td className="px-4 py-3 font-semibold text-[#315EF5]">
                      <Link href={`/invoices/${r.invoice_id}`}>{String(r.invoice_number)}</Link>
                    </td>
                    <td className="px-4 py-3">{String(r.buyer_name)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={String(r.severity)} />
                    </td>
                    <td className="px-4 py-3 font-medium">{String(r.title)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      Expected: {String(r.expected_value || "—")} | Actual:{" "}
                      {String(r.actual_value || "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "buyer-summary" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3 text-right">Cases</th>
                  <th className="px-4 py-3 text-right">Blocked</th>
                  <th className="px-4 py-3 text-right">Ready</th>
                  <th className="px-4 py-3 text-right">Submitted</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(buyerSummary?.items || []).map((r) => (
                  <tr key={String(r.buyer_id)}>
                    <td className="px-4 py-3 font-semibold text-[#315EF5]">
                      <Link href={`/buyers/${r.buyer_id}`}>{String(r.buyer_name)}</Link>
                    </td>
                    <td className="px-4 py-3 text-right">{String(r.total_invoices)}</td>
                    <td className="px-4 py-3 text-right text-red-600">{String(r.blocked_count)}</td>
                    <td className="px-4 py-3 text-right text-teal-600">{String(r.ready_count)}</td>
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
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Run #</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Checks Passed</th>
                  <th className="px-4 py-3">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(valHistory?.items || []).map((r) => (
                  <tr key={String(r.run_id)}>
                    <td className="px-4 py-3 font-semibold text-[#315EF5]">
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
