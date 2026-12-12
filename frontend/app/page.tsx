"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button, TiltCard3D } from "@/components/ui/primitives";
import { ThreePrismHero } from "@/components/ui/ThreePrismHero";
import { FinancialCanvasWave } from "@/components/ui/FinancialCanvasWave";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";

export default function LandingPage() {
  const { user } = useAuth();
  const pillarsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pillarsRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(".pillar-card", {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.12,
        ease: "power2.out",
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#101828] transition-colors duration-200 dark:bg-[#0B1220] dark:text-[#F4F7FC]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-[#24344D] dark:bg-[#0B1220]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="animate-spectrum flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#10B981] via-[#3578F6] via-[#8B5CF6] to-[#F97316] text-white shadow-md shadow-blue-600/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                FirstPass
              </span>
              <span className="ml-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                B2B Finance Ops
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href={user ? "/dashboard" : "/login"}>
              <Button variant="spectrum" size="sm">
                {user ? "Open Workspace" : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-[#F5F7FB] to-[#EEF2FF]/60 px-6 py-16 dark:border-[#24344D] dark:from-[#0B1220] dark:via-[#0E172A] dark:to-[#101A2B] lg:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12">
            <div className="text-center lg:col-span-7 lg:text-left">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F97316]" />
                Supplier-owned invoice readiness across multiple corporate buyers
              </motion.div>
              <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                Get your invoices accepted{" "}
                <span className="animate-spectrum bg-gradient-to-r from-[#10B981] via-[#3578F6] via-[#8B5CF6] via-[#F97316] to-[#F16A73] bg-clip-text text-transparent">
                  right the first time.
                </span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#9DAEC3] lg:mx-0">
                FirstPass gives Indian MSME suppliers and B2B finance teams one workspace to
                enforce each buyer&apos;s PO, GRN, price, quantity, and supporting-document rules
                before submission — zero hidden AI inside validation.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 lg:justify-start">
                <Link href={user ? "/dashboard" : "/login"}>
                  <Button variant="spectrum" size="lg" className="px-6 py-3">
                    {user ? "Go to Command Center" : "Launch Workspace"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="emerald" size="lg" className="px-5 py-3">
                    Connect with Claude MCP
                  </Button>
                </Link>
                <Link href="/settings/mcp">
                  <Button variant="violet" size="lg" className="px-5 py-3">
                    Developer Console
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <TiltCard3D
                accent="spectrum"
                className="relative overflow-hidden border-slate-200/90 bg-gradient-to-br from-white via-slate-50 to-indigo-50/70 p-4 shadow-xl dark:border-[#24344D] dark:bg-gradient-to-br dark:from-[#101A2B] dark:via-[#152238] dark:to-[#1C2B42]"
              >
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
                  <span className="flex items-center gap-1.5 text-blue-700 dark:text-[#39D6E8]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#10B981]" />
                    3D Compliance Telemetry Mesh
                  </span>
                  <div className="flex gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                    <span className="h-2 w-2 rounded-full bg-[#3578F6]" />
                    <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
                    <span className="h-2 w-2 rounded-full bg-[#F97316]" />
                    <span className="h-2 w-2 rounded-full bg-[#F16A73]" />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#0B1220] dark:border-[#24344D]">
                  <ThreePrismHero className="h-60 w-full" />
                </div>
                <div className="mt-3 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-[#24344D] dark:bg-[#0B1220]/90">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-[#9DAEC3]">
                    <span>Smooth Readiness Signal</span>
                    <span className="text-[#10B981]">Deterministic Engine Live</span>
                  </div>
                  <FinancialCanvasWave className="h-11 w-full" />
                </div>
              </TiltCard3D>
            </div>
          </div>
        </section>

        <section ref={pillarsRef} className="mx-auto max-w-6xl px-6 py-16">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="pillar-card">
              <TiltCard3D accent="blue" className="h-full p-6">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-[#3578F6]">
                  <Layers className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  Buyer-Specific Checklists
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#9DAEC3]">
                  Configure PO mandates, GRN matching, delivery proof, GSTIN rules, and
                  price/quantity tolerances independently for every corporate buyer.
                </p>
              </TiltCard3D>
            </div>

            <div className="pillar-card">
              <TiltCard3D accent="emerald" className="h-full p-6">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-[#10B981]">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  100% Deterministic Validation
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#9DAEC3]">
                  Every check runs exact Decimal arithmetic, PO line matching, GRN accepted-quantity
                  verification, and duplicate detection in Python — zero AI inside FirstPass.
                </p>
              </TiltCard3D>
            </div>

            <div className="pillar-card">
              <TiltCard3D accent="violet" className="h-full p-6">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-[#8B5CF6]">
                  <Cpu className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  Works Directly From Claude
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#9DAEC3]">
                  Connect Claude via FirstPass&apos;s authenticated remote MCP Streamable HTTP server
                  to register invoices, run readiness checks, and inspect discrepancies.
                </p>
              </TiltCard3D>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white/80 px-6 py-14 dark:border-[#24344D] dark:bg-[#101A2B]/70">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Built for clear operational accountability
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  Preserves full validation run history and immutable activity logs
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#F97316]" />
                  Private document storage with SHA-256 checksums and signed download URLs
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#F16A73]" />
                  Workspace isolation and scoped MCP API keys with instant revocation
                </li>
              </ul>
            </div>
            <TiltCard3D
              accent="orange"
              className="p-5 text-xs text-slate-600 dark:text-slate-300 md:max-w-xs"
            >
              <p className="font-semibold text-slate-900 dark:text-white">
                Operational Scope Notice
              </p>
              <p className="mt-1.5 leading-relaxed">
                FirstPass helps suppliers detect discrepancies and organize evidence prior to manual
                buyer portal submission. It does not guarantee buyer acceptance or payment.
              </p>
            </TiltCard3D>
          </div>
        </section>
      </main>
    </div>
  );
}
