import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/go-force/live-refresh", () => ({
  GoForceLiveRefresh: () => null,
}));
vi.mock("@/features/go-force/game-actions", () => ({
  openGoForcePack: vi.fn(),
  closeGoForcePack: vi.fn(),
  expireGoForcePack: vi.fn(),
}));
vi.mock("@/features/go-force/session-actions", () => ({
  startGoForceSession: vi.fn(),
  toggleGoForceSelfJoin: vi.fn(),
  toggleGoForceParticipantActive: vi.fn(),
  addGoForceParticipant: vi.fn(),
}));
vi.mock("@/features/go-force/ballot-actions", () => ({
  closeGoForceFinalBallot: vi.fn(),
  expireGoForceFinalBallot: vi.fn(),
}));

import { FacilitatorSession } from "@/components/go-force/facilitator-session";
import type { FacilitatorSessionView } from "@/features/go-force/types";

const time = "2026-01-01T00:00:00.000Z";
const sessionId = "40000000-0000-4000-8000-000000000001";

describe("FacilitatorSession pack reveal and roster controls", () => {
  afterEach(cleanup);

  it("renders closed pack champions and Active/Away roster controls", () => {
    const round = {
      id: "r1",
      session_id: sessionId,
      round_number: 1 as const,
      status: "active" as const,
      pack_size: 10,
      go_limit: 3,
      started_at: time,
      ended_at: null,
      created_at: time,
    };

    const view: FacilitatorSessionView = {
      session: {
        id: sessionId,
        goty_year: 2026,
        game_master_id: "gm-1",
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
      participants: [
        {
          session_id: sessionId,
          account_id: "p1",
          display_name_snapshot: "Alice",
          roster_order: 1,
          active: true,
          created_at: time,
        },
      ],
      games: [],
      rounds: [round],
      selections: [],
      packs: [],
      finalBallotVotes: [],
      result: null,
      currentRound: round,
      currentSelection: null,
      closingSelection: null,
      currentPack: null,
      closingPack: {
        id: "pack-1",
        round_id: "r1",
        pack_number: 1,
        opened_at: time,
        voting_deadline_at: null,
        closed_at: time,
        created_at: time,
        round,
        lockedActiveCount: 1,
        activeParticipantCount: 1,
        cards: [
          {
            id: "card-1",
            pack_id: "pack-1",
            round_id: "r1",
            session_game_id: "g1",
            card_order: 1,
            advancement_outcome: "advanced",
            goCount: 1,
            goVoters: ["Alice"],
            game: {
              id: "g1",
              session_id: sessionId,
              annual_game_id: null,
              title_snapshot: "Metaphor: ReFantazio",
              developer_snapshot: "Studio Zero",
              publisher_snapshot: "Atlus",
              genre_snapshot: "RPG",
              cover_art_url_snapshot: null,
              release_date_snapshot: null,
              platforms_snapshot: null,
              youtube_video_trailer_snapshot: null,
              source_year: 2026,
              display_order: 1,
              created_at: time,
            },
          },
        ],
      },
      remainingGames: [],
      selectionProgress: null,
      packProgress: null,
      finalBallotProgress: null,
      roundAdvancementSummaries: [],
      finalists: [],
      ballotSubmittedCount: 0,
      roundThreeGoCounts: {},
      minimumRoundThreeGoVoters: 1,
    };

    render(<FacilitatorSession data={view} />);

    expect(screen.getByText(/Champions: Alice/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set Away" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close self-join" })).toBeInTheDocument();
  });
});
