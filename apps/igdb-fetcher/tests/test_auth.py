"""Unit tests for Twitch OAuth2 client_credentials authentication."""

import httpx
import pytest

from igdb_fetcher.auth import TwitchAuthenticator
from igdb_fetcher.errors import AuthError
from igdb_fetcher.models import LocalConfig
from tests.conftest import make_mock_client


def test_get_token_success_and_caches(sample_config: LocalConfig) -> None:
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        assert request.url.path == "/oauth2/token"
        return httpx.Response(
            200,
            json={"access_token": "tok_123", "expires_in": 3600, "token_type": "bearer"},
        )

    auth = TwitchAuthenticator(config=sample_config, http_client=make_mock_client(handler))
    first = auth.get_token()
    second = auth.get_token()

    assert first.access_token == "tok_123"
    assert second.access_token == "tok_123"
    assert calls == 1


def test_get_token_rejected_credentials_never_leaks_secret(sample_config: LocalConfig) -> None:
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"status": 401, "message": "invalid client secret"})

    auth = TwitchAuthenticator(config=sample_config, http_client=make_mock_client(handler))
    with pytest.raises(AuthError) as exc_info:
        auth.get_token()

    msg = str(exc_info.value)
    assert "IGDB authentication failed" in msg
    assert sample_config.client_secret not in msg


def test_get_token_timeout_raises_auth_error(sample_config: LocalConfig) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    auth = TwitchAuthenticator(config=sample_config, http_client=make_mock_client(handler))
    with pytest.raises(AuthError, match="Timed out"):
        auth.get_token()


def test_get_token_malformed_json_raises_auth_error(sample_config: LocalConfig) -> None:
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"unexpected": "payload"})

    auth = TwitchAuthenticator(config=sample_config, http_client=make_mock_client(handler))
    with pytest.raises(AuthError, match="invalid token payload"):
        auth.get_token()
