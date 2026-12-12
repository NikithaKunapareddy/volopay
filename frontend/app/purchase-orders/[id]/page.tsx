"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, PackageCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
  TiltAccent,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { PurchaseOrder } from "@/types";

export default function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [grnModal, setGrnModal] = useState(false);
  const [grnNumber, setGrnNumber] = useState("");
  const [receivedDate, setReceivedDate] = useState("2026-12-12");
  const [grnQtys, setGrnQtys] = useState<Record<string, string>>({});

  const { data: po, isLoading } = useQuery({
    queryKey: ["po", id],
    queryFn: () => apiFetch<PurchaseOrder>(`/api/v1/purchase-orders/${id}`),
  });

  const cancelMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/purchase-orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["po", id] }),
  });

  const grnMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/purchase-orders/${id}/goods-receipts`, {
        method: "POST",
        body: JSON.stringify({
          grn_number: grnNumber,
          received_date: receivedDate,
          lines: (po?.lines || []).map((l) => ({
            purchase_order_line_id: l.id,
            received_quantity: grnQtys[l.id] || l.ordered_quantity,
            accepted_quantity: grnQtys[l.id] || l.ordered_quantity,
            rejected_quantity: "0",
          })),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["po", id] });
      setGrnModal(false);
      setGrnNumber("");
    },
  });

  if (isLoading || !po) {
    return (
      <AppShell>
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200/50 dark:bg-[#152238]" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          href="/purchase-orders"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-[#9DAEC3] dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Purchase Orders
        </Link>
      </div>

      <PageHeader
        title={`Purchase Order ${po.po_number}`}
        subtitle={`Buyer: ${po.buyer_name} • Issued ${formatDate(po.po_date)} • Valid until ${formatDate(po.valid_until)}`}
        actions={
          <>
            <StatusBadge status={po.status} />
            <Button variant="emerald" size="sm" onClick={() => setGrnModal(true)}>
              <PackageCheck className="h-4 w-4" />
              Record GRN
            </Button>
            {po.status !== "CANCELLED" && (
              <Button variant="danger" size="sm" onClick={() => cancelMut.mutate()}>
                Mark Cancelled
              </Button>
            )}
          </>
        }
      />

      {/* Visual PO Line Utilization Cards (Zero Plain Tables) */}
      <div className="mb-6 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9DAEC3]">
          Line Item Consumption &amp; Remaining Quantities ({po.lines.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {po.lines.map((line, idx) => {
            const ord = Number(line.ordered_quantity);
            const billed = Number(line.billed_quantity);
            const pct = ord > 0 ? Math.min(100, Math.round((billed / ord) * 100)) : 0;
            const accents: TiltAccent[] = ["blue", "emerald", "violet", "orange"];
            return (
              <TiltCard3D
                key={line.id}
                accent={accents[idx % accents.length]}
                className="p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-600 dark:text-violet-300">
                      {line.item_code || "SKU-ITEM"}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-[#101828] dark:text-white">
                      {line.description}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Line Total</p>
                    <p className="tabular-nums text-base font-bold text-[#101828] dark:text-white">
                      {formatCurrency(line.line_total, po.currency)}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#9DAEC3]">
                    <span>Billed Utilization ({pct}%)</span>
                    <span className="font-mono font-semibold text-[#10B981]">
                      Remaining: {Number(line.remaining_quantity)} units
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1220]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#3578F6] to-[#10B981]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px]">
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-[#101A2B]">
                    <p className="text-slate-400">Ordered</p>
                    <p className="tabular-nums font-bold">{ord}</p>
                  </div>
                  <div className="rounded-lg bg-blue-500/10 p-2">
                    <p className="text-blue-400">Billed</p>
                    <p className="tabular-nums font-bold text-[#3578F6]">{billed}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-500/10 p-2">
                    <p className="text-emerald-400">GRN Accepted</p>
                    <p className="tabular-nums font-bold text-[#10B981]">
                      {line.accepted_grn_quantity !== null ? Number(line.accepted_grn_quantity) : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-orange-500/10 p-2">
                    <p className="text-orange-400">Unit Rate</p>
                    <p className="tabular-nums font-bold text-[#F97316]">
                      {formatCurrency(line.unit_price, po.currency)}
                    </p>
                  </div>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-[#24344D]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Recorded Goods Receipts (GRN)
          </h2>
        </div>
        {po.goods_receipts.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#9DAEC3]">
            No Goods Receipt Notes recorded yet for this PO.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#24344D]">
            {po.goods_receipts.map((grn) => (
              <div key={grn.id} className="flex items-center justify-between px-5 py-3.5">
                <div>
                  <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                    {grn.grn_number}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#9DAEC3]">
                    Received {formatDate(grn.received_date)} • {grn.notes || "Accepted"}
                  </p>
                </div>
                <StatusBadge status={grn.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={grnModal} onClose={() => setGrnModal(false)} title="Record Goods Receipt (GRN)">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            grnMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                GRN Number *
              </label>
              <Input
                required
                placeholder="e.g. GRN-102"
                value={grnNumber}
                onChange={(e) => setGrnNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Received Date *
              </label>
              <Input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Accepted Quantities
            </p>
            {po.lines.map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 dark:border-[#24344D]"
              >
                <div className="text-xs">
                  <p className="font-medium text-slate-800 dark:text-white">{line.description}</p>
                  <p className="text-slate-500">Ordered: {Number(line.ordered_quantity)}</p>
                </div>
                <Input
                  className="w-28 text-right"
                  value={grnQtys[line.id] ?? line.ordered_quantity}
                  onChange={(e) => setGrnQtys({ ...grnQtys, [line.id]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGrnModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="emerald" disabled={grnMut.isPending}>
              {grnMut.isPending ? "Recording..." : "Save GRN"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
