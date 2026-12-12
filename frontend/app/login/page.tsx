"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button, Card, Input } from "@/components/ui/primitives";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setError(null);
    try {
      await login(values.email, values.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const fillDemoEmail = () => {
    setValue("email", "demo@northstarcomponents.in", { shouldValidate: true });
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#091124] text-white">
              <ShieldCheck className="h-5 w-5 text-blue-400" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">FirstPass</span>
          </Link>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to your supplier invoice readiness workspace
          </p>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <Input
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                {...register("password")}
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              <Lock className="h-4 w-4" />
              {isSubmitting ? "Signing in..." : "Sign in to FirstPass"}
            </Button>
          </form>

          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">Demo Workspace Instructions</span>
              <button
                type="button"
                onClick={fillDemoEmail}
                className="font-medium text-blue-600 hover:underline"
              >
                Use demo email
              </button>
            </div>
            <p className="mt-1.5 leading-relaxed">
              Workspace: <span className="font-medium text-slate-800">Northstar Components</span>
              <br />
              Demo Email: <code className="rounded bg-white px-1 py-0.5">demo@northstarcomponents.in</code>
              <br />
              Password is set via <code className="rounded bg-white px-1 py-0.5">DEMO_USER_PASSWORD</code>{" "}
              in your environment configuration (see <code className="rounded bg-white px-1 py-0.5">.env.example</code>).
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
