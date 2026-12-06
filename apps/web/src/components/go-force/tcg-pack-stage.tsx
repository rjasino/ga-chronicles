"use client";

import { useState } from "react";
import type { GotyCallReveal, PackWithCards, SessionGameSnapshot } from "@/features/go-force/types";
import { TcgGameCard } from "@/components/go-force/tcg-game-card";
import { GameInspectModal } from "@/components/go-force/game-inspect-modal";

type TcgPackStageProps = {
  pack: PackWithCards;
  remainingInDeck: number;
  showFlipOneByOneToggle?: boolean;
  selectable?: boolean;
  selectedGameIds?: readonly string[];
  maxSelectableReached?: boolean;
  lockedIn?: boolean;
  endorsementCountsByGameId?: Readonly<Record<string, number>>;
  callReveals?: readonly GotyCallReveal[];
  canCall?: boolean;
  calledGameId?: string | null;
  onToggleGo?: (gameId: string) => void;
  onToggleCall?: (gameId: string) => void;
};

export function TcgPackStage({
  pack,
  remainingInDeck,
  showFlipOneByOneToggle = false,
  selectable = false,
  selectedGameIds = [],
  maxSelectableReached = false,
  lockedIn = false,
  endorsementCountsByGameId = {},
  callReveals = [],
  canCall = false,
  calledGameId = null,
  onToggleGo,
  onToggleCall,
}: TcgPackStageProps) {
  const [flipOneByOne, setFlipOneByOne] = useState(false);
  const [revealedByPack, setRevealedByPack] = useState<{ packId: string; count: number }>({
    packId: pack.id,
    count: pack.cards.length,
  });
  const [inspectedGame, setInspectedGame] = useState<SessionGameSnapshot | null>(null);

  const packClosed = pack.closed_at !== null;
  const roundNumber = pack.round?.round_number ?? 1;
  const supportsOneByOne = showFlipOneByOneToggle && roundNumber >= 2 && !packClosed;
  const revealedCount =
    revealedByPack.packId === pack.id
      ? revealedByPack.count
      : flipOneByOne && supportsOneByOne
        ? 0
        : pack.cards.length;

  function handleToggleRevealMode() {
    const nextFlip = !flipOneByOne;
    setFlipOneByOne(nextFlip);
    setRevealedByPack({
      packId: pack.id,
      count: nextFlip && supportsOneByOne ? 0 : pack.cards.length,
    });
  }

  function advanceReveal(targetCount?: number) {
    setRevealedByPack({
      packId: pack.id,
      count:
        targetCount !== undefined
          ? Math.min(pack.cards.length, Math.max(revealedCount, targetCount))
          : Math.min(pack.cards.length, revealedCount + 1),
    });
  }

  const isExtraPack = Boolean(pack.isExtraPack ?? pack.is_extra_pack);
  const extraPackVoid =
    packClosed &&
    isExtraPack &&
    callReveals.length === 0 &&
    pack.cards.every((card) => card.goCount === 0);

  return (
    <section
      aria-label={`Round ${roundNumber} Pack ${pack.pack_number}`}
      className="go-force-tcg-pack border-2 border-line bg-paper p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <p className="m-0 text-[.76rem] font-bold uppercase tracking-[.12em] text-muted">
            Round {roundNumber} · {packClosed ? "Pack Revealed" : "Live Booster Pack"}
          </p>
          <h3 className="m-0 mt-0.5 flex flex-wrap items-center gap-2 font-display text-[1.4rem] text-blue">
            <span>
              Pack #{pack.pack_number} · {pack.cards.length}{" "}
              {pack.cards.length === 1 ? "card" : "cards"}
            </span>
            {isExtraPack && (
              <span className="border border-gold bg-notice-bg px-2 py-0.5 font-sans text-[.72rem] font-bold uppercase tracking-[.08em] text-ink">
                Extra pack
              </span>
            )}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[.85rem]">
          <span className="border border-line bg-card px-2.5 py-1 font-semibold">
            {remainingInDeck} {remainingInDeck === 1 ? "card" : "cards"} left in deck
          </span>
          {!packClosed && (
            <span className="border border-blue/40 bg-blue/10 px-2.5 py-1 font-semibold text-blue">
              Locked in: {pack.lockedActiveCount} / {pack.activeParticipantCount}
            </span>
          )}
          {supportsOneByOne && (
            <button
              type="button"
              onClick={handleToggleRevealMode}
              aria-pressed={flipOneByOne}
              className="border border-line bg-card px-2.5 py-1 font-semibold hover:border-blue"
            >
              {flipOneByOne ? "Reveal: 1-by-1" : "Reveal: All"}
            </button>
          )}
        </div>
      </div>

      {supportsOneByOne && flipOneByOne && revealedCount < pack.cards.length && (
        <div className="mt-3 flex items-center justify-between gap-3 border border-line bg-card px-3 py-2 text-[.88rem]">
          <span>
            Presenter mode: {revealedCount} of {pack.cards.length} cards flipped
          </span>
          <button
            type="button"
            onClick={() => advanceReveal()}
            className="border border-blue bg-blue px-3 py-1 font-bold text-white hover:opacity-90"
          >
            Flip next card
          </button>
        </div>
      )}

      {isExtraPack && !packClosed && (
        <p className="mt-3 border border-gold bg-notice-bg px-3 py-2 text-[.88rem] font-semibold text-ink">
          Extra pack: GOTY Calls apply automatically if someone votes Go.
        </p>
      )}

      {packClosed && callReveals.length > 0 && (
        <div
          className={[
            "mt-3 border-l-4 px-3 py-2 text-[.9rem]",
            callReveals[0].outcome === "succeeded"
              ? "border-gold bg-notice-bg text-ink"
              : "border-red bg-danger-bg text-danger-ink",
          ].join(" ")}
          role="status"
        >
          {callReveals[0].outcome === "succeeded" ? (
            callReveals.length === 1 ? (
              <p className="m-0 font-semibold">
                ★ GOTY Call Succeeded! {callReveals[0].callerName} endorsed{" "}
                <strong>{callReveals[0].gameTitle}</strong> (+1 Final Ballot bonus if it reaches the
                finale).
              </p>
            ) : (
              <p className="m-0 font-semibold">
                ★ Extra Pack GOTY Calls Applied!{" "}
                {callReveals.map((c) => c.callerName).join(", ")} endorsed{" "}
                <strong>{callReveals[0].gameTitle}</strong> (+{callReveals.length} Final Ballot
                bonus if it reaches the finale).
              </p>
            )
          ) : (
            <p className="m-0 font-semibold">
              GOTY Call Clash!{" "}
              {callReveals.map((c) => `${c.callerName} (${c.gameTitle})`).join(" vs. ")} — all
              Calls canceled and tokens refunded.
            </p>
          )}
        </div>
      )}

      {extraPackVoid && (
        <div
          className="mt-3 border-l-4 border-line bg-card px-3 py-2 text-[.9rem] text-muted"
          role="status"
        >
          <p className="m-0 font-semibold">
            Extra pack GOTY Call void — no Go vote was cast on this card (tokens kept).
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {pack.cards.map((card, index) => {
          const isSelected = selectedGameIds.includes(card.session_game_id);
          const isRevealed = packClosed || !supportsOneByOne || !flipOneByOne || index < revealedCount;
          const canToggleThis =
            selectable && !packClosed && !lockedIn && (isSelected || !maxSelectableReached);

          return (
            <TcgGameCard
              key={card.id}
              card={card}
              packClosed={packClosed}
              revealed={isRevealed}
              selectable={selectable && !packClosed}
              selected={isSelected}
              disabled={!canToggleThis}
              endorsementCount={endorsementCountsByGameId[card.session_game_id] ?? 0}
              canCall={canCall && !lockedIn}
              called={calledGameId === card.session_game_id}
              staggerIndex={index}
              onToggleGo={onToggleGo}
              onToggleCall={onToggleCall}
              onInspect={setInspectedGame}
              onManualReveal={!isRevealed ? () => advanceReveal(index + 1) : undefined}
            />
          );
        })}
      </div>

      <GameInspectModal game={inspectedGame} onClose={() => setInspectedGame(null)} />
    </section>
  );
}
