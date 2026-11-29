"""Data models for local configuration, authentication, and IGDB game records."""

from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class LocalConfig:
    """Validated local configuration loaded from .env or environment variables."""

    client_id: str
    client_secret: str
    output_dir: Path


@dataclass(frozen=True)
class OAuthToken:
    """Twitch OAuth2 App Access Token used to authenticate IGDB API v4 requests."""

    access_token: str
    expires_in: int
    token_type: str


@dataclass(frozen=True)
class GameSearchCandidate:
    """Lightweight search result displayed for user disambiguation."""

    id: int
    name: str
    release_year: int | None = None
    platforms: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class GameDetails:
    """Complete structured metadata for a single IGDB game."""

    id: int
    name: str
    summary: str | None = None
    release_date: str | None = None
    genres: list[str] = field(default_factory=list)
    platforms: list[str] = field(default_factory=list)
    developers: list[str] = field(default_factory=list)
    publishers: list[str] = field(default_factory=list)
    rating: float | None = None
    cover_url: str | None = None
    youtube_url: str | None = None

    def to_export_dict(self) -> dict[str, Any]:
        """Return a JSON-serializable dictionary matching the export schema."""
        data = asdict(self)
        return {
            "id": data["id"],
            "name": data["name"],
            "release_date": data["release_date"],
            "rating": data["rating"],
            "genres": data["genres"],
            "platforms": data["platforms"],
            "developers": data["developers"],
            "publishers": data["publishers"],
            "cover_url": data["cover_url"],
            "youtube_url": data["youtube_url"],
            "summary": data["summary"],
        }
