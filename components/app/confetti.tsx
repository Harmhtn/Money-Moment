"use client";

import { haptic } from "@/lib/haptic";
import { useEffect, useRef } from "react";

const COLORS = ["#007AFF", "#34C759", "#FF9500", "#5AC8FA", "#AF52DE"];

export function Confetti({ show }: { show: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!show || !ref.current) return;
    haptic([12, 40, 16]);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    const pieces = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      r: 3 + Math.random() * 3,
      vy: 1.6 + Math.random() * 2.2,
      vx: -0.6 + Math.random() * 1.2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      tilt: Math.random() * Math.PI,
    }));
    let frame = 0;
    let raf = 0;
    const draw = () => {
      frame += 1;
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const piece of pieces) {
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.tilt += 0.08;
        context.globalAlpha = Math.max(0, 1 - frame / 110);
        context.fillStyle = piece.color;
        context.beginPath();
        context.ellipse(piece.x, piece.y, piece.r, piece.r * 0.6, piece.tilt, 0, Math.PI * 2);
        context.fill();
      }
      if (frame < 120) raf = requestAnimationFrame(draw);
      else context.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [show]);

  if (!show) return null;
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[80]" aria-hidden />;
}
