"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#091124] text-white">
              <ShieldCheck className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">FirstPass</span>
              <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                B2B Finance Ops
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={user ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              {user ? "Open Workspace" : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white px-6 py-20">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
              Supplier-owned invoice readiness across multiple corporate buyers
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Get your invoices accepted right the first time.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
              FirstPass gives Indian MSME suppliers and B2B finance teams one workspace to enforce
              each buyer&apos;s PO, GRN, price, quantity, and supporting-document rules before an
              invoice is submitted — without needing integrations into every buyer&apos;s ERP.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                {user ? "Go to Dashboard" : "Launch Demo Workspace"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Connect with Claude MCP
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <Layers className="h-7 w-7 text-blue-600" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Buyer-Specific Checklists
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Configure PO mandates, GRN matching, delivery proof, GSTIN rules, and price/quantity
                tolerances independently for Buyer A, Buyer B, and Buyer C.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <FileCheck2 className="h-7 w-7 text-teal-600" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                100% Deterministic Validation
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Every check runs exact Decimal arithmetic, PO line matching, GRN accepted-quantity
                verification, and duplicate detection in Python — zero AI inside FirstPass.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <Cpu className="h-7 w-7 text-indigo-600" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Works Directly From Claude
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Connect Claude via FirstPass&apos;s authenticated remote MCP Streamable HTTP server
                to register invoices, run readiness checks, and inspect discrepancies in real time.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-slate-50 px-6 py-14">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">
                Built for clear operational accountability
              </h3>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  Preserves full validation run history and immutable activity logs
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  Private document storage with SHA-256 checksums and signed download URLs
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-blue-600" />
                  Workspace isolation and scoped MCP API keys with instant revocation
                </li>
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-sm md:max-w-xs">
              <p className="font-semibold text-slate-900">Operational Scope Notice</p>
              <p className="mt-1.5 leading-relaxed">
                FirstPass helps suppliers detect discrepancies and organize evidence prior to manual
                buyer portal submission. It does not guarantee buyer acceptance or payment.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
