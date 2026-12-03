"use client";

import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import type { GoForceSessionStatus, PackWithCards } from "@/features/go-force/types";

const FALLBACK_COLORS = ["#123a72", "#c6363d", "#f4c84a", "#287446", "#5fd8ff"];

function readThemeConfettiColors(): string[] {
  if (typeof window === "undefined") return FALLBACK_COLORS;
  const styles = getComputedStyle(document.documentElement);
  const vars = ["--blue", "--red", "--yellow", "--gold", "--success-line"]
    .map((name) => styles.getPropertyValue(name).trim())
    .filter(Boolean);
  return vars.length > 0 ? vars : FALLBACK_COLORS;
}

/**
 * Fires a theme-colored `canvas-confetti` burst, respecting `prefers-reduced-motion`.
 */
export function fireThemeConfetti() {
  const colors = readThemeConfettiColors();
  void confetti({
    particleCount: 90,
    spread: 75,
    origin: { y: 0.6 },
    colors,
    disableForReducedMotion: true,
  });
}

/**
 * Fires a celebratory confetti burst once when a session transitions from
 * `final_ballot` to `complete`, respecting `prefers-reduced-motion`.
 */
export function FinalBallotConfetti({ status }: { status: GoForceSessionStatus }) {
  const prevStatusRef = useRef<GoForceSessionStatus>(status);

  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = status;

    if (prevStatus === "final_ballot" && status === "complete") {
      fireThemeConfetti();
    }
  }, [status]);

  return null;
}

/**
 * Fires a celebratory confetti burst when an open pack transitions to closed
 * with at least one advancing game (`advancement_outcome === "advanced"`).
 * Mounted alongside `PackSoundCues` using `displayedPack` so it persists across
 * the `currentPack` -> `closingPack` swap.
 */
export function PackCloseConfetti({ pack }: { pack: PackWithCards | null }) {
  const packId = pack?.id ?? null;
  const packClosed = pack ? pack.closed_at !== null : false;
  const hasAdvancingGame = pack
    ? pack.cards.some((card) => card.advancement_outcome === "advanced")
    : false;

  const prevPackRef = useRef<{ id: string | null; closed: boolean }>({
    id: packId,
    closed: packClosed,
  });

  useEffect(() => {
    const prev = prevPackRef.current;
    prevPackRef.current = { id: packId, closed: packClosed };

    if (packId && prev.id === packId && !prev.closed && packClosed && hasAdvancingGame) {
      fireThemeConfetti();
    }
  }, [packId, packClosed, hasAdvancingGame]);

  return null;
}
