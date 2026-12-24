"use client";

import { useEffect, useRef, useState } from "react";
import {
  THEME_STORAGE_KEY,
  applyResolvedTheme,
  isThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/ui/icons";

function currentSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeControl() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const preferenceRef = useRef<ThemePreference>("system");

  useEffect(() => {
    let stored: ThemePreference = "system";
    try {
      const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isThemePreference(raw)) stored = raw;
    } catch {
      stored = "system";
    }

    preferenceRef.current = stored;
    setPreference(stored);

    const sync = (next: ThemePreference) => {
      applyResolvedTheme(resolveTheme(next, currentSystemPrefersDark()));
    };
    sync(stored);

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onSystemChange = () => {
      if (preferenceRef.current === "system") sync("system");
    };
    media?.addEventListener?.("change", onSystemChange);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: ThemePreference = isThemePreference(event.newValue) ? event.newValue : "system";
      preferenceRef.current = next;
      setPreference(next);
      sync(next);
    };
    window.addEventListener("storage", onStorage);

    return () => {
      media?.removeEventListener?.("change", onSystemChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function select(next: ThemePreference) {
    preferenceRef.current = next;
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable in private contexts; the theme still applies for this tab.
    }
    const resolved: ResolvedTheme = resolveTheme(next, currentSystemPrefersDark());
    applyResolvedTheme(resolved);
  }

  return (
    <fieldset className="theme-control">
      <legend className="visually-hidden">Color theme</legend>
      <div className="theme-control__options">
        {OPTIONS.map((option) => (
          <label className="theme-control__option" key={option.value} title={option.label}>
            <input
              className="theme-control__input"
              type="radio"
              name="tsumu-theme"
              value={option.value}
              checked={preference === option.value}
              onChange={() => select(option.value)}
            />
            <span className="theme-control__icon">
              {option.value === "light" ? <SunIcon /> : null}
              {option.value === "dark" ? <MoonIcon /> : null}
              {option.value === "system" ? <MonitorIcon /> : null}
              <span className="visually-hidden">{option.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
