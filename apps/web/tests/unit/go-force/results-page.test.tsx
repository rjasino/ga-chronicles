import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GoForceResultsPage } from "@/components/go-force/results-page";
import type { PublicResultsView } from "@/features/go-force/types";

const game = {
  id: "60000000-0000-4000-8000-000000000001",
  session_id: "40000000-0000-4000-8000-000000000001",
  annual_game_id: null,
  title_snapshot: "Game One",
  developer_snapshot: "Fixture Studio",
  publisher_snapshot: "Fixture Publisher",
  genre_snapshot: "Adventure",
  platforms_snapshot: ["PC", "PlayStation 5"],
  release_date_snapshot: "2025-08-01",
  cover_art_url_snapshot: "https://cdn.example.test/game-one.webp",
  youtube_video_trailer_snapshot: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  source_year: 2025,
  display_order: 1,
  created_at: "2025-01-01T00:00:00.000Z",
};

const finalist = {
  gameId: game.id,
  title: "Game One",
  votes: 2,
  developer: "Fixture Studio",
  publisher: "Fixture Publisher",
  genre: "Adventure",
  platforms: game.platforms_snapshot,
  releaseDate: game.release_date_snapshot,
  coverArtUrl: game.cover_art_url_snapshot,
  youtubeVideoTrailer: game.youtube_video_trailer_snapshot,
};

const selection = {
  id: "80000000-0000-4000-8000-000000000001",
  round_id: "70000000-0000-4000-8000-000000000001",
  session_game_id: game.id,
  selection_order: 1,
  selected_at: "2025-01-01T00:00:00.000Z",
  voting_deadline_at: "2025-01-01T00:00:10.000Z",
  voting_closed_at: "2025-01-01T00:00:10.000Z",
  advancement_outcome: "advanced" as const,
  round: null,
  game,
  votes: [],
};

const results = {
  session: {
    id: "40000000-0000-4000-8000-000000000001",
    goty_year: 2025,
    game_master_id: "10000000-0000-4000-8000-000000000001",
    status: "complete",
    session_mode: "selections",
    self_join_enabled: true,
    started_at: null,
    final_ballot_deadline_at: null,
    completed_at: "2025-01-02T00:00:00.000Z",
    vote_completion_percentage: 100,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
  },
  participants: [],
  games: [game],
  rounds: [
    {
      id: "70000000-0000-4000-8000-000000000001",
      session_id: "40000000-0000-4000-8000-000000000001",
      round_number: 1,
      status: "complete",
      pack_size: 10,
      go_limit: 3,
      started_at: null,
      ended_at: null,
      created_at: "2025-01-01T00:00:00.000Z",
    },
  ],
  selections: [selection],
  packs: [],
  finalBallotVotes: [],
  result: {
    id: "90000000-0000-4000-8000-000000000001",
    session_id: "40000000-0000-4000-8000-000000000001",
    winner_game_ids: [game.id],
    final_vote_totals: { [game.id]: 2 },
    results_visible: true,
    published_at: "2025-01-02T00:00:00.000Z",
    created_at: "2025-01-02T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
  },
  finalists: [finalist],
  winners: [finalist],
  roundThreeSelections: [selection],
  roundsWithPacks: [],
} satisfies PublicResultsView;

describe("Go Force public results page", () => {
  afterEach(cleanup);

  it("renders cover art for finalists and legacy selection results", () => {
    render(<GoForceResultsPage data={results} />);

    const coverArt = screen.getAllByRole("img", { name: /Cover art for Game One/ });
    expect(coverArt).toHaveLength(2);
    expect(coverArt[0]).toHaveAttribute("src", "https://cdn.example.test/game-one.webp");
  });

  it("renders pack-by-pack round history when session_mode is packs", () => {
    const packResults: PublicResultsView = {
      ...results,
      session: { ...results.session, session_mode: "packs" },
      selections: [],
      roundsWithPacks: [
        {
          round: results.rounds[0]!,
          packs: [
            {
              id: "pack-1",
              round_id: results.rounds[0]!.id,
              pack_number: 1,
              opened_at: "2025-01-01T00:00:00.000Z",
              voting_deadline_at: null,
              closed_at: "2025-01-01T00:05:00.000Z",
              created_at: "2025-01-01T00:00:00.000Z",
              round: results.rounds[0]!,
              lockedActiveCount: 1,
              activeParticipantCount: 1,
              cards: [
                {
                  id: "card-1",
                  pack_id: "pack-1",
                  round_id: results.rounds[0]!.id,
                  session_game_id: game.id,
                  card_order: 1,
                  advancement_outcome: "advanced",
                  game,
                  goCount: 1,
                  goVoters: ["Alice"],
                },
              ],
            },
          ],
        },
      ],
    };

    render(<GoForceResultsPage data={packResults} />);
    expect(screen.getByText(/Pack #1/)).toBeInTheDocument();
    expect(screen.getByText(/Advanced · 1 go \(Alice\)/)).toBeInTheDocument();
  });

  it("renders separate ordinary/endorsement totals and GOTY Call history", () => {
    const callResults: PublicResultsView = {
      ...results,
      finalists: [
        {
          ...finalist,
          votes: 3,
          ordinaryVotes: 2,
          endorsementVotes: 1,
        },
      ],
      gotyCallHistory: [
        {
          callId: "call-1",
          callerAccountId: "u1",
          callerName: "Maya",
          gameId: game.id,
          gameTitle: "Game One",
          outcome: "succeeded",
          roundNumber: 1,
          packId: "pack-1",
          packNumber: 1,
          isFinalBallot: false,
          resolvedAt: "2025-01-01T00:05:00.000Z",
        },
        {
          callId: "call-2",
          callerAccountId: "u2",
          callerName: "Lee",
          gameId: game.id,
          gameTitle: "Game One",
          outcome: "clashed",
          roundNumber: null,
          packId: null,
          packNumber: null,
          isFinalBallot: true,
          resolvedAt: "2025-01-02T00:00:00.000Z",
        },
      ],
    };

    render(<GoForceResultsPage data={callResults} />);
    expect(screen.getByText(/3 total points/)).toBeInTheDocument();
    expect(screen.getByText(/2 ordinary votes \+ 1 GOTY Endorsement/)).toBeInTheDocument();
    expect(screen.getByText(/GOTY Call history/i)).toBeInTheDocument();
    expect(screen.getByText(/Maya called/i)).toBeInTheDocument();
    expect(screen.getByText(/Succeeded · \+1 Endorsement/i)).toBeInTheDocument();
    expect(screen.getByText(/Clashed · Refunded/i)).toBeInTheDocument();
  });
});
