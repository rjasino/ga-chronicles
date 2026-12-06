"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { GoForceLiveRefresh } from "@/components/go-force/live-refresh";
import { GameDetailsCard } from "@/components/go-force/game-details-card";
import { RoundAdvancementCard } from "@/components/go-force/round-advancement-card";
import { TcgPackStage } from "@/components/go-force/tcg-pack-stage";
import { PackSoundCues } from "@/components/go-force/pack-sound-cues";
import { FinalBallotConfetti, PackCloseConfetti } from "@/components/go-force/final-ballot-confetti";
import { WinnerDetailsList } from "@/components/go-force/winner-details-list";
import { VotingCountdown } from "@/components/go-force/voting-countdown";
import { useGoForceLocalMutation } from "@/components/go-force/use-local-mutation";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Select, TextArea } from "@/components/ui/text-field";
import {
  submitGoForcePackVotes,
  unlockGoForcePackVotes,
  type GameActionState,
} from "@/features/go-force/game-actions";
import {
  submitGoForceFinalBallot,
  type BallotActionState,
} from "@/features/go-force/ballot-actions";
import {
  selfJoinGoForceSession,
  toggleGoForceParticipantActive,
  type SessionActionState,
} from "@/features/go-force/session-actions";
import { goLimitForRound } from "@/features/go-force/rules";
import type { PackWithCards, PlayerSessionView } from "@/features/go-force/types";

function GoVoteQuotaCard({ data }: { data: PlayerSessionView }) {
  if (data.goVoteQuotas.length === 0) return null;

  return (
    <section
      className="go-force-card border border-line bg-paper p-5"
      aria-label="Go-vote quota by round"
    >
      <h2 className="m-0 font-display text-[1.3rem] text-blue">Go votes by round</h2>
      <ul className="m-3 grid list-none gap-2 p-0">
        {data.goVoteQuotas.map((quota) => (
          <li
            key={quota.roundNumber}
            className="flex flex-wrap justify-between gap-2 border-b border-line pb-2"
          >
            <span>
              Round {quota.roundNumber}
              {!quota.started && <span className="text-muted"> · Not started</span>}
            </span>
            <span>
              {quota.used} of {quota.limit} used · {quota.remaining} remaining
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SelfJoinBanner({ sessionId, canJoin }: { sessionId: string; canJoin: boolean }) {
  const [state, action, pending] = useActionState(
    selfJoinGoForceSession,
    {} satisfies SessionActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);

  return (
    <section className="go-force-card border-2 border-blue bg-paper p-5">
      <h2 className="m-0 font-display text-[1.4rem] text-blue">Watching as a spectator</h2>
      <p className="m-0 mt-1 text-muted">
        {canJoin
          ? "Open self-join is enabled. Join the roster anytime to vote on open packs and the final ballot."
          : "Self-join is currently closed for this session, so you can watch the live pack reveals as a spectator."}
      </p>
      {canJoin && (
        <form className="mt-3" action={action} onSubmit={onSubmit}>
          <input type="hidden" name="sessionId" value={sessionId} />
          <Button purpose="primary" pending={pending}>
            Join as Voter
          </Button>
        </form>
      )}
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
    </section>
  );
}

function ActiveAwayControls({
  sessionId,
  accountId,
  active,
}: {
  sessionId: string;
  accountId: string;
  active: boolean;
}) {
  const [state, action, pending] = useActionState(
    toggleGoForceParticipantActive,
    {} satisfies SessionActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);

  return (
    <form action={action} onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <Button purpose={active ? "secondary" : "primary"} pending={pending}>
        {active ? "Step Away" : "Return to Active"}
      </Button>
      {state.error && <span className="text-[.85rem] text-red">{state.error}</span>}
    </form>
  );
}

function PackVotingSection({
  sessionId,
  pack,
  remainingInDeck,
  roundLimit,
  usedInEarlierPacks,
  initialSelectedGameIds,
  lockedIn,
  endorsementCountsByGameId,
  canUseGotyCall,
  initialCalledGameId,
}: {
  sessionId: string;
  pack: PackWithCards;
  remainingInDeck: number;
  roundLimit: number;
  usedInEarlierPacks: number;
  initialSelectedGameIds: string[];
  lockedIn: boolean;
  endorsementCountsByGameId: Readonly<Record<string, number>>;
  canUseGotyCall: boolean;
  initialCalledGameId: string | null;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedGameIds);
  const [calledGameId, setCalledGameId] = useState<string | null>(initialCalledGameId);
  const [submitState, submitAction, submitPending] = useActionState(
    submitGoForcePackVotes,
    {} satisfies GameActionState,
  );
  const [unlockState, unlockAction, unlockPending] = useActionState(
    unlockGoForcePackVotes,
    {} satisfies GameActionState,
  );
  const onSubmitLockIn = useGoForceLocalMutation(submitPending);
  const onSubmitUnlock = useGoForceLocalMutation(unlockPending);

  const isExtraPack = Boolean(pack.isExtraPack ?? pack.is_extra_pack);
  const effectiveCanUseGotyCall = canUseGotyCall && !isExtraPack;
  const maxAllowedInPack = Math.max(0, roundLimit - usedInEarlierPacks);
  const remainingAfterSelection = Math.max(0, maxAllowedInPack - selectedIds.length);

  function handleToggleGo(gameId: string) {
    if (lockedIn) return;
    setSelectedIds((prev) => {
      if (prev.includes(gameId)) {
        if (calledGameId === gameId) setCalledGameId(null);
        return prev.filter((id) => id !== gameId);
      }
      if (prev.length >= maxAllowedInPack) {
        return prev;
      }
      return [...prev, gameId];
    });
  }

  function handleToggleCall(gameId: string) {
    if (lockedIn || !effectiveCanUseGotyCall) return;
    setCalledGameId((prev) => (prev === gameId ? null : gameId));
  }

  return (
    <div className="mt-4 grid gap-4">
      {pack.voting_deadline_at && (
        <VotingCountdown
          kind="round"
          deadlineAt={pack.voting_deadline_at}
          sessionId={sessionId}
          packId={pack.id}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-paper px-4 py-2.5 text-[.92rem]">
        <span>
          Go budget this round:{" "}
          <strong>
            {remainingAfterSelection} of {roundLimit}
          </strong>{" "}
          remaining
        </span>
        <span className="font-semibold">
          ★ GOTY Call:{" "}
          {isExtraPack
            ? "Auto-applies on Go vote"
            : canUseGotyCall
              ? calledGameId
                ? "Attached to 1 card"
                : "1 Available"
              : "Used"}
        </span>
        <span className="text-muted">
          {selectedIds.length} selected in this pack · unpicked cards count as pass
        </span>
      </div>

      <TcgPackStage
        pack={pack}
        remainingInDeck={remainingInDeck}
        selectable
        selectedGameIds={selectedIds}
        maxSelectableReached={selectedIds.length >= maxAllowedInPack}
        lockedIn={lockedIn}
        endorsementCountsByGameId={endorsementCountsByGameId}
        canCall={effectiveCanUseGotyCall}
        calledGameId={isExtraPack ? null : calledGameId}
        onToggleGo={handleToggleGo}
        onToggleCall={handleToggleCall}
      />

      {lockedIn ? (
        <form action={unlockAction} onSubmit={onSubmitUnlock} className="form-stack border border-blue bg-paper p-4">
          <input type="hidden" name="sessionId" value={sessionId} />
          <input type="hidden" name="packId" value={pack.id} />
          <p className="m-0 font-semibold text-blue">
            Your choices are locked in ({selectedIds.length} Go
            {calledGameId ? ", ★ GOTY Call attached" : ""}). Waiting for other active voters or pack
            close.
          </p>
          {unlockState.error && <Message tone="error">{unlockState.error}</Message>}
          {unlockState.success && <Message tone="success">{unlockState.success}</Message>}
          <div>
            <Button purpose="secondary" pending={unlockPending}>
              Edit / Unlock Choices
            </Button>
          </div>
        </form>
      ) : (
        <form action={submitAction} onSubmit={onSubmitLockIn} className="form-stack border border-line bg-paper p-4">
          <input type="hidden" name="sessionId" value={sessionId} />
          <input type="hidden" name="packId" value={pack.id} />
          <input type="hidden" name="gotyCallGameId" value={isExtraPack ? "" : (calledGameId ?? "")} />
          {selectedIds.map((gameId) => (
            <input key={gameId} type="hidden" name="selectedGameIds" value={gameId} />
          ))}
          {submitState.error && <Message tone="error">{submitState.error}</Message>}
          {submitState.success && <Message tone="success">{submitState.success}</Message>}
          <div>
            <Button purpose="primary" pending={submitPending}>
              Lock In Choices ({selectedIds.length} Go)
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function BallotForm({
  sessionId,
  finalists,
  canUseGotyCall,
  initialCalledGameId,
}: {
  sessionId: string;
  finalists: { gameId: string; title: string }[];
  canUseGotyCall: boolean;
  initialCalledGameId: string | null;
}) {
  const [state, action, pending] = useActionState(
    submitGoForceFinalBallot,
    {} satisfies BallotActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  return (
    <form className="form-stack go-force-ballot" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Select label="Your GOTY finalist" name="finalistGameId" required defaultValue="">
        <option value="" disabled>
          Choose a finalist
        </option>
        {finalists.map((finalist) => (
          <option key={finalist.gameId} value={finalist.gameId}>
            {finalist.title}
          </option>
        ))}
      </Select>
      {canUseGotyCall && (
        <Select
          label="GOTY Call (optional +1 bonus point)"
          name="gotyCallGameId"
          defaultValue={initialCalledGameId ?? ""}
          hint="If you are the only Final Ballot caller, this finalist gets +1 bonus point. If 2+ players Call, all Calls clash and cancel."
        >
          <option value="">No GOTY Call</option>
          {finalists.map((finalist) => (
            <option key={finalist.gameId} value={finalist.gameId}>
              ★ Call {finalist.title}
            </option>
          ))}
        </Select>
      )}
      <TextArea
        label="Optional remark"
        name="remark"
        rows={3}
        maxLength={500}
        hint="Shown on the published results page with your vote."
      />
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
      <Button purpose="primary" pending={pending}>
        Submit final ballot
      </Button>
    </form>
  );
}

export function PlayerSession({ data }: { data: PlayerSessionView }) {
  const {
    session,
    participant,
    rosterEntry,
    isSpectator,
    currentRound,
    currentPack,
    closingPack,
    ownPackSelectedGameIds,
    ownPackLockedIn,
    ownFinalBallotVote,
    finalists,
  } = data;

  const canJoinOpenSession =
    !rosterEntry &&
    session.self_join_enabled &&
    data.participants.length < 64 &&
    (session.status === "ready" || session.status === "live" || session.status === "final_ballot");

  const displayedPack = currentPack ?? closingPack;
  const currentRoundPacks = currentRound
    ? data.packs.filter((p) => p.round_id === currentRound.id)
    : [];
  const drawnCountInRound = currentRoundPacks.reduce((sum, p) => sum + p.cards.length, 0);
  const roundPoolCount = currentRound
    ? currentRound.round_number === 1
      ? data.games.length
      : data.packs
          .filter((p) => {
            const priorRound = data.rounds.find(
              (r) => r.round_number === currentRound.round_number - 1,
            );
            return priorRound ? p.round_id === priorRound.id : false;
          })
          .flatMap((p) => p.cards)
          .filter((c) => c.advancement_outcome === "advanced").length
    : 0;
  const remainingInDeck = Math.max(0, roundPoolCount - drawnCountInRound);

  const usedInEarlierPacks =
    currentRound && currentPack
      ? Math.max(0, data.goVotesUsedInRound - ownPackSelectedGameIds.length)
      : data.goVotesUsedInRound;

  return (
    <div className="grid gap-5">
      <FinalBallotConfetti status={session.status} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="m-0 font-semibold">
            {participant
              ? `Playing as ${participant.display_name_snapshot} (Active)`
              : rosterEntry
                ? `${rosterEntry.display_name_snapshot} (Away)`
                : "Spectator view"}
          </p>
          {rosterEntry &&
            (session.status === "ready" ||
              session.status === "live" ||
              session.status === "final_ballot") && (
              <ActiveAwayControls
                sessionId={session.id}
                accountId={rosterEntry.account_id}
                active={rosterEntry.active}
              />
            )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PackCloseConfetti pack={displayedPack} />
          <PackSoundCues
            activePackId={displayedPack?.id ?? null}
            activePackClosed={displayedPack ? displayedPack.closed_at !== null : false}
          />
          <GoForceLiveRefresh sessionId={session.id} />
        </div>
      </div>

      {!rosterEntry &&
        (session.status === "ready" ||
          session.status === "live" ||
          session.status === "final_ballot") && (
          <SelfJoinBanner sessionId={session.id} canJoin={canJoinOpenSession} />
        )}

      {rosterEntry && !rosterEntry.active && (
        <section className="go-force-card border-2 border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.4rem] text-blue">You are currently Away</h2>
          <p className="m-0 mt-1 text-muted">
            Packs can close without waiting for you. Click <strong>Return to Active</strong> above
            whenever you&apos;re ready to jump back in.
          </p>
        </section>
      )}

      {rosterEntry && <GoVoteQuotaCard data={data} />}
      <RoundAdvancementCard summaries={data.roundAdvancementSummaries} />

      {session.status === "ready" && rosterEntry && (
        <section className="go-force-card border border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">You are on the roster</h2>
          <p>
            The game master will start the {session.goty_year} Go Force session shortly.
          </p>
        </section>
      )}

      {session.status === "live" && currentRound && (
        <section className="go-force-card border border-line p-5">
          <p className="article-type m-0 mb-1 text-[.75rem] font-bold tracking-[.06em] text-red uppercase">
            Round {currentRound.round_number} of 3
          </p>
          <h2 className="m-0 font-display text-[1.7rem] text-blue">
            {isSpectator ? "Live Pack Stage" : "Your Pack Voting Screen"}
          </h2>

          {currentPack ? (
            participant ? (
              <PackVotingSection
                key={currentPack.id}
                sessionId={session.id}
                pack={currentPack}
                remainingInDeck={remainingInDeck}
                roundLimit={goLimitForRound(currentRound.round_number, currentRound.go_limit)}
                usedInEarlierPacks={usedInEarlierPacks}
                initialSelectedGameIds={ownPackSelectedGameIds}
                lockedIn={ownPackLockedIn}
                endorsementCountsByGameId={data.endorsementCountsByGameId ?? {}}
                canUseGotyCall={!participant.goty_call_used}
                initialCalledGameId={data.viewerPendingCallGameId ?? null}
              />
            ) : (
              <div className="mt-4 grid gap-4">
                {currentPack.voting_deadline_at && (
                  <VotingCountdown
                    kind="round"
                    deadlineAt={currentPack.voting_deadline_at}
                    sessionId={session.id}
                    packId={currentPack.id}
                  />
                )}
                <TcgPackStage
                  pack={currentPack}
                  remainingInDeck={remainingInDeck}
                  endorsementCountsByGameId={data.endorsementCountsByGameId ?? {}}
                />
              </div>
            )
          ) : (
            <div className="mt-4 grid gap-4">
              <p className="m-0 border-l-4 border-blue bg-paper px-4 py-3">
                Waiting for the game master to open the next pack.
              </p>
              {closingPack && (
                <TcgPackStage
                  pack={closingPack}
                  remainingInDeck={remainingInDeck}
                  endorsementCountsByGameId={data.endorsementCountsByGameId ?? {}}
                  callReveals={data.packCallRevealsByPackId?.[closingPack.id] ?? []}
                />
              )}
            </div>
          )}
        </section>
      )}

      {session.status === "final_ballot" && (
        <section className="go-force-card border border-line p-5">
          <p className="article-type m-0 mb-1 text-[.75rem] font-bold tracking-[.06em] text-red uppercase">
            Final ballot
          </p>
          <h2 className="m-0 font-display text-[1.7rem] text-blue">Pick your Game of the Year</h2>
          <p className="mt-2 text-muted">
            The final ballot contains every Round 3 finalist. Active voters may add one optional
            remark.
          </p>
          {session.final_ballot_deadline_at && (
            <VotingCountdown
              kind="final"
              deadlineAt={session.final_ballot_deadline_at}
              sessionId={session.id}
            />
          )}
          <ul className="m-4 grid list-none gap-3 p-0">
            {finalists.map((finalist) => (
              <li key={finalist.gameId} className="grid gap-1">
                <GameDetailsCard
                  title={finalist.title}
                  developer={finalist.developer}
                  publisher={finalist.publisher}
                  genre={finalist.genre}
                  platforms={finalist.platforms}
                  releaseDate={finalist.releaseDate}
                  coverArtUrl={finalist.coverArtUrl}
                  youtubeVideoTrailer={finalist.youtubeVideoTrailer}
                />
                {(finalist.endorsementVotes ?? 0) > 0 && (
                  <p className="m-0 text-[.85rem] font-semibold text-ink">
                    ★ {finalist.endorsementVotes} GOTY Endorsement
                    {finalist.endorsementVotes === 1 ? "" : "s"} (+{finalist.endorsementVotes}{" "}
                    bonus)
                  </p>
                )}
              </li>
            ))}
          </ul>
          {participant ? (
            ownFinalBallotVote ? (
              <div className="border-l-4 border-success-line bg-success-bg px-4 py-3 text-success-ink">
                <p className="m-0 font-semibold">Your ballot is submitted.</p>
                <p className="m-0 mt-1">
                  {finalists.find(
                    (finalist) => finalist.gameId === ownFinalBallotVote.finalist_game_id,
                  )?.title ?? "Finalist"}
                </p>
                {ownFinalBallotVote.remark && (
                  <p className="m-0 mt-1">Remark: {ownFinalBallotVote.remark}</p>
                )}
              </div>
            ) : (
              <BallotForm
                sessionId={session.id}
                finalists={finalists}
                canUseGotyCall={!participant.goty_call_used}
                initialCalledGameId={data.viewerPendingCallGameId ?? null}
              />
            )
          ) : (
            <p className="m-0 text-muted">
              Watching Final Ballot as {rosterEntry ? "Away" : "Spectator"}.
            </p>
          )}
        </section>
      )}

      {session.status === "complete" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <p className="article-type m-0 mb-1 text-[.75rem] font-bold tracking-[.06em] text-red uppercase">
            GOTY {session.goty_year}
          </p>
          <h2 className="m-0 font-display text-[1.7rem] text-blue">The GOTY has been decided</h2>
          <WinnerDetailsList
            winnerGameIds={data.result?.winner_game_ids ?? []}
            games={data.games}
          />
          <p className="mt-4">
            The final ballot is closed and the result has been recorded.{" "}
            {data.result?.results_visible
              ? "The results page is public."
              : "The results page will be published after the show."}
          </p>
          {data.result?.results_visible && (
            <Link className="text-link" href={`/go-force/results/${session.id}`}>
              See the full results
            </Link>
          )}
        </section>
      )}

      {session.status === "stopped_no_finalists" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">
            This session stopped without finalists
          </h2>
          <p>
            No game advanced from the round, so there is no GOTY result. The game master must start
            a fresh session.
          </p>
        </section>
      )}

      {session.status === "incomplete_vote_threshold" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">
            This session did not meet completion requirements
          </h2>
          <p>
            The configured Round 3 Go-voter minimum or a final-ballot requirement was not met. No
            GOTY result was published for this session.
          </p>
        </section>
      )}
    </div>
  );
}
