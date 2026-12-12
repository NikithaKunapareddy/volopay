"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ClipboardList, PackageCheck, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  TiltAccent,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { BuyerProfile, PurchaseOrder } from "@/types";

export default function PurchaseOrdersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerFilter, setBuyerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    buyer_id: "",
    po_number: "",
    po_date: "2026-12-01",
    valid_until: "2027-03-31",
    currency: "INR",
    payment_terms_days: "30",
    notes: "",
    lines: [
      {
        item_code: "",
        description: "",
        ordered_quantity: "100",
        unit_price: "500.00",
        tax_rate: "0",
      },
    ],
  });

  const { data: buyers } = useQuery({
    queryKey: ["buyers-active"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: pos, isLoading } = useQuery({
    queryKey: ["purchase-orders", search, buyerFilter, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (buyerFilter) params.set("buyer_id", buyerFilter);
      if (statusFilter) params.set("status", statusFilter);
      return apiFetch<PurchaseOrder[]>(`/api/v1/purchase-orders?${params.toString()}`);
    },
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<PurchaseOrder>("/api/v1/purchase-orders", {
        method: "POST",
        body: JSON.stringify({
          buyer_id: form.buyer_id || buyers?.[0]?.id,
          po_number: form.po_number,
          po_date: form.po_date,
          valid_until: form.valid_until || null,
          currency: form.currency,
          payment_terms_days: Number(form.payment_terms_days) || 30,
          notes: form.notes || null,
          lines: form.lines,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      setModalOpen(false);
      setErrMsg(null);
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : "Failed to create PO"),
  });

  return (
    <AppShell>
      <PageHeader
        title="Purchase Orders & Utilization"
        subtitle="Track buyer purchase orders, GRN confirmations, billed value, and remaining billable limits."
        actions={
          <Button variant="spectrum" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Register Purchase Order
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search PO number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={buyerFilter} onChange={(e) => setBuyerFilter(e.target.value)}>
            <option value="">All buyers</option>
            {buyers?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PARTIALLY_BILLED">PARTIALLY BILLED</option>
            <option value="CLOSED">CLOSED</option>
            <option value="CANCELLED">CANCELLED</option>
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading purchase orders...</Card>
      ) : !pos || pos.length === 0 ? (
        <Card className="p-10 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-white">
            No purchase orders found
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {pos.map((po, idx) => {
            const accents: TiltAccent[] = ["blue", "emerald", "violet", "orange", "red"];
            const totalQty = po.lines.reduce((s, l) => s + Number(l.ordered_quantity), 0);
            const billedQty = po.lines.reduce((s, l) => s + Number(l.billed_quantity), 0);
            const pct = totalQty > 0 ? Math.min(100, Math.round((billedQty / totalQty) * 100)) : 0;
            const billedVal = po.lines.reduce(
              (s, l) => s + Number(l.billed_quantity) * Number(l.unit_price),
              0
            );
            const remainingVal = Math.max(0, Number(po.total_amount) - billedVal);

            return (
              <TiltCard3D
                key={po.id}
                accent={accents[idx % accents.length]}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/purchase-orders/${po.id}`}
                        className="text-base font-bold text-slate-900 hover:text-[#3578F6] dark:text-white"
                      >
                        {po.po_number}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {po.buyer_name} • Issued {formatDate(po.po_date)} • Valid until{" "}
                        {formatDate(po.valid_until)}
                      </p>
                    </div>
                    <StatusBadge status={po.status} />
                  </div>

                  {/* Visual PO Consumption Bar */}
                  <div className="mt-4 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-400">
                        PO Utilization ({pct}%)
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {billedQty} / {totalQty} units billed
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="animate-spectrum h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#3578F6] to-[#10B981] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <p className="text-slate-500">PO Value</p>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(po.total_amount, po.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Billed</p>
                        <p className="font-semibold text-[#8B5CF6] dark:text-violet-400">
                          {formatCurrency(billedVal, po.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Remaining</p>
                        <p className="font-semibold text-[#10B981] dark:text-emerald-400">
                          {formatCurrency(remainingVal, po.currency)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <PackageCheck className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{po.goods_receipts.length} GRN(s) recorded</span>
                  </div>
                  <Link href={`/purchase-orders/${po.id}`}>
                    <Button variant="violet" size="sm">
                      Inspect Lines <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Purchase Order"
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          {errMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errMsg}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Buyer *</label>
              <Select
                required
                value={form.buyer_id || buyers?.[0]?.id || ""}
                onChange={(e) => setForm({ ...form, buyer_id: e.target.value })}
              >
                {buyers?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">PO Number *</label>
              <Input
                required
                placeholder="e.g. PO-105"
                value={form.po_number}
                onChange={(e) => setForm({ ...form, po_number: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">PO Date *</label>
              <Input
                type="date"
                required
                value={form.po_date}
                onChange={(e) => setForm({ ...form, po_date: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Valid Until</label>
              <Input
                type="date"
                value={form.valid_until}
                onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      { item_code: "", description: "", ordered_quantity: "1", unit_price: "0.00", tax_rate: "0" },
                    ],
                  })
                }
                className="text-xs font-semibold text-[#315EF5] hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.lines.map((line, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800 sm:grid-cols-12">
                <div className="sm:col-span-2">
                  <Input
                    placeholder="SKU"
                    value={line.item_code}
                    onChange={(e) => {
                      const next = [...form.lines];
                      next[idx].item_code = e.target.value;
                      setForm({ ...form, lines: next });
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Input
                    required
                    placeholder="Description"
                    value={line.description}
                    onChange={(e) => {
                      const next = [...form.lines];
                      next[idx].description = e.target.value;
                      setForm({ ...form, lines: next });
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    required
                    placeholder="Qty"
                    value={line.ordered_quantity}
                    onChange={(e) => {
                      const next = [...form.lines];
                      next[idx].ordered_quantity = e.target.value;
                      setForm({ ...form, lines: next });
                    }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    required
                    placeholder="Unit Price"
                    value={line.unit_price}
                    onChange={(e) => {
                      const next = [...form.lines];
                      next[idx].unit_price = e.target.value;
                      setForm({ ...form, lines: next });
                    }}
                  />
                </div>
                <div className="flex items-center justify-end sm:col-span-1">
                  {form.lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, lines: form.lines.filter((_, i) => i !== idx) })}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              Create Purchase Order
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
