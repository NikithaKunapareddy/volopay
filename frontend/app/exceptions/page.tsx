"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Modal,
  StatusBadge,
  Textarea,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";

interface ExceptionItem {
  id: string;
  invoice_id: string;
  invoice_number: string;
  buyer_name: string;
  currency: string;
  invoice_amount: string;
  due_date: string | null;
  finding_code: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  expected_value: string | null;
  actual_value: string | null;
  status: string;
  priority_score: number;
  created_at: string;
}

type RailFilter = "ALL_OPEN" | "CRITICAL" | "WARNING" | "HIGH_VALUE" | "RESOLVED" | "WAIVED";
type SortMode = "priority" | "exposure" | "age";

function daysAgo(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

function getSuggestedFix(code: string): string {
  if (code.includes("PRICE")) return "Edit invoice unit price to match PO or obtain buyer price waiver.";
  if (code.includes("DELIVERY_PROOF") || code.includes("DOC"))
    return "Upload the mandatory supporting document in the Invoice Workspace.";
  if (code.includes("QUANTITY") || code.includes("GRN"))
    return "Adjust billed quantity to remaining PO/GRN accepted quantity.";
  if (code.includes("PURCHASE_ORDER") || code.includes("MISSING_PO"))
    return "Link a valid active Purchase Order to the invoice case.";
  if (code.includes("GSTIN")) return "Enter a valid 15-character supplier GSTIN.";
  return "Review the expected vs actual discrepancy and update the invoice or record an authorised waiver.";
}

export default function ExceptionsControlRoomPage() {
  const qc = useQueryClient();
  const [rail, setRail] = useState<RailFilter>("ALL_OPEN");
  const [sortMode, setSortMode] = useState<SortMode>("priority");
  const [selectedId, setSelectedId] = useState<string>("");
  const [modalMode, setModalMode] = useState<"resolve" | "waive" | null>(null);
  const [reason, setReason] = useState("");
  const [actionErr, setActionErr] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["exceptions-all"],
    queryFn: () => apiFetch<{ items: ExceptionItem[] }>("/api/v1/exceptions?status_filter=ALL"),
  });

  const allItems = useMemo(() => data?.items || [], [data]);

  const counts = useMemo(() => {
    const open = allItems.filter((i) => i.status === "OPEN");
    return {
      ALL_OPEN: open.length,
      CRITICAL: open.filter((i) => i.severity === "ERROR").length,
      WARNING: open.filter((i) => i.severity === "WARNING").length,
      HIGH_VALUE: open.filter((i) => Number(i.invoice_amount) >= 25000).length,
      RESOLVED: allItems.filter((i) => i.status === "RESOLVED").length,
      WAIVED: allItems.filter((i) => i.status === "WAIVED").length,
    };
  }, [allItems]);

  const filteredItems = useMemo(() => {
    let list = allItems;
    if (rail === "ALL_OPEN") list = list.filter((i) => i.status === "OPEN");
    else if (rail === "CRITICAL") list = list.filter((i) => i.status === "OPEN" && i.severity === "ERROR");
    else if (rail === "WARNING") list = list.filter((i) => i.status === "OPEN" && i.severity === "WARNING");
    else if (rail === "HIGH_VALUE")
      list = list.filter((i) => i.status === "OPEN" && Number(i.invoice_amount) >= 25000);
    else if (rail === "RESOLVED") list = list.filter((i) => i.status === "RESOLVED");
    else if (rail === "WAIVED") list = list.filter((i) => i.status === "WAIVED");

    return [...list].sort((a, b) => {
      if (sortMode === "exposure") return Number(b.invoice_amount) - Number(a.invoice_amount);
      if (sortMode === "age") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return b.priority_score - a.priority_score;
    });
  }, [allItems, rail, sortMode]);

  useEffect(() => {
    if (filteredItems.length > 0 && (!selectedId || !filteredItems.some((x) => x.id === selectedId))) {
      setSelectedId(filteredItems[0].id);
    } else if (filteredItems.length === 0) {
      setSelectedId("");
    }
  }, [filteredItems, selectedId]);

  const selected = filteredItems.find((x) => x.id === selectedId) || null;

  const criticalExposure = useMemo(() => {
    const seen = new Set<string>();
    let sum = 0;
    for (const item of allItems) {
      if (item.status === "OPEN" && item.severity === "ERROR" && !seen.has(item.invoice_id)) {
        seen.add(item.invoice_id);
        sum += Number(item.invoice_amount);
      }
    }
    return sum;
  }, [allItems]);

  const actionMut = useMutation({
    mutationFn: () => {
      if (!selected || !modalMode) throw new Error("Missing exception");
      return apiFetch(`/api/v1/invoices/${selected.invoice_id}/findings/${selected.id}/${modalMode}`, {
        method: "POST",
        body: JSON.stringify({ resolution_reason: reason }),
      });
    },
    onSuccess: () => {
      setModalMode(null);
      setReason("");
      setActionErr(null);
      qc.invalidateQueries({ queryKey: ["exceptions-all"] });
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setActionErr(err instanceof Error ? err.message : "Action failed"),
  });

  return (
    <AppShell>
      {/* Compact Operational Telemetry Strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
            Exception Investigation Control Room
          </h1>
          <p className="text-xs text-[#667085] dark:text-slate-400">
            Three-panel triage workspace: navigate queues, inspect variance, and resolve blockers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-slate-500">Open Exceptions</span>
            <p className="tabular-nums text-base font-bold text-[#101828] dark:text-white">
              {counts.ALL_OPEN}
            </p>
          </div>
          <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <span className="text-slate-500">Critical Exposure</span>
            <p className="tabular-nums text-base font-bold text-[#E45B68]">
              {formatCurrency(criticalExposure, "INR")}
            </p>
          </div>
          <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <span className="text-slate-500">High-Value (&ge;₹25k)</span>
            <p className="tabular-nums text-base font-bold text-[#EAA43B]">
              {counts.HIGH_VALUE}
            </p>
          </div>
        </div>
      </div>

      {/* THREE-PANEL CONTROL ROOM */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT PANEL: Exception Navigation Rail */}
        <div className="space-y-1 lg:col-span-2">
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Triage Queues
          </p>
          {(
            [
              ["ALL_OPEN", "All Open"],
              ["CRITICAL", "Critical"],
              ["WARNING", "Warnings"],
              ["HIGH_VALUE", "High Exposure"],
              ["RESOLVED", "Resolved"],
              ["WAIVED", "Waived"],
            ] as [RailFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setRail(key)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                rail === key
                  ? "bg-[#101629] text-white dark:bg-[#3568F5]"
                  : "text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  rail === key
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {counts[key]}
              </span>
            </button>
          ))}
        </div>

        {/* CENTER PANEL: Dense Interactive Exception Queue */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Queue ({filteredItems.length})
            </span>
            <div className="flex gap-1 text-[11px]">
              {(
                [
                  ["priority", "Priority"],
                  ["exposure", "Exposure"],
                  ["age", "Ageing"],
                ] as [SortMode, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setSortMode(k)}
                  className={`rounded-md px-2 py-1 font-medium ${
                    sortMode === k
                      ? "bg-slate-900 text-white dark:bg-[#3568F5]"
                      : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading exceptions...</div>
            ) : filteredItems.length === 0 ? (
              <div className="p-10 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#0DAA91]" />
                <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No exceptions in this queue
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = item.id === selectedId;
                const sevBorder =
                  item.severity === "ERROR"
                    ? "border-l-[#E45B68]"
                    : "border-l-[#EAA43B]";
                return (
                  <button
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex w-full items-start justify-between gap-3 border-l-4 px-4 py-3 text-left transition-colors ${sevBorder} ${
                      isSelected
                        ? "bg-blue-50/70 dark:bg-blue-950/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#101828] dark:text-white">
                          {item.invoice_number}
                        </span>
                        <span className="truncate text-[11px] text-slate-500">
                          {item.buyer_name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {item.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500">
                        <span>{item.category.replace(/_/g, " ")}</span>
                        <span>•</span>
                        <span>{daysAgo(item.created_at)}d old</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-xs font-bold text-[#101828] dark:text-white">
                        {formatCurrency(item.invoice_amount, item.currency)}
                      </p>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.severity === "ERROR" ? "Critical" : "Review"}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Persistent Investigation Workspace */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          {!selected ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
              <ShieldAlert className="h-9 w-9 text-slate-300" />
              <p className="mt-2 text-xs text-slate-500">
                Select an exception row to inspect expected vs actual values and take action.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#3568F5]">
                      {selected.invoice_number}
                    </span>
                    <StatusBadge status={selected.severity} />
                    <StatusBadge status={selected.status} />
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#101828] dark:text-white">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Buyer: {selected.buyer_name} • Due {formatDate(selected.due_date)}
                  </p>
                </div>
                <Link href={`/invoices/${selected.invoice_id}`}>
                  <Button variant="spectrum" size="sm">
                    Open Case <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>

              {/* Expected vs Actual Comparison Visualizer */}
              <TiltCard3D accent={selected.severity === "ERROR" ? "red" : "orange"} className="bg-[#F5F7FB] p-4 dark:bg-slate-950">
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Variance &amp; Evidence Comparison
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-emerald-200/70 bg-white p-3 dark:border-emerald-900/50 dark:bg-slate-900">
                    <p className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                      Expected / Rule
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#101828] dark:text-white">
                      {selected.expected_value || "Buyer requirement"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-200/70 bg-white p-3 dark:border-rose-900/50 dark:bg-slate-900">
                    <p className="text-[10px] font-semibold uppercase text-rose-700 dark:text-rose-400">
                      Actual on Invoice
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#E45B68]">
                      {selected.actual_value || "Missing / Mismatch"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {selected.description}
                </p>
              </TiltCard3D>

              {/* Explainable Priority & Exposure */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-4 py-3 text-xs dark:border-slate-800">
                <div>
                  <span className="text-slate-500">Exposure at Risk</span>
                  <p className="tabular-nums font-bold text-[#101828] dark:text-white">
                    {formatCurrency(selected.invoice_amount, selected.currency)}
                  </p>
                </div>
                <div
                  title="Priority combines blocking severity (+100 for ERROR, +40 for WARNING) with invoice financial exposure."
                  className="cursor-help text-right"
                >
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    Explainable Urgency <Info className="h-3 w-3" />
                  </span>
                  <p className="font-semibold text-[#5548E8] dark:text-indigo-400">
                    {selected.severity === "ERROR" ? "Blocking (+100)" : "Review (+40)"} •{" "}
                    {formatCurrency(selected.invoice_amount, selected.currency)}
                  </p>
                </div>
              </div>

              {/* Recommended Corrective Action */}
              <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3.5 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <div className="flex items-center gap-1.5 font-semibold text-indigo-900 dark:text-indigo-300">
                  <Wrench className="h-3.5 w-3.5" /> Recommended Action
                </div>
                <p className="mt-1 text-indigo-800 dark:text-indigo-200">
                  {getSuggestedFix(selected.finding_code)}
                </p>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" /> Detected {formatDateTime(selected.created_at)}
                </span>
                {selected.status === "OPEN" && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="emerald"
                      onClick={() => {
                        setReason("");
                        setActionErr(null);
                        setModalMode("resolve");
                      }}
                    >
                      Resolve Issue
                    </Button>
                    <Button
                      size="sm"
                      variant="amber"
                      onClick={() => {
                        setReason("");
                        setActionErr(null);
                        setModalMode("waive");
                      }}
                    >
                      Waive
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode === "waive" ? "Authorise Finding Waiver" : "Resolve Exception"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            actionMut.mutate();
          }}
          className="space-y-4"
        >
          {actionErr && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {actionErr}
            </div>
          )}
          <Textarea
            required
            rows={3}
            placeholder="Record mandatory audit justification..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalMode(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={actionMut.isPending}>
              Confirm &amp; Log
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
