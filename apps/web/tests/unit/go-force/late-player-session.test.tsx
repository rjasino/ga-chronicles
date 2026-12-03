import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/go-force/live-refresh", () => ({
  GoForceLiveRefresh: () => null,
}));
vi.mock("@/features/go-force/game-actions", () => ({
  submitGoForcePackVotes: vi.fn(),
  unlockGoForcePackVotes: vi.fn(),
  expireGoForcePack: vi.fn(),
}));
vi.mock("@/features/go-force/ballot-actions", () => ({
  submitGoForceFinalBallot: vi.fn(),
  expireGoForceFinalBallot: vi.fn(),
}));
vi.mock("@/features/go-force/session-actions", () => ({
  selfJoinGoForceSession: vi.fn(),
  toggleGoForceParticipantActive: vi.fn(),
}));

import { PlayerSession } from "@/components/go-force/player-session";
import type { PlayerSessionView } from "@/features/go-force/types";

const time = "2026-01-01T00:00:00.000Z";
const sessionId = "40000000-0000-4000-8000-000000000001";
const userId = "20000000-0000-4000-8000-000000000001";

function baseView(): PlayerSessionView {
  return {
    session: {
      id: sessionId,
      goty_year: 2026,
      game_master_id: "10000000-0000-4000-8000-000000000001",
      status: "live",
      session_mode: "packs",
      self_join_enabled: true,
      started_at: time,
      final_ballot_deadline_at: null,
      completed_at: null,
      vote_completion_percentage: null,
      created_at: time,
      updated_at: time,
    },
    participants: [],
    games: [],
    rounds: [
      {
        id: "r1",
        session_id: sessionId,
        round_number: 1,
        status: "active",
        pack_size: 10,
        go_limit: 3,
        started_at: time,
        ended_at: null,
        created_at: time,
      },
    ],
    selections: [],
    packs: [],
    finalBallotVotes: [],
    result: null,
    participant: null,
    rosterEntry: null,
    isSpectator: true,
    currentRound: {
      id: "r1",
      session_id: sessionId,
      round_number: 1,
      status: "active",
      pack_size: 10,
      go_limit: 3,
      started_at: time,
      ended_at: null,
      created_at: time,
    },
    currentSelection: null,
    currentPack: null,
    closingPack: null,
    ownVote: null,
    ownPackSelectedGameIds: [],
    ownPackLockedIn: false,
    ownFinalBallotVote: null,
    goVotesUsedInRound: 0,
    goVoteQuotas: [],
    roundAdvancementSummaries: [],
    closedSelectionSummaries: {},
    finalists: [],
  };
}

describe("PlayerSession self-join, Active/Away, and spectator views", () => {
  afterEach(cleanup);

  it("shows Join as Voter banner to signed-in spectators when self-join is open", () => {
    render(<PlayerSession data={baseView()} />);

    expect(screen.getByText("Watching as a spectator")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join as Voter" })).toBeInTheDocument();
  });

  it("shows Return to Active button when participant is Away", () => {
    const awayEntry = {
      session_id: sessionId,
      account_id: userId,
      display_name_snapshot: "Alex",
      roster_order: 1,
      active: false,
      created_at: time,
    };
    render(
      <PlayerSession
        data={{
          ...baseView(),
          participants: [awayEntry],
          rosterEntry: awayEntry,
          participant: null,
          isSpectator: true,
        }}
      />,
    );

    expect(screen.getByText("You are currently Away")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Return to Active" })).toBeInTheDocument();
  });

  it("shows Step Away button and Lock In Choices for active participants", () => {
    const activeEntry = {
      session_id: sessionId,
      account_id: userId,
      display_name_snapshot: "Alex",
      roster_order: 1,
      active: true,
      created_at: time,
    };
    render(
      <PlayerSession
        data={{
          ...baseView(),
          participants: [activeEntry],
          rosterEntry: activeEntry,
          participant: activeEntry,
          isSpectator: false,
          currentPack: {
            id: "pack-1",
            round_id: "r1",
            pack_number: 1,
            opened_at: time,
            voting_deadline_at: null,
            closed_at: null,
            created_at: time,
            round: baseView().currentRound,
            lockedActiveCount: 0,
            activeParticipantCount: 1,
            cards: [],
          },
        }}
      />,
    );

    expect(screen.getByRole("button", { name: "Step Away" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Lock In Choices/ })).toBeInTheDocument();
  });
});
