"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ALL_GUNS,
  CATEGORY_COLORS,
  GUNS_PER_CHALLENGE,
  gunById,
  type Gun,
} from "@/lib/guns";
import type { ChallengeRecord, UserPublic } from "@/lib/types";
import AuthModal from "./AuthModal";
import SiteHeader from "./SiteHeader";
import Wheel from "./Wheel";

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayLabel() {
  const d = new Date();
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function ChallengeApp() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [pendingGuns, setPendingGuns] = useState<Gun[] | null>(null);
  const [spinStep, setSpinStep] = useState(0);
  const [confirming, setConfirming] = useState(false);

  const remainingGuns = useMemo(() => {
    if (!user) return ALL_GUNS;
    return user.remaining.map(gunById).filter(Boolean) as Gun[];
  }, [user]);

  const todayCount = useMemo(() => {
    if (!user) return 0;
    const key = todayKey();
    return user.history.filter((h: ChallengeRecord) => h.date === key).length;
  }, [user]);

  const todayPending = useMemo(() => {
    if (!user) return 0;
    const key = todayKey();
    return user.history.filter(
      (h) => h.date === key && h.success == null
    ).length;
  }, [user]);

  const refreshMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setUser(data.user);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPendingGuns(null);
  }

  function requireLogin() {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    return true;
  }

  function spinToIndex(
    guns: Gun[],
    index: number,
    startRotation: number
  ): Promise<number> {
    return new Promise((resolve) => {
      const n = guns.length;
      const arc = (Math.PI * 2) / n;
      const targetMod =
        (((-index * arc - arc / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const extraSpins = 4 + Math.floor(Math.random() * 3);
      const current = ((startRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let delta = targetMod - current;
      if (delta <= 0) delta += Math.PI * 2;
      delta += extraSpins * Math.PI * 2;

      const endRot = startRotation + delta;
      const duration = 3200 + Math.random() * 600;
      const t0 = performance.now();

      function frame(now: number) {
        const t = Math.min(1, (now - t0) / duration);
        setRotation(startRotation + (endRot - startRotation) * easeOutCubic(t));
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          setRotation(endRot);
          resolve(endRot);
        }
      }
      requestAnimationFrame(frame);
    });
  }

  async function startChallenge() {
    if (!requireLogin() || spinning) return;
    if (remainingGuns.length < GUNS_PER_CHALLENGE) {
      alert(`至少需要 ${GUNS_PER_CHALLENGE} 把剩余枪械才能开始一局`);
      return;
    }

    setSpinning(true);
    setPendingGuns(null);

    const pool = [...remainingGuns];
    const picks: Gun[] = [];
    let rot = rotation;

    for (let step = 0; step < GUNS_PER_CHALLENGE; step++) {
      setSpinStep(step + 1);
      const index = Math.floor(Math.random() * pool.length);
      rot = await spinToIndex(pool, index, rot);
      picks.push(pool[index]);
      pool.splice(index, 1);
      await new Promise((r) => setTimeout(r, 280));
    }

    setPendingGuns(picks);
    setSpinning(false);
    setSpinStep(0);
  }

  async function confirmChallenge() {
    if (!user || !pendingGuns || confirming) return;
    setConfirming(true);
    try {
      const res = await fetch("/api/challenge/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gunIds: pendingGuns.map((g) => g.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "确认失败");
        return;
      }
      setUser(data.user);
      setPendingGuns(null);
    } finally {
      setConfirming(false);
    }
  }

  function skipChallenge() {
    setPendingGuns(null);
  }

  async function resetAll() {
    if (!requireLogin()) return;
    if (!confirm("确定重置？将恢复全部枪械并清空本账号挑战历史。")) return;
    const res = await fetch("/api/challenge/reset", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "重置失败");
      return;
    }
    setUser(data.user);
    setRotation(0);
    setPendingGuns(null);
  }

  return (
    <>
      <div className="scene" aria-hidden="true">
        <span className="grid-floor" />
        <span className="radar r1" />
        <span className="radar r2" />
        <span className="radar r3" />
        <span className="radar-sweep" />
        <span className="cross x1" />
        <span className="cross x2" />
        <span className="cross x3" />
        <span className="haz-strip" />
      </div>

      <SiteHeader
        active="home"
        userLabel={user?.username}
        onLogin={() => setAuthOpen(true)}
        onLogout={logout}
        extra={
          user && todayCount > 0 ? (
            <Link href="/records" className="records-nudge">
              今日 {todayCount} 局
              {todayPending > 0 ? ` · ${todayPending} 未标记` : ""}
            </Link>
          ) : null
        }
      />

      <main className="stage">
        <section className="wheel-panel">
          <p className="kicker">{todayLabel()} · 每局 2 把枪</p>

          <div className="wheel-wrap">
            <div className="pointer" aria-hidden="true">
              <span className="pointer-tip" />
            </div>
            <div className="wheel-ring">
              <Wheel
                guns={remainingGuns}
                rotation={rotation}
                spinning={spinning}
              />
            </div>
            <div className="wheel-hub">
              <span>{remainingGuns.length}</span>
              <small>剩余</small>
            </div>
            {spinning && spinStep > 0 ? (
              <div className="spin-badge">第 {spinStep}/{GUNS_PER_CHALLENGE} 把</div>
            ) : null}
          </div>

          <div className="controls">
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                loading ||
                spinning ||
                !user ||
                remainingGuns.length < GUNS_PER_CHALLENGE
              }
              onClick={startChallenge}
            >
              {spinning ? "抽取中…" : "开始挑战"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={!user || spinning}
              onClick={resetAll}
            >
              重置全部
            </button>
          </div>

          {!user && !loading ? (
            <p className="login-nudge">先登录账号，挑战记录才会保存哦</p>
          ) : null}

          <div className="legend">
            {Object.keys(CATEGORY_COLORS).map((c) => (
              <span key={c} className="legend-item">
                <i
                  className="legend-swatch"
                  style={{ background: CATEGORY_COLORS[c] }}
                />
                {c}
              </span>
            ))}
          </div>
        </section>

        <aside className="side-panel">
          <div className="panel-block remaining-block">
            <div className="panel-head">
              <h2>转盘剩余</h2>
              <span className="count-pill">{remainingGuns.length}</span>
            </div>
            <div className="tag-cloud">
              {remainingGuns.map((g) => (
                <div key={g.id} className="gun-chip">
                  <img src={g.icon} alt={g.name} width={56} height={48} />
                  <span>{g.short}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => setUser(u as UserPublic)}
      />

      {pendingGuns ? (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-backdrop" />
          <div className="modal-card result-card">
            <p className="result-label">本局挑战枪械</p>
            <div className="result-pair">
              {pendingGuns.map((gun, i) => (
                <div key={gun.id} className="result-gun">
                  <span className="slot-badge">{i === 0 ? "1号位" : "2号位"}</span>
                  <img src={gun.icon} alt={gun.name} className="result-icon" />
                  <h3>{gun.name}</h3>
                  <p className="result-cat">{gun.category}</p>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={skipChallenge}>
                再转一次
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={confirming}
                onClick={confirmChallenge}
              >
                {confirming ? "保存中…" : "确认挑战"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
