"""Local CLI tool for lazy-loading game metadata from IGDB API v4 multiquery."""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Sequence

import httpx
from dotenv import load_dotenv

TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token"
IGDB_MULTIQUERY_URL = "https://api.igdb.com/v4/multiquery"
IGDB_IMAGE_BASE_URL = "https://images.igdb.com/igdb/image/upload/t_cover_big"
YOUTUBE_WATCH_BASE_URL = "https://www.youtube.com/watch?v="

MAX_MULTIQUERY_BATCH_SIZE = 10
IGDB_CANDIDATE_LIMIT = 10
DEFAULT_BATCH_SIZE = 10
DEFAULT_DELAY_SECONDS = 0.3
DEFAULT_TIMEOUT_SECONDS = 30.0
MAX_RETRIES = 3

TITLE_COLUMN_CANDIDATES = ("title", "name", "game", "game_title")
YEAR_COLUMN_CANDIDATES = ("year", "release_year")

IGDB_GAME_FIELDS = (
    "name, genres.name, platforms.name, first_release_date, "
    "involved_companies.company.name, involved_companies.developer, "
    "involved_companies.publisher, cover.image_id, videos.video_id"
)

_YEAR_PATTERN = re.compile(r"^(19\d{2}|20\d{2})(?:\D.*)?$")


@dataclass(frozen=True)
class Credentials:
    """Twitch/IGDB API client credentials."""

    client_id: str
    client_secret: str


@dataclass(frozen=True)
class GameQuery:
    """Single CSV game row prepared for an IGDB multiquery sub-query."""

    index: int
    alias: str
    title: str
    year: int | None = None


def resolve_credentials(
    client_id: str | None = None,
    client_secret: str | None = None,
    env_file: Path | None = None,
) -> Credentials:
    """Resolve IGDB credentials from CLI args, process env, or local .env files."""
    if env_file is not None:
        if not env_file.is_file():
            raise FileNotFoundError(f"Env file not found: {env_file}")
        load_dotenv(dotenv_path=env_file, override=False)
    else:
        for candidate in (Path(__file__).resolve().parent / ".env", Path.cwd() / ".env"):
            if candidate.is_file():
                load_dotenv(dotenv_path=candidate, override=False)

    resolved_id = (client_id if client_id is not None else os.getenv("IGDB_CLIENT_ID", "")).strip()
    resolved_secret = (
        client_secret if client_secret is not None else os.getenv("IGDB_CLIENT_SECRET", "")
    ).strip()

    if not resolved_id or not resolved_secret:
        raise ValueError(
            "Missing IGDB credentials. Provide --client-id/--client-secret, set "
            "IGDB_CLIENT_ID and IGDB_CLIENT_SECRET, or define them in apps/script/.env."
        )

    return Credentials(client_id=resolved_id, client_secret=resolved_secret)


def _resolve_column(
    fieldnames: Sequence[str],
    explicit: str | None,
    candidates: tuple[str, ...],
    required: bool,
    label: str,
) -> str | None:
    """Find a matching CSV column by explicit name or case-insensitive candidates."""
    normalized_map = {col.strip().lower(): col for col in fieldnames}

    if explicit is not None:
        if explicit in fieldnames:
            return explicit
        matched = normalized_map.get(explicit.strip().lower())
        if matched is not None:
            return matched
        raise ValueError(
            f"Specified {label} column {explicit!r} not found in CSV headers: {list(fieldnames)}"
        )

    for candidate in candidates:
        if candidate in normalized_map:
            return normalized_map[candidate]

    if required:
        raise ValueError(
            f"Could not auto-detect {label} column from CSV headers {list(fieldnames)}. "
            f"Expected one of {list(candidates)} or pass --{label}-column."
        )
    return None


def _parse_year(raw_value: str | None) -> int | None:
    """Extract a 4-digit release year when present and valid."""
    if not raw_value:
        return None
    text = raw_value.strip()
    match = _YEAR_PATTERN.match(text)
    if not match:
        return None
    return int(match.group(1))


def iter_csv_batches(
    csv_path: Path,
    batch_size: int = DEFAULT_BATCH_SIZE,
    title_column: str | None = None,
    year_column: str | None = None,
) -> Iterator[list[GameQuery]]:
    """Lazily read a CSV file and yield GameQuery batches up to batch_size."""
    if not 1 <= batch_size <= MAX_MULTIQUERY_BATCH_SIZE:
        raise ValueError(
            f"batch_size must be between 1 and {MAX_MULTIQUERY_BATCH_SIZE}, got {batch_size}."
        )
    if not csv_path.is_file():
        raise FileNotFoundError(f"Input CSV file not found: {csv_path}")

    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError(f"CSV file has no headers: {csv_path}")

        resolved_title_col = _resolve_column(
            reader.fieldnames, title_column, TITLE_COLUMN_CANDIDATES, required=True, label="title"
        )
        resolved_year_col = _resolve_column(
            reader.fieldnames, year_column, YEAR_COLUMN_CANDIDATES, required=False, label="year"
        )

        batch: list[GameQuery] = []
        index = 0
        for row in reader:
            raw_title = (row.get(resolved_title_col) or "").strip()
            if not raw_title:
                continue
            year = _parse_year(row.get(resolved_year_col)) if resolved_year_col else None
            batch.append(GameQuery(index=index, alias=f"q{index}", title=raw_title, year=year))
            index += 1
            if len(batch) == batch_size:
                yield batch
                batch = []

        if batch:
            yield batch


def escape_apicalypse(value: str) -> str:
    """Escape a string literal for safe embedding in an Apicalypse query."""
    cleaned = re.sub(r"[\r\n\t]+", " ", value).strip()
    return cleaned.replace("\\", "\\\\").replace('"', '\\"')


def build_multiquery_payload(batch: Sequence[GameQuery]) -> str:
    """Build an IGDB /v4/multiquery Apicalypse request body for a batch of games."""
    blocks: list[str] = []
    for item in batch:
        escaped_title = escape_apicalypse(item.title)
        conditions = [f'name ~ "{escaped_title}"']
        if item.year is not None:
            conditions.append(f"release_dates.y = {item.year}")
        where_clause = f"  where {' & '.join(conditions)};"
        blocks.append(
            f'query games "{item.alias}" {{\n'
            f"  fields {IGDB_GAME_FIELDS};\n"
            f"{where_clause}\n"
            f"  limit {IGDB_CANDIDATE_LIMIT};\n"
            f"}};"
        )
    return "\n".join(blocks)


def _format_release_date(timestamp: Any) -> str | None:
    """Convert an IGDB Unix epoch timestamp to an ISO YYYY-MM-DD UTC date string."""
    if not isinstance(timestamp, (int, float)):
        return None
    return datetime.fromtimestamp(timestamp, tz=timezone.utc).strftime("%Y-%m-%d")


def _extract_release_year(timestamp: Any) -> int | None:
    """Extract a release year from an IGDB Unix timestamp."""
    if not isinstance(timestamp, (int, float)):
        return None
    try:
        return datetime.fromtimestamp(timestamp, tz=timezone.utc).year
    except (OverflowError, OSError, ValueError):
        return None


def _normalize_title(title: str) -> str:
    """Normalize title case, spacing, and punctuation for exact title comparisons."""
    return re.sub(r"[\W_]+", "", title.casefold())


def _select_matching_candidate(
    query: GameQuery, candidates: Sequence[dict[str, Any]]
) -> dict[str, Any] | None:
    """Return one exact title/year match, rejecting missing or ambiguous matches."""
    expected_title = _normalize_title(query.title)
    matches = []
    for candidate in candidates:
        if not isinstance(candidate, dict) or not isinstance(candidate.get("name"), str):
            continue
        if _normalize_title(candidate["name"]) != expected_title:
            continue
        release_year = _extract_release_year(candidate.get("first_release_date"))
        if release_year is None or (query.year is not None and release_year != query.year):
            continue
        matches.append(candidate)
    return matches[0] if len(matches) == 1 else None


def _extract_named_list(items: Any) -> list[str]:
    """Extract deduplicated 'name' strings from a list of IGDB nested objects."""
    if not isinstance(items, list):
        return []
    names = [entry["name"] for entry in items if isinstance(entry, dict) and entry.get("name")]
    return list(dict.fromkeys(names))


def _extract_companies(involved_companies: Any) -> tuple[list[str], list[str]]:
    """Split involved_companies into deduplicated (developers, publishers) lists."""
    if not isinstance(involved_companies, list):
        return [], []
    developers: list[str] = []
    publishers: list[str] = []
    for entry in involved_companies:
        if not isinstance(entry, dict):
            continue
        company = entry.get("company")
        name = company.get("name") if isinstance(company, dict) else None
        if not name:
            continue
        if entry.get("developer"):
            developers.append(name)
        if entry.get("publisher"):
            publishers.append(name)
    return list(dict.fromkeys(developers)), list(dict.fromkeys(publishers))


def normalize_game(query: GameQuery, raw_game: dict[str, Any] | None) -> dict[str, Any]:
    """Normalize a raw IGDB game object into the required output metadata schema."""
    if raw_game is None:
        return {
            "query_title": query.title,
            "matched": False,
            "title": None,
            "genre": [],
            "platforms": [],
            "release_date": None,
            "developer": [],
            "publisher": [],
            "cover_art": None,
            "youtube_videos": [],
        }

    developers, publishers = _extract_companies(raw_game.get("involved_companies"))
    cover = raw_game.get("cover")
    image_id = cover.get("image_id") if isinstance(cover, dict) else None
    cover_art = f"{IGDB_IMAGE_BASE_URL}/{image_id}.jpg" if image_id else None

    raw_videos = raw_game.get("videos")
    video_urls: list[str] = []
    if isinstance(raw_videos, list):
        for video in raw_videos:
            if isinstance(video, dict) and video.get("video_id"):
                video_urls.append(f"{YOUTUBE_WATCH_BASE_URL}{video['video_id']}")

    return {
        "query_title": query.title,
        "matched": True,
        "title": raw_game.get("name"),
        "genre": _extract_named_list(raw_game.get("genres")),
        "platforms": _extract_named_list(raw_game.get("platforms")),
        "release_date": _format_release_date(raw_game.get("first_release_date")),
        "developer": developers,
        "publisher": publishers,
        "cover_art": cover_art,
        "youtube_videos": list(dict.fromkeys(video_urls)),
    }


def _retry_wait_seconds(response: httpx.Response, attempt: int) -> float:
    """Compute retry delay using Retry-After header when present, else exponential backoff."""
    retry_after = response.headers.get("Retry-After")
    if retry_after:
        try:
            return max(0.0, float(retry_after))
        except ValueError:
            pass
    return float(2**attempt)


class IgdbClient:
    """Minimal IGDB v4 multiquery client with Twitch OAuth and rate-limit pacing."""

    def __init__(
        self,
        credentials: Credentials,
        min_delay: float = DEFAULT_DELAY_SECONDS,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        max_retries: int = MAX_RETRIES,
        transport: httpx.BaseTransport | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
        monotonic_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        if min_delay < 0:
            raise ValueError(f"min_delay must be >= 0, got {min_delay}.")
        self._credentials = credentials
        self._min_delay = min_delay
        self._max_retries = max_retries
        self._sleep = sleep_fn
        self._monotonic = monotonic_fn
        self._last_request_at: float | None = None
        self._access_token: str | None = None
        self._client = httpx.Client(timeout=timeout, transport=transport)

    def __enter__(self) -> IgdbClient:
        return self

    def __exit__(self, *args: Any) -> None:
        self.close()

    def close(self) -> None:
        """Close the underlying HTTP client."""
        self._client.close()

    def _authenticate(self) -> str:
        """Obtain a Twitch OAuth2 app access token."""
        response = self._client.post(
            TWITCH_TOKEN_URL,
            data={
                "client_id": self._credentials.client_id,
                "client_secret": self._credentials.client_secret,
                "grant_type": "client_credentials",
            },
        )
        response.raise_for_status()
        payload = response.json()
        token = payload.get("access_token")
        if not token:
            raise RuntimeError("Twitch OAuth response did not contain an access_token.")
        self._access_token = token
        return token

    def _pace_request(self) -> None:
        """Sleep if needed so consecutive IGDB requests respect min_delay."""
        if self._last_request_at is not None and self._min_delay > 0:
            elapsed = self._monotonic() - self._last_request_at
            remaining = self._min_delay - elapsed
            if remaining > 0:
                self._sleep(remaining)
        self._last_request_at = self._monotonic()

    def query_batch(self, batch: Sequence[GameQuery]) -> list[dict[str, Any]]:
        """Execute a single /v4/multiquery request for up to 10 games and normalize results."""
        if not batch:
            return []
        if len(batch) > MAX_MULTIQUERY_BATCH_SIZE:
            raise ValueError(
                f"Multiquery batch cannot exceed {MAX_MULTIQUERY_BATCH_SIZE} items, got {len(batch)}."
            )

        token = self._access_token or self._authenticate()
        apicalypse_body = build_multiquery_payload(batch)
        refreshed_auth = False

        for attempt in range(self._max_retries + 1):
            self._pace_request()
            response = self._client.post(
                IGDB_MULTIQUERY_URL,
                headers={
                    "Client-ID": self._credentials.client_id,
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/json",
                    "Content-Type": "text/plain",
                },
                content=apicalypse_body.encode("utf-8"),
            )

            if response.status_code == 401 and not refreshed_auth:
                token = self._authenticate()
                refreshed_auth = True
                continue

            if response.status_code in {429, 500, 502, 503, 504} and attempt < self._max_retries:
                self._sleep(_retry_wait_seconds(response, attempt))
                continue

            response.raise_for_status()
            raw_results = response.json()
            by_alias = {
                entry.get("name"): entry.get("result") or []
                for entry in raw_results
                if isinstance(entry, dict)
            }
            return [
                normalize_game(
                    query, _select_matching_candidate(query, by_alias.get(query.alias) or [])
                )
                for query in batch
            ]

        raise RuntimeError("Exhausted retries querying IGDB /v4/multiquery.")


def lazy_fetch_metadata(
    csv_path: Path,
    client: IgdbClient,
    batch_size: int = DEFAULT_BATCH_SIZE,
    title_column: str | None = None,
    year_column: str | None = None,
    on_batch: Callable[[int, int], None] | None = None,
) -> Iterator[dict[str, Any]]:
    """Lazily stream CSV batches through IGDB multiquery and yield normalized metadata."""
    for batch_num, batch in enumerate(
        iter_csv_batches(
            csv_path=csv_path,
            batch_size=batch_size,
            title_column=title_column,
            year_column=year_column,
        ),
        start=1,
    ):
        results = client.query_batch(batch)
        if on_batch is not None:
            on_batch(batch_num, len(batch))
        yield from results


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(
        description="Lazy-load game metadata from IGDB API v4 /multiquery using a CSV input."
    )
    parser.add_argument("-i", "--input", required=True, type=Path, help="Input CSV file path.")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Output JSON file path (writes to stdout if omitted).",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=DEFAULT_BATCH_SIZE,
        help=f"Games per /v4/multiquery call, 1-{MAX_MULTIQUERY_BATCH_SIZE} (default: {DEFAULT_BATCH_SIZE}).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=DEFAULT_DELAY_SECONDS,
        help=f"Minimum seconds between API calls (default: {DEFAULT_DELAY_SECONDS}).",
    )
    parser.add_argument("--title-column", default=None, help="CSV column containing game titles.")
    parser.add_argument("--year-column", default=None, help="Optional CSV column for release year.")
    parser.add_argument("--env-file", type=Path, default=None, help="Optional .env file path.")
    parser.add_argument("--client-id", default=None, help="Inline IGDB/Twitch Client ID override.")
    parser.add_argument(
        "--client-secret", default=None, help="Inline IGDB/Twitch Client Secret override."
    )
    parser.add_argument("--pretty", action="store_true", help="Pretty-print JSON output.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print generated Apicalypse multiquery batches without calling IGDB.",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    """CLI entrypoint."""
    args = parse_args(argv)

    try:
        if args.dry_run:
            batches = iter_csv_batches(
                csv_path=args.input,
                batch_size=args.batch_size,
                title_column=args.title_column,
                year_column=args.year_column,
            )
            for batch_num, batch in enumerate(batches, start=1):
                print(f"--- Batch {batch_num} ({len(batch)} queries) ---")
                print(build_multiquery_payload(batch))
            return 0

        credentials = resolve_credentials(
            client_id=args.client_id,
            client_secret=args.client_secret,
            env_file=args.env_file,
        )

        with IgdbClient(credentials=credentials, min_delay=args.delay) as client:
            records = list(
                lazy_fetch_metadata(
                    csv_path=args.input,
                    client=client,
                    batch_size=args.batch_size,
                    title_column=args.title_column,
                    year_column=args.year_column,
                    on_batch=lambda num, count: print(
                        f"Fetched batch {num} ({count} games)", file=sys.stderr
                    ),
                )
            )
    except (ValueError, FileNotFoundError, httpx.HTTPError, RuntimeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    indent = 2 if args.pretty else None
    serialized = json.dumps(records, indent=indent, ensure_ascii=False)

    if args.output is not None:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
        print(f"Wrote {len(records)} game records to {args.output}", file=sys.stderr)
    else:
        print(serialized)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
