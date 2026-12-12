"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, Input, PageHeader, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/format";
import { BuyerProfile, DocumentItem } from "@/types";

export default function DocumentsPage() {
  const [search, setSearch] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [docType, setDocType] = useState("");

  const { data: buyers } = useQuery({
    queryKey: ["buyers-docs"],
    queryFn: () => apiFetch<BuyerProfile[]>("/api/v1/buyers"),
  });

  const { data: docs, isLoading } = useQuery({
    queryKey: ["documents", search, buyerId, docType],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (buyerId) params.set("buyer_id", buyerId);
      if (docType) params.set("document_type", docType);
      return apiFetch<DocumentItem[]>(`/api/v1/documents?${params.toString()}`);
    },
  });

  const openSigned = async (docId: string) => {
    const res = await apiFetch<{ download_url: string }>(`/api/v1/documents/${docId}/download-url`);
    window.open(res.download_url, "_blank", "noopener,noreferrer");
  };

  return (
    <AppShell>
      <PageHeader
        title="Documents"
        subtitle="Private workspace storage for invoices, purchase orders, GRNs, and delivery proofs."
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={buyerId} onChange={(e) => setBuyerId(e.target.value)}>
            <option value="">All Buyers</option>
            {buyers?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
            <option value="">All Document Types</option>
            <option value="INVOICE_PDF">Invoice PDF</option>
            <option value="PURCHASE_ORDER">Purchase Order</option>
            <option value="GOODS_RECEIPT">Goods Receipt Note</option>
            <option value="DELIVERY_PROOF">Delivery Proof</option>
            <option value="QUALITY_CERTIFICATE">Quality Certificate</option>
            <option value="SIGNED_INVOICE">Signed Invoice</option>
            <option value="OTHER">Other</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Document Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Linked Invoice</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">File Type</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-4 py-3">Uploaded</th>
                <th className="px-4 py-3 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading documents...
                  </td>
                </tr>
              ) : !docs || docs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No documents uploaded yet. Upload files from an invoice case detail screen.
                  </td>
                </tr>
              ) : (
                docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <FileText className="h-4 w-4 text-blue-600" />
                        <span>{doc.file_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {doc.document_type.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/invoices/${doc.invoice_id}`}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        {doc.invoice_number || "View Case"}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{doc.buyer_name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{doc.mime_type}</td>
                    <td className="px-4 py-3 text-right text-xs text-slate-600">
                      {formatBytes(doc.file_size)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(doc.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openSigned(doc.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-600 hover:text-white"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
