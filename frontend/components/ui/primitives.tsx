"use client";

import React, { useState } from "react";
import { clsx } from "clsx";
import { motion } from "framer-motion";
import { formatStatusLabel } from "@/lib/format";

export type ButtonVariant =
  | "primary"
  | "spectrum"
  | "emerald"
  | "violet"
  | "amber"
  | "secondary"
  | "outline"
  | "danger"
  | "ghost";

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart"
> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      "btn-3d-sheen bg-gradient-to-r from-[#3578F6] via-[#4D8CFF] to-[#5548E8] text-white shadow-md shadow-blue-600/25 hover:shadow-lg hover:shadow-blue-500/35 disabled:opacity-50",
    spectrum:
      "btn-3d-sheen animate-spectrum bg-gradient-to-r from-[#10B981] via-[#3578F6] via-[#8B5CF6] to-[#F97316] text-white shadow-md shadow-violet-600/30 hover:shadow-lg hover:shadow-cyan-500/35 disabled:opacity-50",
    emerald:
      "btn-3d-sheen bg-gradient-to-r from-[#10B981] to-[#0DAA91] text-white shadow-md shadow-emerald-600/25 hover:shadow-lg hover:shadow-emerald-500/35 disabled:opacity-50",
    violet:
      "btn-3d-sheen bg-gradient-to-r from-[#8B5CF6] via-[#6366F1] to-[#3578F6] text-white shadow-md shadow-violet-600/25 hover:shadow-lg hover:shadow-violet-500/35 disabled:opacity-50",
    amber:
      "btn-3d-sheen bg-gradient-to-r from-[#F97316] to-[#EAB308] text-white shadow-md shadow-orange-600/25 hover:shadow-lg hover:shadow-orange-500/35 disabled:opacity-50",
    secondary:
      "btn-3d-sheen bg-slate-900 text-white hover:bg-slate-800 shadow-sm dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white",
    outline:
      "btn-3d-sheen bg-white/95 text-slate-700 border border-slate-300 hover:border-blue-400/70 hover:bg-slate-50 shadow-sm disabled:opacity-50 dark:bg-[#152238] dark:text-slate-100 dark:border-[#24344D] dark:hover:border-[#39D6E8]/60 dark:hover:bg-[#1C2B42]",
    danger:
      "btn-3d-sheen bg-gradient-to-r from-[#EF4444] to-[#E11D48] text-white shadow-md shadow-red-600/25 hover:shadow-lg hover:shadow-red-500/35 disabled:opacity-50",
    ghost:
      "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white",
  };

  const sizes = {
    sm: "px-2.5 py-1.5 text-xs",
    md: "px-3.5 py-2 text-sm",
    lg: "px-4 py-2.5 text-sm",
  };

  return (
    <motion.button
      whileHover={props.disabled ? undefined : { y: -2, scale: 1.02 }}
      whileTap={props.disabled ? undefined : { y: 1, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export type TiltAccent = "blue" | "emerald" | "violet" | "orange" | "red" | "spectrum";

const TILT_ACCENTS: Record<TiltAccent, string> = {
  blue: "hover:border-[#3578F6]/60 hover:shadow-[0_14px_34px_-12px_rgba(53,120,246,0.35)]",
  emerald: "hover:border-[#10B981]/60 hover:shadow-[0_14px_34px_-12px_rgba(16,185,129,0.35)]",
  violet: "hover:border-[#8B5CF6]/60 hover:shadow-[0_14px_34px_-12px_rgba(139,92,246,0.35)]",
  orange: "hover:border-[#F97316]/60 hover:shadow-[0_14px_34px_-12px_rgba(249,115,22,0.35)]",
  red: "hover:border-[#F16A73]/60 hover:shadow-[0_14px_34px_-12px_rgba(241,106,115,0.35)]",
  spectrum: "hover:border-[#39D6E8]/60 hover:shadow-[0_16px_38px_-12px_rgba(139,92,246,0.35)]",
};

export function TiltCard3D({
  children,
  accent = "blue",
  className,
  onClick,
}: {
  children: React.ReactNode;
  accent?: TiltAccent;
  className?: string;
  onClick?: () => void;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 7, ry: x * 8 });
  };

  return (
    <div className="perspective-1000">
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        onClick={onClick}
        animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        className={clsx(
          "preserve-3d rounded-2xl border border-slate-200/85 bg-white transition-colors duration-200 dark:border-[#24344D] dark:bg-[#152238]",
          TILT_ACCENTS[accent],
          onClick && "cursor-pointer",
          className
        )}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-colors dark:border-[#24344D] dark:bg-[#152238]",
        className
      )}
    >
      {children}
    </div>
  );
}

function badgeClasses(status: string): { pill: string; dot: string } {
  switch (status?.toUpperCase()) {
    case "READY_FOR_SUBMISSION":
    case "READY":
    case "ACTIVE":
    case "RESOLVED":
    case "PAID":
    case "PASSED":
      return {
        pill: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        dot: "bg-emerald-500",
      };
    case "SUBMITTED":
    case "ACKNOWLEDGED":
    case "PARTIALLY_BILLED":
    case "RECEIVED":
      return {
        pill: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
        dot: "bg-blue-500",
      };
    case "NEEDS_REVIEW":
    case "WARNING":
    case "WAIVED":
      return {
        pill: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
        dot: "bg-orange-500",
      };
    case "DRAFT":
      return {
        pill: "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
        dot: "bg-violet-500",
      };
    case "BLOCKED":
    case "DISPUTED":
    case "ERROR":
    case "CANCELLED":
    case "FAILED":
      return {
        pill: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
        dot: "bg-red-500",
      };
    default:
      return {
        pill: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dot: "bg-slate-400",
      };
  }
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const { pill, dot } = badgeClasses(status || "");
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight",
        pill
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", dot)} />
      {formatStatusLabel(status)}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50 dark:border-[#24344D] dark:bg-[#0B1220] dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-900",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx(
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#24344D] dark:bg-[#0B1220] dark:text-slate-100",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={clsx(
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#24344D] dark:bg-[#0B1220] dark:text-slate-100 dark:placeholder:text-slate-500",
        className
      )}
      {...props}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 25 }}
        className={clsx(
          "w-full rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#24344D] dark:bg-[#152238]",
          maxWidth
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#24344D]">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto px-5 py-4">{children}</div>
      </motion.div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
