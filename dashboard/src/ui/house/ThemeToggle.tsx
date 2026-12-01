// house-ui/primitives/ThemeToggle.tsx
// Source: dotfiles/.pi/agent/skills/house-ui/primitives/ThemeToggle.tsx
//
// Theme toggle: one SVG whose circle shrinks from a filled dot (r 9, light)
// to a sun core (r 5, dark) while the rays fade and scale in, 300ms.
// Two states: first visit follows the OS; a click picks light or dark and
// stores it. Requires the house.css classes: house-icon-btn, house-theme,
// house-theme-core, house-theme-rays, and [data-theme] on <html>.

import { useEffect, useState } from "react";

type Mode = "light" | "dark";

function resolved(key: string): Mode {
  try {
    const v = localStorage.getItem(key);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* storage blocked */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Inline theme toggle matching the revista-3 dot-to-sun icon. */
export function ThemeToggle({
  storageKey = "house.theme",
}: {
  /** localStorage key that persists the user's explicit pick. */
  storageKey?: string;
}) {
  const [mode, setMode] = useState<Mode>("light");
  useEffect(() => {
    setMode(resolved(storageKey));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setMode(resolved(storageKey));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [storageKey]);
  const dark = mode === "dark";
  const toggle = () => {
    const next: Mode = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* the attribute still applies for this page */
    }
    setMode(next);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        dark
          ? "Theme: dark. Switch to light theme"
          : "Theme: light. Switch to dark theme"
      }
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      data-theme-state={mode}
      className="house-icon-btn house-theme"
    >
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle
          className="house-theme-core"
          cx="12"
          cy="12"
          r={dark ? 5 : 9}
          fill="currentColor"
        />
        <g className="house-theme-rays" stroke="currentColor">
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </g>
      </svg>
    </button>
  );
}