"use client";

import { useEffect, useRef, useState } from "react";

const MUTE_STORAGE_KEY = "go-force-sound-muted";

function playChime(type: "open" | "close") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = type === "open" ? [440, 554.37, 659.25] : [659.25, 523.25];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.3);
    });

    window.setTimeout(
      () => {
        void ctx.close().catch(() => undefined);
      },
      (notes.length - 1) * 80 + 310,
    );
  } catch {
    // Autoplay-blocked or unsupported environments silently ignore audio cues.
  }
}

type PackSoundCuesProps = {
  activePackId: string | null;
  activePackClosed: boolean;
};

export function PackSoundCues({ activePackId, activePackClosed }: PackSoundCuesProps) {
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";
  });
  const previousPackRef = useRef<{ id: string | null; closed: boolean }>({
    id: activePackId,
    closed: activePackClosed,
  });

  useEffect(() => {
    const prev = previousPackRef.current;
    previousPackRef.current = { id: activePackId, closed: activePackClosed };

    if (muted || !activePackId) return;

    if (prev.id !== activePackId && !activePackClosed) {
      playChime("open");
    } else if (prev.id === activePackId && !prev.closed && activePackClosed) {
      playChime("close");
    }
  }, [activePackId, activePackClosed, muted]);

  function handleToggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(nextMuted));
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggleMute}
      aria-pressed={!muted}
      className="border border-line bg-paper px-3 py-1 text-[.82rem] font-semibold text-ink hover:border-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
    >
      {muted ? "Sound cues: Muted" : "Sound cues: On"}
    </button>
  );
}
