"use client";

import { useEffect, useRef, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/[]_-+=#";

export interface TextDecodeProps {
  text: string;
  durationMs?: number;
  playOnView?: boolean;
  className?: string;
}

export function TextDecode({
  text,
  durationMs = 1500,
  playOnView = false,
  className,
}: TextDecodeProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(text);
  const [started, setStarted] = useState(!playOnView);

  useEffect(() => {
    if (!playOnView) {
      setStarted(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [playOnView]);

  useEffect(() => {
    if (!started) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setDisplay(text);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const length = text.length;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const settledCount = Math.floor(progress * length);

      let out = "";
      for (let i = 0; i < length; i++) {
        const ch = text[i]!;
        if (ch === " " || i < settledCount) {
          out += ch;
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? ch;
        }
      }

      setDisplay(out);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [started, text, durationMs]);

  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">{display}</span>
    </span>
  );
}
