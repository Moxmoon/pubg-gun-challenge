"use client";

import Link from "next/link";
import { ReactNode } from "react";

type Props = {
  active: "home" | "records";
  userLabel?: string | null;
  onLogin?: () => void;
  onLogout?: () => void;
  extra?: ReactNode;
};

export default function SiteHeader({
  active,
  userLabel,
  onLogin,
  onLogout,
  extra,
}: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <Link href="/" className="brand-link">
          <span className="brand-mark">PUBG</span>
          <span className="brand-sub">双枪挑战</span>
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
          className={active === "records" ? "nav-tab active" : "nav-tab"}
        >
          挑战记录
        </Link>
      </nav>

      <div className="topbar-actions">
        {extra}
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
