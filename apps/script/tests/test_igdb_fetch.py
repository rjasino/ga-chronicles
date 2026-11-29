"""Unit tests for apps/script/igdb_fetch.py."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import igdb_fetch


def test_iter_csv_batches_lazy_splits_by_10(tmp_path: Path) -> None:
    csv_file = tmp_path / "games.csv"
    rows = ["Title,Release_Year"] + [f"Game {i},202{i % 5}" for i in range(25)] + ["   ,2024"]
    csv_file.write_text("\n".join(rows), encoding="utf-8")

    iterator = igdb_fetch.iter_csv_batches(csv_file)
    batches = list(iterator)

    assert [len(batch) for batch in batches] == [10, 10, 5]
    assert batches[0][0] == igdb_fetch.GameQuery(index=0, alias="q0", title="Game 0", year=2020)
    assert batches[2][-1] == igdb_fetch.GameQuery(index=24, alias="q24", title="Game 24", year=2024)


def test_iter_csv_batches_rejects_invalid_batch_size(tmp_path: Path) -> None:
    csv_file = tmp_path / "games.csv"
    csv_file.write_text("title\nHades\n", encoding="utf-8")

    with pytest.raises(ValueError, match="batch_size"):
        list(igdb_fetch.iter_csv_batches(csv_file, batch_size=11))

    with pytest.raises(ValueError, match="batch_size"):
        list(igdb_fetch.iter_csv_batches(csv_file, batch_size=0))


def test_build_multiquery_payload_escapes_and_filters() -> None:
    batch = [
        igdb_fetch.GameQuery(index=0, alias="q0", title='Say "Hi"\nGame', year=2025),
        igdb_fetch.GameQuery(index=1, alias="q1", title="Balatro", year=None),
    ]
    payload = igdb_fetch.build_multiquery_payload(batch)

    assert 'query games "q0" {' in payload
    assert 'where name ~ "Say \\"Hi\\" Game" & release_dates.y = 2025;' in payload
    assert "limit 10;" in payload
    assert 'query games "q1" {' in payload
    assert 'where name ~ "Balatro";' in payload
    assert "release_dates.y" not in payload.split('query games "q1"')[1]


def test_resolve_credentials_precedence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("IGDB_CLIENT_ID=from_file\nIGDB_CLIENT_SECRET=secret_file\n", encoding="utf-8")

    monkeypatch.delenv("IGDB_CLIENT_ID", raising=False)
    monkeypatch.delenv("IGDB_CLIENT_SECRET", raising=False)

    from_file = igdb_fetch.resolve_credentials(env_file=env_file)
    assert from_file == igdb_fetch.Credentials(client_id="from_file", client_secret="secret_file")

    monkeypatch.setenv("IGDB_CLIENT_ID", "from_env")
    monkeypatch.setenv("IGDB_CLIENT_SECRET", "secret_env")
    from_env = igdb_fetch.resolve_credentials(env_file=env_file)
    assert from_env == igdb_fetch.Credentials(client_id="from_env", client_secret="secret_env")

    from_cli = igdb_fetch.resolve_credentials(
        client_id="from_cli", client_secret="secret_cli", env_file=env_file
    )
    assert from_cli == igdb_fetch.Credentials(client_id="from_cli", client_secret="secret_cli")


def test_resolve_credentials_raises_when_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    empty_env = tmp_path / ".env"
    empty_env.write_text("", encoding="utf-8")
    monkeypatch.delenv("IGDB_CLIENT_ID", raising=False)
    monkeypatch.delenv("IGDB_CLIENT_SECRET", raising=False)

    with pytest.raises(ValueError, match="Missing IGDB credentials"):
        igdb_fetch.resolve_credentials(env_file=empty_env)


def test_normalize_game_extracts_required_fields() -> None:
    query = igdb_fetch.GameQuery(index=0, alias="q0", title="Elden Ring")
    raw = {
        "name": "Elden Ring",
        "genres": [{"name": "Role-playing (RPG)"}, {"name": "Adventure"}],
        "platforms": [{"name": "PC (Microsoft Windows)"}, {"name": "PlayStation 5"}],
        "first_release_date": 1645747200,  # 2022-02-25 UTC
        "involved_companies": [
            {"company": {"name": "FromSoftware"}, "developer": True, "publisher": False},
            {"company": {"name": "Bandai Namco"}, "developer": False, "publisher": True},
        ],
        "cover": {"image_id": "co4jni"},
        "videos": [{"video_id": "E3Huy2cdih0"}, {"video_id": "E3Huy2cdih0"}],
    }

    normalized = igdb_fetch.normalize_game(query, raw)
    assert normalized == {
        "query_title": "Elden Ring",
        "matched": True,
        "title": "Elden Ring",
        "genre": ["Role-playing (RPG)", "Adventure"],
        "platforms": ["PC (Microsoft Windows)", "PlayStation 5"],
        "release_date": "2022-02-25",
        "developer": ["FromSoftware"],
        "publisher": ["Bandai Namco"],
        "cover_art": "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
        "youtube_videos": ["https://www.youtube.com/watch?v=E3Huy2cdih0"],
    }


def test_normalize_game_unmatched() -> None:
    query = igdb_fetch.GameQuery(index=0, alias="q0", title="Nonexistent Game")
    assert igdb_fetch.normalize_game(query, None) == {
        "query_title": "Nonexistent Game",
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


def test_igdb_client_retries_429_and_preserves_batch_order(tmp_path: Path) -> None:
    csv_file = tmp_path / "games.csv"
    csv_file.write_text("title\nHades II\nMissing Game\n", encoding="utf-8")

    token_value = "tok_123"
    calls: list[str] = []
    sleeps: list[float] = []
    multiquery_attempts = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal multiquery_attempts
        calls.append(str(request.url))
        if request.url == httpx.URL(igdb_fetch.TWITCH_TOKEN_URL):
            return httpx.Response(200, json={"access_token": token_value})

        multiquery_attempts += 1
        if multiquery_attempts == 1:
            return httpx.Response(429, headers={"Retry-After": "0.5"})

        assert request.headers["Client-ID"] == "cid"
        assert request.headers["Authorization"] == "Bearer tok_123"
        return httpx.Response(
            200,
            json=[
                {"name": "q1", "result": []},
                {
                    "name": "q0",
                    "result": [
                        {
                            "name": "Hades II",
                            "genres": [{"name": "Hack and slash/Beat 'em up"}],
                            "platforms": [{"name": "PC (Microsoft Windows)"}],
                            "first_release_date": 1715040000,
                            "involved_companies": [
                                {
                                    "company": {"name": "Supergiant Games"},
                                    "developer": True,
                                    "publisher": True,
                                }
                            ],
                            "cover": {"image_id": "co8888"},
                            "videos": [{"video_id": "l-iHDj3EwdI"}],
                        }
                    ],
                },
            ],
        )

    client = igdb_fetch.IgdbClient(
        credentials=igdb_fetch.Credentials(client_id="cid", client_secret="csec"),
        min_delay=0.0,
        transport=httpx.MockTransport(handler),
        sleep_fn=sleeps.append,
    )
    with client:
        results = list(igdb_fetch.lazy_fetch_metadata(csv_file, client, batch_size=10))

    assert sleeps == [0.5]
    assert len(results) == 2
    assert results[0]["title"] == "Hades II"
    assert results[0]["matched"] is True
    assert results[0]["developer"] == ["Supergiant Games"]
    assert results[0]["publisher"] == ["Supergiant Games"]
    assert results[1]["query_title"] == "Missing Game"
    assert results[1]["matched"] is False


def test_igdb_client_reconciles_candidates_by_title_and_year() -> None:
    token_value = "tok_123"
    batch = [
        igdb_fetch.GameQuery(index=0, alias="q0", title="Star Fox", year=2026),
        igdb_fetch.GameQuery(index=1, alias="q1", title="Star Fox"),
        igdb_fetch.GameQuery(index=2, alias="q2", title="Hades II"),
    ]

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url == httpx.URL(igdb_fetch.TWITCH_TOKEN_URL):
            return httpx.Response(200, json={"access_token": token_value})

        assert request.headers["Authorization"] == "Bearer " + token_value
        return httpx.Response(
            200,
            json=[
                {
                    "name": "q0",
                    "result": [
                        {"name": "Star Fox", "first_release_date": 0},
                        {"name": "Star Fox", "first_release_date": 1767225600},
                    ],
                },
                {"name": "q1", "result": [{"name": "Star Fox"}]},
                {
                    "name": "q2",
                    "result": [
                        {"name": "Hades II", "first_release_date": 1715040000},
                        {"name": "Hades II", "first_release_date": 1746489600},
                    ],
                },
            ],
        )

    client = igdb_fetch.IgdbClient(
        credentials=igdb_fetch.Credentials(client_id="cid", client_secret="csec"),
        min_delay=0.0,
        transport=httpx.MockTransport(handler),
    )
    with client:
        results = client.query_batch(batch)

    assert results[0]["matched"] is True
    assert results[0]["release_date"] == "2026-01-01"
    assert results[1]["matched"] is False
    assert results[2]["matched"] is False


def test_cli_dry_run_outputs_multiquery_batches(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    csv_file = tmp_path / "games.csv"
    rows = ["title"] + [f"Game {i}" for i in range(12)]
    csv_file.write_text("\n".join(rows), encoding="utf-8")

    exit_code = igdb_fetch.main(["--input", str(csv_file), "--dry-run"])
    captured = capsys.readouterr()

    assert exit_code == 0
    assert "--- Batch 1 (10 queries) ---" in captured.out
    assert "--- Batch 2 (2 queries) ---" in captured.out
    assert 'where name ~ "Game 11";' in captured.out


def test_cli_writes_json_output_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    csv_file = tmp_path / "games.csv"
    csv_file.write_text("title\nBalatro\n", encoding="utf-8")
    out_file = tmp_path / "out" / "metadata.json"

    class FakeClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> FakeClient:
            return self

        def __exit__(self, *args: object) -> None:
            pass

        def query_batch(self, batch: list[igdb_fetch.GameQuery]) -> list[dict[str, object]]:
            return [
                {
                    "query_title": batch[0].title,
                    "matched": True,
                    "title": "Balatro",
                    "genre": ["Card & Board Game"],
                    "platforms": ["PC (Microsoft Windows)"],
                    "release_date": "2024-02-20",
                    "developer": ["LocalThunk"],
                    "publisher": ["Playstack"],
                    "cover_art": "https://images.igdb.com/igdb/image/upload/t_cover_big/co7l9s.jpg",
                    "youtube_videos": ["https://www.youtube.com/watch?v=VUyP21iQ_-g"],
                }
            ]

    monkeypatch.setattr(igdb_fetch, "IgdbClient", FakeClient)
    exit_code = igdb_fetch.main(
        [
            "--input",
            str(csv_file),
            "--output",
            str(out_file),
            "--client-id",
            "id",
            "--client-secret",
            "sec",
            "--pretty",
        ]
    )

    assert exit_code == 0
    data = json.loads(out_file.read_text(encoding="utf-8"))
    assert len(data) == 1
    assert data[0]["title"] == "Balatro"
