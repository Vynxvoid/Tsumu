"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./home.module.css";

export interface NumberOdometerProps {
  value: number;
  durationMs?: number;
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function NumberOdometer({ value, durationMs = 2000, className }: NumberOdometerProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [active, setActive] = useState(false);
  const [reduced, setReduced] = useState(false);

  const safeValue = Math.max(0, Math.floor(value));
  const digitChars = String(safeValue).split("");

  useEffect(() => {
    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setReduced(true);
      setActive(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setActive(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          // Small frame delay ensures CSS transform transitions from 0 -> target
          requestAnimationFrame(() => setActive(true));
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      className={`${styles.odometer} ${className ?? ""}`}
      aria-label={String(safeValue)}
    >
      {digitChars.map((char, index) => {
        const target = Number(char);
        // Full spin through 0..9 plus landing on target for non-zero digits
        const offset = active || reduced ? target : 0;
        const duration = reduced ? 0 : durationMs;
        return (
          <span key={`${index}-${char}`} className={styles.odometerSlot} aria-hidden="true">
            <span
              className={styles.odometerReel}
              style={{
                transform: `translateY(${-offset * 10}%)`,
                transitionDuration: `${duration}ms`,
              }}
            >
              {DIGITS.map((digit) => (
                <span key={digit} className={styles.odometerDigit}>
                  {digit}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
