"""Domain-specific exceptions for the IGDB Game Details Console Fetcher."""


class IgdbFetcherError(Exception):
    """Base exception for user-facing errors in igdb-fetcher."""


class ConfigError(IgdbFetcherError):
    """Raised when required local environment configuration is missing or invalid."""


class AuthError(IgdbFetcherError):
    """Raised when Twitch OAuth2 authentication fails."""


class IgdbApiError(IgdbFetcherError):
    """Raised when an IGDB API request fails or returns an unexpected response."""


class RateLimitError(IgdbApiError):
    """Raised when IGDB API rate limits (HTTP 429) are exceeded."""


class ExportError(IgdbFetcherError):
    """Raised when writing exported game details to disk fails."""
