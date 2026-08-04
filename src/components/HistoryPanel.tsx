"use client";

import { gunById } from "@/lib/guns";
import type { ChallengeRecord } from "@/lib/types";

type Props = {
  history: ChallengeRecord[];
  onToggleSuccess?: (id: string, success: boolean) => void;
  onDelete?: (id: string) => void;
  busyId?: string | null;
  emptyText?: string;
};

function formatDay(date: string) {
  const [y, m, d] = date.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function HistoryPanel({
  history,
  onToggleSuccess,
  onDelete,
  busyId,
  emptyText = "还没有挑战记录哦～",
}: Props) {
  const byDay = history.reduce<Record<string, ChallengeRecord[]>>((acc, item) => {
    (acc[item.date] ||= []).push(item);
    return acc;
  }, {});

  const days = Object.keys(byDay).sort((a, b) => (a < b ? 1 : -1));

  if (history.length === 0) {
    return <p className="empty-hint">{emptyText}</p>;
  }

  return (
    <div className="history-days history-days-page">
      {days.map((day) => (
        <section key={day} className="history-day">
          <header className="history-day-head">
            <h3>{formatDay(day)}</h3>
            <span className="count-pill">{byDay[day].length} 局</span>
          </header>
          <ul className="history-list">
            {byDay[day].map((item) => {
              const done = item.success === true;
              const failed = item.success === false;
              const busy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  className={
                    done
                      ? "history-pair history-pair-success"
                      : failed
                        ? "history-pair history-pair-fail"
                        : "history-pair history-pair-pending"
                  }
                >
                  <div
                    className={
                      done
                        ? "result-stamp ok"
                        : failed
                          ? "result-stamp no"
                          : "result-stamp pending"
                    }
                    aria-hidden="true"
                  >
                    {done ? "✓ 成功" : failed ? "✗ 未成功" : "待标记"}
                  </div>

                  <div className="pair-main">
                    <div className="pair-guns">
                      {item.guns.map((g, i) => {
                        const full = gunById(g.id);
                        return (
                          <div key={g.id} className="pair-gun">
                            <span className="pair-slot">{i + 1}</span>
                            <img
                              src={full?.icon || ""}
                              alt={g.name}
                              width={44}
                              height={36}
                            />
                            <div className="pair-meta">
                              <strong>{g.name}</strong>
                              <span>{g.category}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pair-actions">
                      <div className="pair-actions-top">
                        <time>{formatTime(item.at)}</time>
                        {onDelete ? (
                          <button
                            type="button"
                            className="history-delete-btn"
                            disabled={busy}
                            aria-label="删除这条记录"
                            title="删除"
                            onClick={() => onDelete(item.id)}
                          >
                            删除
                          </button>
                        ) : null}
                      </div>
                      {onToggleSuccess ? (
                        <div className="result-toggle">
                          <button
                            type="button"
                            className={done ? "result-btn ok active" : "result-btn ok"}
                            disabled={busy}
                            onClick={() => onToggleSuccess(item.id, true)}
                          >
                            成功
                          </button>
                          <button
                            type="button"
                            className={failed ? "result-btn no active" : "result-btn no"}
                            disabled={busy}
                            onClick={() => onToggleSuccess(item.id, false)}
                          >
                            未成功
                          </button>
                        </div>
                      ) : done ? (
                        <span className="success-badge ok">成功</span>
                      ) : failed ? (
                        <span className="success-badge no">未成功</span>
                      ) : (
                        <span className="success-badge pending">未标记</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
