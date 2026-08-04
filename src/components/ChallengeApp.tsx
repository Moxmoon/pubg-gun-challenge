"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ALL_GUNS,
  GUNS_PER_CHALLENGE,
  gunById,
  type Gun,
} from "@/lib/guns";
import type { ChallengeRecord, UserPublic } from "@/lib/types";
import AuthModal from "./AuthModal";
import SiteHeader from "./SiteHeader";
import Wheel from "./Wheel";
import { useTheme } from "@/components/ThemeProvider";

/** 第一把停稳后，再自动转第二把之前的停顿 */
const BETWEEN_SPINS_MS = 1800;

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
  const { theme } = useTheme();
  const categoryColors = theme.categoryColors;
  const [user, setUser] = useState<UserPublic | null>(null);
  const [guestRemaining, setGuestRemaining] = useState<Gun[]>(ALL_GUNS);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [pendingGuns, setPendingGuns] = useState<Gun[] | null>(null);
  const [spinStep, setSpinStep] = useState(0);
  const [lastPick, setLastPick] = useState<Gun | null>(null);
  const [confirming, setConfirming] = useState(false);

  const remainingGuns = useMemo(() => {
    if (!user) return guestRemaining;
    return user.remaining.map(gunById).filter(Boolean) as Gun[];
  }, [user, guestRemaining]);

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
    setGuestRemaining(ALL_GUNS);
    setPendingGuns(null);
    setLastPick(null);
    setSpinStep(0);
    setRotation(0);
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
    if (spinning) return;
    if (remainingGuns.length < GUNS_PER_CHALLENGE) {
      alert(`至少需要 ${GUNS_PER_CHALLENGE} 把剩余枪械才能开始一局`);
      return;
    }

    setSpinning(true);
    setPendingGuns(null);
    setLastPick(null);

    const pool = [...remainingGuns];
    const picks: Gun[] = [];
    let rot = rotation;

    for (let step = 0; step < GUNS_PER_CHALLENGE; step++) {
      setSpinStep(step + 1);
      const index = Math.floor(Math.random() * pool.length);
      rot = await spinToIndex(pool, index, rot);
      picks.push(pool[index]);
      setLastPick(pool[index]);
      pool.splice(index, 1);

      // 第一把停稳后多停一会儿，再自动转第二把
      if (step < GUNS_PER_CHALLENGE - 1) {
        await new Promise((r) => setTimeout(r, BETWEEN_SPINS_MS));
      }
    }

    setPendingGuns(picks);
    setSpinning(false);
    setSpinStep(0);
    setLastPick(null);
  }

  async function confirmChallenge() {
    if (!pendingGuns || confirming) return;

    // 游客：仅本地扣枪，不写入服务器
    if (!user) {
      const used = new Set(pendingGuns.map((g) => g.id));
      setGuestRemaining((prev) => prev.filter((g) => !used.has(g.id)));
      setPendingGuns(null);
      return;
    }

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
    if (!user) {
      if (!confirm("确定重置游客转盘？将恢复全部枪械（不会影响账号数据）。")) {
        return;
      }
      setGuestRemaining(ALL_GUNS);
      setRotation(0);
      setPendingGuns(null);
      setLastPick(null);
      return;
    }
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
    setLastPick(null);
  }

  return (
    <>
      <div className="scene" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="orb o1" />
        <span className="orb o2" />
        <span className="orb o3" />
        <span className="hill" />
      </div>

      <SiteHeader
        active="home"
        userLabel={user?.username}
        onLogin={() => setAuthOpen(true)}
        onLogout={logout}
        todayCount={user ? todayCount : 0}
        todayPending={user ? todayPending : 0}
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
              <div className="spin-badge">
                {spinStep < GUNS_PER_CHALLENGE && lastPick
                  ? `已出 ${lastPick.short} · 即将抽第 ${spinStep + 1} 把`
                  : `第 ${spinStep}/${GUNS_PER_CHALLENGE} 把`}
              </div>
            ) : null}
          </div>

          <div className="controls">
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                loading ||
                spinning ||
                remainingGuns.length < GUNS_PER_CHALLENGE
              }
              onClick={startChallenge}
            >
              {spinning ? "抽取中…" : "开始挑战"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={spinning}
              onClick={resetAll}
            >
              重置全部
            </button>
          </div>

          <div className="legend">
            {Object.keys(categoryColors).map((c) => (
              <span key={c} className="legend-item">
                <i
                  className="legend-swatch"
                  style={{ background: categoryColors[c] }}
                />
                {c}
              </span>
            ))}
          </div>
        </section>

        <aside className="side-panel">
          <div className="panel-block remaining-block">
            <div className="panel-head">
              <h2>待抽枪械</h2>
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
                {confirming
                  ? "保存中…"
                  : user
                    ? "确认挑战"
                    : "确认（不保存）"}
              </button>
            </div>
            {!user ? (
              <p className="login-nudge" style={{ marginTop: "0.75rem" }}>
                游客模式：刷新后进度会清空
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
