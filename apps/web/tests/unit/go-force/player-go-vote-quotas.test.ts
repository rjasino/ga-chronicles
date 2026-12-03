import { describe, expect, it } from "vitest";
import { buildPlayerGoVoteQuotas } from "@/features/go-force/player-go-vote-quotas";
import type {
  GoForcePackVote,
  GoForceRound,
  PackWithCards,
  SelectionWithVotes,
} from "@/features/go-force/types";

const participantId = "10000000-0000-4000-8000-000000000001";
const time = "2026-11-24T12:00:00.000Z";

function makeRound(
  id: string,
  round_number: 1 | 2,
  status: GoForceRound["status"] = round_number === 1 ? "active" : "pending",
  go_limit = 4 - round_number,
): GoForceRound {
  return {
    id,
    session_id: "40000000-0000-4000-8000-000000000001",
    round_number,
    status,
    pack_size: round_number === 1 ? 10 : 5,
    go_limit,
    started_at: status !== "pending" ? time : null,
    ended_at: null,
    created_at: time,
  };
}

describe("buildPlayerGoVoteQuotas", () => {
  it("returns usage for started rounds and limits for future rounds (legacy selections)", () => {
    const rounds = [makeRound("round-1", 1, "active"), makeRound("round-2", 2, "pending")];
    const selections: SelectionWithVotes[] = [
      {
        id: "selection-1",
        round_id: "round-1",
        session_game_id: "game-1",
        selection_order: 1,
        selected_at: time,
        voting_deadline_at: time,
        voting_closed_at: time,
        advancement_outcome: "advanced",
        round: rounds[0]!,
        game: null,
        votes: [
          {
            id: "vote-1",
            selection_id: "selection-1",
            participant_account_id: participantId,
            choice: "go",
            submitted_at: time,
            closed_at: time,
            created_at: time,
          },
          {
            id: "vote-2",
            selection_id: "selection-1",
            participant_account_id: "other-player",
            choice: "go",
            submitted_at: time,
            closed_at: time,
            created_at: time,
          },
        ],
      },
    ];

    expect(buildPlayerGoVoteQuotas(participantId, rounds, selections)).toEqual([
      { roundNumber: 1, limit: 3, used: 1, remaining: 2, started: true },
      { roundNumber: 2, limit: 2, used: 0, remaining: 2, started: false },
      { roundNumber: 3, limit: 1, used: 0, remaining: 1, started: false },
    ]);
  });

  it("tracks pack go votes and custom round go_limit", () => {
    const rounds = [makeRound("round-1", 1, "active", 4), makeRound("round-2", 2, "pending", 2)];
    const packs: PackWithCards[] = [
      {
        id: "pack-1",
        round_id: "round-1",
        pack_number: 1,
        opened_at: time,
        voting_deadline_at: null,
        closed_at: time,
        created_at: time,
        round: rounds[0]!,
        cards: [],
        lockedActiveCount: 1,
        activeParticipantCount: 1,
      },
    ];
    const ownPackVotes: GoForcePackVote[] = [
      {
        id: "pv-1",
        pack_card_id: "card-1",
        pack_id: "pack-1",
        participant_account_id: participantId,
        created_at: time,
      },
      {
        id: "pv-2",
        pack_card_id: "card-2",
        pack_id: "pack-1",
        participant_account_id: participantId,
        created_at: time,
      },
    ];

    expect(buildPlayerGoVoteQuotas(participantId, rounds, [], packs, ownPackVotes)).toEqual([
      { roundNumber: 1, limit: 4, used: 2, remaining: 2, started: true },
      { roundNumber: 2, limit: 2, used: 0, remaining: 2, started: false },
      { roundNumber: 3, limit: 1, used: 0, remaining: 1, started: false },
    ]);
  });
});
