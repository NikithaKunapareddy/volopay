"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { Card, PageHeader, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ActivityEvent } from "@/types";

export default function ActivityPage() {
  const [entityType, setEntityType] = useState("");

  const { data: events, isLoading } = useQuery({
    queryKey: ["activity-log", entityType],
    queryFn: () => {
      const params = new URLSearchParams({ limit: "200" });
      if (entityType) params.set("entity_type", entityType);
      return apiFetch<ActivityEvent[]>(`/api/v1/activity?${params.toString()}`);
    },
  });

  return (
    <AppShell>
      <PageHeader
        title="Activity History"
        subtitle="Immutable audit trail of invoice creations, validations, finding resolutions, document uploads, and MCP calls."
        actions={
          <Select
            className="w-48"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
          >
            <option value="">All Record Types</option>
            <option value="INVOICE">Invoices</option>
            <option value="BUYER">Buyers</option>
            <option value="PURCHASE_ORDER">Purchase Orders</option>
            <option value="MCP_KEY">MCP API Keys</option>
          </Select>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading audit log...
                  </td>
                </tr>
              ) : !events || events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No activity recorded yet.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(ev.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                      {ev.actor_label || "System"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                        {ev.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{ev.entity_type}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{ev.description}</td>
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
