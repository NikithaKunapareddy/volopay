"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, Input, PageHeader, Select, TiltCard3D } from "@/components/ui/primitives";
import { FinancialCanvasWave } from "@/components/ui/FinancialCanvasWave";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/format";
import { BuyerProfile, DocumentItem, InvoiceSummary } from "@/types";

export default function DocumentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [docType, setDocType] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadInvoiceId, setUploadInvoiceId] = useState("");
  const [uploadDocType, setUploadDocType] = useState("DELIVERY_PROOF");
  const [dragOver, setDragOver] = useState(false);

  const { data: buyers } = useQuery({
    queryKey: ["buyers-docs"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: invoices } = useQuery({
    queryKey: ["invoices-for-doc-upload"],
    queryFn: () => apiFetch<InvoiceSummary[]>("/api/v1/invoices"),
  });

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["documents", search, buyerId, docType],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (buyerId) params.set("buyer_id", buyerId);
      if (docType) params.set("document_type", docType);
      return apiFetch<DocumentItem[]>(`/api/v1/documents?${params.toString()}`);
    },
  });

  useEffect(() => {
    if (docs.length > 0 && (!selectedDocId || !docs.some((d) => d.id === selectedDocId))) {
      setSelectedDocId(docs[0].id);
    }
  }, [docs, selectedDocId]);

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

  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const targetId = uploadInvoiceId || invoices?.[0]?.id;
      if (!targetId) throw new Error("Select an invoice case first");
      const fd = new FormData();
      fd.append("document_type", uploadDocType);
      fd.append("file", file);
      return apiFetch<DocumentItem>(`/api/v1/invoices/${targetId}/documents`, {
        method: "POST",
        body: fd,
      });
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      setSelectedDocId(created.id);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/documents/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const selectedDoc = docs.find((d) => d.id === selectedDocId) || null;

  return (
    <AppShell>
      <PageHeader
        title="Document Intelligence Library"
        subtitle="Upload, verify SHA-256 integrity, and preview supporting evidence across invoice cases."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Upload & Document List */}
        <div className="space-y-4 lg:col-span-5">
          <TiltCard3D accent="spectrum" className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quick Upload to Invoice Case
              </p>
              <div className="flex gap-1">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                <span className="h-2 w-2 rounded-full bg-[#3578F6]" />
                <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
                <span className="h-2 w-2 rounded-full bg-[#F97316]" />
              </div>
            </div>
            <FinancialCanvasWave className="h-9 w-full rounded-lg bg-slate-950/90" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Select
                value={uploadInvoiceId || invoices?.[0]?.id || ""}
                onChange={(e) => setUploadInvoiceId(e.target.value)}
              >
                {invoices?.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoice_number} ({inv.buyer_name})
                  </option>
                ))}
              </Select>
              <Select value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
                <option value="DELIVERY_PROOF">Delivery Proof</option>
                <option value="INVOICE_PDF">Invoice PDF</option>
                <option value="PURCHASE_ORDER">Purchase Order</option>
                <option value="GOODS_RECEIPT">Goods Receipt Note</option>
                <option value="QUALITY_CERTIFICATE">Quality Certificate</option>
                <option value="SIGNED_INVOICE">Signed Invoice</option>
              </Select>
            </div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) uploadMut.mutate(f);
              }}
              className={`flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                dragOver
                  ? "border-[#315EF5] bg-blue-50/50 dark:bg-blue-950/40"
                  : "border-slate-300 hover:border-slate-400 dark:border-slate-700"
              }`}
            >
              <UploadCloud className="h-6 w-6 text-[#315EF5]" />
              <span className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {uploadMut.isPending ? "Uploading..." : "Drop PDF/PNG/JPEG here or click to attach"}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadMut.mutate(f);
                  e.target.value = "";
                }}
              />
            </label>
          </TiltCard3D>

          <Card className="p-3 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search filename..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={buyerId} onChange={(e) => setBuyerId(e.target.value)}>
                <option value="">All Buyers</option>
                {buyers?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="">All Types</option>
                <option value="INVOICE_PDF">Invoice PDF</option>
                <option value="DELIVERY_PROOF">Delivery Proof</option>
                <option value="PURCHASE_ORDER">Purchase Order</option>
                <option value="GOODS_RECEIPT">Goods Receipt</option>
                <option value="QUALITY_CERTIFICATE">Quality Cert</option>
              </Select>
            </div>
          </Card>

          <div className="space-y-2">
            {isLoading ? (
              <Card className="p-6 text-center text-xs text-slate-500">Loading documents...</Card>
            ) : docs.length === 0 ? (
              <Card className="p-8 text-center">
                <FolderOpen className="mx-auto h-7 w-7 text-slate-400" />
                <p className="mt-2 text-xs text-slate-500">No stored documents match your filters.</p>
              </Card>
            ) : (
              docs.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                    selectedDocId === doc.id
                      ? "border-[#315EF5] bg-blue-50/70 shadow-sm dark:bg-blue-950/40"
                      : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[#315EF5]" />
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {doc.file_name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {doc.document_type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {doc.invoice_number} • {doc.buyer_name} • {formatBytes(doc.file_size)}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Live Document Previewer & Integrity Metadata */}
        <Card className="flex flex-col overflow-hidden lg:col-span-7">
          {!selectedDoc ? (
            <div className="flex min-h-[540px] flex-col items-center justify-center p-8 text-center">
              <FileText className="h-10 w-10 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Select or upload a document to inspect
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedDoc.file_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Linked to{" "}
                    <Link
                      href={`/invoices/${selectedDoc.invoice_id}`}
                      className="font-semibold text-[#315EF5] hover:underline"
                    >
                      {selectedDoc.invoice_number}
                    </Link>{" "}
                    • {formatDateTime(selectedDoc.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Signed URL
                    </a>
                  )}
                  <button
                    onClick={() => deleteMut.mutate(selectedDoc.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete document"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                <span>
                  SHA-256: <code className="font-mono">{selectedDoc.sha256_hash.slice(0, 28)}...</code>
                </span>
              </div>

              <div className="flex flex-1 items-center justify-center bg-slate-100/60 p-3 dark:bg-slate-950">
                {previewUrl ? (
                  selectedDoc.mime_type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt={selectedDoc.file_name}
                      className="max-h-[500px] rounded-lg object-contain shadow"
                    />
                  ) : (
                    <iframe
                      src={previewUrl}
                      title={selectedDoc.file_name}
                      className="h-[500px] w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800"
                    />
                  )
                ) : (
                  <p className="text-xs text-slate-500">Generating signed preview URL...</p>
                )}
              </div>
            </>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
