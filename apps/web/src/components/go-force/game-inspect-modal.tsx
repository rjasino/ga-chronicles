"use client";

import { useEffect } from "react";
import type { SessionGameSnapshot } from "@/features/go-force/types";

export function safeYouTubeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "youtube.com" ||
      host.endsWith(".youtube.com") ||
      host === "youtu.be" ||
      host.endsWith(".youtu.be")
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

type GameInspectModalProps = {
  game: SessionGameSnapshot | null;
  onClose: () => void;
};

export function GameInspectModal({ game, onClose }: GameInspectModalProps) {
  useEffect(() => {
    if (!game) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [game, onClose]);

  if (!game) return null;

  const trailerUrl = safeYouTubeUrl(game.youtube_video_trailer_snapshot);
  const platformsText =
    game.platforms_snapshot && game.platforms_snapshot.length > 0
      ? game.platforms_snapshot.join(", ")
      : null;

  const details = [
    ["Developer", game.developer_snapshot],
    ["Publisher", game.publisher_snapshot],
    ["Genres", game.genre_snapshot],
    ["Platforms", platformsText],
    ["Release date", game.release_date_snapshot],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl border-2 border-line bg-paper p-5 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-inspect-modal-title"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
          <div>
            <p className="m-0 text-[.75rem] font-bold uppercase tracking-[.12em] text-muted">
              Card Inspection · GOTY {game.source_year}
            </p>
            <h3
              id="game-inspect-modal-title"
              className="m-0 mt-1 font-display text-[1.45rem] leading-tight text-blue"
            >
              {game.title_snapshot}
            </h3>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="border border-line bg-card px-3 py-1 text-[.85rem] font-semibold hover:border-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div className="aspect-[3/4] overflow-hidden border border-line bg-brand-band">
            {game.cover_art_url_snapshot ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="size-full object-cover"
                src={game.cover_art_url_snapshot}
                alt={`Cover art for ${game.title_snapshot}`}
                width={256}
                height={341}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="grid size-full place-items-center font-display text-4xl font-bold text-yellow"
                role="img"
                aria-label={`No cover art for ${game.title_snapshot}`}
              >
                {game.title_snapshot.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>

          <div className="min-w-0">
            {details.length > 0 ? (
              <dl className="m-0 grid gap-2 text-[.92rem]">
                {details.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
                    <dt className="font-semibold text-ink">{label}</dt>
                    <dd className="m-0 text-muted">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="m-0 text-[.92rem] text-muted">
                Additional metadata has not been added for this game.
              </p>
            )}

            {trailerUrl && (
              <p className="m-0 mt-4">
                <a
                  className="inline-flex items-center border border-blue bg-blue px-3 py-1.5 text-[.88rem] font-semibold text-white no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                  href={trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Watch trailer for ${game.title_snapshot} on YouTube (opens in a new window)`}
                >
                  Watch trailer on YouTube
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
