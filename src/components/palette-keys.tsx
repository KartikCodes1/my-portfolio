"use client";

import { useEffect, useState } from "react";
import { useIsApple } from "@/lib/use-platform";

/** ⌘ K on Apple platforms, Ctrl K elsewhere. Both shortcuts work everywhere (see AppShell). */
export function PaletteKeys() {
  const isApple = useIsApple();
  // The keycaps are drawn with 2px of travel in their bottom border, so they take it
  // when the real shortcut fires. Re-keying replays the dip on a second press, and the
  // `hit ?` guard keeps it from playing on mount.
  const [hit, setHit] = useState(0);

  useEffect(() => {
    const onShortcut = () => setHit((n) => n + 1);
    window.addEventListener("ui:shortcut-palette", onShortcut);
    return () => window.removeEventListener("ui:shortcut-palette", onShortcut);
  }, []);

  return (
    <span
      key={hit}
      className={`flex items-center gap-1 ${hit ? "animate-[keycap-press_200ms_var(--ease-out-expo)]" : ""}`}
    >
      <kbd>
        {isApple ? (
          <>
            <span aria-hidden>⌘</span>
            <span className="sr-only">Command</span>
          </>
        ) : (
          "Ctrl"
        )}
      </kbd>
      <kbd>K</kbd>
    </span>
  );
}
