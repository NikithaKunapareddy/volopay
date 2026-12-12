"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Cpu, KeyRound, Play, Plus, ShieldOff, Terminal } from "lucide-react";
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
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { McpApiKey, McpApiKeyCreated, McpInfo } from "@/types";

export default function McpSettingsPage() {
  const qc = useQueryClient();
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);

  const [selectedTool, setSelectedTool] = useState("list_buyers");
  const [toolArgsJson, setToolArgsJson] = useState("{}");
  const [playgroundOutput, setPlaygroundOutput] = useState<string | null>(null);

  const { data: info } = useQuery({
    queryKey: ["mcp-info"],
    queryFn: () => apiFetch<McpInfo>("/api/v1/mcp/info"),
  });

  const { data: keys } = useQuery({
    queryKey: ["mcp-keys"],
    queryFn: () => apiFetch<McpApiKey[]>("/api/v1/mcp/keys"),
  });

  const createKeyMut = useMutation({
    mutationFn: () =>
      apiFetch<McpApiKeyCreated>("/api/v1/mcp/keys", {
        method: "POST",
        body: JSON.stringify({ name: newKeyName, scopes: ["read", "write"] }),
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["mcp-keys"] });
      setCreateOpen(false);
      setNewKeyName("");
      setCreatedKeySecret(created.raw_key);
    },
  });

  const revokeMut = useMutation({
    mutationFn: (keyId: string) => apiFetch(`/api/v1/mcp/keys/${keyId}/revoke`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mcp-keys"] }),
  });

  const playgroundMut = useMutation({
    mutationFn: async () => {
      let parsed = {};
      if (toolArgsJson.trim()) {
        parsed = JSON.parse(toolArgsJson);
      }
      return apiFetch("/api/v1/mcp/playground", {
        method: "POST",
        body: JSON.stringify({ tool_name: selectedTool, arguments: parsed }),
      });
    },
    onSuccess: (res) => setPlaygroundOutput(JSON.stringify(res, null, 2)),
    onError: (err) =>
      setPlaygroundOutput(JSON.stringify({ error: err instanceof Error ? err.message : "Failed" }, null, 2)),
  });

  const copyText = async (text: string, which: "endpoint" | "key") => {
    await navigator.clipboard.writeText(text);
    if (which === "endpoint") {
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 2000);
    } else {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Claude / MCP Integration Console"
        subtitle="Manage remote Streamable HTTP MCP keys, inspect registered tools, and test live tool calls."
        actions={
          <Button variant="spectrum" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Generate MCP API Key
          </Button>
        }
      />

      {createdKeySecret && (
        <Card className="mb-6 border-teal-300 bg-teal-50 p-5 dark:border-teal-800 dark:bg-teal-950/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-teal-950 dark:text-teal-200">
                Save Your New FirstPass MCP API Key Now
              </h3>
              <p className="mt-0.5 text-xs text-teal-800 dark:text-teal-300">
                Shown once only. FirstPass stores only a peppered SHA-256 hash.
              </p>
            </div>
            <Button size="sm" onClick={() => copyText(createdKeySecret, "key")}>
              {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey ? "Copied!" : "Copy API Key"}
            </Button>
          </div>
          <code className="mt-3 block overflow-x-auto rounded-lg border border-teal-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-teal-800 dark:bg-slate-900 dark:text-white">
            {createdKeySecret}
          </code>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-[#315EF5]" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Remote MCP Server Endpoint
              </h2>
            </div>
            <StatusBadge status={info?.status === "online" ? "ACTIVE" : "DRAFT"} />
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Streamable HTTP Endpoint URL
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-white">
                {info?.endpoint_url || "Loading..."}
              </code>
              {info?.endpoint_url && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(info.endpoint_url, "endpoint")}
                >
                  {copiedEndpoint ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedEndpoint ? "Copied" : "Copy URL"}
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <p>
              <strong>Transport:</strong> {info?.transport || "streamable-http"} ({info?.protocol_sdk})
            </p>
            <p>
              <strong>Auth Header:</strong>{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono dark:bg-slate-800">
                {info?.auth_header || "X-FirstPass-API-Key"}
              </code>
            </p>
          </div>
        </Card>

        {/* Interactive MCP Tool Playground */}
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Terminal className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Interactive MCP Tool Playground
            </h2>
          </div>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Select
                value={selectedTool}
                onChange={(e) => {
                  setSelectedTool(e.target.value);
                  setToolArgsJson("{}");
                }}
              >
                {(info?.tools || []).map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.scope})
                  </option>
                ))}
              </Select>
              <Button
                variant="emerald"
                size="sm"
                onClick={() => playgroundMut.mutate()}
                disabled={playgroundMut.isPending}
              >
                <Play className="h-3.5 w-3.5" /> Run
              </Button>
            </div>
            <Textarea
              rows={2}
              className="font-mono text-xs"
              value={toolArgsJson}
              onChange={(e) => setToolArgsJson(e.target.value)}
              placeholder='JSON arguments, e.g. {"search": "Meridian"}'
            />
            {playgroundOutput && (
              <pre className="max-h-44 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-teal-300">
                {playgroundOutput}
              </pre>
            )}
          </div>
        </Card>
      </div>

      {/* API Keys Table */}
      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <KeyRound className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Workspace MCP API Keys
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Key Name</th>
                <th className="px-4 py-3">Prefix</th>
                <th className="px-4 py-3">Scopes</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!keys || keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No MCP API keys created yet.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-medium">{k.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{k.key_prefix}...</td>
                    <td className="px-4 py-3 text-xs">{k.scopes}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(k.last_used_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={k.revoked_at ? "CANCELLED" : "ACTIVE"} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!k.revoked_at && (
                        <Button size="sm" variant="danger" onClick={() => revokeMut.mutate(k.id)}>
                          <ShieldOff className="h-3.5 w-3.5" /> Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Generate MCP API Key">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createKeyMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            required
            placeholder="e.g. Claude Custom Connector"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createKeyMut.isPending}>
              Create API Key
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
