"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Cpu, Save } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Input, PageHeader, TiltCard3D } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Workspace, WorkspaceMember } from "@/types";

export default function SettingsPage() {
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);

  const { data: workspace } = useQuery({
    queryKey: ["workspace"],
    queryFn: () => apiFetch<Workspace>("/api/v1/workspace"),
  });

  const { data: members } = useQuery({
    queryKey: ["workspace-members"],
    queryFn: () => apiFetch<WorkspaceMember[]>("/api/v1/workspace/members"),
  });

  const [form, setForm] = useState({
    name: "",
    legal_name: "",
    gstin: "",
    country: "India",
    default_currency: "INR",
  });

  useEffect(() => {
    if (workspace) {
      setForm({
        name: workspace.name,
        legal_name: workspace.legal_name || "",
        gstin: workspace.gstin || "",
        country: workspace.country,
        default_currency: workspace.default_currency,
      });
    }
  }, [workspace]);

  const updateMut = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/workspace", {
        method: "PATCH",
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workspace"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  return (
    <AppShell>
      <PageHeader
        title="Workspace Settings"
        subtitle="Manage your supplier organization details, team roles, and Claude MCP connector."
        actions={
          <Link href="/settings/mcp">
            <Button variant="violet" size="sm">
              <Cpu className="h-4 w-4" />
              Manage Claude MCP Keys
            </Button>
          </Link>
        }
      />

      {saved && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4" />
          Workspace profile saved.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <TiltCard3D accent="blue" className="p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Supplier Organization Profile
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate();
            }}
            className="space-y-3"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Workspace Name
              </label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Legal Entity Name
              </label>
              <Input
                value={form.legal_name}
                onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Supplier GSTIN
                </label>
                <Input
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Default Currency
                </label>
                <Input
                  value={form.default_currency}
                  onChange={(e) => setForm({ ...form, default_currency: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="emerald" type="submit" disabled={updateMut.isPending}>
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </div>
          </form>
        </TiltCard3D>

        <TiltCard3D accent="violet" className="overflow-hidden shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-[#24344D]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Workspace Members &amp; Roles
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#24344D]">
            {(members || []).map((m) => (
              <div key={m.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {m.full_name || m.email || m.user_id}
                  </p>
                  <p className="text-slate-500 dark:text-[#9DAEC3]">
                    {m.email} • Joined {formatDateTime(m.created_at)}
                  </p>
                </div>
                <span className="rounded bg-violet-500/15 px-2.5 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        </TiltCard3D>
      </div>
    </AppShell>
  );
}
