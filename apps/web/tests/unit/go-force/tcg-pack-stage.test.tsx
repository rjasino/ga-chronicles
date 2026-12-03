import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TcgPackStage } from "@/components/go-force/tcg-pack-stage";
import type { PackWithCards, SessionGameSnapshot } from "@/features/go-force/types";

const gameOne: SessionGameSnapshot = {
  id: "game-1",
  session_id: "session-1",
  annual_game_id: null,
  title_snapshot: "Hades II",
  developer_snapshot: "Supergiant Games",
  publisher_snapshot: "Supergiant Games",
  genre_snapshot: "Roguelike, Action",
  cover_art_url_snapshot: null,
  release_date_snapshot: "2025-09-25",
  platforms_snapshot: ["PC", "Switch 2"],
  youtube_video_trailer_snapshot: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  source_year: 2025,
  display_order: 1,
  created_at: "2026-01-01T00:00:00.000Z",
};

const gameTwo: SessionGameSnapshot = {
  ...gameOne,
  id: "game-2",
  title_snapshot: "Blue Prince",
  genre_snapshot: "Puzzle",
  display_order: 2,
};

function makePack(roundNumber: 1 | 2 | 3, closed = false): PackWithCards {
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
      round_number: roundNumber,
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
        session_game_id: gameOne.id,
        card_order: 1,
        advancement_outcome: closed ? "advanced" : "pending",
        game: gameOne,
        goCount: closed ? 1 : 0,
        goVoters: closed ? ["Alice"] : [],
      },
      {
        id: "card-2",
        pack_id: "pack-1",
        round_id: "round-1",
        session_game_id: gameTwo.id,
        card_order: 2,
        advancement_outcome: closed ? "eliminated" : "pending",
        game: gameTwo,
        goCount: 0,
        goVoters: [],
      },
    ],
  };
}

describe("TcgPackStage", () => {
  afterEach(cleanup);

  it("renders pack header, deck counter, lock-in count, and card selection toggles", () => {
    const onToggleGo = vi.fn();
    render(
      <TcgPackStage
        pack={makePack(1, false)}
        remainingInDeck={75}
        selectable
        selectedGameIds={["game-1"]}
        onToggleGo={onToggleGo}
      />,
    );

    expect(screen.getByText(/Pack #1/)).toBeInTheDocument();
    expect(screen.getByText(/75 cards left in deck/)).toBeInTheDocument();
    expect(screen.getByText(/Locked in: 2 \/ 5/)).toBeInTheDocument();
    expect(screen.getByText("Hades II")).toBeInTheDocument();
    expect(screen.getByText("Roguelike")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select Go" }));
    expect(onToggleGo).toHaveBeenCalledWith("game-2");
  });

  it("supports Flip 1-by-1 presenter mode in Round 2", () => {
    render(<TcgPackStage pack={makePack(2, false)} remainingInDeck={12} showFlipOneByOneToggle />);

    const toggle = screen.getByRole("button", { name: "Reveal: All" });
    fireEvent.click(toggle);
    expect(screen.getByText(/Presenter mode: 0 of 2 cards flipped/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Flip next card" }));
    expect(screen.getByText("Hades II")).toBeInTheDocument();
    expect(screen.getByText(/Presenter mode: 1 of 2 cards flipped/)).toBeInTheDocument();
  });

  it("opens the inspect modal when clicking Inspect", () => {
    render(<TcgPackStage pack={makePack(1, true)} remainingInDeck={0} />);

    expect(screen.getByText(/Champions: Alice/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Inspect" })[0]!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch trailer/i })).toBeInTheDocument();
  });

  it("styles closed pack outcomes with green for advanced/go and red for eliminated", () => {
    render(<TcgPackStage pack={makePack(1, true)} remainingInDeck={0} />);

    const advancedBadge = screen.getByText("Advanced · 1 Go");
    expect(advancedBadge.className).toContain("border-success-line");
    expect(advancedBadge.className).toContain("bg-success-bg");
    expect(advancedBadge.className).toContain("text-success-ink");
    expect(advancedBadge.closest("article")?.className).toContain("border-success-line");

    const eliminatedBadge = screen.getByText("Eliminated");
    expect(eliminatedBadge.className).toContain("border-red");
    expect(eliminatedBadge.className).toContain("bg-danger-bg");
    expect(eliminatedBadge.className).toContain("text-danger-ink");
    expect(eliminatedBadge.closest("article")?.className).toContain("border-red");
  });
});
