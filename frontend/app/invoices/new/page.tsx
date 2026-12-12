"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Input, PageHeader, Select, Textarea } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatCurrency } from "@/lib/format";
import { BuyerProfile, InvoiceDetail, PurchaseOrder } from "@/types";

interface LineDraft {
  purchase_order_line_id: string;
  item_code: string;
  description: string;
  quantity: string;
  unit_price: string;
  discount_amount: string;
  tax_rate: string;
}

interface PendingUpload {
  document_type: string;
  file: File;
}

export default function NewInvoicePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const { data: buyers } = useQuery({
    queryKey: ["buyers-new-inv"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const [buyerId, setBuyerId] = useState("");
  const activeBuyerId = buyerId || buyers?.[0]?.id || "";

  const { data: pos } = useQuery({
    queryKey: ["pos-for-buyer", activeBuyerId],
    queryFn: () =>
      apiFetch<PurchaseOrder[]>(
        activeBuyerId ? `/api/v1/purchase-orders?buyer_id=${activeBuyerId}` : "/api/v1/purchase-orders"
      ),
    enabled: Boolean(activeBuyerId),
  });

  const [poId, setPoId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [supplierName, setSupplierName] = useState("Northstar Components");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("2026-12-12");
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [shippingAmount, setShippingAmount] = useState("0.00");
  const [otherCharges, setOtherCharges] = useState("0.00");
  const [discountAmount, setDiscountAmount] = useState("0.00");
  const [notes, setNotes] = useState("");
  const [runValidationOnCreate, setRunValidationOnCreate] = useState(true);

  const [lines, setLines] = useState<LineDraft[]>([
    {
      purchase_order_line_id: "",
      item_code: "",
      description: "",
      quantity: "1",
      unit_price: "0.00",
      discount_amount: "0.00",
      tax_rate: "0",
    },
  ]);

  const [pendingFiles, setPendingFiles] = useState<PendingUpload[]>([]);
  const [uploadDocType, setUploadDocType] = useState("INVOICE_PDF");

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const q = Number(l.quantity || 0);
      const p = Number(l.unit_price || 0);
      const d = Number(l.discount_amount || 0);
      const tr = Number(l.tax_rate || 0);
      const base = q * p - d;
      const lineTax = (base * tr) / 100;
      subtotal += base;
      tax += lineTax;
    }
    const grand =
      subtotal -
      Number(discountAmount || 0) +
      Number(shippingAmount || 0) +
      Number(otherCharges || 0) +
      tax;
    return { subtotal, tax, grand };
  }, [lines, discountAmount, shippingAmount, otherCharges]);

  const handleSelectPo = (selectedPoId: string) => {
    setPoId(selectedPoId);
    const matched = pos?.find((p) => p.id === selectedPoId);
    if (matched && matched.lines.length > 0) {
      setLines(
        matched.lines.map((l) => ({
          purchase_order_line_id: l.id,
          item_code: l.item_code || "",
          description: l.description,
          quantity: String(Number(l.remaining_quantity) || Number(l.ordered_quantity)),
          unit_price: String(l.unit_price),
          discount_amount: "0.00",
          tax_rate: String(l.tax_rate),
        }))
      );
      setCurrency(matched.currency);
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const created = await apiFetch<InvoiceDetail>("/api/v1/invoices", {
        method: "POST",
        body: JSON.stringify({
          buyer_id: activeBuyerId,
          purchase_order_id: poId || null,
          invoice_number: invoiceNumber,
          supplier_name: supplierName,
          supplier_gstin: supplierGstin || null,
          invoice_date: invoiceDate,
          due_date: dueDate || null,
          currency,
          shipping_amount: shippingAmount || "0.00",
          other_charges: otherCharges || "0.00",
          discount_amount: discountAmount || "0.00",
          notes: notes || null,
          lines: lines.map((l) => ({
            purchase_order_line_id: l.purchase_order_line_id || null,
            item_code: l.item_code || null,
            description: l.description,
            quantity: l.quantity,
            unit_price: l.unit_price,
            discount_amount: l.discount_amount || "0.00",
            tax_rate: l.tax_rate || "0",
          })),
        }),
      });

      for (const item of pendingFiles) {
        const fd = new FormData();
        fd.append("document_type", item.document_type);
        fd.append("file", item.file);
        await apiFetch(`/api/v1/invoices/${created.id}/documents`, {
          method: "POST",
          body: fd,
        });
      }

      if (runValidationOnCreate) {
        await apiFetch(`/api/v1/invoices/${created.id}/validate`, { method: "POST" });
      }
      return created;
    },
    onSuccess: (created) => {
      router.push(`/invoices/${created.id}`);
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Failed to create invoice"),
  });

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoice Cases
        </Link>
      </div>

      <PageHeader
        title="Create Invoice Case"
        subtitle="Enter structured invoice details and attach supporting evidence for deterministic readiness checks."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          createMutation.mutate();
        }}
        className="space-y-6"
      >
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Invoice Header</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Buyer *</label>
              <Select
                required
                value={activeBuyerId}
                onChange={(e) => {
                  setBuyerId(e.target.value);
                  setPoId("");
                }}
              >
                {buyers?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Purchase Order Reference
              </label>
              <Select value={poId} onChange={(e) => handleSelectPo(e.target.value)}>
                <option value="">No PO linked</option>
                {pos?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.po_number} ({formatCurrency(p.total_amount, p.currency)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Invoice Number *</label>
              <Input
                required
                placeholder="e.g. INV-105"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Supplier Name *</label>
              <Input
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Supplier GSTIN (Optional)
              </label>
              <Input
                placeholder="29AABCN1234F1Z5"
                value={supplierGstin}
                onChange={(e) => setSupplierGstin(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Currency</label>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Invoice Date *</label>
              <Input
                type="date"
                required
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Due Date (Auto from buyer terms if blank)
              </label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Invoice Line Items</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setLines([
                  ...lines,
                  {
                    purchase_order_line_id: "",
                    item_code: "",
                    description: "",
                    quantity: "1",
                    unit_price: "0.00",
                    discount_amount: "0.00",
                    tax_rate: "0",
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Line Item
            </Button>
          </div>
          <div className="space-y-3">
            {lines.map((line, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">Item Code</label>
                  <Input
                    value={line.item_code}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].item_code = e.target.value;
                      setLines(next);
                    }}
                    placeholder="SKU"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] text-slate-500">Description *</label>
                  <Input
                    required
                    value={line.description}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].description = e.target.value;
                      setLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-[11px] text-slate-500">Qty *</label>
                  <Input
                    required
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].quantity = e.target.value;
                      setLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">Unit Price *</label>
                  <Input
                    required
                    value={line.unit_price}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].unit_price = e.target.value;
                      setLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-[11px] text-slate-500">Disc</label>
                  <Input
                    value={line.discount_amount}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].discount_amount = e.target.value;
                      setLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-[11px] text-slate-500">Tax %</label>
                  <Input
                    value={line.tax_rate}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].tax_rate = e.target.value;
                      setLines(next);
                    }}
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                      className="rounded p-2 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Shipping</label>
              <Input value={shippingAmount} onChange={(e) => setShippingAmount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Other Charges</label>
              <Input value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Invoice Discount</label>
              <Input value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
            </div>
            <div className="rounded-lg bg-slate-50 p-3 text-right">
              <p className="text-xs text-slate-500">
                Subtotal: {formatCurrency(totals.subtotal, currency)} | Tax:{" "}
                {formatCurrency(totals.tax, currency)}
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                Total: {formatCurrency(totals.grand, currency)}
              </p>
            </div>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Supporting Documents (Private Storage)</h2>
            <p className="mb-4 text-xs text-slate-500">
              Upload PDF, JPEG, or PNG files directly to private workspace storage. No AI/OCR runs inside FirstPass.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="w-48"
                value={uploadDocType}
                onChange={(e) => setUploadDocType(e.target.value)}
              >
                <option value="INVOICE_PDF">Invoice PDF</option>
                <option value="PURCHASE_ORDER">Purchase Order PDF</option>
                <option value="GOODS_RECEIPT">Goods Receipt Note</option>
                <option value="DELIVERY_PROOF">Delivery Proof</option>
                <option value="QUALITY_CERTIFICATE">Quality Certificate</option>
                <option value="SIGNED_INVOICE">Signed Invoice</option>
                <option value="OTHER">Other</option>
              </Select>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                Select File
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPendingFiles([...pendingFiles, { document_type: uploadDocType, file }]);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            {pendingFiles.length > 0 && (
              <ul className="mt-3 space-y-2">
                {pendingFiles.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{item.file.name}</span>{" "}
                      <span className="text-slate-500">
                        ({item.document_type} • {formatBytes(item.file.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingFiles(pendingFiles.filter((_, i) => i !== idx))}
                      className="text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="flex flex-col justify-between p-5">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">Notes &amp; Submission</h2>
              <Textarea
                rows={4}
                placeholder="Internal preparation notes or buyer reference comments..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={runValidationOnCreate}
                  onChange={(e) => setRunValidationOnCreate(e.target.checked)}
                />
                Run deterministic validation immediately after saving
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Link href="/invoices">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving Invoice..." : "Create Invoice Case"}
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </AppShell>
  );
}
