"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Building2, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { BuyerProfile } from "@/types";

export default function BuyersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    legal_name: "",
    gstin: "",
    address: "",
    contact_name: "",
    contact_email: "",
    payment_terms_days: "30",
    default_currency: "INR",
    notes: "",
    requires_po: true,
    requires_grn: false,
    requires_delivery_proof: false,
    requires_quality_certificate: false,
    requires_signed_invoice: false,
    requires_gstin: false,
    price_tolerance_percent: "1.00",
    quantity_tolerance_percent: "0.00",
  });

  const { data: buyers, isLoading } = useQuery({
    queryKey: ["buyers", search, showInactive],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (showInactive) params.set("include_inactive", "true");
      return apiFetch<BuyerProfile[]>(`/api/v1/buyers?${params.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<BuyerProfile>("/api/v1/buyers", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          legal_name: form.legal_name || null,
          gstin: form.gstin || null,
          address: form.address || null,
          contact_name: form.contact_name || null,
          contact_email: form.contact_email || null,
          payment_terms_days: Number(form.payment_terms_days) || 30,
          default_currency: form.default_currency || "INR",
          notes: form.notes || null,
          requirements: {
            requires_po: form.requires_po,
            requires_grn: form.requires_grn,
            requires_delivery_proof: form.requires_delivery_proof,
            requires_quality_certificate: form.requires_quality_certificate,
            requires_signed_invoice: form.requires_signed_invoice,
            requires_gstin: form.requires_gstin,
            price_tolerance_percent: form.price_tolerance_percent || "0",
            quantity_tolerance_percent: form.quantity_tolerance_percent || "0",
            accepted_currency: form.default_currency || "INR",
          },
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["buyers"] });
      setModalOpen(false);
      setErrMsg(null);
      setForm({
        name: "",
        legal_name: "",
        gstin: "",
        address: "",
        contact_name: "",
        contact_email: "",
        payment_terms_days: "30",
        default_currency: "INR",
        notes: "",
        requires_po: true,
        requires_grn: false,
        requires_delivery_proof: false,
        requires_quality_certificate: false,
        requires_signed_invoice: false,
        requires_gstin: false,
        price_tolerance_percent: "1.00",
        quantity_tolerance_percent: "0.00",
      });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : "Failed to create buyer"),
  });

  const archiveMutation = useMutation({
    mutationFn: (buyerId: string) =>
      apiFetch(`/api/v1/buyers/${buyerId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buyers"] }),
  });

  return (
    <AppShell>
      <PageHeader
        title="Buyers & Requirements"
        subtitle="Configure independent invoice validation rules and tolerances for each corporate buyer."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Buyer Profile
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search buyers by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Show archived buyers
          </label>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading buyers...</Card>
      ) : !buyers || buyers.length === 0 ? (
        <Card className="p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-800">No buyer profiles found</p>
          <p className="mt-1 text-xs text-slate-500">
            Create your first corporate buyer to configure their invoice rules.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {buyers.map((buyer) => (
            <Card key={buyer.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/buyers/${buyer.id}`}
                      className="text-base font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {buyer.name}
                    </Link>
                    {buyer.legal_name && (
                      <p className="text-xs text-slate-500">{buyer.legal_name}</p>
                    )}
                  </div>
                  <StatusBadge status={buyer.is_active ? "ACTIVE" : "CANCELLED"} />
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {buyer.default_currency} • Net {buyer.payment_terms_days}d
                  </span>
                  {buyer.requirements?.requires_po && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      PO Required
                    </span>
                  )}
                  {buyer.requirements?.requires_grn && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      GRN Required
                    </span>
                  )}
                  {buyer.requirements?.requires_delivery_proof && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                      Delivery Proof
                    </span>
                  )}
                  {buyer.requirements?.requires_quality_certificate && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                      Quality Cert
                    </span>
                  )}
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                    Price Tol: {buyer.requirements?.price_tolerance_percent || "0"}%
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <Link
                  href={`/buyers/${buyer.id}`}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Configure Rules &amp; View Details &rarr;
                </Link>
                {buyer.is_active && (
                  <button
                    onClick={() => archiveMutation.mutate(buyer.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600"
                    title="Archive buyer"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Buyer Profile" maxWidth="max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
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
              <label className="mb-1 block text-xs font-medium text-slate-700">Buyer Name *</label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Meridian Industrial Systems"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Legal Entity Name</label>
              <Input
                value={form.legal_name}
                onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
                placeholder="e.g. Meridian Industrial Systems Pvt. Ltd."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">GSTIN (Optional)</label>
              <Input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                placeholder="27AABCM5678D1Z2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Currency</label>
                <Select
                  value={form.default_currency}
                  onChange={(e) => setForm({ ...form, default_currency: e.target.value })}
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Terms (Days)</label>
                <Input
                  type="number"
                  value={form.payment_terms_days}
                  onChange={(e) => setForm({ ...form, payment_terms_days: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Contact Person</label>
              <Input
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Contact Email</label>
              <Input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Validation Requirements
            </p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              {[
                ["requires_po", "Purchase Order Mandatory"],
                ["requires_grn", "Goods Receipt (GRN) Mandatory"],
                ["requires_delivery_proof", "Delivery Proof Mandatory"],
                ["requires_quality_certificate", "Quality Certificate Mandatory"],
                ["requires_signed_invoice", "Signed Invoice PDF Mandatory"],
                ["requires_gstin", "Supplier GSTIN Mandatory"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form[key as keyof typeof form])}
                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-600">Price Tolerance (%)</label>
                <Input
                  value={form.price_tolerance_percent}
                  onChange={(e) => setForm({ ...form, price_tolerance_percent: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">Qty Tolerance (%)</label>
                <Input
                  value={form.quantity_tolerance_percent}
                  onChange={(e) => setForm({ ...form, quantity_tolerance_percent: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Create Buyer"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
