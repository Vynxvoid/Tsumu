"use client";

import React, { useEffect, useRef, useState } from "react";

export interface GlyphArtProps {
  variant: "logo" | "wordmark";
  className?: string;
  ariaLabel?: string;
}

const PRODUCT_TEXT =
  "tsumu skill.md registry provenance commit sha license mit apache canonical namespace slug explore search metadata version ";

const NOISE_CHARS = ".:-+*=%#";

interface Cell {
  col: number;
  row: number;
  level: number; // 1..8
  isAccent: boolean;
  char: string;
  noiseChar: string;
  flare: number; // 0..1 cursor hover energy
  revealThreshold: number; // 0..1 row-by-row entrance
}

function readIsDark(): boolean {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  return true;
}

// Rasterize either the Tsumu mark 04 (`> = ]`) or the bold `TSUMU` wordmark
function sampleCells(variant: "logo" | "wordmark", cols: number, rows: number): Cell[] {
  const off = document.createElement("canvas");
  off.width = cols;
  off.height = rows;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return [];

  octx.clearRect(0, 0, cols, rows);

  // Use red channel = primary structure brightness, green channel = violet accent flag
  if (variant === "logo") {
    const sx = cols / 64;
    const sy = rows / 48;

    // White structural shapes: `>` and `]`
    octx.strokeStyle = "rgb(255, 0, 0)";
    octx.lineWidth = Math.max(2, 6.2 * Math.min(sx, sy));
    octx.lineCap = "square";
    octx.lineJoin = "miter";

    octx.beginPath();
    octx.moveTo(8 * sx, 9 * sy);
    octx.lineTo(23 * sx, 24 * sy);
    octx.lineTo(8 * sx, 39 * sy);
    octx.stroke();

    octx.beginPath();
    octx.moveTo(45 * sx, 10 * sy);
    octx.lineTo(54 * sx, 10 * sy);
    octx.lineTo(54 * sx, 38 * sy);
    octx.lineTo(45 * sx, 38 * sy);
    octx.stroke();

    // Violet accent rails (marked via green channel)
    octx.fillStyle = "rgb(255, 255, 0)";
    const railW = 14.5 * sx;
    const railH = Math.max(1.5, 6.2 * sy);
    octx.fillRect(26 * sx, 7.2 * sy, railW, railH);
    octx.fillRect(26 * sx, 34.6 * sy, railW, railH);
  } else {
    // Crisp 5x7 geometric pixel font for "TSUMU" (guaranteed consistent across OS fonts)
    const glyphs: Record<string, string[]> = {
      T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
      S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
      U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
      M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    };
    const word = "TSUMU";
    const totalUnitsX = word.length * 5 + (word.length - 1) * 1.4;
    const totalUnitsY = 7;
    const padX = Math.max(1, cols * 0.02);
    const padY = Math.max(1, rows * 0.08);
    const cellW = (cols - padX * 2) / totalUnitsX;
    const cellH = (rows - padY * 2) / totalUnitsY;

    let cursorX = padX;
    for (let li = 0; li < word.length; li++) {
      const ch = word[li]!;
      const bitmap = glyphs[ch] ?? [];
      for (let gy = 0; gy < bitmap.length; gy++) {
        const line = bitmap[gy]!;
        for (let gx = 0; gx < line.length; gx++) {
          if (line[gx] === "1") {
            // Subtle violet accent on middle "U" or horizontal strokes
            const isViolet = ch === "U" && li === 2;
            octx.fillStyle = isViolet ? "rgb(255, 255, 0)" : "rgb(255, 0, 0)";
            octx.fillRect(cursorX + gx * cellW, padY + gy * cellH, cellW * 0.96, cellH * 0.96);
          }
        }
      }
      cursorX += (5 + 1.4) * cellW;
    }
  }

  const data = octx.getImageData(0, 0, cols, rows).data;
  const cells: Cell[] = [];
  let textIdx = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = (r * cols + c) * 4;
      const red = data[idx] ?? 0;
      const green = data[idx + 1] ?? 0;
      const alpha = data[idx + 3] ?? 0;
      if (alpha < 45) continue;

      const intensity = (red / 255) * (alpha / 255);
      // Slight deterministic texture variation for rich Terminal glyph density
      const hash = ((c * 31 + r * 17) % 11) / 11;
      const rawLevel = Math.round((intensity * 0.8 + hash * 0.2) * 8);
      const level = Math.max(1, Math.min(8, rawLevel));

      const rawChar = PRODUCT_TEXT[textIdx % PRODUCT_TEXT.length] ?? "#";
      textIdx += 1;
      const char = rawChar === " " ? "." : rawChar;
      const noiseChar = NOISE_CHARS[(c * 13 + r * 7) % NOISE_CHARS.length] ?? ":";

      cells.push({
        col: c,
        row: r,
        level,
        isAccent: green > 120,
        char,
        noiseChar,
        flare: 0,
        revealThreshold: (r / rows) * 0.78 + hash * 0.22,
      });
    }
  }

  return cells;
}

const FALLBACK_LOGO_ASCII = [
  "  ..          ########          ####",
  "    ..        ########            ##",
  "      ..                          ##",
  "        ..                        ##",
  "          ..                      ##",
  "        ..                        ##",
  "      ..                          ##",
  "    ..        ########            ##",
  "  ..          ########          ####",
].join("\n");

const FALLBACK_WORDMARK_ASCII = [
  "#####  ####  #   #  #   #  #   #",
  "  #   #      #   #  ## ##  #   #",
  "  #    ###   #   #  # # #  #   #",
  "  #       #  #   #  #   #  #   #",
  "  #   ####    ###   #   #   ### ",
].join("\n");

export function GlyphArt({ variant, className, ariaLabel }: GlyphArtProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [ready, setReady] = useState<boolean>(false);

  useEffect(() => {
    setIsDarkMode(readIsDark());
    const observer = new MutationObserver(() => setIsDarkMode(readIsDark()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onMedia = () => setIsDarkMode(readIsDark());
    mediaQuery?.addEventListener?.("change", onMedia);
    return () => {
      observer.disconnect();
      mediaQuery?.removeEventListener?.("change", onMedia);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cols = variant === "logo" ? 64 : 108;
    const rows = variant === "logo" ? 26 : 16;
    const cells = sampleCells(variant, cols, rows);

    let rafId = 0;
    let width = 0;
    let height = 0;
    let startTime = performance.now();

    const mouse = { x: -1000, y: -1000, active: false };

    const paletteDark = [
      "hsla(263, 25%, 38%, 0.72)",
      "hsla(263, 35%, 48%, 0.78)",
      "hsla(263, 45%, 56%, 0.82)",
      "hsla(263, 58%, 64%, 0.88)",
      "hsla(263, 70%, 70%, 0.92)",
      "hsla(263, 82%, 76%, 0.95)",
      "hsla(263, 85%, 84%, 0.98)",
      "hsl(210, 40%, 98%)",
    ];

    const paletteLight = [
      "hsla(263, 35%, 68%, 0.78)",
      "hsla(263, 42%, 60%, 0.82)",
      "hsla(263, 50%, 54%, 0.86)",
      "hsla(263, 60%, 48%, 0.9)",
      "hsla(263, 68%, 44%, 0.94)",
      "hsla(263, 70%, 40%, 0.96)",
      "hsla(263, 70%, 34%, 0.98)",
      "hsl(224, 71%, 10%)",
    ];

    const accentDark = "hsl(263, 85%, 65%)";
    const accentLight = "hsl(263, 70%, 50%)";
    const flareDark = "hsl(210, 40%, 98%)";
    const flareLight = "hsl(263, 85%, 42%)";

    const renderFrame = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const revealProgress = reducedMotion ? 2 : Math.min(1.25, elapsed / 1.15);

      ctx.clearRect(0, 0, width, height);

      const cellW = width / cols;
      const cellH = height / rows;
      const fontSize = Math.max(8, Math.min(cellW * 1.65, cellH * 0.95));
      const radius = variant === "logo" ? Math.min(width, height) * 0.34 : width * 0.13;
      const palette = isDarkMode ? paletteDark : paletteLight;
      const accent = isDarkMode ? accentDark : accentLight;
      const flareCol = isDarkMode ? flareDark : flareLight;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]!;
        const cx = (cell.col + 0.5) * cellW;
        const cy = (cell.row + 0.5) * cellH;

        const isRevealed = revealProgress >= cell.revealThreshold;
        const isSettling = !isRevealed && revealProgress + 0.14 >= cell.revealThreshold;

        if (!isRevealed && !isSettling) continue;

        let targetFlare = 0;
        if (mouse.active && !reducedMotion) {
          const dx = cx - mouse.x;
          const dy = cy - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < radius) {
            targetFlare = 1 - dist / radius;
          }
        }

        // Smooth flare rise, slower phosphor settle
        cell.flare += (targetFlare - cell.flare) * (targetFlare > cell.flare ? 0.38 : 0.08);

        const jitter = isSettling ? 0.88 : 1;
        const dimScale = cell.level <= 3 ? 0.68 : 1;
        const glyphSize = fontSize * dimScale * jitter * (1 + cell.flare * 0.22);

        ctx.font = `${cell.flare > 0.35 || cell.isAccent ? 700 : 500} ${glyphSize}px "JetBrains Mono", ui-monospace, monospace`;

        if (isSettling) {
          ctx.fillStyle = accent;
          ctx.fillText(cell.noiseChar, cx, cy);
        } else if (cell.flare > 0.52) {
          ctx.fillStyle = flareCol;
          ctx.fillText(cell.char.toUpperCase(), cx, cy);
        } else if (cell.flare > 0.18) {
          ctx.fillStyle = accent;
          ctx.fillText(cell.char, cx, cy);
        } else if (cell.isAccent) {
          ctx.fillStyle = accent;
          ctx.fillText(cell.char, cx, cy);
        } else {
          ctx.fillStyle = palette[cell.level - 1] ?? accent;
          ctx.fillText(cell.char, cx, cy);
        }
      }

      if (
        !reducedMotion &&
        (revealProgress < 1.25 || mouse.active || cells.some((c) => c.flare > 0.02))
      ) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId && !reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderFrame(performance.now());
    };

    const handleMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active =
        mouse.x >= 0 && mouse.x <= rect.width && mouse.y >= 0 && mouse.y <= rect.height;
      if (mouse.active) ensureLoop();
    };

    const handleLeave = () => {
      mouse.active = false;
      ensureLoop();
    };

    startTime = performance.now();
    handleResize();
    setReady(true);

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener("resize", handleResize);

    if (!reducedMotion) {
      container.addEventListener("mousemove", handleMove);
      container.addEventListener("mouseleave", handleLeave);
      ensureLoop();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      container.removeEventListener("mousemove", handleMove);
      container.removeEventListener("mouseleave", handleLeave);
    };
  }, [variant, isDarkMode]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label={
        ariaLabel ?? (variant === "logo" ? "Tsumu interactive ASCII logo" : "Tsumu ASCII wordmark")
      }
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        userSelect: "none",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          opacity: ready ? 1 : 0,
        }}
      />
      {!ready ? (
        <pre
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            margin: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-mono)",
            fontSize: "0.75rem",
            lineHeight: 1.2,
            color: "var(--primary)",
            whiteSpace: "pre",
          }}
        >
          {variant === "logo" ? FALLBACK_LOGO_ASCII : FALLBACK_WORDMARK_ASCII}
        </pre>
      ) : null}
    </div>
  );
}

export default GlyphArt;
