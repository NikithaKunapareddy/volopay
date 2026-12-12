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
  ExternalLink,
  FileText,
  GitCompare,
  Play,
  Send,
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

type DetailTab = "validation" | "po_match" | "overview" | "documents" | "certificate" | "activity";

const LIFECYCLE_STAGES = [
  "DRAFT",
  "READY_FOR_SUBMISSION",
  "SUBMITTED",
  "ACKNOWLEDGED",
  "PAID",
];

export default function InvoiceDetailWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const [tab, setTab] = useState<DetailTab>("validation");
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

  const { data: compare } = useQuery({
    queryKey: ["invoice-compare", id],
    queryFn: () =>
      apiFetch<{
        has_comparison: boolean;
        previous_run_number?: number;
        previous_status?: string;
        latest_run_number?: number;
        latest_status?: string;
        resolved_since_previous?: { finding_code: string; title: string }[];
        new_findings?: { finding_code: string; title: string }[];
      }>(`/api/v1/invoices/${id}/validation-compare`),
  });

  const { data: checklist } = useQuery({
    queryKey: ["invoice-checklist", id],
    queryFn: () => apiFetch<SubmissionChecklist>(`/api/v1/invoices/${id}/checklist`),
  });

  const { data: certData } = useQuery({
    queryKey: ["invoice-cert", id],
    queryFn: () =>
      apiFetch<{
        certificate: {
          certificate_code: string;
          overall_readiness: string;
          rule_config_version: number;
          passed_checks: number;
          failed_checks: number;
          warning_checks: number;
          documents_verified: string[];
          issued_at: string;
        } | null;
      }>(`/api/v1/invoices/${id}/certificate`),
  });

  const { data: activity } = useQuery({
    queryKey: ["invoice-activity", id],
    queryFn: () => apiFetch<ActivityEvent[]>(`/api/v1/activity?entity_type=INVOICE&entity_id=${id}`),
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
      .then((r) => {
        if (active) setPreviewUrl(r.download_url);
      })
      .catch(() => {
        if (active) setPreviewUrl(null);
      });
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
    qc.invalidateQueries({ queryKey: ["invoice-compare", id] });
    qc.invalidateQueries({ queryKey: ["invoice-checklist", id] });
    qc.invalidateQueries({ queryKey: ["invoice-cert", id] });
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
        text: `Validation Run #${run.run_number}: ${run.overall_status.replace(/_/g, " ")} (${run.passed_checks}/${run.total_checks} checks passed).`,
      });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Validation failed" }),
  });

  const certMut = useMutation({
    mutationFn: () => apiFetch(`/api/v1/invoices/${id}/certificate`, { method: "POST" }),
    onSuccess: () => {
      refreshAll();
      setTab("certificate");
      setBanner({ type: "ok", text: "Readiness Certificate issued and stored." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Certification failed" }),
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
      setBanner({ type: "ok", text: "Invoice updated. Re-run validation to certify readiness." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Update failed" }),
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
      setBanner({ type: "ok", text: "Document uploaded securely." });
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Upload failed" }),
  });

  const deleteDocMut = useMutation({
    mutationFn: (docId: string) => apiFetch(`/api/v1/documents/${docId}`, { method: "DELETE" }),
    onSuccess: () => refreshAll(),
  });

  const findingActionMut = useMutation({
    mutationFn: () => {
      if (!findingModal) throw new Error("No finding");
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
    },
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Action failed" }),
  });

  const statusMut = useMutation({
    mutationFn: (action: "mark-ready" | "mark-submitted" | "mark-acknowledged" | "mark-disputed" | "mark-paid") =>
      apiFetch(`/api/v1/invoices/${id}/${action}`, { method: "POST" }),
    onSuccess: () => refreshAll(),
    onError: (e) => setBanner({ type: "err", text: e instanceof Error ? e.message : "Transition failed" }),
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
      if (!m) {
        rows.push({
          label: `${invLine.item_code || invLine.description} (Match)`,
          poVal: "Not on PO",
          invVal: invLine.description,
          match: false,
        });
        continue;
      }
      const poQty = Number(m.remaining_quantity || m.ordered_quantity);
      const invQty = Number(invLine.quantity);
      rows.push({
        label: `${m.item_code || m.description} — Qty`,
        poVal: String(Number(m.ordered_quantity)),
        invVal: String(invQty),
        match: invQty <= poQty && invQty > 0,
      });
      const poPrice = Number(m.unit_price);
      const invPrice = Number(invLine.unit_price);
      rows.push({
        label: `${m.item_code || m.description} — Unit Price`,
        poVal: formatCurrency(poPrice, po.currency),
        invVal: formatCurrency(invPrice, invoice.currency),
        match: Math.abs(poPrice - invPrice) < 0.01,
      });
    }
    return rows;
  }, [invoice, po]);

  if (isLoading || !invoice) {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-500">Loading investigation workspace...</Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-3">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoice Cases
        </Link>
      </div>

      <PageHeader
        title={`Invoice ${invoice.invoice_number}`}
        subtitle={`${invoice.supplier_name} → ${invoice.buyer_name} • ${formatCurrency(
          invoice.total_amount,
          invoice.currency
        )}`}
        actions={
          <>
            <StatusBadge status={invoice.status} />
            <Button variant="outline" size="sm" onClick={openEditModal}>
              <Edit3 className="h-3.5 w-3.5" /> Edit
            </Button>
            <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Upload
            </Button>
            <Button size="sm" onClick={() => validateMut.mutate()} disabled={validateMut.isPending}>
              <Play className="h-3.5 w-3.5" />
              {validateMut.isPending ? "Validating..." : "Run Validation"}
            </Button>
          </>
        }
      />

      {/* Visual Lifecycle Stepper */}
      <Card className="mb-5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            {LIFECYCLE_STAGES.map((st, idx) => {
              const active = invoice.status === st;
              const currentIdx = LIFECYCLE_STAGES.indexOf(invoice.status);
              const completed = currentIdx > idx;
              return (
                <span
                  key={st}
                  className={`rounded-lg px-2.5 py-1 ${
                    active
                      ? "bg-[#315EF5] text-white"
                      : completed
                        ? "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {st.replace(/_/g, " ")}
                </span>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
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
              <Download className="h-3.5 w-3.5" /> Evidence PDF
            </Button>
            {invoice.status === "READY_FOR_SUBMISSION" && (
              <>
                <Button size="sm" variant="outline" onClick={() => certMut.mutate()}>
                  <Award className="h-3.5 w-3.5 text-teal-600" /> Certify Readiness
                </Button>
                <Button size="sm" onClick={() => statusMut.mutate("mark-submitted")}>
                  <Send className="h-3.5 w-3.5" /> Mark Submitted
                </Button>
              </>
            )}
            {invoice.status === "SUBMITTED" && (
              <Button size="sm" onClick={() => statusMut.mutate("mark-acknowledged")}>
                Record Acknowledged
              </Button>
            )}
            {invoice.status === "ACKNOWLEDGED" && (
              <Button size="sm" onClick={() => statusMut.mutate("mark-paid")}>
                Record Paid
              </Button>
            )}
          </div>
        </div>
      </Card>

      {banner && (
        <div
          className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-xs font-semibold opacity-70">
            Dismiss
          </button>
        </div>
      )}

      {/* Split-Screen Investigation Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Panel: Embedded Document Viewer */}
        <Card className="flex flex-col overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Document Previewer
            </span>
            {invoice.documents.length > 0 && (
              <Select
                className="w-48 py-1 text-xs"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
              >
                {invoice.documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.document_type}: {d.file_name}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div className="flex min-h-[460px] flex-1 flex-col items-center justify-center bg-slate-100/70 p-3 dark:bg-slate-950">
            {!selectedDoc || !previewUrl ? (
              <div className="text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No document attached yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Upload an invoice PDF or delivery proof to inspect it side-by-side.
                </p>
                <Button size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Upload Document
                </Button>
              </div>
            ) : selectedDoc.mime_type.startsWith("image/") ? (
              <img
                src={previewUrl}
                alt={selectedDoc.file_name}
                className="max-h-[520px] rounded-lg object-contain shadow"
              />
            ) : (
              <iframe
                src={previewUrl}
                title={selectedDoc.file_name}
                className="h-[520px] w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800"
              />
            )}
          </div>
        </Card>

        {/* Right Panel: 6 Investigation Tabs */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ["validation", "Validation"],
                ["po_match", "PO Match"],
                ["overview", "Overview"],
                ["documents", `Documents (${invoice.documents.length})`],
                ["certificate", "Certificate"],
                ["activity", "Activity"],
              ] as [DetailTab, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  tab === k
                    ? "bg-[#315EF5] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "validation" && (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Deterministic Validation Findings
                  </h2>
                  <p className="text-xs text-slate-500">
                    {latestRun
                      ? `Run #${latestRun.run_number} • ${latestRun.passed_checks}/${latestRun.total_checks} checks passed`
                      : "Not validated yet"}
                  </p>
                </div>
                {latestRun && <StatusBadge status={latestRun.overall_status} />}
              </div>

              {compare?.has_comparison && (
                <div className="flex items-center gap-2 border-b border-slate-200 bg-blue-50/70 px-5 py-2.5 text-xs text-blue-900 dark:border-slate-800 dark:bg-blue-950/40 dark:text-blue-200">
                  <GitCompare className="h-4 w-4 shrink-0" />
                  <span>
                    Run #{compare.previous_run_number} ({compare.previous_status}) → Run #
                    {compare.latest_run_number} ({compare.latest_status}):{" "}
                    <strong>{compare.resolved_since_previous?.length || 0} resolved</strong>,{" "}
                    <strong>{compare.new_findings?.length || 0} new</strong>.
                  </span>
                </div>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {!latestRun ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Click &ldquo;Run Validation&rdquo; to evaluate all 11 deterministic rules.
                  </div>
                ) : activeFindings.length === 0 ? (
                  <div className="flex items-center gap-3 bg-teal-50/70 p-6 text-sm text-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
                    <CheckCircle2 className="h-5 w-5 text-teal-600" />
                    <span>All buyer validation checks passed. Zero active blockers.</span>
                  </div>
                ) : (
                  activeFindings.map((f) => (
                    <div key={f.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {f.severity === "ERROR" ? (
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {f.title}
                              </span>
                              <StatusBadge status={f.severity} />
                              <StatusBadge status={f.status} />
                            </div>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                              {f.description}
                            </p>
                            {(f.expected_value || f.actual_value) && (
                              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                                <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                                  Expected: <strong>{f.expected_value}</strong>
                                </span>
                                <span className="rounded bg-red-50 px-2 py-0.5 text-red-800 dark:bg-red-950/60 dark:text-red-300">
                                  Actual: <strong>{f.actual_value}</strong>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        {f.status === "OPEN" && (
                          <div className="flex gap-1">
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
          )}

          {tab === "po_match" && (
            <Card className="overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Purchase Order Comparison {po ? `(${po.po_number})` : ""}
                </h2>
              </div>
              {!po ? (
                <div className="p-6 text-xs text-slate-500">No PO linked to this invoice.</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      <th className="px-4 py-2.5">Field</th>
                      <th className="px-4 py-2.5 text-right">PO</th>
                      <th className="px-4 py-2.5 text-right">Invoice</th>
                      <th className="px-4 py-2.5 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {poComparisonRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-medium">{row.label}</td>
                        <td className="px-4 py-2.5 text-right text-slate-500">{row.poVal}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{row.invVal}</td>
                        <td className="px-4 py-2.5 text-right">
                          <StatusBadge status={row.match ? "PASSED" : "FAILED"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}

          {tab === "overview" && (
            <Card className="p-5 space-y-4">
              <div className="grid gap-3 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-slate-500">Invoice Date</p>
                  <p className="font-semibold">{formatDate(invoice.invoice_date)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Due Date</p>
                  <p className="font-semibold">{formatDate(invoice.due_date)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Supplier GSTIN</p>
                  <p className="font-mono font-semibold">{invoice.supplier_gstin || "Not provided"}</p>
                </div>
              </div>
              <div className="overflow-x-auto border-t border-slate-200 pt-3 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="py-2">SKU</th>
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Unit Price</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {invoice.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 font-mono">{l.item_code || "-"}</td>
                        <td className="py-2">{l.description}</td>
                        <td className="py-2 text-right">{Number(l.quantity)}</td>
                        <td className="py-2 text-right">{formatCurrency(l.unit_price, invoice.currency)}</td>
                        <td className="py-2 text-right font-semibold">
                          {formatCurrency(l.line_total, invoice.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === "documents" && (
            <Card className="p-5 space-y-4">
              {checklist && checklist.required_documents.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Buyer Required Documents
                  </p>
                  {checklist.required_documents.map((req) => (
                    <div
                      key={req.document_type}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <span>{req.document_type.replace(/_/g, " ")}</span>
                      <StatusBadge status={req.uploaded ? "PASSED" : "FAILED"} />
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {invoice.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <button
                      onClick={() => setSelectedDocId(doc.id)}
                      className="text-left font-semibold text-[#315EF5] hover:underline"
                    >
                      {doc.file_name} ({doc.document_type} • {formatBytes(doc.file_size)})
                    </button>
                    <div className="flex items-center gap-2">
                      {previewUrl && selectedDocId === doc.id && (
                        <a href={previewUrl} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                        </a>
                      )}
                      <button
                        onClick={() => deleteDocMut.mutate(doc.id)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === "certificate" && (
            <Card className="p-5">
              {!certData?.certificate ? (
                <div className="text-center py-6">
                  <Award className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-white">
                    No Readiness Certificate Issued Yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Certificates can be issued once all mandatory blocking checks pass.
                  </p>
                  {invoice.status === "READY_FOR_SUBMISSION" && (
                    <Button size="sm" className="mt-4" onClick={() => certMut.mutate()}>
                      Issue Readiness Certificate
                    </Button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 text-xs dark:border-teal-900 dark:bg-teal-950/40">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-teal-800 dark:text-teal-300">
                      {certData.certificate.certificate_code}
                    </span>
                    <StatusBadge status={certData.certificate.overall_readiness} />
                  </div>
                  <p className="mt-2 text-slate-700 dark:text-slate-300">
                    Issued at {formatDateTime(certData.certificate.issued_at)} • Buyer Rule Version v
                    {certData.certificate.rule_config_version}
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    Checks Passed: {certData.certificate.passed_checks} | Failed:{" "}
                    {certData.certificate.failed_checks} | Warnings:{" "}
                    {certData.certificate.warning_checks}
                  </p>
                </div>
              )}
            </Card>
          )}

          {tab === "activity" && (
            <Card className="p-5 space-y-3">
              {(activity || []).map((ev) => (
                <div
                  key={ev.id}
                  className="border-l-2 border-slate-200 pl-3 text-xs dark:border-slate-700"
                >
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {ev.actor_label || "System"}
                    </span>
                    <span>{formatDateTime(ev.created_at)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-700 dark:text-slate-300">{ev.description}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>

      {/* Edit Modal */}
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
              <label className="mb-1 block text-xs font-medium">Invoice Number</label>
              <Input
                value={editHeader.invoice_number}
                onChange={(e) => setEditHeader({ ...editHeader, invoice_number: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Supplier GSTIN</label>
              <Input
                value={editHeader.supplier_gstin}
                onChange={(e) => setEditHeader({ ...editHeader, supplier_gstin: e.target.value })}
              />
            </div>
          </div>
          {editLines.map((line, idx) => (
            <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800 sm:grid-cols-12">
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
            <Button type="submit" disabled={editMut.isPending}>
              Save Changes
            </Button>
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
            <option value="SIGNED_INVOICE">Signed Invoice</option>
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
            <Button type="submit" disabled={!uploadFile || uploadMut.isPending}>
              Upload
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resolve/Waive Modal */}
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
            placeholder="Audit reason..."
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
