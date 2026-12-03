import { GameDetailsCard } from "@/components/go-force/game-details-card";
import type { SessionGameSnapshot } from "@/features/go-force/types";

/**
 * Renders full `GameDetailsCard` entries for each winning game ID in a completed session.
 */
export function WinnerDetailsList({
  winnerGameIds,
  games,
}: {
  winnerGameIds: readonly string[];
  games: readonly SessionGameSnapshot[];
}) {
  const winners = winnerGameIds
    .map((id) => games.find((game) => game.id === id))
    .filter((game): game is SessionGameSnapshot => Boolean(game));

  if (winners.length === 0) return null;

  return (
    <ul className="m-0 mt-3 grid list-none gap-3 p-0">
      {winners.map((winner) => (
        <li key={winner.id}>
          <GameDetailsCard
            title={winner.title_snapshot}
            developer={winner.developer_snapshot}
            publisher={winner.publisher_snapshot}
            genre={winner.genre_snapshot}
            platforms={winner.platforms_snapshot}
            releaseDate={winner.release_date_snapshot}
            coverArtUrl={winner.cover_art_url_snapshot}
            youtubeVideoTrailer={winner.youtube_video_trailer_snapshot}
          />
        </li>
      ))}
    </ul>
  );
}
