"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  ClipboardList,
  Cpu,
  FileCheck2,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { DashboardSummary } from "@/types";

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { href: "/dashboard", label: "Command Center", icon: LayoutDashboard },
      { href: "/invoices", label: "Invoice Workspace", icon: FileCheck2 },
      { href: "/exceptions", label: "Exception Center", icon: AlertTriangle },
    ],
  },
  {
    label: "Trade Management",
    items: [
      { href: "/buyers", label: "Buyers & Requirements", icon: Building2 },
      { href: "/purchase-orders", label: "Purchase Orders", icon: ClipboardList },
      { href: "/documents", label: "Document Intelligence", icon: FolderOpen },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/reports", label: "Analytics & Reports", icon: BarChart3 },
      { href: "/activity", label: "Activity Audit", icon: Activity },
    ],
  },
  {
    label: "Integrations",
    items: [
      { href: "/settings/mcp", label: "Claude / MCP", icon: Cpu },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function getBreadcrumbLabel(pathname: string): string {
  const seg = pathname.split("/").filter(Boolean)[0] || "dashboard";
  const map: Record<string, string> = {
    dashboard: "Command Center",
    invoices: "Invoice Workspace",
    exceptions: "Exception Center",
    buyers: "Buyers & Requirements",
    "purchase-orders": "Purchase Orders",
    documents: "Document Intelligence",
    reports: "Analytics & Reports",
    activity: "Activity Audit",
    settings: "Integrations & Settings",
  };
  return map[seg] || seg;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: summary } = useQuery({
    queryKey: ["shell-notifications"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((p) => !p);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] dark:bg-[#0B101E]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#3568F5] border-t-transparent" />
          <p className="text-sm text-slate-500">Loading FirstPass...</p>
        </div>
      </div>
    );
  }

  const sidebarContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col border-r border-slate-800/70 bg-[#101629] text-slate-200">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5548E8] to-[#3568F5] text-white shadow-md shadow-indigo-600/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="text-base font-bold tracking-tight text-white">FirstPass</span>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-teal-400">
                FinOps Suite
              </p>
            </div>
          )}
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {!isCollapsed && (
        <div className="border-b border-white/10 px-4 py-3">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
              Active Workspace
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-white">
              {user.workspace_name}
            </p>
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <p className="mb-1.5 px-2.5 text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/settings"
                    ? pathname === "/settings"
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={clsx(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                      active ? "text-white" : "text-slate-300 hover:bg-white/5 hover:text-white",
                      isCollapsed && "justify-center px-2"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeNavIndicator"
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#5548E8] to-[#3568F5] shadow-sm"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <Icon
                      className={clsx(
                        "relative z-10 h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                        active ? "text-white" : "text-slate-400 group-hover:text-teal-300"
                      )}
                    />
                    {!isCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
                    {!isCollapsed &&
                      item.href === "/exceptions" &&
                      (summary?.blocked_invoices || 0) > 0 && (
                        <span className="relative z-10 ml-auto rounded-full bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                          {summary?.blocked_invoices}
                        </span>
                      )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!isCollapsed && (
          <div className="mb-2.5 flex items-center gap-2.5 px-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-xs font-bold text-indigo-200 ring-1 ring-indigo-400/40">
              {(user.full_name || user.email || "U")[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
              <p className="truncate text-[10px] text-slate-400">{user.role}</p>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7FB] dark:bg-[#0B101E]">
      <aside
        className={clsx(
          "hidden shrink-0 transition-all duration-200 lg:block",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {sidebarContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent(false)}</div>
          <div className="flex-1 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#101629]/85 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:inline-flex"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            <div className="hidden items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 sm:flex">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {user.workspace_name}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-[#101828] dark:text-white">
                {getBreadcrumbLabel(pathname)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 md:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search invoices, POs, buyers...</span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">
                Ctrl K
              </kbd>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((p) => !p)}
                className="relative rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {(summary?.attention_required_count || 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#E45B68] text-[9px] font-bold text-white">
                    {summary?.attention_required_count}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold">Operational Alerts</span>
                    <Link
                      href="/exceptions"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-semibold text-[#3568F5] hover:underline"
                    >
                      Open Exception Center
                    </Link>
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                    {(summary?.attention_queue || []).slice(0, 5).map((q) => (
                      <Link
                        key={q.id}
                        href={`/invoices/${q.id}`}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{q.invoice_number}</span>
                          <span className="text-[10px] text-[#E45B68]">{q.status}</span>
                        </div>
                        <p className="text-[11px] text-slate-500">{q.buyer_name}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <ThemeToggle />

            <Link
              href="/invoices/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5548E8] to-[#3568F5] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Invoice</span>
            </Link>
          </div>
        </header>

        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </motion.main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
