"""Shared pytest fixtures and HTTP mock transport helpers."""

from pathlib import Path
from typing import Any

import httpx
import pytest

from igdb_fetcher.models import GameDetails, GameSearchCandidate, LocalConfig, OAuthToken


@pytest.fixture
def sample_config(tmp_path: Path) -> LocalConfig:
    """Return a valid LocalConfig pointing to a temporary output directory."""
    return LocalConfig(
        client_id="test_client_id_123",
        client_secret="super_secret_do_not_leak",
        output_dir=tmp_path / "output",
    )


@pytest.fixture
def sample_token() -> OAuthToken:
    """Return a sample Twitch OAuth2 token."""
    return OAuthToken(
        access_token="mock_bearer_token_abc",
        expires_in=500000,
        token_type="bearer",
    )


@pytest.fixture
def sample_candidates() -> list[GameSearchCandidate]:
    """Return sample IGDB search candidates."""
    return [
        GameSearchCandidate(
            id=119133,
            name="Elden Ring",
            release_year=2022,
            platforms=["PC (Microsoft Windows)", "PlayStation 5"],
        ),
        GameSearchCandidate(
            id=284563,
            name="Elden Ring: Shadow of the Erdtree",
            release_year=2024,
            platforms=["PC (Microsoft Windows)", "PlayStation 5"],
        ),
    ]


@pytest.fixture
def sample_game_details() -> GameDetails:
    """Return a full GameDetails record."""
    return GameDetails(
        id=1942,
        name="The Witcher 3: Wild Hunt",
        release_date="2015-05-19",
        rating=92.4,
        genres=["Role-playing (RPG)", "Adventure"],
        platforms=["PC (Microsoft Windows)", "PlayStation 4", "Xbox One"],
        developers=["CD Projekt RED"],
        publishers=["WB Games", "CD Projekt"],
        cover_url="https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg",
        youtube_url="https://www.youtube.com/watch?v=c0i88t0Kacs",
        summary="An open-world fantasy RPG following Geralt of Rivia.",
    )


def make_mock_client(handler: Any) -> httpx.Client:
    """Create an httpx.Client backed by a MockTransport handler."""
    return httpx.Client(transport=httpx.MockTransport(handler))
