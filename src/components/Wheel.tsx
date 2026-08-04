"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";
import type { Gun } from "@/lib/guns";

type Props = {
  guns: Gun[];
  rotation: number;
  spinning: boolean;
};

function shade(hex: string, percent: number) {
  const num = parseInt(hex.replace("#", ""), 16);
  let r = (num >> 16) + percent;
  let g = ((num >> 8) & 0xff) + percent;
  let b = (num & 0xff) + percent;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export default function Wheel({ guns, rotation, spinning }: Props) {
  const { theme, themeId } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const iconCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const palette = theme.wheel;
  const categoryColors = theme.categoryColors;

  useEffect(() => {
    let cancelled = false;
    async function preload() {
      await Promise.all(
        guns.map(
          (g) =>
            new Promise<void>((resolve) => {
              if (iconCache.current.has(g.id)) {
                resolve();
                return;
              }
              const img = new Image();
              img.onload = () => {
                iconCache.current.set(g.id, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = g.icon;
            })
        )
      );
      if (!cancelled) draw();
    }
    preload();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guns.map((g) => g.id).join(",")]);

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guns, rotation, themeId]);

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 28;

    ctx.clearRect(0, 0, size, size);

    // soft ground shadow
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy + 14, radius * 0.92, radius * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fill();

    drawCookieRim(ctx, cx, cy, radius + 16);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    if (guns.length === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = palette.empty;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = palette.ink;
      ctx.font = "700 28px Fredoka, Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("全部挑战完成", cx, cy - 4);
      ctx.font = "800 14px Nunito, sans-serif";
      ctx.fillStyle = palette.muted;
      ctx.fillText("可以重置全部枪械", cx, cy + 24);
      return;
    }

    const n = guns.length;
    const arc = (Math.PI * 2) / n;
    const iconSize = n > 20 ? 34 : n > 14 ? 42 : 50;
    const fontSize = n > 20 ? 11 : n > 14 ? 13 : 14;
    const textRadius = radius * 0.52;
    const iconRadius = radius * 0.78;

    for (let i = 0; i < n; i++) {
      const start = i * arc - Math.PI / 2;
      const end = start + arc;
      const gun = guns[i];
      const base = categoryColors[gun.category] || palette.fallback;
      const color = i % 2 === 0 ? shade(base, 42) : shade(base, 18);

      // slice fill
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // thick white divider
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 5;
      ctx.stroke();

      const mid = start + arc / 2;
      const absAngle = (mid + rotation + Math.PI * 2) % (Math.PI * 2);
      const flip = absAngle > Math.PI / 2 && absAngle < (Math.PI * 3) / 2;

      ctx.save();
      ctx.rotate(mid);

      // pastel bead on rim
      ctx.beginPath();
      ctx.arc(radius - 10, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      const img = iconCache.current.get(gun.id);
      if (img) {
        ctx.save();
        ctx.translate(iconRadius, 0);
        ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
        const bubble = iconSize / 2 + 8;
        ctx.beginPath();
        ctx.arc(0, 0, bubble, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
        ctx.restore();
      }

      ctx.fillStyle = palette.ink;
      ctx.font = `800 ${fontSize}px Nunito, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.translate(textRadius, 0);
      ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      const label = n > 16 ? gun.short : gun.name;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
      ctx.restore();
    }

    // soft inner cream ring (hub sits above in DOM)
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = palette.hub;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 4;
    ctx.stroke();

    // outer ink outline
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.restore();
  }

  /** 饼干花边外圈 */
  function drawCookieRim(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number
  ) {
    ctx.save();
    ctx.translate(cx, cy);

    const spikes = 28;
    ctx.beginPath();
    for (let i = 0; i <= spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r - 11;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = palette.rim;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 5;
    ctx.stroke();

    // frosting band
    ctx.beginPath();
    ctx.arc(0, 0, r - 14, 0, Math.PI * 2);
    ctx.fillStyle = palette.frosting;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 3;
    ctx.stroke();

    // candy dots on frosting
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = r - 14;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 4, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? palette.dotA : palette.dotB;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  return (
    <canvas
      ref={canvasRef}
      id="wheel"
      width={640}
      height={640}
      className={spinning ? "spinning" : undefined}
    />
  );
}
