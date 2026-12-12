"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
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
import { Button, StatusBadge, TiltCard3D, TiltAccent } from "@/components/ui/primitives";
import { ThreePrismHero } from "@/components/ui/ThreePrismHero";
import { FinancialCanvasWave } from "@/components/ui/FinancialCanvasWave";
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
  READY_FOR_SUBMISSION: "#24C7A4",
  SUBMITTED: "#3578F6",
  ACKNOWLEDGED: "#39D6E8",
  PAID: "#19B88A",
  BLOCKED: "#F16A73",
  NEEDS_REVIEW: "#F3B44B",
  DRAFT: "#64748B",
  DISPUTED: "#E11D48",
};

export default function FinFlowDashboardPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const panelCls =
    "rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-[#24344D] dark:bg-[#152238]";
  const gridColor = isDark ? "#20314D" : "#E5E7EB";
  const tickColor = isDark ? "#9DAEC3" : "#667085";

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

  const sparkTrend = (summary?.monthly_trend || []).map((m) => ({ name: m.month, v: m.value }));

  const kpis: {
    label: string;
    value: string;
    sub: string;
    color: string;
    accent: TiltAccent;
    icon: typeof IndianRupee;
  }[] = [
    {
      label: "Total Invoice Value",
      value: formatCurrency(totalValue, "INR"),
      sub: `${summary?.total_invoices || 0} active cases`,
      color: "#3578F6",
      accent: "blue",
      icon: IndianRupee,
    },
    {
      label: "Outstanding Receivables",
      value: formatCurrency(summary?.outstanding_value || 0, "INR"),
      sub: `${analytics?.overdue_count || 0} overdue invoices`,
      color: "#8B5CF6",
      accent: "violet",
      icon: Clock,
    },
    {
      label: "Blocked Exposure",
      value: formatCurrency(blockedVal, "INR"),
      sub: `${summary?.blocked_invoices || 0} blocked cases`,
      color: "#F16A73",
      accent: "red",
      icon: ShieldAlert,
    },
    {
      label: "Ready for Submission",
      value: formatCurrency(readyVal, "INR"),
      sub: `${summary?.ready_for_submission_invoices || 0} certified ready`,
      color: "#10B981",
      accent: "emerald",
      icon: CheckCircle2,
    },
  ];

  return (
    <AppShell>
      {/* Header with 3D Telemetry Stage */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-[#24344D] dark:bg-[#101A2B]/90">
        <div className="flex items-center gap-4">
          <div className="hidden h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200/70 bg-slate-950/90 dark:border-[#24344D] sm:block">
            <ThreePrismHero compact className="h-20 w-24" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-[#F4F7FC]">
              Overview
            </h1>
            <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
              Live invoice readiness, receivables exposure, and buyer compliance telemetry
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-[#667085] dark:text-[#9DAEC3]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#3578F6]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#F16A73]" />
              <span className="ml-1">Multi-Buyer Deterministic Telemetry Active</span>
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

      {/* Real-time HTML5 2D Canvas Signal Wave */}
      <div className="mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-1.5 shadow-sm dark:border-[#24344D] dark:bg-[#101A2B]">
        <FinancialCanvasWave className="h-12 w-full" />
      </div>

      {isLoading || !summary ? (
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200/40 dark:bg-[#152238]" />
      ) : (
        <div className="space-y-5">
          {/* TOP ROW: 4 3D-Tilt KPI Sparkline Panels (FinFlow Reference) */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <TiltCard3D key={kpi.label} accent={kpi.accent} className="p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#667085] dark:text-[#9DAEC3]">
                      {kpi.label}
                    </span>
                    <Icon className="h-4 w-4" style={{ color: kpi.color }} />
                  </div>
                  <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#101828] dark:text-[#F4F7FC]">
                    {kpi.value}
                  </p>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <span className="text-[11px] font-medium" style={{ color: kpi.color }}>
                      {kpi.sub}
                    </span>
                    <div className="h-9 w-24">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={sparkTrend.length ? sparkTrend : [{ name: "1", v: 0 }]}>
                          <Line
                            type="monotone"
                            dataKey="v"
                            stroke={kpi.color}
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TiltCard3D>
              );
            })}
          </div>

          {/* MIDDLE ROW: 65% Smooth Trend Chart + 35% Thick Segmented Donut */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className={`${panelCls} lg:col-span-8`}>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                    Invoice Value &amp; Volume Trend
                  </h2>
                  <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
                    Monthly billed value trajectory (INR)
                  </p>
                </div>
                <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-[#24344D] dark:text-[#9DAEC3]">
                  Live DB Series
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.monthly_trend}>
                    <defs>
                      <linearGradient id="finFlowGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3578F6" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#39D6E8" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: tickColor }} />
                    <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#101A2B" : "#FFFFFF",
                        borderColor: isDark ? "#24344D" : "#E5E7EB",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                      formatter={(v) => formatCurrency(Number(v), "INR")}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#39D6E8"
                      strokeWidth={2.5}
                      fill="url(#finFlowGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${panelCls} flex flex-col justify-between lg:col-span-4`}>
              <div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                  Status Distribution
                </h2>
                <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
                  Click a slice to open filtered invoices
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
                      onClick={(entry) => {
                        if (entry?.status) router.push(`/invoices?status=${entry.status}`);
                      }}
                    >
                      {summary.status_distribution.map((e) => (
                        <Cell key={e.status} fill={DONUT_COLORS[e.status] || "#3578F6"} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val, name) => [val, formatStatusLabel(String(name))]} />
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

          {/* BOTTOM ROW: Monthly Volume Bars + Exception Breakdown + Priority Queue */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className={`${panelCls} lg:col-span-4`}>
              <h2 className="mb-3 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                Monthly Case Volume
              </h2>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.monthly_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: tickColor }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: tickColor }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3578F6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${panelCls} lg:col-span-4`}>
              <h2 className="mb-3 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                Discrepancy Categories
              </h2>
              <div className="h-52">
                {!analytics?.exception_breakdown?.length ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Zero open exceptions
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.exception_breakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: tickColor }} />
                      <YAxis
                        type="category"
                        dataKey="category"
                        width={110}
                        tick={{ fontSize: 10, fill: tickColor }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#F16A73" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className={`${panelCls} lg:col-span-4`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#101828] dark:text-[#F4F7FC]">
                  <AlertTriangle className="h-4 w-4 text-[#F3B44B]" /> Priority Queue
                </h2>
                <Link href="/exceptions" className="text-xs font-semibold text-[#3578F6] hover:underline">
                  Control Room
                </Link>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#24344D]">
                {summary.attention_queue.slice(0, 5).map((q) => (
                  <Link
                    key={q.id}
                    href={`/invoices/${q.id}`}
                    className="flex items-center justify-between py-2.5 text-xs hover:opacity-80"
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
                      <p className="tabular-nums font-bold">{formatCurrency(q.total_amount, q.currency)}</p>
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
