"""CLI integration tests covering one-shot, interactive, error, and export flows."""

import json
from io import StringIO
from pathlib import Path

import pytest
from rich.console import Console

from igdb_fetcher.cli import run_cli
from igdb_fetcher.models import GameDetails, GameSearchCandidate


class _StubClient:
    def __init__(
        self,
        candidates: list[GameSearchCandidate] | None = None,
        details: GameDetails | None = None,
    ) -> None:
        self._candidates = candidates if candidates is not None else []
        self._details = details

    def search_games(self, query: str, limit: int = 10) -> list[GameSearchCandidate]:
        return self._candidates[:limit]

    def get_game_details(self, game_id: int) -> GameDetails:
        assert self._details is not None
        return self._details


def test_cli_missing_env_returns_exit_code_1(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("IGDB_CLIENT_ID", raising=False)
    monkeypatch.delenv("IGDB_CLIENT_SECRET", raising=False)
    empty_env = tmp_path / ".env"
    empty_env.write_text("", encoding="utf-8")

    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    exit_code = run_cli(["Elden Ring", "--env-file", str(empty_env)], console=console)

    assert exit_code == 1
    assert "Configuration error" in buf.getvalue()


def test_cli_one_shot_with_export(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    sample_candidates: list[GameSearchCandidate],
    sample_game_details: GameDetails,
) -> None:
    monkeypatch.setenv("IGDB_CLIENT_ID", "id_ok")
    monkeypatch.setenv("IGDB_CLIENT_SECRET", "secret_ok")

    out_dir = tmp_path / "exports"
    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    answers = iter(["1"])

    exit_code = run_cli(
        ["Witcher", "--export", "--output-dir", str(out_dir)],
        console=console,
        input_fn=lambda _: next(answers),
        client=_StubClient(candidates=sample_candidates, details=sample_game_details),  # type: ignore[arg-type]
    )

    assert exit_code == 0
    exported_file = out_dir / "the-witcher-3-wild-hunt-1942.json"
    assert exported_file.exists()
    data = json.loads(exported_file.read_text(encoding="utf-8"))
    assert data["id"] == 1942


def test_cli_interactive_empty_results_and_quit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("IGDB_CLIENT_ID", "id_ok")
    monkeypatch.setenv("IGDB_CLIENT_SECRET", "secret_ok")

    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    prompts = iter(["NonExistentGameXYZ", "q"])

    exit_code = run_cli(
        [],
        console=console,
        input_fn=lambda _: next(prompts),
        client=_StubClient(candidates=[]),  # type: ignore[arg-type]
    )

    assert exit_code == 0
    output = buf.getvalue()
    assert "No matching games found" in output
    assert "Goodbye." in output


def test_cli_interactive_keyboard_interrupt_exits_cleanly(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("IGDB_CLIENT_ID", "id_ok")
    monkeypatch.setenv("IGDB_CLIENT_SECRET", "secret_ok")

    def raise_interrupt(_: str) -> str:
        raise KeyboardInterrupt()

    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    exit_code = run_cli([], console=console, input_fn=raise_interrupt, client=_StubClient())  # type: ignore[arg-type]

    assert exit_code == 0
    assert "Exited." in buf.getvalue()
