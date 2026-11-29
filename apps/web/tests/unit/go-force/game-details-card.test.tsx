import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GameDetailsCard } from "@/components/go-force/game-details-card";

describe("Go Force game details card", () => {
  afterEach(cleanup);

  it("renders cover art on the left, platforms, release date, and a safe new-window YouTube link", () => {
    const { container } = render(
      <GameDetailsCard
        title="Hades II"
        developer="Supergiant Games"
        publisher="Supergiant Games"
        genre="Roguelike"
        platforms={["PC", "Nintendo Switch 2"]}
        releaseDate="2026-09-25"
        coverArtUrl="https://cdn.example.test/hades-ii.webp"
        youtubeVideoTrailer="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      />,
    );

    expect(screen.getByRole("heading", { name: "Hades II" })).toBeVisible();
    expect(screen.getByText("Developer:")).toBeVisible();
    expect(screen.getByText("Publisher:")).toBeVisible();
    expect(screen.getByText("Genre:")).toBeVisible();
    expect(screen.getByText("Platforms:")).toBeVisible();
    expect(screen.getByText("PC, Nintendo Switch 2")).toBeVisible();
    expect(screen.getByText("Release date:")).toBeVisible();
    expect(screen.getByText("2026-09-25")).toBeVisible();

    const image = screen.getByRole("img", { name: "Cover art for Hades II" });
    expect(image).toHaveAttribute("src", "https://cdn.example.test/hades-ii.webp");
    const article = container.querySelector("article.go-force-game-details");
    expect(article?.firstElementChild?.contains(image)).toBe(true);

    const trailerLink = screen.getByRole("link", {
      name: "Watch trailer for Hades II on YouTube (opens in a new window)",
    });
    expect(trailerLink).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(trailerLink).toHaveAttribute("target", "_blank");
    expect(trailerLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(container.querySelector("iframe, video")).toBeNull();
  });

  it("shows fallbacks and omits absent platforms, release date, and non-YouTube trailer links", () => {
    render(
      <GameDetailsCard
        title="Unlisted Game"
        youtubeVideoTrailer="https://vimeo.com/12345"
      />,
    );

    expect(screen.getByText("Game details have not been added.")).toBeVisible();
    expect(screen.getByLabelText("No cover art for Unlisted Game")).toBeVisible();
    expect(screen.queryByText("Platforms:")).not.toBeInTheDocument();
    expect(screen.queryByText("Release date:")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
