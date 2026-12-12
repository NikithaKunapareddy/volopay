"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, AlertTriangle, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";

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

export default function ExceptionsCenterPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("OPEN");
  const [severityFilter, setSeverityFilter] = useState("");
  const [modalItem, setModalItem] = useState<{
    item: ExceptionItem;
    mode: "resolve" | "waive";
  } | null>(null);
  const [reason, setReason] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["exceptions-center", statusFilter, severityFilter],
    queryFn: () => {
      const p = new URLSearchParams({ status_filter: statusFilter });
      if (severityFilter) p.set("severity", severityFilter);
      return apiFetch<{ items: ExceptionItem[] }>(`/api/v1/exceptions?${p.toString()}`);
    },
  });

  const actionMut = useMutation({
    mutationFn: () => {
      if (!modalItem) throw new Error("Missing exception");
      const { item, mode } = modalItem;
      return apiFetch(
        `/api/v1/invoices/${item.invoice_id}/findings/${item.id}/${mode}`,
        {
          method: "POST",
          body: JSON.stringify({ resolution_reason: reason }),
        }
      );
    },
    onSuccess: () => {
      setModalItem(null);
      setReason("");
      qc.invalidateQueries({ queryKey: ["exceptions-center"] });
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const items = data?.items || [];

  return (
    <AppShell>
      <PageHeader
        title="Exception Management Center"
        subtitle="Prioritized validation blockers ranked by severity and financial exposure."
        actions={
          <div className="flex gap-2">
            <Select
              className="w-36"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="OPEN">Open</option>
              <option value="RESOLVED">Resolved</option>
              <option value="WAIVED">Waived</option>
              <option value="ALL">All</option>
            </Select>
            <Select
              className="w-36"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="">All Severities</option>
              <option value="ERROR">Blocking Error</option>
              <option value="WARNING">Warning</option>
            </Select>
          </div>
        }
      />

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading exceptions...</Card>
      ) : items.length === 0 ? (
        <Card className="p-12 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-teal-600" />
          <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            Zero exceptions in this view
          </p>
          <p className="mt-1 text-xs text-slate-500">
            All invoice cases matching the current filter are clear.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-3">
                  {item.severity === "ERROR" ? (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/invoices/${item.invoice_id}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#315EF5] dark:text-white"
                      >
                        {item.invoice_number}
                      </Link>
                      <span className="text-xs text-slate-500">• {item.buyer_name}</span>
                      <StatusBadge status={item.severity} />
                      <StatusBadge status={item.status} />
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Priority {item.priority_score}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {item.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      <span>
                        Exposure:{" "}
                        <strong>{formatCurrency(item.invoice_amount, item.currency)}</strong>
                      </span>
                      <span>Due: {formatDate(item.due_date)}</span>
                      {item.expected_value && (
                        <span>
                          Expected: <strong>{item.expected_value}</strong>
                        </span>
                      )}
                      {item.actual_value && (
                        <span className="text-red-700 dark:text-red-400">
                          Actual: <strong>{item.actual_value}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {item.status === "OPEN" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReason("");
                          setModalItem({ item, mode: "resolve" });
                        }}
                      >
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setReason("");
                          setModalItem({ item, mode: "waive" });
                        }}
                      >
                        Waive
                      </Button>
                    </>
                  )}
                  <Link href={`/invoices/${item.invoice_id}`}>
                    <Button size="sm">
                      Investigate <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(modalItem)}
        onClose={() => setModalItem(null)}
        title={modalItem?.mode === "waive" ? "Waive Exception" : "Resolve Exception"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            actionMut.mutate();
          }}
          className="space-y-4"
        >
          <Textarea
            required
            rows={3}
            placeholder="Enter audit justification..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalItem(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={actionMut.isPending}>
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
