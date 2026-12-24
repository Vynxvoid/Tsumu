"use client";

import { useEffect, useRef, useState } from "react";
import { applyResolvedTheme, type ResolvedTheme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "@/components/ui/icons";

function currentSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

type ViewTransitionLike = {
  ready: Promise<void>;
};

type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

export function ThemeControl() {
  const [theme, setTheme] = useState<ResolvedTheme>("light");
  const overriddenRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const initial = currentSystemTheme();
    overriddenRef.current = false;
    setTheme(initial);
    applyResolvedTheme(initial);

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (overriddenRef.current) return;
      const next: ResolvedTheme = event.matches ? "dark" : "light";
      setTheme(next);
      applyResolvedTheme(next);
    };
    media?.addEventListener?.("change", onSystemChange);

    return () => {
      media?.removeEventListener?.("change", onSystemChange);
    };
  }, []);

  function toggleTheme() {
    const next: ResolvedTheme = theme === "dark" ? "light" : "dark";
    overriddenRef.current = true;

    const commit = () => {
      setTheme(next);
      applyResolvedTheme(next);
    };

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as DocumentWithTransition;
    const btn = buttonRef.current;

    if (reducedMotion || typeof doc.startViewTransition !== "function" || !btn) {
      commit();
      return;
    }

    const rect = btn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = doc.startViewTransition(() => {
      commit();
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 420,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Transition aborted or unsupported; theme is already applied.
      });
  }

  const isDark = theme === "dark";

  return (
    <button
      ref={buttonRef}
      type="button"
      className="theme-toggle"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {isDark ? <MoonIcon /> : <SunIcon />}
      </span>
      <span className="theme-toggle__label">{isDark ? "Dark" : "Light"}</span>
    </button>
  );
}
