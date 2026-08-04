"use client";

import { THEME_LIST, type ThemeId } from "@/lib/themes";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeSwitcher() {
  const { themeId, setThemeId } = useTheme();

  return (
    <div className="theme-switcher" role="group" aria-label="切换颜色风格">
      {THEME_LIST.map((t) => {
        const active = themeId === t.id;
        return (
          <button
            key={t.id}
            type="button"
            className={active ? "theme-swatch active" : "theme-swatch"}
            title={t.label}
            aria-label={t.label}
            aria-pressed={active}
            onClick={() => setThemeId(t.id as ThemeId)}
          >
            <span
              className="theme-swatch-dot"
              style={{ background: t.swatch[0] }}
            />
            <span
              className="theme-swatch-dot"
              style={{ background: t.swatch[1] }}
            />
            <span
              className="theme-swatch-dot"
              style={{ background: t.swatch[2] }}
            />
            <span className="theme-swatch-name">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
