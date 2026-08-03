"use client";

import { useEffect, useRef } from "react";
import { CATEGORY_COLORS, type Gun } from "@/lib/guns";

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const iconCache = useRef<Map<string, HTMLImageElement>>(new Map());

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
  }, [guns, rotation]);

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 18;

    ctx.clearRect(0, 0, size, size);

    drawMetalRim(ctx, cx, cy, radius + 12);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    if (guns.length === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#e8ede6";
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#1a2228";
      ctx.font = "400 36px Bebas Neue, Barlow, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("全部挑战完成", cx, cy - 4);
      ctx.font = "700 14px Barlow, sans-serif";
      ctx.fillStyle = "#5a6872";
      ctx.fillText("可以重置全部枪械", cx, cy + 24);
      return;
    }

    const n = guns.length;
    const arc = (Math.PI * 2) / n;
    const iconSize = n > 20 ? 40 : n > 14 ? 48 : 58;
    const fontSize = n > 20 ? 11 : n > 14 ? 13 : 15;
    const textRadius = radius * 0.58;
    const iconRadius = radius * 0.82;
    const tickRadius = radius * 0.955;

    for (let i = 0; i < n; i++) {
      const start = i * arc - Math.PI / 2;
      const end = start + arc;
      const gun = guns[i];
      const base = CATEGORY_COLORS[gun.category] || "#9BC400";
      const color = i % 2 === 0 ? shade(base, 36) : shade(base, 12);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.strokeStyle = "rgba(26,34,40,0.18)";
      ctx.lineWidth = 2;
      ctx.stroke();

      const mid = start + arc / 2;
      const absAngle = (mid + rotation + Math.PI * 2) % (Math.PI * 2);
      const flip = absAngle > Math.PI / 2 && absAngle < (Math.PI * 3) / 2;

      // rim tick
      ctx.save();
      ctx.rotate(mid);
      ctx.beginPath();
      ctx.moveTo(tickRadius - 5, 0);
      ctx.lineTo(tickRadius + 4, 0);
      ctx.strokeStyle = "#1a2228";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(mid);

      const img = iconCache.current.get(gun.id);
      if (img) {
        ctx.save();
        ctx.translate(iconRadius, 0);
        ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
        const pad = 3;
        const w = iconSize + pad * 2;
        const h = iconSize + pad * 2;
        const x = -w / 2;
        const y = -h / 2;
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.fillStyle = "rgba(247,249,250,0.88)";
        ctx.fill();
        ctx.strokeStyle = "rgba(26,34,40,0.35)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
        ctx.restore();
      }

      ctx.fillStyle = "#1a2228";
      ctx.font = `800 ${fontSize}px Barlow, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.translate(textRadius, 0);
      ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      const label = n > 16 ? gun.short : gun.name;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(247,249,250,0.9)";
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
      ctx.restore();
    }

    // inner ring
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(26,34,40,0.28)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // outer ink rim
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#1a2228";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.restore();
  }

  function drawMetalRim(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number
  ) {
    ctx.save();
    ctx.translate(cx, cy);

    // outer steel ring
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#2c363d";
    ctx.fill();

    // hazard dashes around rim
    const dashes = 36;
    for (let i = 0; i < dashes; i++) {
      const a0 = (i / dashes) * Math.PI * 2;
      const a1 = ((i + 0.55) / dashes) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, a0, a1);
      ctx.strokeStyle = i % 2 === 0 ? "#e09b2d" : "#1a2228";
      ctx.lineWidth = 10;
      ctx.stroke();
    }

    // inner plate
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
    ctx.fillStyle = "#f7f9fa";
    ctx.fill();
    ctx.strokeStyle = "#1a2228";
    ctx.lineWidth = 3;
    ctx.stroke();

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
