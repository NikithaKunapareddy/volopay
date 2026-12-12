"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileWarning,
  IndianRupee,
  Send,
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
import { ActivityEvent, DashboardSummary } from "@/types";

const STATUS_CHART_COLORS: Record<string, string> = {
  BLOCKED: "#DC2626",
  NEEDS_REVIEW: "#D97706",
  READY_FOR_SUBMISSION: "#0D9488",
  SUBMITTED: "#2563EB",
  ACKNOWLEDGED: "#1D4ED8",
  PAID: "#059669",
  DRAFT: "#64748B",
  DISPUTED: "#E11D48",
};

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
  });

  const { data: activity } = useQuery({
    queryKey: ["dashboard-activity"],
    queryFn: () => apiFetch<ActivityEvent[]>("/api/v1/dashboard/recent-activity?limit=10"),
  });

  return (
    <AppShell>
      <PageHeader
        title="Invoice Readiness Overview"
        subtitle="Live invoice readiness, discrepancies, and submission tracking across buyers."
        actions={
          <>
            <Link href="/settings/mcp">
              <Button variant="outline">Connect Claude / MCP</Button>
            </Link>
            <Link href="/invoices/new">
              <Button>
                <FilePlus2 className="h-4 w-4" />
                Create Invoice Case
              </Button>
            </Link>
          </>
        }
      />

      {loadingSummary || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="h-28 animate-pulse bg-slate-100" >
              <div />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Invoice Cases
                </span>
                <Clock className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{summary.total_invoices}</p>
              <p className="mt-1 text-xs text-slate-500">All tracked supplier invoices</p>
            </Card>

            <Card className="border-red-200/80 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-red-700">
                  Blocked Invoices
                </span>
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-700">{summary.blocked_invoices}</p>
              <p className="mt-1 text-xs text-slate-500">Blocking errors must be fixed</p>
            </Card>

            <Card className="border-teal-200/80 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Ready for Submission
                </span>
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-teal-700">
                {summary.ready_for_submission_invoices}
              </p>
              <p className="mt-1 text-xs text-slate-500">Passed all buyer checks</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                  Submitted Invoices
                </span>
                <Send className="h-4 w-4 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{summary.submitted_invoices}</p>
              <p className="mt-1 text-xs text-slate-500">Submitted or acknowledged</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Outstanding Invoice Value
                </span>
                <IndianRupee className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatCurrency(summary.outstanding_value, "INR")}
              </p>
              <p className="mt-1 text-xs text-slate-500">Unpaid invoice total</p>
            </Card>

            <Card className="border-amber-200/80 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Requiring Attention
                </span>
                <FileWarning className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-700">
                {summary.attention_required_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">Draft, blocked, review, or disputed</p>
            </Card>
          </div>

          {/* Charts */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Invoice Status Distribution</h2>
              <p className="mb-4 text-xs text-slate-500">Count of cases by readiness state</p>
              <div className="h-56">
                {summary.status_distribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No invoice records yet
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.status_distribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="status"
                        tick={{ fontSize: 10, fill: "#475569" }}
                        tickFormatter={(v) => formatStatusLabel(String(v)).slice(0, 10)}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {summary.status_distribution.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_CHART_COLORS[entry.status] || "#3B82F6"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Invoice Value by Status</h2>
              <p className="mb-4 text-xs text-slate-500">Total value grouped by status (INR)</p>
              <div className="h-56">
                {summary.value_by_status.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No invoice value data
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.value_by_status}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="status"
                        tick={{ fontSize: 10, fill: "#475569" }}
                        tickFormatter={(v) => formatStatusLabel(String(v)).slice(0, 10)}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                      <Tooltip formatter={(val) => formatCurrency(Number(val), "INR")} />
                      <Bar dataKey="value" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Monthly Invoice Trend</h2>
              <p className="mb-4 text-xs text-slate-500">Monthly case volume</p>
              <div className="h-56">
                {summary.monthly_trend.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No monthly trend data
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.monthly_trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#475569" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0D9488" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </div>

          {/* Attention Queue + Recent Activity */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Attention Queue</h2>
                  <p className="text-xs text-slate-500">
                    Invoices blocked or awaiting validation review
                  </p>
                </div>
                <Link
                  href="/invoices"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                >
                  View all invoices <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {summary.attention_queue.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-slate-500">
                    No invoices currently require attention.
                  </div>
                ) : (
                  summary.attention_queue.map((item) => (
                    <Link
                      key={item.id}
                      href={`/invoices/${item.id}`}
                      className="flex items-center justify-between px-5 py-3.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-slate-900">{item.invoice_number}</span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.buyer_name} {item.po_number ? `• PO ${item.po_number}` : ""} • Due{" "}
                          {formatDate(item.due_date)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900">
                          {formatCurrency(item.total_amount, item.currency)}
                        </p>
                        <p className="text-[11px] text-blue-600">Inspect &rarr;</p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
                  <p className="text-xs text-slate-500">Workspace & Claude MCP actions</p>
                </div>
                <Link href="/activity" className="text-xs font-medium text-blue-600 hover:underline">
                  All logs
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {!activity || activity.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-slate-500">
                    No recent activity recorded.
                  </div>
                ) : (
                  activity.map((ev) => (
                    <div key={ev.id} className="px-5 py-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {ev.actor_label || "System"}
                        </span>
                        <span>{formatDateTime(ev.created_at)}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">{ev.description}</p>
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
