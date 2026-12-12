"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity as ActivityIcon,
  CheckCircle2,
  ClipboardList,
  Cpu,
  FileCheck2,
  KeyRound,
  Search,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Input, PageHeader, TiltCard3D } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ActivityEvent } from "@/types";

const ENTITY_PILLS = [
  { key: "", label: "All Events" },
  { key: "INVOICE", label: "Invoices" },
  { key: "BUYER", label: "Buyers & Rules" },
  { key: "PURCHASE_ORDER", label: "Purchase Orders" },
  { key: "MCP_KEY", label: "MCP Keys" },
];

function EventIcon({ action }: { action: string }) {
  if (action.includes("VALIDATION")) return <CheckCircle2 className="h-4 w-4 text-[#0DAA91]" />;
  if (action.includes("DOCUMENT")) return <Upload className="h-4 w-4 text-[#3568F5]" />;
  if (action.includes("MCP")) return <KeyRound className="h-4 w-4 text-[#5548E8]" />;
  if (action.includes("PO") || action.includes("GRN"))
    return <ClipboardList className="h-4 w-4 text-[#EAA43B]" />;
  if (action.includes("INVOICE")) return <FileCheck2 className="h-4 w-4 text-[#3568F5]" />;
  return <ActivityIcon className="h-4 w-4 text-slate-500" />;
}

function dateBucket(iso: string): "Today" | "Yesterday" | "Earlier" {
  const dt = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  const t = dt.getTime();
  if (t >= startToday) return "Today";
  if (t >= startYesterday) return "Yesterday";
  return "Earlier";
}

export default function ActivityTimelinePage() {
  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["activity-log", entityType],
    queryFn: () => {
      const params = new URLSearchParams({ limit: "200" });
      if (entityType) params.set("entity_type", entityType);
      return apiFetch<ActivityEvent[]>(`/api/v1/activity?${params.toString()}`);
    },
  });

  const grouped = useMemo(() => {
    const filtered = events.filter((ev) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        ev.description.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        (ev.actor_label || "").toLowerCase().includes(q)
      );
    });
    const buckets: Record<"Today" | "Yesterday" | "Earlier", ActivityEvent[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const ev of filtered) {
      buckets[dateBucket(ev.created_at)].push(ev);
    }
    return buckets;
  }, [events, search]);

  return (
    <AppShell>
      <PageHeader
        title="Audit & Activity Timeline"
        subtitle="Immutable, chronologically grouped record of every workspace action and Claude MCP invocation."
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {ENTITY_PILLS.map((p) => (
            <button
              key={p.key}
              onClick={() => setEntityType(p.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                entityType === p.key
                  ? "bg-[#101629] text-white dark:bg-[#3568F5]"
                  : "bg-white text-slate-600 shadow-sm hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="bg-white pl-9 shadow-sm dark:bg-slate-900"
            placeholder="Filter by actor, action, invoice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/40" />
      ) : (
        <div className="space-y-8">
          {(["Today", "Yesterday", "Earlier"] as const).map((bucket) => {
            const list = grouped[bucket];
            if (list.length === 0) return null;
            return (
              <div key={bucket}>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">
                  {bucket} ({list.length})
                </h2>
                <div className="relative ml-4 space-y-3 border-l-2 border-slate-200 pl-6 dark:border-slate-800">
                  {list.map((ev, idx) => {
                    const expanded = expandedId === ev.id;
                    const accents = ["emerald", "blue", "violet", "orange", "red"] as const;
                    return (
                      <div key={ev.id} className="relative">
                        <div className="absolute -left-[35px] top-3 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm dark:border-[#24344D] dark:bg-[#152238]">
                          <EventIcon action={ev.action} />
                        </div>
                        <TiltCard3D
                          accent={accents[idx % accents.length]}
                          onClick={() => setExpandedId(expanded ? null : ev.id)}
                          className="p-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                                {ev.action}
                              </span>
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {ev.actor_label || "System"}
                              </span>
                              {ev.actor_label?.includes("MCP") && (
                                <span className="inline-flex items-center gap-1 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                                  <Cpu className="h-3 w-3" /> MCP
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500">
                              {formatDateTime(ev.created_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                            {ev.description}
                          </p>
                          {expanded && ev.metadata_json && (
                            <pre className="mt-2.5 overflow-x-auto rounded-lg bg-[#0B1220] p-3 font-mono text-[11px] text-emerald-300">
                              {JSON.stringify(ev.metadata_json, null, 2)}
                            </pre>
                          )}
                        </TiltCard3D>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
