"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  FilePlus2,
  RefreshCw,
  ShieldAlert,
  UploadCloud,
} from "lucide-react";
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
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime, formatStatusLabel } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { ActivityEvent, DashboardSummary } from "@/types";

interface AnalyticsData {
  overdue_count: number;
  overdue_value: string;
  buyer_performance: { buyer: string; total: number; ready: number; blocked: number; value: number }[];
  exception_breakdown: { category: string; count: number }[];
  aging_buckets: { bucket: string; count: number }[];
}

const STATUS_CHART_COLORS: Record<string, string> = {
  BLOCKED: "#E45454",
  NEEDS_REVIEW: "#E9A23B",
  READY_FOR_SUBMISSION: "#0DAD83",
  SUBMITTED: "#315EF5",
  ACKNOWLEDGED: "#2563EB",
  PAID: "#059669",
  DRAFT: "#64748B",
  DISPUTED: "#E11D48",
};

const PIPELINE_STAGES = [
  { key: "DRAFT", label: "Draft", tone: "border-slate-300 dark:border-slate-700" },
  { key: "BLOCKED", label: "Blocked", tone: "border-red-300 dark:border-red-800" },
  { key: "READY_FOR_SUBMISSION", label: "Ready", tone: "border-teal-300 dark:border-teal-800" },
  { key: "SUBMITTED", label: "Submitted", tone: "border-blue-300 dark:border-blue-800" },
  { key: "ACKNOWLEDGED", label: "Acknowledged", tone: "border-indigo-300 dark:border-indigo-800" },
  { key: "PAID", label: "Paid", tone: "border-emerald-300 dark:border-emerald-800" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#1E293B" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#475569";

  const {
    data: summary,
    isLoading: loadingSummary,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
  });

  const { data: analytics, refetch: refetchAnalytics } = useQuery({
    queryKey: ["dashboard-analytics"],
    queryFn: () => apiFetch<AnalyticsData>("/api/v1/dashboard/analytics"),
  });

  const { data: activity } = useQuery({
    queryKey: ["dashboard-activity"],
    queryFn: () => apiFetch<ActivityEvent[]>("/api/v1/dashboard/recent-activity?limit=8"),
  });

  const totalValue = summary
    ? summary.value_by_status.reduce((acc, s) => acc + Number(s.value || 0), 0)
    : 0;

  const countMap = Object.fromEntries(
    (summary?.status_distribution || []).map((s) => [s.status, s.count])
  );
  const valueMap = Object.fromEntries(
    (summary?.value_by_status || []).map((s) => [s.status, s.value])
  );

  const readyOrBeyond =
    (countMap["READY_FOR_SUBMISSION"] || 0) +
    (countMap["SUBMITTED"] || 0) +
    (countMap["ACKNOWLEDGED"] || 0) +
    (countMap["PAID"] || 0);
  const readinessPct =
    summary && summary.total_invoices > 0
      ? Math.round((readyOrBeyond / summary.total_invoices) * 100)
      : 0;

  return (
    <AppShell>
      <PageHeader
        title="Financial Operations Command Center"
        subtitle="Real-time invoice readiness, buyer compliance health, and receivables exposure."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                refetchSummary();
                refetchAnalytics();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Link href="/settings/mcp">
              <Button variant="outline" size="sm">
                <Cpu className="h-3.5 w-3.5 text-[#315EF5]" />
                Claude MCP
              </Button>
            </Link>
            <Link href="/invoices/new">
              <Button size="sm">
                <FilePlus2 className="h-3.5 w-3.5" />
                Create Invoice Case
              </Button>
            </Link>
          </>
        }
      />

      {loadingSummary || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="h-28 animate-pulse bg-slate-100 dark:bg-slate-900">
              <div />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* Editorial Hero Command Strip + Readiness Ring */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="relative overflow-hidden bg-gradient-to-br from-[#10172A] via-[#131F3E] to-[#1A2952] p-6 text-white lg:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-300">
                Total Tracked Receivables
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {formatCurrency(totalValue, "INR")}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {summary.total_invoices} invoice cases • Outstanding:{" "}
                <strong className="text-white">
                  {formatCurrency(summary.outstanding_value, "INR")}
                </strong>
              </p>
              <div className="mt-5 flex items-center gap-4 border-t border-white/10 pt-4">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-teal-400/80 bg-white/5 text-sm font-bold text-teal-300">
                  {readinessPct}%
                </div>
                <div className="text-xs">
                  <p className="font-semibold text-white">First-Pass Readiness Rate</p>
                  <p className="text-slate-300">
                    {readyOrBeyond} of {summary.total_invoices} invoices cleared or submitted
                  </p>
                </div>
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
              <Card className="border-teal-200/80 p-5 dark:border-teal-900/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    Ready to Submit
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-[#0DAD83]" />
                </div>
                <p className="mt-3 text-3xl font-bold text-teal-700 dark:text-teal-400">
                  {summary.ready_for_submission_invoices}
                </p>
                <p className="mt-1 text-xs text-slate-500">Zero-blocker cases</p>
              </Card>

              <Card className="border-red-200/80 p-5 dark:border-red-900/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-400">
                    Blocked Cases
                  </span>
                  <ShieldAlert className="h-4 w-4 text-[#E45454]" />
                </div>
                <p className="mt-3 text-3xl font-bold text-red-700 dark:text-red-400">
                  {summary.blocked_invoices}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.attention_required_count} need attention
                </p>
              </Card>

              <Card className="border-amber-200/80 p-5 dark:border-amber-900/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Overdue Value
                  </span>
                  <Clock className="h-4 w-4 text-[#E9A23B]" />
                </div>
                <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                  {formatCurrency(analytics?.overdue_value || "0", "INR")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {analytics?.overdue_count || 0} past due date
                </p>
              </Card>

              {/* Quick Actions Ribbon */}
              <Card className="flex flex-wrap items-center justify-between gap-2 p-4 sm:col-span-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quick Actions
                </span>
                <div className="flex flex-wrap gap-2">
                  <Link href="/invoices/new">
                    <Button size="sm" variant="outline">
                      <FilePlus2 className="h-3.5 w-3.5" /> New Invoice
                    </Button>
                  </Link>
                  <Link href="/purchase-orders">
                    <Button size="sm" variant="outline">
                      <ClipboardList className="h-3.5 w-3.5" /> Register PO
                    </Button>
                  </Link>
                  <Link href="/buyers">
                    <Button size="sm" variant="outline">
                      <Building2 className="h-3.5 w-3.5" /> Add Buyer
                    </Button>
                  </Link>
                  <Link href="/documents">
                    <Button size="sm" variant="outline">
                      <UploadCloud className="h-3.5 w-3.5" /> Upload Docs
                    </Button>
                  </Link>
                </div>
              </Card>
            </div>
          </div>

          {/* Interactive Lifecycle Pipeline */}
          <Card className="mt-6 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Invoice Lifecycle Pipeline
              </h2>
              <span className="text-xs text-slate-500">Click any stage to filter cases</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {PIPELINE_STAGES.map((st, idx) => (
                <button
                  key={st.key}
                  onClick={() => router.push(`/invoices?status=${st.key}`)}
                  className={`group flex flex-col justify-between rounded-xl border-l-4 bg-slate-50/80 p-3 text-left transition-all hover:-translate-y-0.5 hover:bg-white hover:shadow-md dark:bg-slate-950/60 dark:hover:bg-slate-800/80 ${st.tone}`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
                    <span>{st.label}</span>
                    {idx < PIPELINE_STAGES.length - 1 && (
                      <ArrowRight className="h-3 w-3 opacity-40 group-hover:translate-x-0.5 transition-transform" />
                    )}
                  </div>
                  <p className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                    {countMap[st.key] || 0}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatCurrency(valueMap[st.key] || 0, "INR")}
                  </p>
                </button>
              ))}
            </div>
          </Card>

          {/* Charts */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Invoice Readiness Distribution
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Click any bar to inspect filtered invoice cases
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.status_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis
                      dataKey="status"
                      tick={{ fontSize: 10, fill: tickColor }}
                      tickFormatter={(v) => formatStatusLabel(String(v)).slice(0, 12)}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                        borderColor: isDark ? "#1E293B" : "#E2E8F0",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      radius={[6, 6, 0, 0]}
                      className="cursor-pointer"
                      onClick={(data) => {
                        if (data?.status) router.push(`/invoices?status=${data.status}`);
                      }}
                    >
                      {summary.status_distribution.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_CHART_COLORS[entry.status] || "#315EF5"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Buyer-wise Invoice Volume (INR)
              </h2>
              <p className="mb-4 text-xs text-slate-500">Exposure across corporate customers</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.buyer_performance || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: tickColor }} />
                    <YAxis
                      type="category"
                      dataKey="buyer"
                      width={130}
                      tick={{ fontSize: 10, fill: tickColor }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                        borderColor: isDark ? "#1E293B" : "#E2E8F0",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                      formatter={(val) => formatCurrency(Number(val), "INR")}
                    />
                    <Bar dataKey="value" fill="#315EF5" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Action Center + Activity Timeline */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Action Center
                    </h2>
                    <p className="text-xs text-slate-500">
                      Invoices blocked by price/PO/document discrepancies
                    </p>
                  </div>
                </div>
                <Link
                  href="/exceptions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#315EF5] hover:underline"
                >
                  Open Exceptions Center <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.attention_queue.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-slate-500">
                    All invoices are clear of blockers.
                  </div>
                ) : (
                  summary.attention_queue.map((item) => (
                    <Link
                      key={item.id}
                      href={`/invoices/${item.id}`}
                      className="flex items-center justify-between px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {item.invoice_number}
                          </span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.buyer_name} {item.po_number ? `• PO ${item.po_number}` : ""} • Due{" "}
                          {formatDate(item.due_date)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(item.total_amount, item.currency)}
                        </p>
                        <p className="text-[11px] font-semibold text-[#315EF5]">
                          Investigate &rarr;
                        </p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Activity Timeline
                  </h2>
                  <p className="text-xs text-slate-500">Latest workspace &amp; MCP events</p>
                </div>
                <Link href="/activity" className="text-xs font-semibold text-[#315EF5] hover:underline">
                  All logs
                </Link>
              </div>
              <div className="space-y-3 p-4">
                {!activity || activity.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No recent activity.</p>
                ) : (
                  activity.map((ev) => (
                    <div
                      key={ev.id}
                      className="border-l-2 border-slate-200 pl-3.5 text-xs dark:border-slate-700"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {ev.actor_label || "System"}
                        </span>
                        <span>{formatDateTime(ev.created_at)}</span>
                      </div>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">{ev.description}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
