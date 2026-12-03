"use client";

import type { PackCardWithDetails, SessionGameSnapshot } from "@/features/go-force/types";

type TcgGameCardProps = {
  card: PackCardWithDetails;
  packClosed: boolean;
  revealed?: boolean;
  selectable?: boolean;
  selected?: boolean;
  disabled?: boolean;
  endorsementCount?: number;
  canCall?: boolean;
  called?: boolean;
  staggerIndex?: number;
  onToggleGo?: (gameId: string) => void;
  onToggleCall?: (gameId: string) => void;
  onInspect: (game: SessionGameSnapshot) => void;
  onManualReveal?: () => void;
};

function primaryGenre(genre: string | null | undefined): string | null {
  if (!genre) return null;
  const first = genre.split(/[,/]/)[0]?.trim();
  return first || null;
}

export function TcgGameCard({
  card,
  packClosed,
  revealed = true,
  selectable = false,
  selected = false,
  disabled = false,
  endorsementCount = 0,
  canCall = false,
  called = false,
  staggerIndex = 0,
  onToggleGo,
  onToggleCall,
  onInspect,
  onManualReveal,
}: TcgGameCardProps) {
  const game = card.game;
  const title = game?.title_snapshot ?? "Unknown game";
  const genre = primaryGenre(game?.genre_snapshot);
  const releaseDate = game?.release_date_snapshot ?? null;
  const developer = game?.developer_snapshot ?? null;

  const isAdvanced = packClosed && card.advancement_outcome === "advanced";
  const isEliminated = packClosed && card.advancement_outcome === "eliminated";

  if (!revealed) {
    return (
      <div
        className="go-force-tcg-card go-force-tcg-card--face-down flex flex-col items-center justify-center border-2 border-line bg-brand-band p-4 text-center text-yellow"
        style={{ animationDelay: `${staggerIndex * 90}ms` }}
      >
        <span className="font-display text-lg font-bold tracking-wide">
          Card #{card.card_order}
        </span>
        <span className="mt-1 text-[.8rem] text-yellow/80">Sealed</span>
        {onManualReveal && (
          <button
            type="button"
            onClick={onManualReveal}
            className="mt-3 border border-yellow bg-paper px-3 py-1 text-[.82rem] font-bold text-ink hover:bg-yellow hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"
          >
            Flip card
          </button>
        )}
      </div>
    );
  }

  return (
    <article
      className={[
        "go-force-tcg-card flex flex-col justify-between border-2 bg-card p-3 transition",
        isAdvanced
          ? "border-success-line bg-success-bg/60 ring-1 ring-success-line/30"
          : isEliminated
            ? "border-red/80 bg-danger-bg/45"
            : selected
              ? "border-blue ring-2 ring-blue/40"
              : "border-line",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ animationDelay: `${staggerIndex * 90}ms` }}
    >
      <div>
        <div className="relative aspect-[3/4] overflow-hidden border border-line bg-brand-band">
          {game?.cover_art_url_snapshot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="size-full object-cover"
              src={game.cover_art_url_snapshot}
              alt={`Cover art for ${title}`}
              width={240}
              height={320}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              className="grid size-full place-items-center font-display text-3xl font-bold text-yellow"
              role="img"
              aria-label={`No cover art for ${title}`}
            >
              {title.slice(0, 1).toUpperCase()}
            </div>
          )}

          {selected && !packClosed && (
            <span className="absolute right-1.5 top-1.5 bg-blue px-2 py-0.5 text-[.72rem] font-bold uppercase tracking-wider text-white">
              {called ? "Go · GOTY Call" : "Go"}
            </span>
          )}

          {endorsementCount > 0 && (
            <span className="absolute left-1.5 top-1.5 border border-gold bg-notice-bg px-2 py-0.5 text-[.72rem] font-bold uppercase tracking-wider text-ink">
              ★ {endorsementCount} Endorsement{endorsementCount === 1 ? "" : "s"}
            </span>
          )}

          {packClosed && (
            <span
              className={[
                "absolute right-1.5 top-1.5 border px-2 py-0.5 text-[.72rem] font-bold uppercase tracking-wider",
                isAdvanced
                  ? "border-success-line bg-success-bg text-success-ink"
                  : "border-red bg-danger-bg text-danger-ink",
              ].join(" ")}
            >
              {isAdvanced ? `Advanced · ${card.goCount} Go` : "Eliminated"}
            </span>
          )}
        </div>

        <h4 className="m-0 mt-2.5 line-clamp-2 font-display text-[1rem] leading-snug text-ink">
          {title}
        </h4>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[.76rem]">
          {genre && (
            <span className="border border-line bg-paper px-1.5 py-0.5 font-semibold text-ink">
              {genre}
            </span>
          )}
          {releaseDate && <span className="text-muted">{releaseDate}</span>}
        </div>

        {developer && (
          <p className="m-0 mt-1 truncate text-[.78rem] text-muted" title={developer}>
            {developer}
          </p>
        )}

        {packClosed && card.goVoters.length > 0 && (
          <p className="m-0 mt-2 text-[.78rem] font-semibold text-success-ink">
            Champions: {card.goVoters.join(", ")}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        {selectable && onToggleGo ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onToggleGo(card.session_game_id)}
              className={[
                "px-2.5 py-1 text-[.8rem] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50",
                selected
                  ? "border border-blue bg-blue text-white"
                  : "border border-line bg-paper text-ink hover:border-blue",
              ].join(" ")}
            >
              {selected ? "Go selected" : "Select Go"}
            </button>
            {selected && canCall && onToggleCall && (
              <button
                type="button"
                aria-pressed={called}
                onClick={() => onToggleCall(card.session_game_id)}
                className={[
                  "px-2 py-1 text-[.76rem] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
                  called
                    ? "border border-gold bg-yellow text-ink"
                    : "border border-line bg-paper text-ink hover:border-gold",
                ].join(" ")}
              >
                {called ? "★ Call Attached" : "★ GOTY Call"}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[.75rem] text-muted">#{card.card_order}</span>
        )}

        {game && (
          <button
            type="button"
            onClick={() => onInspect(game)}
            className="border border-line bg-paper px-2 py-1 text-[.78rem] font-semibold text-blue hover:border-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            Inspect
          </button>
        )}
      </div>
    </article>
  );
}
