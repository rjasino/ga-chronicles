"""Unit tests for IGDB API v4 client queries, parsing, and error handling."""

import httpx
import pytest

from igdb_fetcher.auth import TwitchAuthenticator
from igdb_fetcher.client import IgdbClient
from igdb_fetcher.errors import IgdbApiError, RateLimitError
from igdb_fetcher.models import LocalConfig, OAuthToken
from tests.conftest import make_mock_client


class _StubAuth(TwitchAuthenticator):
    def __init__(self, config: LocalConfig, token: OAuthToken) -> None:
        super().__init__(config=config)
        self._stub_token = token

    def get_token(self) -> OAuthToken:
        return self._stub_token


def test_search_games_parses_candidates(sample_config: LocalConfig, sample_token: OAuthToken) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["Client-ID"] == sample_config.client_id
        assert request.headers["Authorization"] == (
            f"{sample_token.token_type.capitalize()} {sample_token.access_token}"
        )
        body = request.content.decode("utf-8")
        assert 'search "Elden \\"Ring\\"";' in body
        return httpx.Response(
            200,
            json=[
                {
                    "id": 119133,
                    "name": "Elden Ring",
                    "first_release_date": 1645747200,
                    "platforms": [{"name": "PC (Microsoft Windows)"}],
                },
                {
                    "id": 999999,
                    "name": "Untitled Spin-off",
                },
            ],
        )

    client = IgdbClient(
        config=sample_config,
        authenticator=_StubAuth(sample_config, sample_token),
        http_client=make_mock_client(handler),
    )
    results = client.search_games('Elden "Ring"')
    assert len(results) == 2
    assert results[0].id == 119133
    assert results[0].release_year == 2022
    assert results[0].platforms == ["PC (Microsoft Windows)"]
    assert results[1].release_year is None
    assert results[1].platforms == []


def test_get_game_details_normalizes_urls_and_handles_missing_fields(
    sample_config: LocalConfig, sample_token: OAuthToken
) -> None:
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=[
                {
                    "id": 1942,
                    "name": "The Witcher 3: Wild Hunt",
                    "first_release_date": 1431993600,
                    "total_rating": 92.44,
                    "genres": [{"name": "Role-playing (RPG)"}],
                    "platforms": [{"name": "PC (Microsoft Windows)"}],
                    "involved_companies": [
                        {"company": {"name": "CD Projekt RED"}, "developer": True, "publisher": False},
                        {"company": {"name": "WB Games"}, "developer": False, "publisher": True},
                    ],
                    "cover": {"url": "//images.igdb.com/igdb/image/upload/t_thumb/co1wyy.jpg"},
                    "videos": [{"video_id": "c0i88t0Kacs"}],
                    "summary": "  An epic RPG.  ",
                }
            ],
        )

    client = IgdbClient(
        config=sample_config,
        authenticator=_StubAuth(sample_config, sample_token),
        http_client=make_mock_client(handler),
    )
    details = client.get_game_details(1942)
    assert details.release_date == "2015-05-19"
    assert details.rating == 92.4
    assert details.developers == ["CD Projekt RED"]
    assert details.publishers == ["WB Games"]
    assert details.cover_url == "https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg"
    assert details.youtube_url == "https://www.youtube.com/watch?v=c0i88t0Kacs"
    assert details.summary == "An epic RPG."


def test_rate_limit_raises_rate_limit_error(
    sample_config: LocalConfig, sample_token: OAuthToken
) -> None:
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"message": "Too Many Requests"})

    client = IgdbClient(
        config=sample_config,
        authenticator=_StubAuth(sample_config, sample_token),
        http_client=make_mock_client(handler),
    )
    with pytest.raises(RateLimitError, match="HTTP 429"):
        client.search_games("Hades")


def test_timeout_raises_igdb_api_error(
    sample_config: LocalConfig, sample_token: OAuthToken
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=request)

    client = IgdbClient(
        config=sample_config,
        authenticator=_StubAuth(sample_config, sample_token),
        http_client=make_mock_client(handler),
    )
    with pytest.raises(IgdbApiError, match="timed out"):
        client.search_games("Hades")
