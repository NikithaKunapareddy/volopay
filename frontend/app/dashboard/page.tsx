"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  FilePlus2,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { Button, StatusBadge, TiltAccent, TiltCard3D } from "@/components/ui/primitives";
import { ThreePrismHero } from "@/components/ui/ThreePrismHero";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate, formatStatusLabel } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { DashboardSummary } from "@/types";

interface AnalyticsData {
  overdue_count: number;
  overdue_value: string;
  buyer_performance: { buyer: string; total: number; ready: number; blocked: number; value: number }[];
  exception_breakdown: { category: string; count: number }[];
  aging_buckets: { bucket: string; count: number }[];
}

const DONUT_COLORS: Record<string, string> = {
  READY_FOR_SUBMISSION: "#10B981",
  SUBMITTED: "#3578F6",
  ACKNOWLEDGED: "#39D6E8",
  PAID: "#8B5CF6",
  BLOCKED: "#F16A73",
  NEEDS_REVIEW: "#F97316",
  DRAFT: "#64748B",
  DISPUTED: "#E11D48",
};

const PIPELINE_STAGES = [
  { key: "DRAFT", label: "Draft", color: "#8B5CF6" },
  { key: "BLOCKED", label: "Blocked", color: "#F16A73" },
  { key: "NEEDS_REVIEW", label: "Review", color: "#F97316" },
  { key: "READY_FOR_SUBMISSION", label: "Ready", color: "#10B981" },
  { key: "SUBMITTED", label: "Submitted", color: "#3578F6" },
  { key: "PAID", label: "Paid", color: "#39D6E8" },
];

function formatCompactInr(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}K`;
  return `₹${Math.round(val)}`;
}

export default function FinFlowDashboardPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [trendRange, setTrendRange] = useState<"all" | "recent">("all");

  const panelCls =
    "rounded-2xl border border-slate-200/85 bg-white p-5 shadow-sm transition-colors dark:border-[#24344D] dark:bg-[#152238]";
  const gridColor = isDark ? "#20314D" : "#E2E8F0";
  const tickColor = isDark ? "#9DAEC3" : "#475569";

  const { data: summary, isLoading, refetch } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
  });

  const { data: analytics } = useQuery({
    queryKey: ["dashboard-analytics"],
    queryFn: () => apiFetch<AnalyticsData>("/api/v1/dashboard/analytics"),
  });

  const totalValue = summary
    ? summary.value_by_status.reduce((acc, s) => acc + Number(s.value || 0), 0)
    : 0;
  const blockedVal = summary
    ? Number(summary.value_by_status.find((s) => s.status === "BLOCKED")?.value || 0)
    : 0;
  const readyVal = summary
    ? Number(summary.value_by_status.find((s) => s.status === "READY_FOR_SUBMISSION")?.value || 0)
    : 0;

  const trendSeries = useMemo(() => {
    const raw = summary?.monthly_trend || [];
    return trendRange === "recent" && raw.length > 3 ? raw.slice(-3) : raw;
  }, [summary?.monthly_trend, trendRange]);

  const sparkTrend = (summary?.monthly_trend || []).map((m) => ({ name: m.month, v: m.value }));

  const kpis: {
    label: string;
    numValue: number;
    sub: string;
    color: string;
    accent: TiltAccent;
    icon: typeof IndianRupee;
  }[] = [
    {
      label: "Total Invoice Value",
      numValue: totalValue,
      sub: `${summary?.total_invoices || 0} active cases`,
      color: "#3578F6",
      accent: "blue",
      icon: IndianRupee,
    },
    {
      label: "Outstanding Receivables",
      numValue: Number(summary?.outstanding_value || 0),
      sub: `${analytics?.overdue_count || 0} overdue invoices`,
      color: "#8B5CF6",
      accent: "violet",
      icon: Clock,
    },
    {
      label: "Blocked Exposure",
      numValue: blockedVal,
      sub: `${summary?.blocked_invoices || 0} blocked cases`,
      color: "#F16A73",
      accent: "red",
      icon: ShieldAlert,
    },
    {
      label: "Ready for Submission",
      numValue: readyVal,
      sub: `${summary?.ready_for_submission_invoices || 0} certified ready`,
      color: "#10B981",
      accent: "emerald",
      icon: CheckCircle2,
    },
  ];

  const maxExCount = Math.max(
    1,
    ...(analytics?.exception_breakdown || []).map((e) => e.count)
  );

  return (
    <AppShell>
      {/* Top Executive Command Strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-sm dark:border-[#24344D] dark:bg-[#101A2B]">
        <div className="flex items-center gap-4">
          <div className="hidden h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-[#0B1220] dark:border-[#24344D] sm:block">
            <ThreePrismHero compact className="h-16 w-20" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-[#F4F7FC]">
              Financial Operations Overview
            </h1>
            <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
              Live invoice readiness, receivables exposure, and deterministic buyer telemetry
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-[#667085] dark:text-[#9DAEC3]">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span className="h-2 w-2 rounded-full bg-[#3578F6]" />
              <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
              <span className="h-2 w-2 rounded-full bg-[#F97316]" />
              <span className="h-2 w-2 rounded-full bg-[#F16A73]" />
              <span className="ml-1">Real-Time Database Sync</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="emerald" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Sync Live
          </Button>
          <Link href="/settings/mcp">
            <Button variant="violet" size="sm">
              <Cpu className="h-3.5 w-3.5" /> Claude MCP
            </Button>
          </Link>
          <Link href="/invoices/new">
            <Button variant="spectrum" size="sm">
              <FilePlus2 className="h-3.5 w-3.5" /> New Invoice
            </Button>
          </Link>
        </div>
      </div>

      {isLoading || !summary ? (
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200/50 dark:bg-[#152238]" />
      ) : (
        <div className="space-y-5">
          {/* 4 3D-Tilt KPI Panels with GSAP Animated Counters */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <TiltCard3D key={kpi.label} accent={kpi.accent} className="p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#667085] dark:text-[#9DAEC3]">
                      {kpi.label}
                    </span>
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${kpi.color}1F` }}
                    >
                      <Icon className="h-4 w-4" style={{ color: kpi.color }} />
                    </div>
                  </div>
                  <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#101828] dark:text-[#F4F7FC]">
                    <AnimatedCounter
                      value={kpi.numValue}
                      formatter={(v) => formatCurrency(v, "INR")}
                    />
                  </p>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <span className="text-[11px] font-semibold" style={{ color: kpi.color }}>
                      {kpi.sub}
                    </span>
                    <div className="h-8 w-20">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={sparkTrend.length ? sparkTrend : [{ name: "1", v: 0 }]}>
                          <Line
                            type="monotone"
                            dataKey="v"
                            stroke={kpi.color}
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TiltCard3D>
              );
            })}
          </div>

          {/* Interactive 6-Stage Invoice Lifecycle Pipeline */}
          <div className={panelCls}>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#667085] dark:text-[#9DAEC3]">
                Invoice Lifecycle Pipeline
              </span>
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3578F6] hover:underline"
              >
                Open Full Workspace <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {PIPELINE_STAGES.map((stage) => {
                const countRow = summary.status_distribution.find((s) => s.status === stage.key);
                const valRow = summary.value_by_status.find((s) => s.status === stage.key);
                const count = countRow?.count || 0;
                const val = Number(valRow?.value || 0);
                return (
                  <button
                    key={stage.key}
                    onClick={() => router.push(`/invoices?status=${stage.key}`)}
                    className="group rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-[#24344D] dark:bg-[#101A2B]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#667085] dark:text-[#9DAEC3]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: stage.color }}
                        />
                        {stage.label}
                      </span>
                      <span className="tabular-nums text-xs font-bold text-[#101828] dark:text-white">
                        {count}
                      </span>
                    </div>
                    <p
                      className="tabular-nums mt-1.5 text-sm font-bold"
                      style={{ color: stage.color }}
                    >
                      {formatCompactInr(val)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MIDDLE ROW: Clean 65% Smooth Area Trend + 35% Segmented Donut */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className={`${panelCls} lg:col-span-8`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                    Invoice Value Trend
                  </h2>
                  <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
                    Clean monthly trajectory (INR) — calibrated for Light &amp; Dark views
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold dark:border-[#24344D] dark:bg-[#0B1220]">
                  <button
                    onClick={() => setTrendRange("all")}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendRange === "all"
                        ? "bg-[#3578F6] text-white"
                        : "text-slate-600 dark:text-[#9DAEC3]"
                    }`}
                  >
                    All Months
                  </button>
                  <button
                    onClick={() => setTrendRange("recent")}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendRange === "recent"
                        ? "bg-[#3578F6] text-white"
                        : "text-slate-600 dark:text-[#9DAEC3]"
                    }`}
                  >
                    Recent 3
                  </button>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cleanAreaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3578F6" stopOpacity={isDark ? 0.42 : 0.28} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: tickColor }}
                      tickFormatter={(v) => formatCompactInr(Number(v))}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#101A2B" : "#FFFFFF",
                        borderColor: isDark ? "#24344D" : "#E2E8F0",
                        color: isDark ? "#F4F7FC" : "#101828",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                      formatter={(v) => [formatCurrency(Number(v), "INR"), "Billed Value"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke={isDark ? "#39D6E8" : "#3578F6"}
                      strokeWidth={3}
                      animationDuration={400}
                      activeDot={{ r: 5, fill: "#10B981", stroke: "#FFFFFF", strokeWidth: 2 }}
                      fill="url(#cleanAreaFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${panelCls} flex flex-col justify-between lg:col-span-4`}>
              <div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                  Readiness Distribution
                </h2>
                <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
                  Click a slice to filter workspace
                </p>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.status_distribution}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      animationDuration={400}
                      onClick={(entry) => {
                        if (entry?.status) router.push(`/invoices?status=${entry.status}`);
                      }}
                    >
                      {summary.status_distribution.map((e) => (
                        <Cell key={e.status} fill={DONUT_COLORS[e.status] || "#3578F6"} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#101A2B" : "#FFFFFF",
                        borderColor: isDark ? "#24344D" : "#E2E8F0",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                      formatter={(val, name) => [val, formatStatusLabel(String(name))]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {summary.status_distribution.map((s) => (
                  <button
                    key={s.status}
                    onClick={() => router.push(`/invoices?status=${s.status}`)}
                    className="flex items-center gap-1.5 text-left text-[#667085] hover:text-[#101828] dark:text-[#9DAEC3] dark:hover:text-white"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: DONUT_COLORS[s.status] || "#3578F6" }}
                    />
                    <span className="truncate">
                      {formatStatusLabel(s.status)} ({s.count})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* BOTTOM ROW: Monthly Spectrum Bars + Exception Progress Bars + Priority Queue */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className={`${panelCls} lg:col-span-4`}>
              <h2 className="mb-3 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                Monthly Case Volume
              </h2>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.monthly_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: tickColor }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: tickColor }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#101A2B" : "#FFFFFF",
                        borderColor: isDark ? "#24344D" : "#E2E8F0",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {summary.monthly_trend.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={["#3578F6", "#8B5CF6", "#10B981", "#F97316", "#F16A73"][idx % 5]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${panelCls} lg:col-span-4`}>
              <h2 className="mb-3 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                Discrepancy Breakdown
              </h2>
              {!analytics?.exception_breakdown?.length ? (
                <div className="flex h-48 items-center justify-center text-xs text-slate-400">
                  Zero open exceptions
                </div>
              ) : (
                <div className="space-y-3">
                  {analytics.exception_breakdown.slice(0, 5).map((item, idx) => {
                    const colors = ["#F16A73", "#F97316", "#8B5CF6", "#3578F6", "#10B981"];
                    const col = colors[idx % colors.length];
                    const wPct = Math.round((item.count / maxExCount) * 100);
                    return (
                      <div key={item.category}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="font-medium text-[#101828] dark:text-[#F4F7FC]">
                            {item.category.replace(/_/g, " ")}
                          </span>
                          <span className="tabular-nums font-bold" style={{ color: col }}>
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1220]">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${wPct}%`, backgroundColor: col }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={`${panelCls} lg:col-span-4`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                  <AlertTriangle className="h-4 w-4 text-[#F97316]" /> Priority Queue
                </h2>
                <Link href="/exceptions" className="text-xs font-semibold text-[#3578F6] hover:underline">
                  Control Room
                </Link>
              </div>
              <div className="space-y-2">
                {summary.attention_queue.slice(0, 4).map((q) => (
                  <Link
                    key={q.id}
                    href={`/invoices/${q.id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-xs transition-all hover:border-blue-400/50 dark:border-[#24344D] dark:bg-[#101A2B]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#101828] dark:text-[#F4F7FC]">
                        {q.invoice_number}
                      </span>
                      <p className="truncate text-[11px] text-[#667085] dark:text-[#9DAEC3]">
                        {q.buyer_name} • {formatDate(q.due_date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tabular-nums font-bold text-[#101828] dark:text-white">
                        {formatCurrency(q.total_amount, q.currency)}
                      </p>
                      <StatusBadge status={q.status} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
