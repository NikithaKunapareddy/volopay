"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Eye,
  FileText,
  GitBranch,
  History,
  Play,
  Send,
  ShieldCheck,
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
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import {
  InvoiceDetail,
  PurchaseOrder,
  ValidationFinding,
  ValidationRun,
} from "@/types";

type SourceFieldKey =
  | "invoice_number"
  | "invoice_date"
  | "due_date"
  | "supplier_name"
  | "supplier_gstin"
  | "buyer_name"
  | "po_reference"
  | "subtotal"
  | "tax_amount"
  | "total_amount";

interface ConnectorLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export default function InvoiceDocumentAndPipelineWorkspace() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const splitContainerRef = useRef<HTMLDivElement>(null);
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
  const [leftMode, setLeftMode] = useState<"sheet" | "file">("sheet");
  const [rightMode, setRightMode] = useState<"fields" | "po_match" | "pipeline" | "runs">("fields");
  const [activeField, setActiveField] = useState<SourceFieldKey>("total_amount");
  const [acceptedFields, setAcceptedFields] = useState<Record<string, boolean>>({});
  const [connector, setConnector] = useState<ConnectorLine | null>(null);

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
      setLeftMode("file");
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
  const activeFindings = useMemo(() => latestRun?.findings || [], [latestRun?.findings]);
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

  const structuredFields = useMemo(() => {
    if (!invoice) return [];
    const hasOpen = (cat: string) =>
      activeFindings.some((f) => f.status === "OPEN" && f.category.includes(cat));
    return [
      {
        key: "invoice_number" as SourceFieldKey,
        label: "Invoice Number",
        value: invoice.invoice_number,
        sourceBox: "Top-Right Invoice Metadata Block",
        hasIssue: hasOpen("DUPLICATE"),
      },
      {
        key: "invoice_date" as SourceFieldKey,
        label: "Invoice Date",
        value: formatDate(invoice.invoice_date),
        sourceBox: "Top-Right Invoice Metadata Block",
        hasIssue: hasOpen("DATE"),
      },
      {
        key: "due_date" as SourceFieldKey,
        label: "Due Date",
        value: formatDate(invoice.due_date),
        sourceBox: "Top-Right Invoice Metadata Block",
        hasIssue: false,
      },
      {
        key: "supplier_name" as SourceFieldKey,
        label: "Supplier Entity",
        value: invoice.supplier_name,
        sourceBox: "Top-Left Seller Header Block",
        hasIssue: false,
      },
      {
        key: "supplier_gstin" as SourceFieldKey,
        label: "Supplier GSTIN",
        value: invoice.supplier_gstin || "Not supplied",
        sourceBox: "Top-Left Seller Tax Registration",
        hasIssue: hasOpen("GSTIN"),
      },
      {
        key: "buyer_name" as SourceFieldKey,
        label: "Corporate Buyer",
        value: invoice.buyer_name || "—",
        sourceBox: "Bill-To Corporate Recipient Block",
        hasIssue: false,
      },
      {
        key: "po_reference" as SourceFieldKey,
        label: "PO Reference",
        value: invoice.po_number || invoice.po_reference_text || "Missing PO",
        sourceBox: "Top-Right Reference Block",
        hasIssue: hasOpen("PURCHASE_ORDER") || hasOpen("PO_MATCH"),
      },
      {
        key: "subtotal" as SourceFieldKey,
        label: "Subtotal",
        value: formatCurrency(invoice.subtotal, invoice.currency),
        sourceBox: "Summary Financial Block",
        hasIssue: hasOpen("ARITHMETIC"),
      },
      {
        key: "tax_amount" as SourceFieldKey,
        label: "Tax Total",
        value: formatCurrency(invoice.tax_amount, invoice.currency),
        sourceBox: "Summary Financial Block",
        hasIssue: hasOpen("ARITHMETIC"),
      },
      {
        key: "total_amount" as SourceFieldKey,
        label: "Total Payable",
        value: formatCurrency(invoice.total_amount, invoice.currency),
        sourceBox: "Bottom-Right Total Box",
        hasIssue: hasOpen("ARITHMETIC") || hasOpen("PRICE"),
      },
    ];
  }, [invoice, activeFindings]);

  // Real DOM-measured SVG source connector between Left White Sheet & Right Extracted Field Row
  const computeConnector = useCallback(() => {
    const container = splitContainerRef.current;
    if (!container || leftMode !== "sheet" || rightMode !== "fields") {
      setConnector(null);
      return;
    }
    const leftEl = container.querySelector(`[data-doc-field="${activeField}"]`);
    const rightEl = container.querySelector(`[data-right-field="${activeField}"]`);
    if (!leftEl || !rightEl) {
      setConnector(null);
      return;
    }
    const cRect = container.getBoundingClientRect();
    const lRect = leftEl.getBoundingClientRect();
    const rRect = rightEl.getBoundingClientRect();
    if (lRect.width === 0 || rRect.width === 0 || window.innerWidth < 1024) {
      setConnector(null);
      return;
    }
    const fieldMeta = structuredFields.find((f) => f.key === activeField);
    setConnector({
      x1: lRect.right - cRect.left,
      y1: lRect.top + lRect.height / 2 - cRect.top,
      x2: rRect.left - cRect.left,
      y2: rRect.top + rRect.height / 2 - cRect.top,
      color: fieldMeta?.hasIssue ? "#F16A73" : acceptedFields[activeField] ? "#10B981" : "#3578F6",
    });
  }, [activeField, leftMode, rightMode, structuredFields, acceptedFields]);

  useEffect(() => {
    const timer = setTimeout(computeConnector, 60);
    window.addEventListener("resize", computeConnector);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", computeConnector);
    };
  }, [computeConnector, invoice]);

  if (isLoading || !invoice) {
    return (
      <AppShell>
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200/40 dark:bg-[#152238]" />
      </AppShell>
    );
  }

  const verifiedCount = structuredFields.filter(
    (f) => !f.hasIssue || acceptedFields[f.key]
  ).length;
  const activeFieldObj = structuredFields.find((f) => f.key === activeField);

  const highlightCls = (key: SourceFieldKey) => {
    const isSel = activeField === key;
    const isBad = structuredFields.find((f) => f.key === key)?.hasIssue;
    if (isSel) {
      return isBad
        ? "ring-2 ring-[#F16A73] bg-rose-50/90 text-rose-950"
        : "ring-2 ring-[#3578F6] bg-blue-50/90 text-blue-950";
    }
    return isBad
      ? "border border-dashed border-rose-300 bg-rose-50/40 hover:border-rose-500"
      : "border border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/30";
  };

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
          <div className="hidden h-9 w-10 overflow-hidden rounded-lg border border-slate-200/70 bg-[#0B1220] dark:border-[#24344D] sm:block">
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
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* SPLIT-SCREEN SOURCE-MAPPED DOCUMENT INSPECTOR (Nexora + React Flow Reference) */}
      <div ref={splitContainerRef} className="relative grid gap-5 lg:grid-cols-12">
        {/* Real DOM-Calculated Source Mapping SVG Beam Overlay */}
        {connector && (
          <svg
            className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full lg:block"
            aria-hidden="true"
          >
            <path
              d={`M ${connector.x1} ${connector.y1} C ${(connector.x1 + connector.x2) / 2} ${connector.y1}, ${(connector.x1 + connector.x2) / 2} ${connector.y2}, ${connector.x2} ${connector.y2}`}
              fill="none"
              stroke={connector.color}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <circle cx={connector.x1} cy={connector.y1} r="4" fill={connector.color} />
            <circle cx={connector.x2} cy={connector.y2} r="4" fill={connector.color} />
          </svg>
        )}

        {/* LEFT PANEL: Crisp White Document Canvas (Always White for Readability) */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#24344D] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#101A2B] px-4 py-2.5 text-xs text-white">
            <div className="flex items-center gap-1 rounded-lg bg-[#0B1220] p-0.5">
              <button
                onClick={() => setLeftMode("sheet")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  leftMode === "sheet" ? "bg-[#3578F6] text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                <Eye className="h-3 w-3" /> Source Sheet
              </button>
              <button
                onClick={() => setLeftMode("file")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  leftMode === "file" ? "bg-[#3578F6] text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                <FileText className="h-3 w-3" /> Uploaded Files ({invoice.documents.length})
              </button>
            </div>

            {leftMode === "file" ? (
              <div className="flex items-center gap-2">
                {invoice.documents.length > 0 && (
                  <select
                    value={selectedDocId}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="max-w-[160px] truncate rounded bg-[#1C2B42] px-2 py-1 text-[11px] text-white focus:outline-none"
                  >
                    {invoice.documents.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.document_type}: {d.file_name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  onClick={() => setZoom((z) => Math.max(75, z - 25))}
                  className="p-1 hover:text-[#39D6E8]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-[11px]">{zoom}%</span>
                <button
                  onClick={() => setZoom((z) => Math.min(150, z + 25))}
                  className="p-1 hover:text-[#39D6E8]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <span className="font-mono text-[11px] text-[#39D6E8]">
                Click any highlighted box to trace field
              </span>
            )}
          </div>

          {/* Crisp White Canvas */}
          <div className="flex min-h-[560px] flex-1 items-start justify-center overflow-auto bg-slate-100/70 p-4">
            {leftMode === "file" ? (
              !selectedDoc || !previewUrl ? (
                <div className="my-auto text-center text-slate-600">
                  <FileText className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold">No uploaded file selected</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Upload the invoice PDF or delivery proof to view it directly.
                  </p>
                  <Button variant="violet" size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                    <Upload className="h-3.5 w-3.5" /> Attach Document
                  </Button>
                </div>
              ) : selectedDoc.mime_type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={selectedDoc.file_name}
                  style={{ transform: `scale(${zoom / 100})` }}
                  className="max-h-[520px] rounded bg-white object-contain shadow-md"
                />
              ) : (
                <iframe
                  src={previewUrl}
                  title={selectedDoc.file_name}
                  style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
                  className="h-[520px] w-full rounded border border-slate-200 bg-white shadow-md"
                />
              )
            ) : (
              /* Clean White Source-Mapped Invoice Sheet (Nexora Visual Style) */
              <div className="w-full rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3578F6] text-xs font-bold text-white">
                        {invoice.supplier_name.slice(0, 2).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        data-doc-field="supplier_name"
                        onClick={() => setActiveField("supplier_name")}
                        className={`rounded-md px-2 py-0.5 text-left text-sm font-bold transition-all ${highlightCls("supplier_name")}`}
                      >
                        {invoice.supplier_name}
                      </button>
                    </div>
                    <button
                      type="button"
                      data-doc-field="supplier_gstin"
                      onClick={() => setActiveField("supplier_gstin")}
                      className={`block rounded px-2 py-0.5 font-mono text-[11px] transition-all ${highlightCls("supplier_gstin")}`}
                    >
                      GSTIN: {invoice.supplier_gstin || "Not supplied"}
                    </button>
                    <div className="pt-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Bill To Buyer
                      </span>
                      <button
                        type="button"
                        data-doc-field="buyer_name"
                        onClick={() => setActiveField("buyer_name")}
                        className={`mt-0.5 block rounded px-2 py-0.5 text-xs font-semibold transition-all ${highlightCls("buyer_name")}`}
                      >
                        {invoice.buyer_name || "Corporate Buyer"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-right text-xs">
                    <p className="text-lg font-extrabold tracking-widest text-slate-800">INVOICE</p>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-slate-400">Invoice #</span>
                      <button
                        type="button"
                        data-doc-field="invoice_number"
                        onClick={() => setActiveField("invoice_number")}
                        className={`rounded px-2 py-0.5 font-mono font-bold transition-all ${highlightCls("invoice_number")}`}
                      >
                        {invoice.invoice_number}
                      </button>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-slate-400">Date</span>
                      <button
                        type="button"
                        data-doc-field="invoice_date"
                        onClick={() => setActiveField("invoice_date")}
                        className={`rounded px-2 py-0.5 font-mono transition-all ${highlightCls("invoice_date")}`}
                      >
                        {formatDate(invoice.invoice_date)}
                      </button>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-slate-400">Due</span>
                      <button
                        type="button"
                        data-doc-field="due_date"
                        onClick={() => setActiveField("due_date")}
                        className={`rounded px-2 py-0.5 font-mono transition-all ${highlightCls("due_date")}`}
                      >
                        {formatDate(invoice.due_date)}
                      </button>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-slate-400">PO Ref</span>
                      <button
                        type="button"
                        data-doc-field="po_reference"
                        onClick={() => setActiveField("po_reference")}
                        className={`rounded px-2 py-0.5 font-mono font-semibold transition-all ${highlightCls("po_reference")}`}
                      >
                        {invoice.po_number || invoice.po_reference_text || "Missing"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Line Items Visual Strip (Div Layout, Zero Plain Table) */}
                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-12 border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span className="col-span-6">Description</span>
                    <span className="col-span-2 text-right">Qty</span>
                    <span className="col-span-2 text-right">Rate</span>
                    <span className="col-span-2 text-right">Amount</span>
                  </div>
                  {invoice.lines.map((l) => (
                    <div
                      key={l.id}
                      className="grid grid-cols-12 items-center rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 text-xs"
                    >
                      <div className="col-span-6 pr-2">
                        <p className="font-semibold text-slate-800">{l.description}</p>
                        <p className="font-mono text-[10px] text-slate-400">{l.item_code || "-"}</p>
                      </div>
                      <span className="col-span-2 text-right font-mono">{Number(l.quantity)}</span>
                      <span className="col-span-2 text-right font-mono">
                        {formatCurrency(l.unit_price, invoice.currency)}
                      </span>
                      <span className="col-span-2 text-right font-mono font-semibold">
                        {formatCurrency(l.line_total, invoice.currency)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Totals Block */}
                <div className="mt-5 flex justify-end">
                  <div className="w-60 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Subtotal</span>
                      <button
                        type="button"
                        data-doc-field="subtotal"
                        onClick={() => setActiveField("subtotal")}
                        className={`rounded px-2 py-0.5 font-mono font-semibold transition-all ${highlightCls("subtotal")}`}
                      >
                        {formatCurrency(invoice.subtotal, invoice.currency)}
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Tax</span>
                      <button
                        type="button"
                        data-doc-field="tax_amount"
                        onClick={() => setActiveField("tax_amount")}
                        className={`rounded px-2 py-0.5 font-mono font-semibold transition-all ${highlightCls("tax_amount")}`}
                      >
                        {formatCurrency(invoice.tax_amount, invoice.currency)}
                      </button>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                      <span className="font-bold text-slate-900">Total Payable</span>
                      <button
                        type="button"
                        data-doc-field="total_amount"
                        onClick={() => setActiveField("total_amount")}
                        className={`rounded-md px-2.5 py-1 font-mono text-sm font-bold transition-all ${highlightCls("total_amount")}`}
                      >
                        {formatCurrency(invoice.total_amount, invoice.currency)}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Extracted Source Fields + React Flow Pipeline + PO Match + Audit */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#24344D] dark:bg-[#152238] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-[#24344D]">
            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold dark:bg-[#0B1220]">
              {(
                [
                  ["fields", "Source Fields"],
                  ["po_match", "PO Match"],
                  ["pipeline", "Pipeline Graph"],
                  ["runs", "Run History"],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  onClick={() => setRightMode(tabKey)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-all ${
                    rightMode === tabKey
                      ? "bg-[#3578F6] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#9DAEC3] dark:hover:text-white"
                  }`}
                >
                  {tabKey === "pipeline" && <GitBranch className="h-3 w-3" />}
                  {tabKey === "runs" && <History className="h-3 w-3" />}
                  {label}
                </button>
              ))}
            </div>
            {latestRun && (
              <span className="rounded-full bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                {latestRun.passed_checks}/{latestRun.total_checks} checks passed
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
            ) : rightMode === "runs" ? (
              <div className="space-y-3 text-xs">
                {!runs?.length ? (
                  <p className="py-8 text-center text-slate-500">No validation runs executed yet.</p>
                ) : (
                  runs.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 p-3.5 dark:border-[#24344D] dark:bg-[#101A2B]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold">Run #{r.run_number}</span>
                        <StatusBadge status={r.overall_status} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-[#9DAEC3]">
                        {r.passed_checks}/{r.total_checks} passed • Executed{" "}
                        {formatDateTime(r.started_at)}
                      </p>
                    </div>
                  ))
                )}
              </div>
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
                        <p className="font-mono text-[11px] text-slate-500 dark:text-[#9DAEC3]">
                          PO: {r.poVal} | Invoice: {r.invVal}
                        </p>
                      </div>
                      <StatusBadge status={r.match ? "PASSED" : "FAILED"} />
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Inline Active Field Review Card (Nexora Reference Popover Style) */}
                {activeFieldObj && (
                  <TiltCard3D
                    accent={activeFieldObj.hasIssue ? "red" : "blue"}
                    className="border-blue-500/30 bg-blue-50/40 p-3.5 dark:bg-[#101A2B]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#3578F6]">
                          Active Field Review • {activeFieldObj.sourceBox}
                        </span>
                        <p className="mt-0.5 text-sm font-bold text-[#101828] dark:text-white">
                          {activeFieldObj.label}:{" "}
                          <span className="font-mono text-[#3578F6] dark:text-[#39D6E8]">
                            {activeFieldObj.value}
                          </span>
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="amber" onClick={openEditModal}>
                          Edit Value
                        </Button>
                        <Button
                          size="sm"
                          variant="emerald"
                          onClick={() =>
                            setAcceptedFields((p) => ({ ...p, [activeFieldObj.key]: true }))
                          }
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {acceptedFields[activeFieldObj.key] ? "Accepted" : "Accept"}
                        </Button>
                      </div>
                    </div>
                  </TiltCard3D>
                )}

                {/* Clickable Extracted Fields mapped to Left Canvas */}
                <div className="divide-y divide-slate-100 dark:divide-[#24344D]">
                  {structuredFields.map((f) => {
                    const isSel = activeField === f.key;
                    const isAccepted = !f.hasIssue || acceptedFields[f.key];
                    return (
                      <button
                        key={f.key}
                        type="button"
                        data-right-field={f.key}
                        onClick={() => {
                          setActiveField(f.key);
                          setLeftMode("sheet");
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors ${
                          isSel
                            ? "bg-blue-50/90 ring-1 ring-[#3578F6] dark:bg-[#1C2B42]"
                            : "hover:bg-slate-50 dark:hover:bg-[#101A2B]"
                        }`}
                      >
                        <span className="font-medium text-[#667085] dark:text-[#9DAEC3]">
                          {f.label}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#101828] dark:text-[#F4F7FC]">
                            {f.value}
                          </span>
                          {f.hasIssue && !acceptedFields[f.key] ? (
                            <AlertCircle className="h-3.5 w-3.5 text-[#F16A73]" />
                          ) : (
                            <CheckCircle2
                              className={`h-3.5 w-3.5 ${
                                isAccepted ? "text-[#10B981]" : "text-slate-400"
                              }`}
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Findings / Discrepancies */}
                {activeFindings.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#F16A73]">
                      Active Discrepancies ({activeFindings.length})
                    </p>
                    {activeFindings.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl border border-slate-200 p-3 dark:border-[#24344D] dark:bg-[#101A2B]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {f.severity === "ERROR" ? (
                              <AlertCircle className="h-3.5 w-3.5 text-[#F16A73]" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#F97316]" />
                            )}
                            <span className="font-semibold text-[#101828] dark:text-white">
                              {f.title}
                            </span>
                          </div>
                          <StatusBadge status={f.status} />
                        </div>
                        <p className="mt-1 text-[11px] text-[#667085] dark:text-[#9DAEC3]">
                          {f.description}
                        </p>
                        {f.status === "OPEN" && (
                          <div className="mt-2 flex gap-2">
                            <button
                              onClick={() => {
                                setResolutionReason("");
                                setFindingModal({ finding: f, mode: "resolve" });
                              }}
                              className="font-semibold text-[#10B981] hover:underline"
                            >
                              Resolve
                            </button>
                            <button
                              onClick={() => {
                                setResolutionReason("");
                                setFindingModal({ finding: f, mode: "waive" });
                              }}
                              className="font-semibold text-[#F97316] hover:underline"
                            >
                              Waive
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Source-Grounded Verification Bar (Nexora Reference) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-[#24344D] dark:bg-[#101A2B]">
            <span className="text-[#667085] dark:text-[#9DAEC3]">
              {certData?.certificate
                ? `Certified: ${certData.certificate.certificate_code}`
                : `${verifiedCount}/${structuredFields.length} fields source-verified`}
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
            <Button type="submit" variant="emerald">Save Changes</Button>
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
            <Button type="submit" variant="violet" disabled={!uploadFile}>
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
            <Button type="submit" variant="emerald">Confirm</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
