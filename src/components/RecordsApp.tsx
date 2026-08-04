"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChallengeRecord, UserPublic } from "@/lib/types";
import AuthModal from "./AuthModal";
import HistoryPanel from "./HistoryPanel";
import SiteHeader from "./SiteHeader";

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function RecordsApp() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"today" | "all">("today");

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

  const todayHistory = useMemo(() => {
    if (!user) return [] as ChallengeRecord[];
    const key = todayKey();
    return user.history.filter((h) => h.date === key);
  }, [user]);

  const todayStats = useMemo(() => {
    const success = todayHistory.filter((h) => h.success === true).length;
    const fail = todayHistory.filter((h) => h.success === false).length;
    const pending = todayHistory.filter((h) => h.success == null).length;
    return { success, fail, pending, total: todayHistory.length };
  }, [todayHistory]);

  const allStats = useMemo(() => {
    const list = user?.history || [];
    return {
      success: list.filter((h) => h.success === true).length,
      fail: list.filter((h) => h.success === false).length,
      pending: list.filter((h) => h.success == null).length,
      total: list.length,
    };
  }, [user]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  async function toggleSuccess(id: string, success: boolean) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch("/api/challenge/result", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, success }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "更新失败");
        return;
      }
      setUser(data.user);
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRecord(id: string) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!confirm("删除这条挑战记录？对应枪械会回到转盘。")) return;

    setBusyId(id);
    try {
      const res = await fetch("/api/challenge/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "删除失败");
        return;
      }
      setUser(data.user);
    } finally {
      setBusyId(null);
    }
  }

  const showing = tab === "today" ? todayHistory : user?.history || [];
  const stats = tab === "today" ? todayStats : allStats;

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
        active="records"
        userLabel={user?.username}
        onLogin={() => setAuthOpen(true)}
        onLogout={logout}
        todayCount={user ? todayStats.total : 0}
        todayPending={user ? todayStats.pending : 0}
      />

      <main className="records-page">
        <section className="panel-block records-hero">
          <p className="kicker">账号挑战档案</p>
          <h1 className="hero-title">挑战记录</h1>
          <p className="hero-desc">
            查看今日与全部挑战，勾选「挑战成功」记录每局结果
          </p>

          <div className="records-stats">
            <div className="stat-chip">
              <strong>{stats.total}</strong>
              <span>总局数</span>
            </div>
            <div className="stat-chip ok">
              <strong>{stats.success}</strong>
              <span>成功</span>
            </div>
            <div className="stat-chip no">
              <strong>{stats.fail}</strong>
              <span>未成功</span>
            </div>
            <div className="stat-chip pending">
              <strong>{stats.pending}</strong>
              <span>未标记</span>
            </div>
          </div>

          <div className="records-tabs">
            <button
              type="button"
              className={tab === "today" ? "records-tab active" : "records-tab"}
              onClick={() => setTab("today")}
            >
              今日挑战
              <em>{todayStats.total}</em>
            </button>
            <button
              type="button"
              className={tab === "all" ? "records-tab active" : "records-tab"}
              onClick={() => setTab("all")}
            >
              挑战历史
              <em>{allStats.total}</em>
            </button>
          </div>
        </section>

        <section className="panel-block records-list-panel">
          {loading ? (
            <p className="empty-hint">加载中…</p>
          ) : !user ? (
            <div className="records-login-gate">
              <p className="empty-hint">登录后才能查看并勾选挑战结果</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAuthOpen(true)}
              >
                登录
              </button>
            </div>
          ) : (
            <HistoryPanel
              history={showing}
              onToggleSuccess={toggleSuccess}
              onDelete={deleteRecord}
              busyId={busyId}
              emptyText={
                tab === "today"
                  ? "今天还没有挑战记录，去转盘开一局吧～"
                  : "还没有任何挑战历史"
              }
            />
          )}
        </section>
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => setUser(u as UserPublic)}
      />
    </>
  );
}
