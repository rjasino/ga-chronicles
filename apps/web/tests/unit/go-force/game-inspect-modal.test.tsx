import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameInspectModal, safeYouTubeUrl } from "@/components/go-force/game-inspect-modal";
import type { SessionGameSnapshot } from "@/features/go-force/types";

const baseGame: SessionGameSnapshot = {
  id: "game-1",
  session_id: "session-1",
  annual_game_id: null,
  title_snapshot: "Clair Obscur: Expedition 33",
  developer_snapshot: "Sandfall Interactive",
  publisher_snapshot: "Kepler Interactive",
  genre_snapshot: "Turn-based RPG",
  cover_art_url_snapshot: null,
  release_date_snapshot: "2025-04-24",
  platforms_snapshot: ["PC", "PlayStation 5", "Xbox Series X|S"],
  youtube_video_trailer_snapshot: "https://youtu.be/abc123",
  source_year: 2025,
  display_order: 1,
  created_at: "2026-01-01T00:00:00.000Z",
};

describe("GameInspectModal", () => {
  afterEach(cleanup);

  it("validates safe YouTube URLs and rejects unsafe schemes or hosts", () => {
    expect(safeYouTubeUrl("https://www.youtube.com/watch?v=123")).toBe(
      "https://www.youtube.com/watch?v=123",
    );
    expect(safeYouTubeUrl("https://youtu.be/123")).toBe("https://youtu.be/123");
    expect(safeYouTubeUrl("javascript:alert(1)")).toBeNull();
    expect(safeYouTubeUrl("https://evil.example.com/watch?v=123")).toBeNull();
  });

  it("renders full metadata and closes on button click or Escape", () => {
    const onClose = vi.fn();
    render(<GameInspectModal game={baseGame} onClose={onClose} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Sandfall Interactive")).toBeInTheDocument();
    expect(screen.getByText("Kepler Interactive")).toBeInTheDocument();
    expect(screen.getByText("PC, PlayStation 5, Xbox Series X|S")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch trailer/i })).toHaveAttribute(
      "href",
      "https://youtu.be/abc123",
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
