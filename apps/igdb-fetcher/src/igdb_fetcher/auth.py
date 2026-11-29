"""Twitch OAuth2 client_credentials authentication for IGDB API v4."""

import time

import httpx

from igdb_fetcher.errors import AuthError
from igdb_fetcher.models import LocalConfig, OAuthToken

TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token"


class TwitchAuthenticator:
    """Fetches and caches a Twitch OAuth2 App Access Token for a CLI session."""

    def __init__(
        self,
        config: LocalConfig,
        http_client: httpx.Client | None = None,
        timeout: float = 10.0,
    ) -> None:
        self._config = config
        self._http_client = http_client
        self._timeout = timeout
        self._cached_token: OAuthToken | None = None
        self._expires_at: float = 0.0

    def get_token(self) -> OAuthToken:
        """Return a valid cached OAuthToken or request a new one from Twitch."""
        if self._cached_token is not None and time.monotonic() < self._expires_at:
            return self._cached_token

        token = self._request_new_token()
        self._cached_token = token
        # Refresh 60 seconds early when possible to avoid mid-session expiry.
        buffer = 60 if token.expires_in > 60 else 0
        self._expires_at = time.monotonic() + max(0, token.expires_in - buffer)
        return token

    def _request_new_token(self) -> OAuthToken:
        payload = {
            "client_id": self._config.client_id,
            "client_secret": self._config.client_secret,
            "grant_type": "client_credentials",
        }
        try:
            if self._http_client is not None:
                response = self._http_client.post(
                    TWITCH_TOKEN_URL,
                    data=payload,
                    timeout=self._timeout,
                )
            else:
                with httpx.Client(timeout=self._timeout) as client:
                    response = client.post(TWITCH_TOKEN_URL, data=payload)
        except httpx.TimeoutException as exc:
            raise AuthError(
                "Timed out while authenticating with Twitch OAuth2. Check your internet connection and retry."
            ) from exc
        except httpx.HTTPError as exc:
            raise AuthError(
                "Network error while connecting to Twitch OAuth2. Check your internet connection and retry."
            ) from exc

        if response.status_code in (400, 401, 403):
            raise AuthError(
                "IGDB authentication failed: Twitch rejected your Client ID or Client Secret. "
                "Verify IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in your local .env file."
            )
        if response.status_code >= 400:
            raise AuthError(
                f"Twitch OAuth2 returned unexpected status {response.status_code}. Please try again."
            )

        try:
            data = response.json()
            access_token = str(data["access_token"])
            expires_in = int(data["expires_in"])
            token_type = str(data.get("token_type", "bearer"))
        except (ValueError, KeyError, TypeError) as exc:
            raise AuthError(
                "Twitch OAuth2 returned an invalid token payload."
            ) from exc

        if not access_token:
            raise AuthError("Twitch OAuth2 returned an empty access token.")

        return OAuthToken(
            access_token=access_token,
            expires_in=expires_in,
            token_type=token_type,
        )
