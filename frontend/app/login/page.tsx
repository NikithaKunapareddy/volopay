"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";
import { ThreeNetworkBg } from "@/components/ui/ThreeNetworkBg";
import { Button, Input, Modal } from "@/components/ui/primitives";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  full_name: z.string().optional(),
  workspace_name: z.string().optional(),
});

type AuthFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { user, login, registerUser } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", full_name: "", workspace_name: "" },
  });

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  const onSubmit = async (values: AuthFormValues) => {
    setError(null);
    try {
      if (mode === "register") {
        if (!values.full_name?.trim() || !values.workspace_name?.trim()) {
          setError("Full name and company workspace name are required.");
          return;
        }
        if (values.password.length < 8) {
          setError("Password must be at least 8 characters.");
          return;
        }
        await registerUser(
          values.email,
          values.password,
          values.full_name.trim(),
          values.workspace_name.trim()
        );
      } else {
        await login(values.email, values.password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const fillDemoCredentials = () => {
    setMode("login");
    setValue("email", "demo@northstarcomponents.in", { shouldValidate: true });
    setValue("password", "ChangeMe-Demo-2026!", { shouldValidate: true });
  };

  return (
    <div className="flex min-h-screen bg-[#F5F7FB] dark:bg-[#0B101E]">
      {/* Left 3D Showcase Panel */}
      <div className="relative hidden w-[52%] flex-col justify-between overflow-hidden bg-[#101629] p-12 text-white lg:flex">
        <ThreeNetworkBg />

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#5548E8] to-[#3568F5] shadow-lg shadow-blue-600/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight">FirstPass</span>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-teal-400">
                Invoice Operations
              </p>
            </div>
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="text-4xl font-bold leading-[1.15] tracking-tight">
            Zero-surprise invoice readiness before you hit submit.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Verify purchase order lines, GRN accepted quantities, buyer tolerances, and mandatory
            attachments with exact Decimal precision — across web and Claude MCP.
          </p>

          {/* Floating Glass Preview Card */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-slate-300">PO-101 vs INV-104</span>
              <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300">
                Deterministic Engine
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-white/5 p-2.5">
                <p className="text-[10px] text-slate-400">PO Unit Price</p>
                <p className="mt-0.5 font-mono font-bold text-white">₹500.00</p>
              </div>
              <div className="rounded-lg bg-white/5 p-2.5">
                <p className="text-[10px] text-slate-400">Invoice Price</p>
                <p className="mt-0.5 font-mono font-bold text-amber-300">₹550.00</p>
              </div>
              <div className="rounded-lg bg-rose-500/15 p-2.5">
                <p className="text-[10px] text-rose-300">Status</p>
                <p className="mt-0.5 font-bold text-rose-300">BLOCKED</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0DAA91]" />
              <span>11-check rule engine</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0DAA91]" />
              <span>Claude Streamable HTTP MCP</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          FirstPass — Supplier-Owned Multi-Buyer Finance Operations
        </p>
      </div>

      {/* Right Auth Column */}
      <div className="flex flex-1 flex-col justify-center px-6 py-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#101629] text-white">
                <ShieldCheck className="h-5 w-5 text-blue-400" />
              </div>
              <span className="text-lg font-bold">FirstPass</span>
            </Link>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
              {mode === "login" ? "Sign in to FirstPass" : "Create supplier workspace"}
            </h2>
            <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
              {mode === "login"
                ? "Enter your workspace credentials to continue."
                : "Register your email to provision an isolated workspace."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition-all ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                    : "text-slate-500"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition-all ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                    : "text-slate-500"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Full Name
                    </label>
                    <Input placeholder="Nikitha Kunapareddy" {...register("full_name")} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Workspace / Company Name
                    </label>
                    <Input placeholder="Acme Precision Supplies" {...register("workspace_name")} />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Work Email
                </label>
                <Input type="email" placeholder="you@company.in" {...register("email")} />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-[11px] font-medium text-[#3568F5] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                    className="pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full bg-[#3568F5] hover:bg-blue-700" size="lg" disabled={isSubmitting}>
                {mode === "register" ? <UserPlus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {isSubmitting
                  ? "Authenticating..."
                  : mode === "register"
                    ? "Create Workspace"
                    : "Sign in to Workspace"}
              </Button>
            </form>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Demo Workspace
                </span>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="font-semibold text-[#5548E8] hover:underline dark:text-indigo-400"
                >
                  Fill demo credentials
                </button>
              </div>
              <p className="mt-1.5 leading-relaxed">
                <code>demo@northstarcomponents.in</code> / <code>ChangeMe-Demo-2026!</code>
              </p>
            </div>
          </div>
        </div>
      </div>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Password Reset">
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
          <p>
            In production with Supabase Auth, password reset emails are dispatched via Supabase
            Recovery. In local development mode, use the demo credentials or register a new local
            account on the Create Account tab.
          </p>
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
