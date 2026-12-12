"use client";

import React, { useEffect, useRef } from "react";

interface WaveSpec {
  color: string;
  alpha: number;
  amplitude: number;
  frequency: number;
  speed: number;
  phase: number;
}

const WAVES: WaveSpec[] = [
  { color: "#3578F6", alpha: 0.72, amplitude: 16, frequency: 0.011, speed: 0.022, phase: 0 },
  { color: "#10B981", alpha: 0.65, amplitude: 13, frequency: 0.015, speed: 0.018, phase: 1.2 },
  { color: "#8B5CF6", alpha: 0.68, amplitude: 14, frequency: 0.013, speed: 0.026, phase: 2.5 },
  { color: "#F97316", alpha: 0.56, amplitude: 10, frequency: 0.019, speed: 0.02, phase: 3.7 },
  { color: "#F16A73", alpha: 0.52, amplitude: 9, frequency: 0.022, speed: 0.015, phase: 4.9 },
];

export function FinancialCanvasWave({
  className = "h-16 w-full",
}: {
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pointerX = 0.5;
    let pointerActive = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      pointerX = (e.clientX - rect.left) / rect.width;
      pointerActive = true;
    };
    const onLeave = () => {
      pointerActive = false;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    let tick = 0;
    let animId = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 400;
      const h = rect.height || 64;
      ctx.clearRect(0, 0, w, h);

      WAVES.forEach((wave, idx) => {
        ctx.save();
        ctx.beginPath();
        const midY = h * 0.54;
        for (let x = 0; x <= w; x += 6) {
          const distFactor = pointerActive
            ? 1 + 0.55 * Math.exp(-Math.pow((x / w - pointerX) * 4, 2))
            : 1;
          const y =
            midY +
            Math.sin(x * wave.frequency + tick * wave.speed * 60 + wave.phase) *
              wave.amplitude *
              distFactor *
              Math.cos(x * 0.004 + idx);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wave.color;
        ctx.globalAlpha = wave.alpha;
        ctx.lineWidth = idx < 2 ? 2.1 : 1.5;
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      });

      tick += 0.016;
      if (!reducedMotion) {
        animId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
