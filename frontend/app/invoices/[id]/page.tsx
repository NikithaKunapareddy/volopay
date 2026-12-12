"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  GitBranch,
  Play,
  Send,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ValidationPipelineFlow } from "@/components/workflow/ValidationPipelineFlow";
import { ThreePrismHero } from "@/components/ui/ThreePrismHero";
import {
  Button,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
  TiltCard3D,
} from "@/components/ui/primitives";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  InvoiceDetail,
  PurchaseOrder,
  ValidationFinding,
  ValidationRun,
} from "@/types";

export default function InvoiceDocumentAndPipelineWorkspace() {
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
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [rightMode, setRightMode] = useState<"fields" | "pipeline" | "po_match">("fields");

  const { data: invoice, isLoading } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => apiFetch<InvoiceDetail>(`/api/v1/invoices/${id}`),
  });

  const { data: po } = useQuery({
    queryKey: ["invoice-po", invoice?.purchase_order_id],
    queryFn: () => apiFetch<PurchaseOrder>(`/api/v1/purchase-orders/${invoice!.purchase_order_id}`),
    enabled: Boolean(invoice?.purchase_order_id),
  });

  const { data: runs } = useQuery({
    queryKey: ["invoice-runs", id],
    queryFn: () => apiFetch<ValidationRun[]>(`/api/v1/invoices/${id}/validation-runs`),
  });

  const { data: certData } = useQuery({
    queryKey: ["invoice-cert", id],
    queryFn: () =>
      apiFetch<{ certificate: { certificate_code: string } | null }>(
        `/api/v1/invoices/${id}/certificate`
      ),
  });

  useEffect(() => {
    const docs = invoice?.documents || [];
    if (docs.length > 0 && (!selectedDocId || !docs.some((d) => d.id === selectedDocId))) {
      setSelectedDocId(docs[0].id);
    }
  }, [invoice?.documents, selectedDocId]);

  useEffect(() => {
    let active = true;
    if (!selectedDocId) {
      setPreviewUrl(null);
      return;
    }
    apiFetch<{ download_url: string }>(`/api/v1/documents/${selectedDocId}/download-url`)
      .then((r) => active && setPreviewUrl(r.download_url))
      .catch(() => active && setPreviewUrl(null));
    return () => {
      active = false;
    };
  }, [selectedDocId]);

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
  });

  const openEditModal = () => {
    if (!invoice) return;
    setEditHeader({
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date || "",
      supplier_gstin: invoice.supplier_gstin || "",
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
    qc.invalidateQueries({ queryKey: ["invoice-cert", id] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
  };

  const validateMut = useMutation({
    mutationFn: () => apiFetch<ValidationRun>(`/api/v1/invoices/${id}/validate`, { method: "POST" }),
    onSuccess: (run) => {
      refreshAll();
      setBanner({
        type: run.overall_status === "READY_FOR_SUBMISSION" ? "ok" : "err",
        text: `Run #${run.run_number}: ${run.overall_status.replace(/_/g, " ")} (${run.passed_checks}/${run.total_checks} checks passed).`,
      });
    },
  });

  const certMut = useMutation({
    mutationFn: () => apiFetch(`/api/v1/invoices/${id}/certificate`, { method: "POST" }),
    onSuccess: () => {
      refreshAll();
      setBanner({ type: "ok", text: "Readiness Certificate issued." });
    },
  });

  const editMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/invoices/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...editHeader, lines: editLines }),
      }),
    onSuccess: () => {
      setEditOpen(false);
      refreshAll();
      setBanner({ type: "ok", text: "Invoice fields saved. Run validation to re-verify." });
    },
  });

  const uploadMut = useMutation({
    mutationFn: async () => {
      if (!uploadFile) throw new Error("Choose a file");
      const fd = new FormData();
      fd.append("document_type", uploadDocType);
      fd.append("file", uploadFile);
      return apiFetch(`/api/v1/invoices/${id}/documents`, { method: "POST", body: fd });
    },
    onSuccess: () => {
      setUploadOpen(false);
      setUploadFile(null);
      refreshAll();
      setBanner({ type: "ok", text: "Document uploaded to FirstPass Storage." });
    },
  });

  const findingActionMut = useMutation({
    mutationFn: () => {
      if (!findingModal) throw new Error("No finding");
      return apiFetch(
        `/api/v1/invoices/${id}/findings/${findingModal.finding.id}/${findingModal.mode}`,
        { method: "POST", body: JSON.stringify({ resolution_reason: resolutionReason }) }
      );
    },
    onSuccess: () => {
      setFindingModal(null);
      setResolutionReason("");
      refreshAll();
    },
  });

  const statusMut = useMutation({
    mutationFn: (action: "mark-submitted" | "mark-acknowledged" | "mark-paid") =>
      apiFetch(`/api/v1/invoices/${id}/${action}`, { method: "POST" }),
    onSuccess: () => refreshAll(),
  });

  const latestRun = runs?.[0] || null;
  const activeFindings = latestRun?.findings || [];
  const selectedDoc = invoice?.documents.find((d) => d.id === selectedDocId) || null;

  const poComparisonRows = useMemo(() => {
    if (!invoice || !po) return [];
    const rows: { label: string; poVal: string; invVal: string; match: boolean }[] = [];
    for (const invLine of invoice.lines) {
      const m =
        po.lines.find((p) => p.id === invLine.purchase_order_line_id) ||
        po.lines.find(
          (p) =>
            p.item_code &&
            invLine.item_code &&
            p.item_code.trim().toUpperCase() === invLine.item_code.trim().toUpperCase()
        );
      if (!m) continue;
      rows.push({
        label: `${m.item_code || m.description} Qty`,
        poVal: String(Number(m.ordered_quantity)),
        invVal: String(Number(invLine.quantity)),
        match: Number(invLine.quantity) <= Number(m.remaining_quantity || m.ordered_quantity),
      });
      rows.push({
        label: `${m.item_code || m.description} Unit Price`,
        poVal: formatCurrency(m.unit_price, po.currency),
        invVal: formatCurrency(invLine.unit_price, invoice.currency),
        match: Math.abs(Number(m.unit_price) - Number(invLine.unit_price)) < 0.01,
      });
    }
    return rows;
  }, [invoice, po]);

  if (isLoading || !invoice) {
    return (
      <AppShell>
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200/40 dark:bg-[#152238]" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      {/* Top Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-white dark:border-[#24344D] dark:text-[#9DAEC3]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold text-[#101828] dark:text-[#F4F7FC]">
                {invoice.invoice_number}
              </h1>
              <StatusBadge status={invoice.status} />
            </div>
            <p className="text-xs text-[#667085] dark:text-[#9DAEC3]">
              {invoice.supplier_name} &rarr; {invoice.buyer_name} • PO:{" "}
              {invoice.po_number || invoice.po_reference_text || "None"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden h-9 w-10 overflow-hidden rounded-lg border border-slate-200/70 bg-slate-950 dark:border-[#24344D] sm:block">
            <ThreePrismHero compact className="h-9 w-10" />
          </div>
          <Button variant="amber" size="sm" onClick={openEditModal}>
            <Edit3 className="h-3.5 w-3.5" /> Edit Fields
          </Button>
          <Button variant="violet" size="sm" onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" /> Upload PDF
          </Button>
          <Button
            variant="spectrum"
            size="sm"
            onClick={() => validateMut.mutate()}
            disabled={validateMut.isPending}
          >
            <Play className="h-3.5 w-3.5" /> Run Validation
          </Button>
        </div>
      </div>

      {banner && (
        <div
          className={`mb-4 flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
            banner.type === "ok"
              ? "border-teal-500/40 bg-teal-500/10 text-teal-800 dark:text-teal-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* SPLIT-SCREEN DOCUMENT INSPECTION + NODE PIPELINE (Ref Images 2 & 3) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Clean White Document Canvas (Ref Image 2) */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#24344D] lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#101A2B] px-4 py-2.5 text-xs text-white">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-300">
                {invoice.documents.length > 0 ? `1 / ${invoice.documents.length}` : "0 / 0"}
              </span>
              {invoice.documents.length > 0 && (
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="rounded bg-[#1C2B42] px-2 py-1 text-xs text-white focus:outline-none"
                >
                  {invoice.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.document_type}: {d.file_name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setZoom((z) => Math.max(75, z - 25))} className="p-1 hover:text-[#39D6E8]">
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono text-[11px]">{zoom}%</span>
              <button onClick={() => setZoom((z) => Math.min(150, z + 25))} className="p-1 hover:text-[#39D6E8]">
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex min-h-[540px] flex-1 items-center justify-center overflow-auto bg-white p-4">
            {!selectedDoc || !previewUrl ? (
              <div className="text-center text-slate-600">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-semibold">No document uploaded yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Upload the invoice PDF or delivery proof to view it here.
                </p>
                <Button size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Attach Document
                </Button>
              </div>
            ) : selectedDoc.mime_type.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={selectedDoc.file_name}
                style={{ transform: `scale(${zoom / 100})` }}
                className="max-h-[520px] rounded object-contain"
              />
            ) : (
              <iframe
                src={previewUrl}
                title={selectedDoc.file_name}
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
                className="h-[520px] w-full rounded border border-slate-200 bg-white"
              />
            )}
          </div>
        </div>

        {/* RIGHT: Structured Field Verification + Interactive React Flow Pipeline */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#24344D] dark:bg-[#152238] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-[#24344D]">
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold dark:bg-[#0B1220]">
              <button
                onClick={() => setRightMode("fields")}
                className={`rounded-md px-3 py-1 transition-all ${
                  rightMode === "fields"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-[#1C2B42] dark:text-white"
                    : "text-slate-500"
                }`}
              >
                Verified Fields
              </button>
              <button
                onClick={() => setRightMode("po_match")}
                className={`rounded-md px-3 py-1 transition-all ${
                  rightMode === "po_match"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-[#1C2B42] dark:text-white"
                    : "text-slate-500"
                }`}
              >
                PO Match
              </button>
              <button
                onClick={() => setRightMode("pipeline")}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 transition-all ${
                  rightMode === "pipeline"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-[#1C2B42] dark:text-white"
                    : "text-slate-500"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5 text-[#39D6E8]" /> Pipeline Graph
              </button>
            </div>
            {latestRun && (
              <span className="rounded-full bg-[#19B88A]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#19B88A]">
                {latestRun.passed_checks}/{latestRun.total_checks} verified
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {rightMode === "pipeline" ? (
              <ValidationPipelineFlow
                invoiceNumber={invoice.invoice_number}
                latestRun={latestRun}
                findings={activeFindings}
              />
            ) : rightMode === "po_match" ? (
              <div className="space-y-2.5 text-xs">
                {!po ? (
                  <p className="py-8 text-center text-slate-500">No PO linked.</p>
                ) : (
                  poComparisonRows.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-[#24344D] dark:bg-[#101A2B]"
                    >
                      <div>
                        <p className="font-semibold">{r.label}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          PO: {r.poVal} | Invoice: {r.invVal}
                        </p>
                      </div>
                      <StatusBadge status={r.match ? "PASSED" : "FAILED"} />
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-5 text-xs">
                {/* Structured Header Fields */}
                <div className="divide-y divide-slate-100 dark:divide-[#24344D]">
                  {[
                    ["Invoice Number", invoice.invoice_number],
                    ["Invoice Date", formatDate(invoice.invoice_date)],
                    ["Due Date", formatDate(invoice.due_date)],
                    ["Supplier", invoice.supplier_name],
                    ["Supplier GSTIN", invoice.supplier_gstin || "Not supplied"],
                    ["Buyer", invoice.buyer_name || "—"],
                    ["PO Reference", invoice.po_number || invoice.po_reference_text || "None"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-2">
                      <span className="text-[#667085] dark:text-[#9DAEC3]">{k}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#101828] dark:text-[#F4F7FC]">
                          {v}
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#19B88A]" />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Line Items */}
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Line Items ({invoice.lines.length})
                  </p>
                  <div className="space-y-2">
                    {invoice.lines.map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-2.5 dark:border-[#24344D] dark:bg-[#101A2B]"
                      >
                        <div>
                          <p className="font-semibold text-[#101828] dark:text-[#F4F7FC]">
                            {l.description}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {l.item_code || "-"} • {Number(l.quantity)} &times;{" "}
                            {formatCurrency(l.unit_price, invoice.currency)}
                          </p>
                        </div>
                        <span className="font-mono font-bold">
                          {formatCurrency(l.line_total, invoice.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals */}
                <TiltCard3D accent="spectrum" className="bg-[#F5F7FB] p-3 dark:bg-[#101A2B]">
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-mono font-semibold">
                      {formatCurrency(invoice.subtotal, invoice.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Tax</span>
                    <span className="font-mono font-semibold">
                      {formatCurrency(invoice.tax_amount, invoice.currency)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold dark:border-[#24344D]">
                    <span>Total Payable</span>
                    <span className="font-mono">
                      {formatCurrency(invoice.total_amount, invoice.currency)}
                    </span>
                  </div>
                </TiltCard3D>

                {/* Findings / Discrepancies */}
                {activeFindings.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#F16A73]">
                      Active Discrepancies ({activeFindings.length})
                    </p>
                    {activeFindings.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {f.severity === "ERROR" ? (
                              <AlertCircle className="h-3.5 w-3.5 text-[#F16A73]" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#F3B44B]" />
                            )}
                            <span>{f.title}</span>
                          </div>
                          <StatusBadge status={f.status} />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-[#9DAEC3]">
                          Exp: {f.expected_value || "-"} | Act: {f.actual_value || "-"}
                        </p>
                        {f.status === "OPEN" && (
                          <div className="mt-2 flex justify-end gap-1.5">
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
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Source-Grounded Verification Bar (Ref Image 2) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-[#24344D] dark:bg-[#101A2B]">
            <span className="text-[#667085] dark:text-[#9DAEC3]">
              {certData?.certificate
                ? `Certified: ${certData.certificate.certificate_code}`
                : "Deterministic verification ready"}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="violet"
                onClick={() =>
                  downloadProtectedFile(
                    `/api/v1/invoices/${invoice.id}/report?format=pdf`,
                    `firstpass-evidence-${invoice.invoice_number}.pdf`
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> Export PDF
              </Button>
              {invoice.status === "READY_FOR_SUBMISSION" && (
                <>
                  <Button size="sm" variant="emerald" onClick={() => certMut.mutate()}>
                    <Award className="h-3.5 w-3.5" /> Certify
                  </Button>
                  <Button size="sm" variant="spectrum" onClick={() => statusMut.mutate("mark-submitted")}>
                    <Send className="h-3.5 w-3.5" /> Mark Submitted
                  </Button>
                </>
              )}
              {invoice.status === "SUBMITTED" && (
                <Button size="sm" variant="primary" onClick={() => statusMut.mutate("mark-acknowledged")}>
                  Record Acknowledged
                </Button>
              )}
              {invoice.status === "ACKNOWLEDGED" && (
                <Button size="sm" variant="emerald" onClick={() => statusMut.mutate("mark-paid")}>
                  Record Paid
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Invoice Fields" maxWidth="max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              value={editHeader.invoice_number}
              onChange={(e) => setEditHeader({ ...editHeader, invoice_number: e.target.value })}
            />
            <Input
              placeholder="Supplier GSTIN"
              value={editHeader.supplier_gstin}
              onChange={(e) => setEditHeader({ ...editHeader, supplier_gstin: e.target.value })}
            />
          </div>
          {editLines.map((line, idx) => (
            <div key={idx} className="grid gap-2 rounded-lg border p-2.5 dark:border-[#24344D] sm:grid-cols-12">
              <div className="sm:col-span-2">
                <Input
                  value={line.item_code}
                  onChange={(e) => {
                    const n = [...editLines];
                    n[idx].item_code = e.target.value;
                    setEditLines(n);
                  }}
                />
              </div>
              <div className="sm:col-span-4">
                <Input
                  value={line.description}
                  onChange={(e) => {
                    const n = [...editLines];
                    n[idx].description = e.target.value;
                    setEditLines(n);
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  value={line.quantity}
                  onChange={(e) => {
                    const n = [...editLines];
                    n[idx].quantity = e.target.value;
                    setEditLines(n);
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  value={line.unit_price}
                  onChange={(e) => {
                    const n = [...editLines];
                    n[idx].unit_price = e.target.value;
                    setEditLines(n);
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  value={line.tax_rate}
                  onChange={(e) => {
                    const n = [...editLines];
                    n[idx].tax_rate = e.target.value;
                    setEditLines(n);
                  }}
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Supporting Document">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadMut.mutate();
          }}
          className="space-y-4"
        >
          <Select value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
            <option value="DELIVERY_PROOF">Delivery Proof</option>
            <option value="INVOICE_PDF">Invoice PDF</option>
            <option value="PURCHASE_ORDER">Purchase Order</option>
            <option value="GOODS_RECEIPT">Goods Receipt Note</option>
            <option value="QUALITY_CERTIFICATE">Quality Certificate</option>
          </Select>
          <input
            type="file"
            required
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            className="block w-full text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!uploadFile}>
              Upload
            </Button>
          </div>
        </form>
      </Modal>

      {/* Finding Modal */}
      <Modal
        open={Boolean(findingModal)}
        onClose={() => setFindingModal(null)}
        title={findingModal?.mode === "waive" ? "Waive Finding" : "Resolve Finding"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            findingActionMut.mutate();
          }}
          className="space-y-4"
        >
          <Textarea
            required
            rows={3}
            placeholder="Mandatory audit justification..."
            value={resolutionReason}
            onChange={(e) => setResolutionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFindingModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Confirm</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
