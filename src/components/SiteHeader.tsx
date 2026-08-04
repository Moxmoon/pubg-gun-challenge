"use client";

import Link from "next/link";
import ThemeSwitcher from "@/components/ThemeSwitcher";

type Props = {
  active: "home" | "records";
  userLabel?: string | null;
  onLogin?: () => void;
  onLogout?: () => void;
  /** 今日挑战局数；>0 时在「挑战记录」上显示角标 */
  todayCount?: number;
  /** 今日未标记局数；>0 时角标高亮提示 */
  todayPending?: number;
};

export default function SiteHeader({
  active,
  userLabel,
  onLogin,
  onLogout,
  todayCount = 0,
  todayPending = 0,
}: Props) {
  const showBadge = todayCount > 0;
  const badgeTitle =
    todayPending > 0
      ? `今日 ${todayCount} 局，${todayPending} 未标记`
      : `今日 ${todayCount} 局`;

  return (
    <header className="topbar">
      <div className="brand">
        <Link href="/" className="brand-link">
          <span className="brand-mark">PUBG</span>
        </Link>
      </div>

      <nav className="nav-tabs">
        <Link
          href="/"
          className={active === "home" ? "nav-tab active" : "nav-tab"}
        >
          转盘挑战
        </Link>
        <Link
          href="/records"
          className={
            active === "records"
              ? "nav-tab active nav-tab-records"
              : "nav-tab nav-tab-records"
          }
          title={showBadge ? badgeTitle : undefined}
        >
          挑战记录
          {showBadge ? (
            <span
              className={
                todayPending > 0
                  ? "nav-badge nav-badge-pending"
                  : "nav-badge"
              }
            >
              {todayPending > 0 ? `${todayCount}·${todayPending}` : todayCount}
            </span>
          ) : null}
        </Link>
      </nav>

      <div className="topbar-actions">
        <ThemeSwitcher />
        {userLabel ? (
          <>
            <span className="user-pill">你好，{userLabel}</span>
            {onLogout ? (
              <button type="button" className="btn btn-ghost" onClick={onLogout}>
                退出
              </button>
            ) : null}
          </>
        ) : onLogin ? (
          <button type="button" className="btn btn-primary" onClick={onLogin}>
            登录 / 注册
          </button>
        ) : null}
      </div>
    </header>
  );
}
