"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Play,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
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
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatBytes, formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import {
  ActivityEvent,
  InvoiceDetail,
  PurchaseOrder,
  SubmissionChecklist,
  ValidationFinding,
  ValidationRun,
} from "@/types";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [findingModal, setFindingModal] = useState<{
    finding: ValidationFinding;
    mode: "resolve" | "waive";
  } | null>(null);
  const [resolutionReason, setResolutionReason] = useState("");

  const [uploadDocType, setUploadDocType] = useState("DELIVERY_PROOF");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const { data: invoice, isLoading } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => apiFetch<InvoiceDetail>(`/api/v1/invoices/${id}`),
  });

  const { data: po } = useQuery({
    queryKey: ["invoice-po", invoice?.purchase_order_id],
    queryFn: () =>
      apiFetch<PurchaseOrder>(`/api/v1/purchase-orders/${invoice!.purchase_order_id}`),
    enabled: Boolean(invoice?.purchase_order_id),
  });

  const { data: runs } = useQuery({
    queryKey: ["invoice-runs", id],
    queryFn: () => apiFetch<ValidationRun[]>(`/api/v1/invoices/${id}/validation-runs`),
  });

  const { data: checklist } = useQuery({
    queryKey: ["invoice-checklist", id],
    queryFn: () => apiFetch<SubmissionChecklist>(`/api/v1/invoices/${id}/checklist`),
  });

  const { data: activity } = useQuery({
    queryKey: ["invoice-activity", id],
    queryFn: () => apiFetch<ActivityEvent[]>(`/api/v1/activity?entity_type=INVOICE&entity_id=${id}`),
  });

  const [editLines, setEditLines] = useState<
    {
      purchase_order_line_id: string | null;
      item_code: string;
      description: string;
      quantity: string;
      unit_price: string;
      discount_amount: string;
      tax_rate: string;
    }[]
  >([]);
  const [editHeader, setEditHeader] = useState({
    invoice_number: "",
    invoice_date: "",
    due_date: "",
    supplier_gstin: "",
    notes: "",
  });

  const openEditModal = () => {
    if (!invoice) return;
    setEditHeader({
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date || "",
      supplier_gstin: invoice.supplier_gstin || "",
      notes: invoice.notes || "",
    });
    setEditLines(
      invoice.lines.map((l) => ({
        purchase_order_line_id: l.purchase_order_line_id,
        item_code: l.item_code || "",
        description: l.description,
        quantity: String(Number(l.quantity)),
        unit_price: String(l.unit_price),
        discount_amount: String(l.discount_amount),
        tax_rate: String(l.tax_rate),
      }))
    );
    setEditOpen(true);
  };

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["invoice", id] });
    qc.invalidateQueries({ queryKey: ["invoice-runs", id] });
    qc.invalidateQueries({ queryKey: ["invoice-checklist", id] });
    qc.invalidateQueries({ queryKey: ["invoice-activity", id] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
    qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const validateMut = useMutation({
    mutationFn: () => apiFetch<ValidationRun>(`/api/v1/invoices/${id}/validate`, { method: "POST" }),
    onSuccess: (run) => {
      refreshAll();
      setBanner({
        type: run.overall_status === "READY_FOR_SUBMISSION" ? "ok" : "err",
        text: `Validation Run #${run.run_number} completed: ${run.overall_status.replace(/_/g, " ")} (${run.passed_checks}/${run.total_checks} checks passed).`,
      });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Validation failed" }),
  });

  const editMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/invoices/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          invoice_number: editHeader.invoice_number,
          invoice_date: editHeader.invoice_date,
          due_date: editHeader.due_date || null,
          supplier_gstin: editHeader.supplier_gstin || null,
          notes: editHeader.notes || null,
          lines: editLines,
        }),
      }),
    onSuccess: () => {
      setEditOpen(false);
      refreshAll();
      setBanner({
        type: "ok",
        text: "Invoice changes saved. Run validation again to confirm updated readiness.",
      });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Update failed" }),
  });

  const uploadMut = useMutation({
    mutationFn: async () => {
      if (!uploadFile) throw new Error("Choose a file to upload");
      const fd = new FormData();
      fd.append("document_type", uploadDocType);
      fd.append("file", uploadFile);
      return apiFetch(`/api/v1/invoices/${id}/documents`, { method: "POST", body: fd });
    },
    onSuccess: () => {
      setUploadOpen(false);
      setUploadFile(null);
      refreshAll();
      setBanner({ type: "ok", text: "Document uploaded securely to FirstPass Storage." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Upload failed" }),
  });

  const deleteDocMut = useMutation({
    mutationFn: (docId: string) => apiFetch(`/api/v1/documents/${docId}`, { method: "DELETE" }),
    onSuccess: () => {
      refreshAll();
      setBanner({ type: "ok", text: "Document removed from FirstPass Storage." });
    },
  });

  const findingActionMut = useMutation({
    mutationFn: () => {
      if (!findingModal) throw new Error("No finding selected");
      const endpoint =
        findingModal.mode === "waive"
          ? `/api/v1/invoices/${id}/findings/${findingModal.finding.id}/waive`
          : `/api/v1/invoices/${id}/findings/${findingModal.finding.id}/resolve`;
      return apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ resolution_reason: resolutionReason }),
      });
    },
    onSuccess: () => {
      setFindingModal(null);
      setResolutionReason("");
      refreshAll();
      setBanner({ type: "ok", text: "Finding resolution recorded in audit log." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Action failed" }),
  });

  const statusMut = useMutation({
    mutationFn: (action: "mark-ready" | "mark-submitted" | "mark-acknowledged" | "mark-disputed" | "mark-paid") =>
      apiFetch(`/api/v1/invoices/${id}/${action}`, { method: "POST" }),
    onSuccess: () => {
      refreshAll();
      setBanner({ type: "ok", text: "Invoice status updated." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Status transition failed" }),
  });

  const latestRun = runs?.[0] || null;
  const activeFindings = latestRun?.findings || [];

  const poComparisonRows = useMemo(() => {
    if (!invoice || !po) return [];
    const rows: {
      label: string;
      poVal: string;
      invVal: string;
      match: boolean;
    }[] = [];

    for (const invLine of invoice.lines) {
      const matchedPoLine =
        po.lines.find((p) => p.id === invLine.purchase_order_line_id) ||
        po.lines.find(
          (p) =>
            p.item_code &&
            invLine.item_code &&
            p.item_code.trim().toUpperCase() === invLine.item_code.trim().toUpperCase()
        );

      if (!matchedPoLine) {
        rows.push({
          label: `${invLine.item_code || invLine.description} (Line Match)`,
          poVal: "Not on PO",
          invVal: invLine.description,
          match: false,
        });
        continue;
      }

      const poQty = Number(matchedPoLine.remaining_quantity || matchedPoLine.ordered_quantity);
      const invQty = Number(invLine.quantity);
      rows.push({
        label: `${matchedPoLine.item_code || matchedPoLine.description} — Quantity`,
        poVal: String(Number(matchedPoLine.ordered_quantity)),
        invVal: String(invQty),
        match: invQty <= poQty && invQty > 0,
      });

      const poPrice = Number(matchedPoLine.unit_price);
      const invPrice = Number(invLine.unit_price);
      rows.push({
        label: `${matchedPoLine.item_code || matchedPoLine.description} — Unit Price`,
        poVal: formatCurrency(poPrice, po.currency),
        invVal: formatCurrency(invPrice, invoice.currency),
        match: Math.abs(poPrice - invPrice) < 0.01,
      });

      const expectedLineAmt = invQty * poPrice - Number(invLine.discount_amount || 0);
      const actualLineAmt = invQty * invPrice - Number(invLine.discount_amount || 0);
      rows.push({
        label: `${matchedPoLine.item_code || matchedPoLine.description} — Line Amount`,
        poVal: formatCurrency(expectedLineAmt, po.currency),
        invVal: formatCurrency(actualLineAmt, invoice.currency),
        match: Math.abs(expectedLineAmt - actualLineAmt) < 0.05,
      });
    }
    return rows;
  }, [invoice, po]);

  const openDocumentPreview = async (docId: string) => {
    try {
      const res = await apiFetch<{ download_url: string }>(`/api/v1/documents/${docId}/download-url`);
      window.open(res.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Failed to open document" });
    }
  };

  if (isLoading || !invoice) {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-500">Loading invoice case...</Card>
      </AppShell>
    );
  }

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
        title={`Invoice ${invoice.invoice_number}`}
        subtitle={`${invoice.supplier_name} → ${invoice.buyer_name} • ${
          latestRun ? `Last validated ${formatDateTime(latestRun.completed_at)}` : "Not yet validated"
        }`}
        actions={
          <>
            <StatusBadge status={invoice.status} />
            <Button variant="outline" onClick={openEditModal}>
              <Edit3 className="h-4 w-4" />
              Edit Invoice
            </Button>
            <Button variant="outline" onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" />
              Upload Document
            </Button>
            <Button onClick={() => validateMut.mutate()} disabled={validateMut.isPending}>
              <Play className="h-4 w-4" />
              {validateMut.isPending ? "Validating..." : "Run Validation"}
            </Button>
          </>
        }
      />

      {banner && (
        <div
          className={`mb-5 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-xs font-semibold opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Top Action Bar for Submission Workflow */}
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-slate-900/5 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-slate-500">Total Amount:</span>{" "}
            <span className="font-bold text-slate-900">
              {formatCurrency(invoice.total_amount, invoice.currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Submission Status:</span>{" "}
            <StatusBadge status={invoice.submission_status} />
          </div>
          <div>
            <span className="text-slate-500">PO Reference:</span>{" "}
            <span className="font-mono font-semibold text-slate-800">
              {invoice.po_number || invoice.po_reference_text || "None"}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadProtectedFile(
                `/api/v1/invoices/${invoice.id}/report?format=pdf`,
                `firstpass-evidence-${invoice.invoice_number}.pdf`
              )
            }
          >
            <Download className="h-3.5 w-3.5" />
            Evidence PDF
          </Button>
          {(invoice.status === "READY_FOR_SUBMISSION" || invoice.status === "BLOCKED" || invoice.status === "NEEDS_REVIEW") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => statusMut.mutate("mark-ready")}
              disabled={statusMut.isPending}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
              Mark Ready
            </Button>
          )}
          {invoice.status === "READY_FOR_SUBMISSION" && (
            <Button
              size="sm"
              onClick={() => statusMut.mutate("mark-submitted")}
              disabled={statusMut.isPending}
            >
              <Send className="h-3.5 w-3.5" />
              Mark Manually Submitted
            </Button>
          )}
          {invoice.status === "SUBMITTED" && (
            <>
              <Button size="sm" onClick={() => statusMut.mutate("mark-acknowledged")}>
                Record Buyer Acknowledged
              </Button>
              <Button size="sm" variant="danger" onClick={() => statusMut.mutate("mark-disputed")}>
                Record Disputed
              </Button>
            </>
          )}
          {invoice.status === "ACKNOWLEDGED" && (
            <Button size="sm" onClick={() => statusMut.mutate("mark-paid")}>
              Record Payment Received
            </Button>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns */}
        <div className="space-y-6 lg:col-span-2">
          {/* Exceptions Panel */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Validation Findings &amp; Exceptions
                </h2>
                <p className="text-xs text-slate-500">
                  {latestRun
                    ? `Run #${latestRun.run_number} • ${latestRun.passed_checks} of ${latestRun.total_checks} deterministic checks passed`
                    : "Run validation to inspect deterministic checks."}
                </p>
              </div>
              {latestRun && <StatusBadge status={latestRun.overall_status} />}
            </div>
            <div className="divide-y divide-slate-100">
              {!latestRun ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  Validation has not been executed yet. Click &ldquo;Run Validation&rdquo; above.
                </div>
              ) : activeFindings.length === 0 ? (
                <div className="flex items-center gap-3 bg-teal-50/60 px-5 py-6 text-sm text-teal-900">
                  <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  <div>
                    <p className="font-semibold">All buyer validation checks passed.</p>
                    <p className="text-xs text-teal-800">
                      Zero blocking errors or open warnings remain. Ready for manual submission.
                    </p>
                  </div>
                </div>
              ) : (
                activeFindings.map((f) => (
                  <div key={f.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {f.severity === "ERROR" ? (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{f.title}</span>
                            <StatusBadge status={f.severity} />
                            <StatusBadge status={f.status} />
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{f.description}</p>
                          {(f.expected_value || f.actual_value) && (
                            <div className="mt-2 flex flex-wrap gap-3 text-xs">
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                                Expected: <strong>{f.expected_value || "—"}</strong>
                              </span>
                              <span className="rounded bg-red-50 px-2 py-0.5 text-red-800">
                                Actual: <strong>{f.actual_value || "—"}</strong>
                              </span>
                            </div>
                          )}
                          {f.resolutions.length > 0 && (
                            <div className="mt-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                              <strong>{f.resolutions[0].resolution_type}:</strong>{" "}
                              {f.resolutions[0].resolution_reason}
                            </div>
                          )}
                        </div>
                      </div>
                      {f.status === "OPEN" && (
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setResolutionReason("");
                              setFindingModal({ finding: f, mode: "resolve" });
                            }}
                          >
                            Resolve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setResolutionReason("");
                              setFindingModal({ finding: f, mode: "waive" });
                            }}
                          >
                            Waive
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Side-by-side Purchase Order Comparison */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Purchase Order Comparison {po ? `(${po.po_number})` : ""}
              </h2>
            </div>
            {!po ? (
              <div className="px-5 py-6 text-xs text-slate-500">
                No Purchase Order linked to this invoice case.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Field / Line</th>
                      <th className="px-4 py-2.5 text-right">PO Value</th>
                      <th className="px-4 py-2.5 text-right">Invoice Value</th>
                      <th className="px-4 py-2.5 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {poComparisonRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{row.label}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{row.poVal}</td>
                        <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                          {row.invVal}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                              row.match
                                ? "bg-teal-50 text-teal-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {row.match ? "Match" : "Mismatch"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Invoice Line Items & Totals */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Invoice Details &amp; Line Items</h2>
              <button
                onClick={openEditModal}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Edit Values
              </button>
            </div>
            <div className="grid gap-4 border-b border-slate-100 px-5 py-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Invoice Date</p>
                <p className="mt-0.5 font-medium text-slate-900">{formatDate(invoice.invoice_date)}</p>
              </div>
              <div>
                <p className="text-slate-500">Due Date</p>
                <p className="mt-0.5 font-medium text-slate-900">{formatDate(invoice.due_date)}</p>
              </div>
              <div>
                <p className="text-slate-500">Supplier GSTIN</p>
                <p className="mt-0.5 font-mono font-medium text-slate-900">
                  {invoice.supplier_gstin || "Not provided"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Currency</p>
                <p className="mt-0.5 font-medium text-slate-900">{invoice.currency}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">SKU</th>
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Unit Price</th>
                    <th className="px-4 py-2.5 text-right">Tax</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                        {line.item_code || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900">{line.description}</td>
                      <td className="px-4 py-2.5 text-right">{Number(line.quantity)}</td>
                      <td className="px-4 py-2.5 text-right">
                        {formatCurrency(line.unit_price, invoice.currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {formatCurrency(line.tax_amount, invoice.currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                        {formatCurrency(line.line_total, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap justify-end gap-6 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs">
              <span>
                Subtotal: <strong>{formatCurrency(invoice.subtotal, invoice.currency)}</strong>
              </span>
              <span>
                Tax: <strong>{formatCurrency(invoice.tax_amount, invoice.currency)}</strong>
              </span>
              <span>
                Shipping/Other:{" "}
                <strong>
                  {formatCurrency(
                    Number(invoice.shipping_amount) + Number(invoice.other_charges),
                    invoice.currency
                  )}
                </strong>
              </span>
              <span className="text-sm">
                Grand Total:{" "}
                <strong className="text-slate-900">
                  {formatCurrency(invoice.total_amount, invoice.currency)}
                </strong>
              </span>
            </div>
          </Card>
        </div>

        {/* Right Column: Checklist, Documents, Activity */}
        <div className="space-y-6">
          {/* Supporting Document Checklist & Storage Files */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Supporting Documents</h2>
              <Button size="sm" variant="outline" onClick={() => setUploadOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Button>
            </div>

            {checklist && checklist.required_documents.length > 0 && (
              <div className="mb-4 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Buyer Document Checklist
                </p>
                {checklist.required_documents.map((req) => (
                  <div
                    key={req.document_type}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {req.document_type.replace(/_/g, " ")}
                    </span>
                    {req.uploaded ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Attached
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                        <ShieldAlert className="h-3.5 w-3.5" /> Missing
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {invoice.source_document_names && invoice.source_document_names.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                <strong>Filenames referenced via Claude (metadata only):</strong>{" "}
                {invoice.source_document_names.join(", ")}. Upload actual files below to store them
                in FirstPass Storage.
              </div>
            )}

            <div className="space-y-2">
              {invoice.documents.length === 0 ? (
                <p className="text-xs text-slate-500">No files uploaded to private storage yet.</p>
              ) : (
                invoice.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span className="truncate font-semibold text-slate-800">{doc.file_name}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {doc.document_type} • {formatBytes(doc.file_size)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openDocumentPreview(doc.id)}
                        className="rounded p-1 text-blue-600 hover:bg-blue-50"
                        title="Open signed URL"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteDocMut.mutate(doc.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Delete document"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Validation Run History */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Validation History</h2>
            {!runs || runs.length === 0 ? (
              <p className="text-xs text-slate-500">No validation runs yet.</p>
            ) : (
              <div className="space-y-2">
                {runs.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">Run #{r.run_number}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime(r.completed_at)} • {r.passed_checks}/{r.total_checks} passed
                      </p>
                    </div>
                    <StatusBadge status={r.overall_status} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Activity Timeline */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Activity Timeline</h2>
            {!activity || activity.length === 0 ? (
              <p className="text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {activity.map((ev) => (
                  <div key={ev.id} className="border-l-2 border-slate-200 pl-3 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">{ev.actor_label || "System"}</span>
                      <span>{formatDateTime(ev.created_at)}</span>
                    </div>
                    <p className="mt-0.5 text-slate-700">{ev.description}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Invoice Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Invoice Case" maxWidth="max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Invoice Number</label>
              <Input
                required
                value={editHeader.invoice_number}
                onChange={(e) => setEditHeader({ ...editHeader, invoice_number: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Supplier GSTIN</label>
              <Input
                value={editHeader.supplier_gstin}
                onChange={(e) => setEditHeader({ ...editHeader, supplier_gstin: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Invoice Date</label>
              <Input
                type="date"
                required
                value={editHeader.invoice_date}
                onChange={(e) => setEditHeader({ ...editHeader, invoice_date: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Due Date</label>
              <Input
                type="date"
                value={editHeader.due_date}
                onChange={(e) => setEditHeader({ ...editHeader, due_date: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Line Items</p>
            {editLines.map((line, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] text-slate-500">SKU</label>
                  <Input
                    value={line.item_code}
                    onChange={(e) => {
                      const next = [...editLines];
                      next[idx].item_code = e.target.value;
                      setEditLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[10px] text-slate-500">Description</label>
                  <Input
                    required
                    value={line.description}
                    onChange={(e) => {
                      const next = [...editLines];
                      next[idx].description = e.target.value;
                      setEditLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] text-slate-500">Qty</label>
                  <Input
                    required
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...editLines];
                      next[idx].quantity = e.target.value;
                      setEditLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] text-slate-500">Unit Price</label>
                  <Input
                    required
                    value={line.unit_price}
                    onChange={(e) => {
                      const next = [...editLines];
                      next[idx].unit_price = e.target.value;
                      setEditLines(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] text-slate-500">Tax %</label>
                  <Input
                    value={line.tax_rate}
                    onChange={(e) => {
                      const next = [...editLines];
                      next[idx].tax_rate = e.target.value;
                      setEditLines(next);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
            <Textarea
              rows={2}
              value={editHeader.notes}
              onChange={(e) => setEditHeader({ ...editHeader, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={editMut.isPending}>
              {editMut.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Upload Document Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Supporting Document">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadMut.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Document Type</label>
            <Select value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
              <option value="DELIVERY_PROOF">Delivery Proof</option>
              <option value="INVOICE_PDF">Invoice PDF</option>
              <option value="PURCHASE_ORDER">Purchase Order</option>
              <option value="GOODS_RECEIPT">Goods Receipt Note</option>
              <option value="QUALITY_CERTIFICATE">Quality Certificate</option>
              <option value="SIGNED_INVOICE">Signed Invoice</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              File (PDF, JPEG, PNG, WEBP — max 10 MB)
            </label>
            <input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploadMut.isPending || !uploadFile}>
              {uploadMut.isPending ? "Uploading..." : "Upload File"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resolve / Waive Finding Modal */}
      <Modal
        open={Boolean(findingModal)}
        onClose={() => setFindingModal(null)}
        title={findingModal?.mode === "waive" ? "Waive Validation Finding" : "Resolve Validation Finding"}
      >
        {findingModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              findingActionMut.mutate();
            }}
            className="space-y-4"
          >
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="font-semibold text-slate-900">{findingModal.finding.title}</p>
              <p className="mt-1 text-slate-600">{findingModal.finding.description}</p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Audit Reason *
              </label>
              <Textarea
                required
                rows={3}
                placeholder="Explain the correction or commercial approval for this override..."
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setFindingModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={findingActionMut.isPending}>
                {findingActionMut.isPending ? "Saving..." : "Confirm & Record"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
