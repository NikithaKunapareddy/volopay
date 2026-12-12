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
        <Card className="p-8 text-center text-sm text-slate-500">Loading purchase order...</Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          href="/purchase-orders"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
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
            <Button variant="outline" onClick={() => setGrnModal(true)}>
              <PackageCheck className="h-4 w-4" />
              Record GRN
            </Button>
            {po.status !== "CANCELLED" && (
              <Button variant="danger" onClick={() => cancelMut.mutate()}>
                Mark Cancelled
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-6 overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Ordered Line Items &amp; Remaining Quantities</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Ordered Qty</th>
                <th className="px-4 py-3 text-right">Billed Qty</th>
                <th className="px-4 py-3 text-right">Remaining Qty</th>
                <th className="px-4 py-3 text-right">GRN Accepted</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {po.lines.map((line) => (
                <tr key={line.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{line.item_code || "—"}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{line.description}</td>
                  <td className="px-4 py-3 text-right">{Number(line.ordered_quantity)}</td>
                  <td className="px-4 py-3 text-right">{Number(line.billed_quantity)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-700">
                    {Number(line.remaining_quantity)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {line.accepted_grn_quantity !== null ? Number(line.accepted_grn_quantity) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">{formatCurrency(line.unit_price, po.currency)}</td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatCurrency(line.line_total, po.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Recorded Goods Receipts (GRN)</h2>
        </div>
        {po.goods_receipts.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No Goods Receipt Notes recorded yet for this PO.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {po.goods_receipts.map((grn) => (
              <div key={grn.id} className="flex items-center justify-between px-5 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{grn.grn_number}</p>
                  <p className="text-xs text-slate-500">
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
              <label className="mb-1 block text-xs font-medium text-slate-700">GRN Number *</label>
              <Input
                required
                placeholder="e.g. GRN-102"
                value={grnNumber}
                onChange={(e) => setGrnNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Received Date *</label>
              <Input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">Accepted Quantities</p>
            {po.lines.map((line) => (
              <div key={line.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
                <div className="text-xs">
                  <p className="font-medium text-slate-800">{line.description}</p>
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
            <Button type="submit" disabled={grnMut.isPending}>
              {grnMut.isPending ? "Recording..." : "Save GRN"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
