"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LatePlayerForm } from "@/components/go-force/late-player-form";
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
import {
  closeGoForcePack,
  openGoForcePack,
  type GameActionState,
} from "@/features/go-force/game-actions";
import {
  startGoForceSession,
  toggleGoForceParticipantActive,
  toggleGoForceSelfJoin,
  type SessionActionState,
} from "@/features/go-force/session-actions";
import {
  closeGoForceFinalBallot,
  type BallotActionState,
} from "@/features/go-force/ballot-actions";
import { goLimitForRound, packSizeForRound } from "@/features/go-force/rules";
import type {
  ActiveGoForceAccountOption,
  FacilitatorSessionView,
  SessionParticipant,
} from "@/features/go-force/types";

function StartSessionForm({ sessionId }: { sessionId: string }) {
  const [state, action, pending] = useActionState(
    startGoForceSession,
    {} satisfies SessionActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  return (
    <form className="form-stack" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      <p className="m-0">
        Starting snapshots all eligible games for this year and activates Round 1.
      </p>
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
      <Button purpose="primary" pending={pending}>
        Start session
      </Button>
    </form>
  );
}

function SelfJoinToggleForm({
  sessionId,
  enabled,
}: {
  sessionId: string;
  enabled: boolean;
}) {
  const [state, action, pending] = useActionState(
    toggleGoForceSelfJoin,
    {} satisfies SessionActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  const currentEnabled = state.selfJoinEnabled ?? enabled;

  return (
    <form className="form-stack border border-line bg-paper p-4" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="enabled" value={currentEnabled ? "false" : "true"} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 font-semibold">
            Open self-join: {currentEnabled ? "Open" : "Closed"}
          </p>
          <p className="m-0 mt-1 text-[.88rem] text-muted">
            {currentEnabled
              ? "Any signed-in user can join as an active voter from the Go Force lobby or live view."
              : "Only existing roster players can vote; signed-in users can still spectate live."}
          </p>
        </div>
        <Button purpose="secondary" pending={pending}>
          {currentEnabled ? "Close self-join" : "Open self-join"}
        </Button>
      </div>
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
    </form>
  );
}

function ParticipantActiveToggleButton({
  sessionId,
  participant,
}: {
  sessionId: string;
  participant: SessionParticipant;
}) {
  const [state, action, pending] = useActionState(
    toggleGoForceParticipantActive,
    {} satisfies SessionActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);

  return (
    <form action={action} onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="accountId" value={participant.account_id} />
      <input type="hidden" name="active" value={participant.active ? "false" : "true"} />
      <button
        type="submit"
        disabled={pending}
        className="border border-line bg-card px-2 py-0.5 text-[.78rem] font-semibold hover:border-blue disabled:opacity-50"
      >
        {participant.active ? "Set Away" : "Set Active"}
      </button>
      {state.error && <span className="text-[.78rem] text-red">{state.error}</span>}
    </form>
  );
}

function OpenPackForm({
  sessionId,
  disabled,
  packSize,
  remainingCount,
}: {
  sessionId: string;
  disabled: boolean;
  packSize: number;
  remainingCount: number;
}) {
  const [state, action, pending] = useActionState(
    openGoForcePack,
    {} satisfies GameActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  const nextCount = Math.min(packSize, remainingCount);

  return (
    <form className="form-stack mt-4" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
      <Button purpose="primary" pending={pending} disabled={disabled || remainingCount === 0}>
        {remainingCount === 0
          ? "Round deck empty"
          : `Open next pack (${nextCount} ${nextCount === 1 ? "card" : "cards"})`}
      </Button>
    </form>
  );
}

function ClosePackForm({ sessionId, packId }: { sessionId: string; packId: string }) {
  const [state, action, pending] = useActionState(
    closeGoForcePack,
    {} satisfies GameActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  return (
    <form className="form-stack" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="packId" value={packId} />
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
      <Button purpose="secondary" pending={pending}>
        Close pack &amp; reveal votes
      </Button>
    </form>
  );
}

function CloseBallotForm({ sessionId }: { sessionId: string }) {
  const [state, action, pending] = useActionState(
    closeGoForceFinalBallot,
    {} satisfies BallotActionState,
  );
  const onSubmit = useGoForceLocalMutation(pending);
  return (
    <form className="form-stack" action={action} onSubmit={onSubmit}>
      <input type="hidden" name="sessionId" value={sessionId} />
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">{state.success}</Message>}
      <Button purpose="primary" pending={pending}>
        Close final ballot
      </Button>
    </form>
  );
}

function RoundThreeGoStatus({ data }: { data: FacilitatorSessionView }) {
  if (data.currentRound?.round_number !== 3) return null;
  const activeParticipants = data.participants.filter((p) => p.active);
  const goVoters = Object.keys(data.roundThreeGoCounts).length;
  const required = Math.min(data.minimumRoundThreeGoVoters, Math.max(0, activeParticipants.length));

  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="m-0 font-semibold">
        Round 3 go votes: {goVoters} of {required} required active player
        {required === 1 ? "" : "s"}
      </p>
      <ul className="m-2 grid list-none gap-1 p-0 text-[.9rem]">
        {activeParticipants.map((participant) => {
          const used = data.roundThreeGoCounts[participant.account_id] ?? 0;
          return (
            <li key={participant.account_id}>
              {participant.display_name_snapshot}:{" "}
              {used > 0 ? `${used} go vote${used === 1 ? "" : "s"}` : "No go vote yet"}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function FacilitatorSession({
  data,
  addableAccounts = [],
  canAddParticipants: canAddParticipantsProp,
}: {
  data: FacilitatorSessionView;
  addableAccounts?: ActiveGoForceAccountOption[];
  canAddParticipants?: boolean;
}) {
  const {
    session,
    currentRound,
    currentPack,
    closingPack,
    remainingGames,
    finalists,
    ballotSubmittedCount,
  } = data;

  const activeParticipants = data.participants.filter((p) => p.active);
  const awayParticipants = data.participants.filter((p) => !p.active);
  const canManageRoster =
    session.status === "ready" || session.status === "live" || session.status === "final_ballot";
  const canAddParticipants =
    (canAddParticipantsProp ??
      (session.status === "live" || session.status === "final_ballot")) &&
    data.participants.length < 64;

  const winnerGameIds = data.result?.winner_game_ids ?? [];
  const hasWinnerDetails = winnerGameIds.some((id) => data.games.some((game) => game.id === id));

  const displayedPack = currentPack ?? closingPack;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-muted">
          Session status: <strong className="text-ink">{session.status}</strong> ·{" "}
          <Link className="text-link" href={`/go-force/session/${session.id}`}>
            Open player / spectator link
          </Link>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <FinalBallotConfetti status={session.status} />
          <PackCloseConfetti pack={displayedPack} />
          <PackSoundCues
            activePackId={displayedPack?.id ?? null}
            activePackClosed={displayedPack ? displayedPack.closed_at !== null : false}
          />
          <GoForceLiveRefresh sessionId={session.id} />
        </div>
      </div>

      {canManageRoster && (
        <SelfJoinToggleForm sessionId={session.id} enabled={session.self_join_enabled} />
      )}

      <section
        className="go-force-card border border-line bg-paper p-5"
        aria-labelledby="session-roster"
      >
        <h2 id="session-roster" className="m-0 font-display text-[1.3rem] text-blue">
          Session roster
        </h2>
        <p className="m-0 mt-1 text-muted">
          {activeParticipants.length} active · {awayParticipants.length} away ({data.participants.length} of 64 total).
        </p>

        {data.participants.length > 0 ? (
          <ul className="m-3 grid list-none gap-2 p-0">
            {data.participants.map((participant) => (
              <li
                key={participant.account_id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-1.5"
              >
                <span>
                  {participant.display_name_snapshot}{" "}
                  <span
                    className={
                      participant.active
                        ? "ml-1 text-[.78rem] font-semibold text-blue"
                        : "ml-1 text-[.78rem] text-muted"
                    }
                  >
                    ({participant.active ? "Active" : "Away"})
                  </span>
                </span>
                {canManageRoster && (
                  <ParticipantActiveToggleButton sessionId={session.id} participant={participant} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-2 text-[.9rem] text-muted">
            No pre-rostered players yet. Signed-in users can self-join when open self-join is enabled.
          </p>
        )}

        {canAddParticipants && (
          <LatePlayerForm
            sessionId={session.id}
            accounts={addableAccounts}
            participantCount={data.participants.length}
          />
        )}
      </section>

      <RoundAdvancementCard summaries={data.roundAdvancementSummaries} />

      {session.status === "ready" && (
        <section className="go-force-card border border-line p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">Ready to start</h2>
          <StartSessionForm sessionId={session.id} />
        </section>
      )}

      {session.status === "live" && currentRound && (
        <section className="go-force-card border border-line p-5">
          <p className="article-type m-0 mb-1 text-[.75rem] font-bold tracking-[.06em] text-red uppercase">
            Round {currentRound.round_number} of 3
          </p>
          <h2 className="m-0 font-display text-[1.7rem] text-blue">TCG Pack Stage</h2>
          <p className="mt-2 text-muted">
            Pack size: {packSizeForRound(currentRound.round_number, currentRound.pack_size)} ·{" "}
            {goLimitForRound(currentRound.round_number, currentRound.go_limit)} go vote
            {goLimitForRound(currentRound.round_number, currentRound.go_limit) === 1 ? "" : "s"} per
            player · {remainingGames.length} game{remainingGames.length === 1 ? "" : "s"} left in
            deck.
          </p>

          {currentPack ? (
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
                remainingInDeck={remainingGames.length}
                endorsementCountsByGameId={data.endorsementCountsByGameId}
                showFlipOneByOneToggle
              />
              <ClosePackForm sessionId={session.id} packId={currentPack.id} />
            </div>
          ) : (
            <div className="grid gap-4">
              <OpenPackForm
                sessionId={session.id}
                disabled={remainingGames.length === 0}
                packSize={packSizeForRound(currentRound.round_number, currentRound.pack_size)}
                remainingCount={remainingGames.length}
              />
              {closingPack && (
                <TcgPackStage
                  pack={closingPack}
                  remainingInDeck={remainingGames.length}
                  endorsementCountsByGameId={data.endorsementCountsByGameId}
                  callReveals={data.packCallRevealsByPackId?.[closingPack.id] ?? []}
                />
              )}
            </div>
          )}

          <RoundThreeGoStatus data={data} />
        </section>
      )}

      {session.status === "final_ballot" && (
        <section className="go-force-card border border-line p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">Final ballot</h2>
          <p>
            {ballotSubmittedCount} of{" "}
            {data.finalBallotProgress?.eligible ?? activeParticipants.length} active players have
            submitted a final ballot.
          </p>
          {session.final_ballot_deadline_at && (
            <VotingCountdown
              kind="final"
              deadlineAt={session.final_ballot_deadline_at}
              sessionId={session.id}
            />
          )}
          <ul className="m-3 grid list-none gap-3 p-0">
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
          <CloseBallotForm sessionId={session.id} />
        </section>
      )}

      {session.status === "complete" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <p className="article-type m-0 mb-1 text-[.75rem] font-bold tracking-[.06em] text-red uppercase">
            GOTY {session.goty_year}
          </p>
          {hasWinnerDetails ? (
            <WinnerDetailsList winnerGameIds={winnerGameIds} games={data.games} />
          ) : (
            <h2 className="m-0 font-display text-[1.7rem] text-blue">Winner recorded</h2>
          )}
          <p className="mt-4">
            {data.result?.results_visible
              ? "The results page is public."
              : "The results page is hidden until an admin publishes it."}
          </p>
          {data.result?.results_visible ? (
            <Link className="text-link" href={`/go-force/results/${session.id}`}>
              Open results page
            </Link>
          ) : (
            <Link className="text-link" href="/admin/go-force">
              Publish results from the admin page
            </Link>
          )}
        </section>
      )}

      {session.status === "stopped_no_finalists" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">
            Session stopped: no finalists
          </h2>
          <p>
            No game advanced from the round. This session has no GOTY result. Start a fresh session
            from the admin page.
          </p>
          <Link className="text-link" href="/admin/go-force">
            Return to Go Force admin
          </Link>
        </section>
      )}

      {session.status === "incomplete_vote_threshold" && (
        <section className="go-force-card border border-line bg-paper p-5">
          <h2 className="m-0 font-display text-[1.7rem] text-blue">Session incomplete</h2>
          <p>
            The configured Round 3 Go-voter minimum or a final-ballot requirement was not met. No
            GOTY result was published.
          </p>
          <Link className="text-link" href="/admin/go-force">
            Return to Go Force admin
          </Link>
        </section>
      )}
    </div>
  );
}
