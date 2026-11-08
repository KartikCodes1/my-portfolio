"use client";

import { useEffect, useRef, useState } from "react";

const toUnit = (value: number) => Math.min(1, Math.max(0, value)).toFixed(2);
const IDLE_AFTER_MS = 1200;

/** Status panel in the hero. Static rows come from the server; the cursor row tracks the pointer. */
export function HeroReadout({ handle, rows }: { handle: string; rows: { label: string; value: string }[] }) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Formatted strings, so React skips renders when the rounded value hasn't changed.
  const [x, setX] = useState<string | null>(null);
  const [y, setY] = useState<string | null>(null);
  // Whether the panel is actually reading anything. False until something moves, so
  // the server HTML can't claim "live" before a single sample exists.
  const [live, setLive] = useState(false);

  useEffect(() => {
    const section = panelRef.current?.closest("section");
    if (!section) return;

    let raf = 0;
    let idleTimer = 0;
    let clientX = 0;
    let clientY = 0;

    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      setX(toUnit((clientX - rect.left) / rect.width));
      setY(toUnit((clientY - rect.top) / rect.height));
    };
    // React bails out when the value is unchanged, so calling this per move costs nothing.
    const markLive = () => {
      setLive(true);
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setLive(false), IDLE_AFTER_MS);
    };
    const onPointer = (event: PointerEvent) => {
      markLive();
      clientX = event.clientX;
      clientY = event.clientY;
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onLeave = () => {
      clearTimeout(idleTimer);
      setLive(false);
    };
    // Keyboard focus moves the field too (see hero-field), so it counts as a reading.
    // The section itself takes programmatic focus from goToSection("top"); ignore that.
    const onFocusIn = (event: FocusEvent) => {
      const el = event.target;
      if (!(el instanceof HTMLElement) || el === section || !el.matches(":focus-visible")) return;
      const rect = el.getBoundingClientRect();
      markLive();
      clientX = rect.left + rect.width / 2;
      clientY = rect.top + rect.height / 2;
      if (!raf) raf = requestAnimationFrame(update);
    };

    section.addEventListener("pointermove", onPointer, { passive: true });
    section.addEventListener("pointerdown", onPointer, { passive: true });
    section.addEventListener("pointerleave", onLeave);
    section.addEventListener("focusin", onFocusIn);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
      section.removeEventListener("pointermove", onPointer);
      section.removeEventListener("pointerdown", onPointer);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("focusin", onFocusIn);
    };
  }, []);

  return (
    <div ref={panelRef} className="panel bg-surface/70 font-mono text-xs backdrop-blur-md">
      <div aria-hidden className="flex h-10 items-center justify-between gap-4 border-b border-line px-4">
        <span className="flex min-w-0 items-center gap-2 text-muted">
          {/* Accent means live, so it only lights while something is being read. */}
          <span
            className={`size-1.5 shrink-0 rounded-full transition-colors duration-300 ease-out-expo ${
              live ? "animate-[pulse-dot_2.4s_ease-out_infinite] bg-accent" : "bg-line-strong"
            }`}
          />
          <span className="truncate">{handle}@control-plane</span>
        </span>
        {/* State is carried by colour and by the word, so it survives reduced motion and colour blindness. */}
        <span className={`transition-colors duration-300 ease-out-expo ${live ? "text-accent" : "text-subtle"}`}>
          {live ? "live" : "idle"}
        </span>
      </div>
      <dl className="grid gap-2.5 p-4 leading-5">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-4">
            <dt className="w-14 shrink-0 text-subtle">{row.label}</dt>
            <dd className="min-w-0 text-fg">{row.value}</dd>
          </div>
        ))}
        {/* Live coordinates are noise for screen readers: the whole row is hidden from the a11y tree. */}
        <div aria-hidden className="flex gap-4">
          <dt className="w-14 shrink-0 text-subtle">cursor</dt>
          {/* Reserve the width of "x 0.00  y 0.00" so the idle/live swap can't shift the panel. */}
          <dd className="flex min-w-[14ch] gap-3 text-fg tabular-nums">
            {x === null ? (
              <span className="text-subtle">idle</span>
            ) : (
              <>
                <span className="min-w-[6ch]">x {x}</span>
                <span>y {y}</span>
              </>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
