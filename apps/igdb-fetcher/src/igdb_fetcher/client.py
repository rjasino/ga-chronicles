"""IGDB API v4 client using Apicalypse query syntax."""

from datetime import datetime, timezone
from typing import Any

import httpx

from igdb_fetcher.auth import TwitchAuthenticator
from igdb_fetcher.errors import IgdbApiError, RateLimitError
from igdb_fetcher.models import GameDetails, GameSearchCandidate, LocalConfig

IGDB_GAMES_URL = "https://api.igdb.com/v4/games"

SEARCH_FIELDS = "id, name, first_release_date, platforms.name"
DETAIL_FIELDS = (
    "id, name, summary, first_release_date, total_rating, "
    "genres.name, platforms.name, "
    "involved_companies.company.name, involved_companies.developer, involved_companies.publisher, "
    "cover.url, videos.video_id"
)


def _escape_apicalypse(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')


def _normalize_cover_url(raw_url: str | None) -> str | None:
    if not raw_url:
        return None
    url = f"https:{raw_url}" if raw_url.startswith("//") else raw_url
    return url.replace("/t_thumb/", "/t_cover_big/")


def _format_release_date(timestamp: int | float | None) -> str | None:
    if timestamp is None:
        return None
    return datetime.fromtimestamp(timestamp, tz=timezone.utc).strftime("%Y-%m-%d")


def _extract_release_year(timestamp: int | float | None) -> int | None:
    if timestamp is None:
        return None
    return datetime.fromtimestamp(timestamp, tz=timezone.utc).year


def _extract_names(items: list[dict[str, Any]] | None) -> list[str]:
    if not items:
        return []
    return [str(item["name"]) for item in items if isinstance(item, dict) and item.get("name")]


def _parse_game_details(item: dict[str, Any]) -> GameDetails:
    developers: list[str] = []
    publishers: list[str] = []
    for involved in item.get("involved_companies") or []:
        if not isinstance(involved, dict):
            continue
        company = involved.get("company")
        company_name = company.get("name") if isinstance(company, dict) else None
        if not company_name:
            continue
        if involved.get("developer"):
            developers.append(str(company_name))
        if involved.get("publisher"):
            publishers.append(str(company_name))

    raw_cover = item.get("cover")
    cover_url = _normalize_cover_url(
        raw_cover.get("url") if isinstance(raw_cover, dict) else None
    )

    videos = item.get("videos") or []
    youtube_url: str | None = None
    for video in videos:
        if isinstance(video, dict) and video.get("video_id"):
            youtube_url = f"https://www.youtube.com/watch?v={video['video_id']}"
            break

    raw_rating = item.get("total_rating")
    rating = round(float(raw_rating), 1) if raw_rating is not None else None

    return GameDetails(
        id=int(item["id"]),
        name=str(item["name"]),
        summary=str(item["summary"]).strip() if item.get("summary") else None,
        release_date=_format_release_date(item.get("first_release_date")),
        genres=_extract_names(item.get("genres")),
        platforms=_extract_names(item.get("platforms")),
        developers=developers,
        publishers=publishers,
        rating=rating,
        cover_url=cover_url,
        youtube_url=youtube_url,
    )


class IgdbClient:
    """Client for searching games and fetching game details from IGDB API v4."""

    def __init__(
        self,
        config: LocalConfig,
        authenticator: TwitchAuthenticator,
        http_client: httpx.Client | None = None,
        timeout: float = 10.0,
    ) -> None:
        self._config = config
        self._authenticator = authenticator
        self._http_client = http_client
        self._timeout = timeout

    def search_games(self, query: str, limit: int = 10) -> list[GameSearchCandidate]:
        """Search IGDB for games matching `query`."""
        cleaned = query.strip()
        if not cleaned:
            return []
        bounded_limit = max(1, min(limit, 25))
        apicalypse = (
            f'search "{_escape_apicalypse(cleaned)}"; '
            f"fields {SEARCH_FIELDS}; "
            f"limit {bounded_limit};"
        )
        rows = self._post_games_query(apicalypse)
        candidates: list[GameSearchCandidate] = []
        for row in rows:
            candidates.append(
                GameSearchCandidate(
                    id=int(row["id"]),
                    name=str(row["name"]),
                    release_year=_extract_release_year(row.get("first_release_date")),
                    platforms=_extract_names(row.get("platforms")),
                )
            )
        return candidates

    def get_game_details(self, game_id: int) -> GameDetails:
        """Fetch full metadata for a specific IGDB game ID."""
        apicalypse = f"fields {DETAIL_FIELDS}; where id = {int(game_id)}; limit 1;"
        rows = self._post_games_query(apicalypse)
        if not rows:
            raise IgdbApiError(f"No game found in IGDB with ID {game_id}.")
        return _parse_game_details(rows[0])

    def _post_games_query(self, apicalypse_query: str) -> list[dict[str, Any]]:
        token = self._authenticator.get_token()
        headers = {
            "Client-ID": self._config.client_id,
            "Authorization": f"{token.token_type.capitalize()} {token.access_token}",
            "Content-Type": "text/plain",
        }
        try:
            if self._http_client is not None:
                response = self._http_client.post(
                    IGDB_GAMES_URL,
                    content=apicalypse_query,
                    headers=headers,
                    timeout=self._timeout,
                )
            else:
                with httpx.Client(timeout=self._timeout) as client:
                    response = client.post(
                        IGDB_GAMES_URL,
                        content=apicalypse_query,
                        headers=headers,
                    )
        except httpx.TimeoutException as exc:
            raise IgdbApiError(
                "Request to IGDB timed out. Please check your connection and try again."
            ) from exc
        except httpx.HTTPError as exc:
            raise IgdbApiError(
                "Unable to reach IGDB right now. Check your internet connection and try again."
            ) from exc

        if response.status_code == 429:
            raise RateLimitError(
                "IGDB rate limit reached (HTTP 429). Please wait a moment and try again."
            )
        if response.status_code in (401, 403):
            raise IgdbApiError(
                "IGDB rejected the request credentials (HTTP 401/403). Verify your local .env keys."
            )
        if response.status_code >= 400:
            raise IgdbApiError(
                f"IGDB API returned status {response.status_code}. Please try again."
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise IgdbApiError("IGDB returned an invalid JSON response.") from exc

        if not isinstance(payload, list):
            raise IgdbApiError("IGDB returned an unexpected response structure.")

        return payload
