import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PackWithCards, SessionGameSnapshot } from "@/features/go-force/types";

const confettiMock = vi.hoisted(() => vi.fn());

vi.mock("canvas-confetti", () => ({
  default: confettiMock,
}));

import { FinalBallotConfetti, PackCloseConfetti } from "@/components/go-force/final-ballot-confetti";
import { WinnerDetailsList } from "@/components/go-force/winner-details-list";

const winnerGame: SessionGameSnapshot = {
  id: "game-1",
  session_id: "session-1",
  annual_game_id: null,
  title_snapshot: "Ace Combat 8: Wings of Theve",
  developer_snapshot: "Project Aces",
  publisher_snapshot: "Bandai Namco",
  genre_snapshot: "Flight Action",
  cover_art_url_snapshot: "https://example.com/ace8.jpg",
  release_date_snapshot: "2026-10-15",
  platforms_snapshot: ["PC", "PS5"],
  youtube_video_trailer_snapshot: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  source_year: 2026,
  display_order: 1,
  created_at: "2026-01-01T00:00:00.000Z",
};

describe("FinalBallotConfetti", () => {
  beforeEach(() => {
    confettiMock.mockClear();
  });

  afterEach(cleanup);

  it("fires confetti once when transitioning from final_ballot to complete", () => {
    const { rerender } = render(<FinalBallotConfetti status="final_ballot" />);
    expect(confettiMock).not.toHaveBeenCalled();

    rerender(<FinalBallotConfetti status="complete" />);
    expect(confettiMock).toHaveBeenCalledTimes(1);
    expect(confettiMock).toHaveBeenCalledWith(
      expect.objectContaining({
        disableForReducedMotion: true,
      }),
    );

    // Re-rendering while already complete does not fire again.
    rerender(<FinalBallotConfetti status="complete" />);
    expect(confettiMock).toHaveBeenCalledTimes(1);
  });

  it("does not fire on initial mount in complete or non-final transitions", () => {
    const { rerender } = render(<FinalBallotConfetti status="complete" />);
    expect(confettiMock).not.toHaveBeenCalled();

    rerender(<FinalBallotConfetti status="live" />);
    rerender(<FinalBallotConfetti status="stopped_no_finalists" />);
    expect(confettiMock).not.toHaveBeenCalled();
  });
});

describe("WinnerDetailsList", () => {
  afterEach(cleanup);

  it("renders full GameDetailsCard metadata for winning games", () => {
    render(<WinnerDetailsList winnerGameIds={[winnerGame.id]} games={[winnerGame]} />);

    expect(
      screen.getByRole("heading", { level: 3, name: "Ace Combat 8: Wings of Theve" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Project Aces")).toBeInTheDocument();
    expect(screen.getByText("Bandai Namco")).toBeInTheDocument();
    expect(screen.getByText("Flight Action")).toBeInTheDocument();
    expect(screen.getByText("PC, PS5")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Cover art for Ace Combat 8: Wings of Theve" }),
    ).toHaveAttribute("src", "https://example.com/ace8.jpg");
  });

  it("renders nothing when no winner IDs match session games", () => {
    const { container } = render(
      <WinnerDetailsList winnerGameIds={["missing-id"]} games={[winnerGame]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

function makePack(closed: boolean, hasAdvancing: boolean): PackWithCards {
  return {
    id: "pack-1",
    round_id: "round-1",
    pack_number: 1,
    opened_at: "2026-01-01T00:00:00.000Z",
    voting_deadline_at: null,
    closed_at: closed ? "2026-01-01T00:05:00.000Z" : null,
    created_at: "2026-01-01T00:00:00.000Z",
    round: {
      id: "round-1",
      session_id: "session-1",
      round_number: 1,
      status: "active",
      pack_size: 10,
      go_limit: 3,
      started_at: "2026-01-01T00:00:00.000Z",
      ended_at: null,
      created_at: "2026-01-01T00:00:00.000Z",
    },
    lockedActiveCount: 2,
    activeParticipantCount: 5,
    cards: [
      {
        id: "card-1",
        pack_id: "pack-1",
        round_id: "round-1",
        session_game_id: winnerGame.id,
        card_order: 1,
        advancement_outcome: closed ? (hasAdvancing ? "advanced" : "eliminated") : "pending",
        game: winnerGame,
        goCount: closed && hasAdvancing ? 1 : 0,
        goVoters: closed && hasAdvancing ? ["Alice"] : [],
      },
    ],
  };
}

describe("PackCloseConfetti", () => {
  beforeEach(() => {
    confettiMock.mockClear();
  });

  afterEach(cleanup);

  it("fires confetti when an open pack closes with at least one advancing game", () => {
    const { rerender } = render(<PackCloseConfetti pack={makePack(false, false)} />);
    expect(confettiMock).not.toHaveBeenCalled();

    rerender(<PackCloseConfetti pack={makePack(true, true)} />);
    expect(confettiMock).toHaveBeenCalledTimes(1);
    expect(confettiMock).toHaveBeenCalledWith(
      expect.objectContaining({
        disableForReducedMotion: true,
      }),
    );
  });

  it("does not fire when all cards are eliminated or when mounted already closed", () => {
    const { rerender } = render(<PackCloseConfetti pack={makePack(false, false)} />);
    rerender(<PackCloseConfetti pack={makePack(true, false)} />);
    expect(confettiMock).not.toHaveBeenCalled();

    render(<PackCloseConfetti pack={makePack(true, true)} />);
    expect(confettiMock).not.toHaveBeenCalled();
  });
});
