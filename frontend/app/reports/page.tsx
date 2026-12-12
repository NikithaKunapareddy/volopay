"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, Download, Printer, ShieldAlert } from "lucide-react";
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
  const gridColor = isDark ? "#20314D" : "#E2E8F0";
  const tickColor = isDark ? "#9DAEC3" : "#475569";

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

  const maxOutstandingVal = Math.max(
    1,
    ...(outstanding?.items || []).map((r) => Number(r.total_amount || 0))
  );

  return (
    <AppShell>
      <PageHeader
        title="Financial Reports & Analytics Studio"
        subtitle="Live buyer-wise exposure meters, discrepancy matrices, and deterministic audit scorecards."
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
        <p className="mb-4 text-xs text-slate-500 dark:text-[#9DAEC3]">
          Aggregated directly from workspace invoice cases
        </p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buyerChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? "#101A2B" : "#FFFFFF",
                  borderColor: isDark ? "#24344D" : "#E2E8F0",
                  borderRadius: "10px",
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

      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ["outstanding", "Outstanding Invoices", "#3578F6"],
            ["exceptions", "Open Exceptions", "#F16A73"],
            ["buyer-summary", "Buyer-wise Performance", "#8B5CF6"],
            ["validation-history", "Validation Runs", "#10B981"],
          ] as [ReportTab, string, string][]
        ).map(([key, label, dotCol]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              tab === key
                ? "bg-[#101A2B] text-white shadow-md dark:bg-[#3578F6]"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#24344D] dark:bg-[#152238] dark:text-[#9DAEC3]"
            }`}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dotCol }} />
            {label}
          </button>
        ))}
      </div>

      {/* ZERO PLAIN TABLES — Rich Interactive Visual Layouts Per Report Tab */}
      {tab === "outstanding" && (
        <div className="grid gap-3 md:grid-cols-2">
          {(outstanding?.items || []).map((r, idx) => {
            const amt = Number(r.total_amount || 0);
            const pct = Math.max(8, Math.round((amt / maxOutstandingVal) * 100));
            const accents = ["blue", "emerald", "violet", "orange", "red"] as const;
            return (
              <TiltCard3D
                key={String(r.invoice_id)}
                accent={accents[idx % accents.length]}
                className="p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/invoices/${r.invoice_id}`}
                      className="inline-flex items-center gap-1 font-mono text-sm font-bold text-[#3578F6] hover:underline"
                    >
                      {String(r.invoice_number)} <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-[#9DAEC3]">
                      {String(r.buyer_name)} • PO {String(r.po_number || "None")} • Due{" "}
                      {formatDate(String(r.due_date || ""))}
                    </p>
                  </div>
                  <StatusBadge status={String(r.status)} />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Receivable Exposure</span>
                  <span className="tabular-nums text-base font-bold text-[#101828] dark:text-white">
                    {formatCurrency(String(r.total_amount), String(r.currency))}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1220]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#3578F6] via-[#8B5CF6] to-[#10B981]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      )}

      {tab === "exceptions" && (
        <div className="space-y-3">
          {(exceptions?.items || []).map((r) => (
            <div
              key={String(r.finding_id)}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/85 border-l-4 border-l-[#F16A73] bg-white p-4 shadow-sm dark:border-[#24344D] dark:border-l-[#F16A73] dark:bg-[#152238]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#F16A73]" />
                  <Link
                    href={`/invoices/${r.invoice_id}`}
                    className="font-mono text-sm font-bold text-[#3578F6] hover:underline"
                  >
                    {String(r.invoice_number)}
                  </Link>
                  <StatusBadge status={String(r.severity)} />
                  <span className="text-xs font-semibold text-slate-700 dark:text-white">
                    {String(r.title)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#9DAEC3]">
                  Buyer: {String(r.buyer_name)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-emerald-700 dark:text-emerald-300">
                  Expected: {String(r.expected_value || "Policy requirement")}
                </span>
                <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-rose-700 dark:text-rose-300">
                  Actual: {String(r.actual_value || "Mismatch")}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "buyer-summary" && (
        <div className="grid gap-4 md:grid-cols-3">
          {(buyerSummary?.items || []).map((r, idx) => {
            const total = Math.max(1, Number(r.total_invoices || 0));
            const blockedPct = Math.round((Number(r.blocked_count || 0) / total) * 100);
            const readyPct = Math.round((Number(r.ready_count || 0) / total) * 100);
            const submittedPct = Math.max(0, 100 - blockedPct - readyPct);
            const accents = ["violet", "emerald", "blue"] as const;
            return (
              <TiltCard3D
                key={String(r.buyer_id)}
                accent={accents[idx % accents.length]}
                className="p-5 shadow-sm"
              >
                <Link
                  href={`/buyers/${r.buyer_id}`}
                  className="text-base font-bold text-[#101828] hover:text-[#3578F6] dark:text-white"
                >
                  {String(r.buyer_name)}
                </Link>
                <p className="tabular-nums mt-1 text-xl font-bold text-[#10B981]">
                  {formatCurrency(String(r.total_value), String(r.currency))}
                </p>
                <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1220]">
                  <div style={{ width: `${blockedPct}%` }} className="bg-[#F16A73]" />
                  <div style={{ width: `${readyPct}%` }} className="bg-[#10B981]" />
                  <div style={{ width: `${submittedPct}%` }} className="bg-[#3578F6]" />
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[11px]">
                  <div className="rounded-lg bg-slate-50 p-1.5 dark:bg-[#101A2B]">
                    <p className="text-slate-400">Total</p>
                    <p className="font-bold">{String(r.total_invoices)}</p>
                  </div>
                  <div className="rounded-lg bg-rose-500/10 p-1.5">
                    <p className="text-rose-400">Blocked</p>
                    <p className="font-bold text-[#F16A73]">{String(r.blocked_count)}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-500/10 p-1.5">
                    <p className="text-emerald-400">Ready</p>
                    <p className="font-bold text-[#10B981]">{String(r.ready_count)}</p>
                  </div>
                  <div className="rounded-lg bg-blue-500/10 p-1.5">
                    <p className="text-blue-400">Paid</p>
                    <p className="font-bold text-[#3578F6]">{String(r.paid_count)}</p>
                  </div>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      )}

      {tab === "validation-history" && (
        <div className="grid gap-3 md:grid-cols-2">
          {(valHistory?.items || []).map((r) => {
            const passed = Number(r.passed_checks || 0);
            const total = Math.max(1, Number(r.total_checks || 1));
            const pct = Math.round((passed / total) * 100);
            return (
              <div
                key={String(r.run_id)}
                className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-sm dark:border-[#24344D] dark:bg-[#152238]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                    <Link
                      href={`/invoices/${r.invoice_id}`}
                      className="font-mono text-sm font-bold text-[#3578F6] hover:underline"
                    >
                      {String(r.invoice_number)}
                    </Link>
                    <span className="rounded bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-600 dark:text-violet-300">
                      Run #{String(r.run_number)}
                    </span>
                  </div>
                  <StatusBadge status={String(r.overall_status)} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-[#9DAEC3]">
                  <span>{String(r.buyer_name)}</span>
                  <span className="font-mono font-semibold">
                    {passed}/{total} checks passed ({pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1220]">
                  <div
                    className={`h-full rounded-full ${
                      pct === 100
                        ? "bg-gradient-to-r from-[#10B981] to-[#3578F6]"
                        : "bg-gradient-to-r from-[#F97316] to-[#F16A73]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  Completed {formatDateTime(String(r.completed_at || ""))}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
