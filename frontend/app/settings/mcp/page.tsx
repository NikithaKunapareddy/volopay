"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Cpu, KeyRound, Plus, ShieldOff } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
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
        title="Connect Claude / MCP"
        subtitle="Connect Claude to this FirstPass workspace over authenticated Streamable HTTP (MCP SDK v2)."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Generate MCP API Key
          </Button>
        }
      />

      {createdKeySecret && (
        <Card className="mb-6 border-teal-300 bg-teal-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-teal-950">
                Save Your New FirstPass MCP API Key Now
              </h3>
              <p className="mt-0.5 text-xs text-teal-800">
                This full secret is shown only once. FirstPass stores only a peppered SHA-256 hash.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => copyText(createdKeySecret, "key")}
            >
              {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey ? "Copied!" : "Copy API Key"}
            </Button>
          </div>
          <code className="mt-3 block overflow-x-auto rounded-lg border border-teal-200 bg-white px-3 py-2 font-mono text-xs text-slate-900">
            {createdKeySecret}
          </code>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">Remote MCP Server Endpoint</h2>
            </div>
            <StatusBadge status={info?.status === "online" ? "ACTIVE" : "DRAFT"} />
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Streamable HTTP Endpoint URL
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-xs font-semibold text-slate-900">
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

          <div className="mt-4 space-y-2 text-xs text-slate-600">
            <p>
              <strong>Transport:</strong> {info?.transport || "streamable-http"} ({info?.protocol_sdk || "MCP Python SDK v2"})
            </p>
            <p>
              <strong>Authentication Header:</strong>{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900">
                {info?.auth_header || "X-FirstPass-API-Key"}
              </code>
            </p>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Claude Custom Connector Setup</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
            <li>Deploy the FirstPass backend to a public HTTPS domain on port 443.</li>
            <li>
              Open Claude and navigate to <strong>Customize &rarr; Connectors</strong> (or{" "}
              <strong>Settings &rarr; Connectors</strong>).
            </li>
            <li>
              Click <strong>Add custom connector</strong> and enter the MCP Endpoint URL ending with{" "}
              <code className="rounded bg-slate-100 px-1">/mcp</code>.
            </li>
            <li>
              Select <strong>API key / Custom Header</strong> authentication and configure header{" "}
              <code className="rounded bg-slate-100 px-1">X-FirstPass-API-Key</code>.
            </li>
            <li>Generate a FirstPass MCP key above, paste it into Claude, save, and enable the connector.</li>
          </ol>
        </Card>
      </div>

      {/* API Keys Table */}
      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">Workspace MCP API Keys</h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Key Name</th>
                <th className="px-4 py-3">Prefix</th>
                <th className="px-4 py-3">Scopes</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!keys || keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No MCP API keys created yet. Generate one to connect Claude.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{k.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.key_prefix}...</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{k.scopes}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(k.last_used_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={k.revoked_at ? "CANCELLED" : "ACTIVE"} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!k.revoked_at && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => revokeMut.mutate(k.id)}
                        >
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

      {/* Available Tools Catalog */}
      <Card className="mt-6 overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Registered MCP Tools ({info?.tools.length || 13})
          </h2>
          <p className="text-xs text-slate-500">
            All MCP tools share the exact same deterministic backend service layer as the web UI.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {(info?.tools || []).map((t) => (
            <div key={t.name} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
              <div>
                <code className="font-mono font-semibold text-blue-700">{t.name}</code>
                <p className="mt-0.5 text-slate-600">{t.description}</p>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                scope: {t.scope}
              </span>
            </div>
          ))}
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
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Key Label *</label>
            <Input
              required
              placeholder="e.g. Claude Desktop / Custom Connector"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createKeyMut.isPending}>
              {createKeyMut.isPending ? "Generating..." : "Create API Key"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
