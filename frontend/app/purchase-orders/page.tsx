"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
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
        title="Purchase Orders"
        subtitle="Manage buyer purchase orders, line-item prices, and remaining billable quantities."
        actions={
          <Button onClick={() => setModalOpen(true)}>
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

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">PO Date</th>
                <th className="px-4 py-3">Valid Until</th>
                <th className="px-4 py-3">Lines</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading purchase orders...
                  </td>
                </tr>
              ) : !pos || pos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No purchase orders found.
                  </td>
                </tr>
              ) : (
                pos.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link href={`/purchase-orders/${po.id}`} className="hover:text-blue-600">
                        {po.po_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{po.buyer_name}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(po.po_date)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(po.valid_until)}</td>
                    <td className="px-4 py-3 text-slate-600">{po.lines.length}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatCurrency(po.total_amount, po.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={po.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/purchase-orders/${po.id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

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
              <label className="mb-1 block text-xs font-medium text-slate-700">Buyer *</label>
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
              <label className="mb-1 block text-xs font-medium text-slate-700">PO Number *</label>
              <Input
                required
                placeholder="e.g. PO-105"
                value={form.po_number}
                onChange={(e) => setForm({ ...form, po_number: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">PO Date *</label>
              <Input
                type="date"
                required
                value={form.po_date}
                onChange={(e) => setForm({ ...form, po_date: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Valid Until</label>
              <Input
                type="date"
                value={form.valid_until}
                onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      {
                        item_code: "",
                        description: "",
                        ordered_quantity: "1",
                        unit_price: "0.00",
                        tax_rate: "0",
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.lines.map((line, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12">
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
                      onClick={() =>
                        setForm({ ...form, lines: form.lines.filter((_, i) => i !== idx) })
                      }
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
              {createMut.isPending ? "Creating..." : "Create Purchase Order"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
