"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowUpRight, CheckCircle2, Plus, Search, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { BuyerProfile } from "@/types";

export default function BuyersDirectoryPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [selectedId, setSelectedId] = useState("");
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

  const { data: buyers = [], isLoading } = useQuery({
    queryKey: ["buyers", search, showInactive],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (showInactive) params.set("include_inactive", "true");
      return apiFetch<BuyerProfile[]>(`/api/v1/buyers?${params.toString()}`);
    },
  });

  useEffect(() => {
    if (buyers.length > 0 && (!selectedId || !buyers.some((b) => b.id === selectedId))) {
      setSelectedId(buyers[0].id);
    }
  }, [buyers, selectedId]);

  const selected = buyers.find((b) => b.id === selectedId) || null;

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
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["buyers"] });
      setModalOpen(false);
      setSelectedId(created.id);
      setErrMsg(null);
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : "Failed to create buyer"),
  });

  const archiveMutation = useMutation({
    mutationFn: (buyerId: string) => apiFetch(`/api/v1/buyers/${buyerId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buyers"] }),
  });

  return (
    <AppShell>
      <PageHeader
        title="Buyer Relationship Workspace"
        subtitle="Select a corporate buyer to inspect compliance rules, tolerances, and documentation policies."
        actions={
          <Button variant="spectrum" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Buyer
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Directory Rail */}
        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="bg-white pl-9 shadow-sm dark:bg-slate-900"
                placeholder="Search buyers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-slate-500">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              Archived
            </label>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-slate-800 dark:bg-slate-900">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading directory...</div>
            ) : buyers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No buyers found.</div>
            ) : (
              buyers.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                    b.id === selectedId
                      ? "bg-blue-50/70 dark:bg-blue-950/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#101629] text-xs font-bold text-white">
                      {b.name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#101828] dark:text-white">
                        {b.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {b.default_currency} • Net {b.payment_terms_days}d
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={b.is_active ? "ACTIVE" : "CANCELLED"} />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Relationship Inspector */}
        <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-slate-900 lg:col-span-7">
          {!selected ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Select a buyer to view and configure validation policies.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="text-xl font-bold text-[#101828] dark:text-white">
                    {selected.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selected.legal_name || "Corporate Buyer"} • GSTIN:{" "}
                    <span className="font-mono">{selected.gstin || "Not specified"}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  {selected.is_active && (
                    <Button
                      size="sm"
                      variant="amber"
                      onClick={() => archiveMutation.mutate(selected.id)}
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </Button>
                  )}
                  <Link href={`/buyers/${selected.id}`}>
                    <Button variant="violet" size="sm">
                      Configure Rules <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>

              <TiltCard3D accent="violet" className="grid gap-3 bg-[#F5F7FB] p-4 text-xs dark:bg-slate-950 sm:grid-cols-3">
                <div>
                  <p className="text-slate-500">Payment Terms</p>
                  <p className="mt-0.5 font-bold text-[#10B981]">Net {selected.payment_terms_days} Days</p>
                </div>
                <div>
                  <p className="text-slate-500">Price Tolerance</p>
                  <p className="mt-0.5 font-mono font-bold text-[#3578F6]">
                    {selected.requirements?.price_tolerance_percent || "0"}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Qty Tolerance</p>
                  <p className="mt-0.5 font-mono font-bold text-[#F97316]">
                    {selected.requirements?.quantity_tolerance_percent || "0"}%
                  </p>
                </div>
              </TiltCard3D>

              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Enforced Compliance Matrix
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[
                    ["Purchase Order Mandatory", selected.requirements?.requires_po],
                    ["Goods Receipt (GRN) Mandatory", selected.requirements?.requires_grn],
                    ["Delivery Proof Upload", selected.requirements?.requires_delivery_proof],
                    ["Quality Certificate", selected.requirements?.requires_quality_certificate],
                    ["Signed Invoice PDF", selected.requirements?.requires_signed_invoice],
                    ["Supplier GSTIN Mandatory", selected.requirements?.requires_gstin],
                  ].map(([label, enabled]) => (
                    <div
                      key={String(label)}
                      className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {label}
                      </span>
                      {enabled ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0DAA91]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Required
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <XCircle className="h-3.5 w-3.5" /> Optional
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {selected.requirements?.submission_instructions && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200">
                  <strong>Submission Policy:</strong> {selected.requirements.submission_instructions}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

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
            <Input
              required
              placeholder="Buyer Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              placeholder="Legal Entity Name"
              value={form.legal_name}
              onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
            />
            <Input
              placeholder="GSTIN (Optional)"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
            />
            <Select
              value={form.default_currency}
              onChange={(e) => setForm({ ...form, default_currency: e.target.value })}
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </Select>
          </div>
          <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950 sm:grid-cols-2">
            {[
              ["requires_po", "Purchase Order Mandatory"],
              ["requires_grn", "GRN Mandatory"],
              ["requires_delivery_proof", "Delivery Proof Mandatory"],
              ["requires_quality_certificate", "Quality Cert Mandatory"],
              ["requires_gstin", "Supplier GSTIN Mandatory"],
            ].map(([k, lbl]) => (
              <label key={k} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form[k as keyof typeof form])}
                  onChange={(e) => setForm({ ...form, [k]: e.target.checked })}
                />
                {lbl}
              </label>
            ))}
          </div>
          <Textarea
            rows={2}
            placeholder="Notes..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Create Buyer
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
