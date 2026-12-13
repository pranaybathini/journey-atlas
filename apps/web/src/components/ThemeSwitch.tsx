"use client";
import { useEffect, useState } from "react";

const THEMES = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["paper", "Paper"],
] as const;
type Theme = (typeof THEMES)[number][0];
export const THEME_KEY = "site-theme";

/** Light, dark or paper. The choice is saved and applied before first paint by the script in the layout. */
export function ThemeSwitch({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setTheme(t === "dark" || t === "light" ? t : "paper");
  }, []);
  const choose = (t: Theme) => {
    setTheme(t);
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
  };
  return (
    <div
      role="group"
      aria-label="Colour theme"
      className={`inline-flex rounded-[3px] border border-edge p-0.5 ${className}`}
    >
      {THEMES.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={theme === id}
          onClick={() => choose(id)}
          className={`h-8 cursor-pointer rounded-[2px] px-3 text-xs font-medium transition-colors ${theme === id ? "bg-fg text-bg" : "text-fg-muted hover:text-fg"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark'||t==='paper')document.documentElement.dataset.theme=t}catch(e){}`;
