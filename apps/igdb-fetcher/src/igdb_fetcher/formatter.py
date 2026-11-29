"""Console rendering with rich and local JSON export helpers."""

import json
import re
from pathlib import Path

from rich.console import Console
from rich.panel import Panel
from rich.table import Table

from igdb_fetcher.errors import ExportError
from igdb_fetcher.models import GameDetails, GameSearchCandidate


def _fmt_list(values: list[str]) -> str:
    return ", ".join(values) if values else "N/A"


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "game"


def render_candidates(candidates: list[GameSearchCandidate], console: Console) -> None:
    """Render matching IGDB search candidates in a numbered table."""
    table = Table(title="Matching IGDB Games", show_lines=False)
    table.add_column("#", style="cyan", justify="right", no_wrap=True)
    table.add_column("Title", style="bold white")
    table.add_column("Year", style="green", justify="center", no_wrap=True)
    table.add_column("Platforms", style="magenta")

    for index, candidate in enumerate(candidates, start=1):
        year_str = str(candidate.release_year) if candidate.release_year is not None else "N/A"
        platforms_str = _fmt_list(candidate.platforms)
        table.add_row(str(index), candidate.name, year_str, platforms_str)

    console.print(table)


def render_game_details(details: GameDetails, console: Console) -> None:
    """Render full IGDB game details in a readable rich panel."""
    grid = Table.grid(padding=(0, 2))
    grid.add_column(style="bold cyan", justify="right", no_wrap=True)
    grid.add_column(style="white")

    grid.add_row("Title:", details.name)
    grid.add_row("IGDB ID:", str(details.id))
    grid.add_row("Release Date:", details.release_date or "N/A")
    grid.add_row("Rating:", f"{details.rating:.1f}/100" if details.rating is not None else "N/A")
    grid.add_row("Genres:", _fmt_list(details.genres))
    grid.add_row("Platforms:", _fmt_list(details.platforms))
    grid.add_row("Developers:", _fmt_list(details.developers))
    grid.add_row("Publishers:", _fmt_list(details.publishers))
    grid.add_row("Cover URL:", details.cover_url or "N/A")
    grid.add_row("Trailer URL:", details.youtube_url or "N/A")
    grid.add_row("Summary:", details.summary or "N/A")

    console.print(Panel(grid, title=f"[bold green]{details.name}[/bold green]", expand=False))


def export_game_details(details: GameDetails, output_dir: Path) -> Path:
    """Write GameDetails to `<output_dir>/<slug>-<id>.json` and return the file path."""
    filename = f"{_slugify(details.name)}-{details.id}.json"
    target_path = output_dir / filename
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
        target_path.write_text(
            json.dumps(details.to_export_dict(), indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
    except OSError as exc:
        raise ExportError(f"Failed to write export file to {target_path}: {exc}") from exc
    return target_path
