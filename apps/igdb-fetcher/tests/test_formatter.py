"""Unit tests for rich console formatting and local JSON export."""

import json
from io import StringIO
from pathlib import Path

import pytest
from rich.console import Console

from igdb_fetcher.errors import ExportError
from igdb_fetcher.formatter import export_game_details, render_candidates, render_game_details
from igdb_fetcher.models import GameDetails, GameSearchCandidate


def test_render_candidates_outputs_table(sample_candidates: list[GameSearchCandidate]) -> None:
    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    render_candidates(sample_candidates, console)
    output = buf.getvalue()

    assert "Elden Ring" in output
    assert "2022" in output
    assert "PlayStation 5" in output


def test_render_game_details_handles_missing_fields() -> None:
    buf = StringIO()
    console = Console(file=buf, force_terminal=False, width=120)
    minimal = GameDetails(id=42, name="Mystery Game")
    render_game_details(minimal, console)
    output = buf.getvalue()

    assert "Mystery Game" in output
    assert "42" in output
    assert "N/A" in output


def test_export_game_details_writes_valid_json(
    tmp_path: Path, sample_game_details: GameDetails
) -> None:
    saved_path = export_game_details(sample_game_details, tmp_path / "exports")
    assert saved_path.exists()
    assert saved_path.name == "the-witcher-3-wild-hunt-1942.json"

    payload = json.loads(saved_path.read_text(encoding="utf-8"))
    assert payload["id"] == 1942
    assert payload["name"] == "The Witcher 3: Wild Hunt"
    assert payload["rating"] == 92.4
    assert payload["developers"] == ["CD Projekt RED"]


def test_export_game_details_unwritable_path_raises_export_error(
    tmp_path: Path, sample_game_details: GameDetails
) -> None:
    file_as_dir = tmp_path / "not_a_dir"
    file_as_dir.write_text("occupied", encoding="utf-8")

    with pytest.raises(ExportError, match="Failed to write export file"):
        export_game_details(sample_game_details, file_as_dir)
