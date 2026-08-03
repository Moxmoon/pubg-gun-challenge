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

    // fixed cookie rim (does not rotate)
    drawCookieRim(ctx, cx, cy, radius + 12);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    if (guns.length === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9c8";
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#4a4038";
      ctx.font = "600 28px Fredoka, Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("全部挑战完成！", cx, cy - 6);
      ctx.font = "800 15px Nunito, sans-serif";
      ctx.fillStyle = "#7a6e64";
      ctx.fillText("可以重置全部枪械啦", cx, cy + 24);
      return;
    }

    const n = guns.length;
    const arc = (Math.PI * 2) / n;
    const iconSize = n > 20 ? 40 : n > 14 ? 48 : 58;
    const fontSize = n > 20 ? 11 : n > 14 ? 13 : 15;
    const textRadius = radius * 0.58;
    const iconRadius = radius * 0.82;
    const beadRadius = radius * 0.94;

    for (let i = 0; i < n; i++) {
      const start = i * arc - Math.PI / 2;
      const end = start + arc;
      const gun = guns[i];
      const base = CATEGORY_COLORS[gun.category] || "#FFC93C";
      const color = i % 2 === 0 ? shade(base, 28) : shade(base, 8);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // soft white slice edge
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 4;
      ctx.stroke();

      const mid = start + arc / 2;
      const absAngle = (mid + rotation + Math.PI * 2) % (Math.PI * 2);
      const flip = absAngle > Math.PI / 2 && absAngle < (Math.PI * 3) / 2;

      // rim bead
      ctx.save();
      ctx.rotate(mid);
      ctx.beginPath();
      ctx.arc(beadRadius, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = "#4a4038";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(mid);

      const img = iconCache.current.get(gun.id);
      if (img) {
        ctx.save();
        ctx.translate(iconRadius, 0);
        ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
        // sticker plate behind icon
        const pad = 4;
        const w = iconSize + pad * 2;
        const h = iconSize + pad * 2;
        const x = -w / 2;
        const y = -h / 2;
        const rr = 10;
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fill();
        ctx.strokeStyle = "rgba(74,64,56,0.32)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
        ctx.restore();
      }

      ctx.fillStyle = "#4a4038";
      ctx.font = `800 ${fontSize}px Nunito, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.translate(textRadius, 0);
      ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      const label = n > 16 ? gun.short : gun.name;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
      ctx.restore();
    }

    // inner dashed ring
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(74,64,56,0.25)";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // outer ink rim
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#4a4038";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.restore();
  }

  function drawCookieRim(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number
  ) {
    const spikes = 28;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    for (let i = 0; i <= spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r - 10;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = "#f0d078";
    ctx.fill();
    ctx.strokeStyle = "#4a4038";
    ctx.lineWidth = 5;
    ctx.stroke();

    // inner cream band
    ctx.beginPath();
    ctx.arc(0, 0, r - 14, 0, Math.PI * 2);
    ctx.fillStyle = "#fffdf8";
    ctx.fill();
    ctx.strokeStyle = "#4a4038";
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
