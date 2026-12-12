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
import { Button, Card, Input } from "@/components/ui/primitives";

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

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      full_name: "",
      workspace_name: "",
    },
  });

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const onSubmit = async (values: AuthFormValues) => {
    setError(null);
    try {
      if (mode === "register") {
        if (!values.full_name?.trim()) {
          setError("Full name is required to create an account.");
          return;
        }
        if (!values.workspace_name?.trim()) {
          setError("Company / workspace name is required.");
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
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Left Brand Showcase */}
      <div className="hidden w-1/2 flex-col justify-between bg-[#070E1D] p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-600/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight">FirstPass</span>
            <p className="text-[11px] font-medium uppercase tracking-widest text-blue-400">
              Invoice Readiness
            </p>
          </div>
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Eliminate avoidable B2B invoice rejections before submission.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Verify purchase orders, GRN accepted quantities, price tolerances, and supporting
            documents across all your corporate buyers in one deterministic workspace.
          </p>
          <div className="space-y-3 text-sm text-slate-200">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-teal-400" />
              <span>11-point Decimal-safe validation engine</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-teal-400" />
              <span>Authenticated Claude MCP Streamable HTTP connector</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-teal-400" />
              <span>Private document storage &amp; immutable audit trail</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          FirstPass — Supplier-Owned Multi-Buyer Finance Operations
        </p>
      </div>

      {/* Right Auth Panel */}
      <div className="flex flex-1 flex-col justify-center px-6 py-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#070E1D] text-white">
                <ShieldCheck className="h-5 w-5 text-blue-400" />
              </div>
              <span className="text-lg font-bold text-slate-900 dark:text-white">FirstPass</span>
            </Link>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === "login" ? "Welcome back" : "Create your workspace"}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {mode === "login"
                ? "Sign in to manage buyer rules, POs, and invoice readiness."
                : "Register with your work email to launch a new supplier workspace."}
            </p>
          </div>

          <Card className="p-6">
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
                    : "text-slate-500 dark:text-slate-400"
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
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "register" && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Your Full Name
                    </label>
                    <Input placeholder="e.g. Nikitha Kunapareddy" {...register("full_name")} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Company / Workspace Name
                    </label>
                    <Input placeholder="e.g. Acme Precision Supplies" {...register("workspace_name")} />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Work Email
                </label>
                <Input
                  type="email"
                  placeholder="you@company.in"
                  autoComplete="email"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Password
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "register" ? "Minimum 8 characters" : "Enter your password"}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    className="pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                {mode === "register" ? <UserPlus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {isSubmitting
                  ? "Please wait..."
                  : mode === "register"
                    ? "Create Workspace & Sign In"
                    : "Sign in to FirstPass"}
              </Button>
            </form>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Pre-seeded Demo Workspace
                </span>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Fill demo credentials
                </button>
              </div>
              <p className="mt-1.5 leading-relaxed">
                Workspace: <strong className="text-slate-800 dark:text-slate-200">Northstar Components</strong>
                <br />
                Email:{" "}
                <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-900">
                  demo@northstarcomponents.in
                </code>
                <br />
                Password:{" "}
                <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-900">
                  ChangeMe-Demo-2026!
                </code>
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
