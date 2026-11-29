"""Command-line interface and interactive console loop for igdb-fetcher."""

import argparse
from pathlib import Path
from typing import Callable, Sequence

from rich.console import Console

from igdb_fetcher.auth import TwitchAuthenticator
from igdb_fetcher.client import IgdbClient
from igdb_fetcher.config import load_config
from igdb_fetcher.errors import IgdbFetcherError
from igdb_fetcher.formatter import export_game_details, render_candidates, render_game_details
from igdb_fetcher.models import GameSearchCandidate


def build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser."""
    parser = argparse.ArgumentParser(
        prog="igdb-fetcher",
        description="Local console app for searching and viewing game details from IGDB.",
    )
    parser.add_argument(
        "query",
        nargs="?",
        help="Game title to search for. Omit to enter interactive mode.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=10,
        help="Maximum number of search candidates to return (1-25, default: 10).",
    )
    parser.add_argument(
        "--export",
        action="store_true",
        help="Automatically export fetched game details to a local JSON file.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="Directory for exported JSON files (overrides IGDB_OUTPUT_DIR).",
    )
    parser.add_argument(
        "--env-file",
        type=Path,
        default=None,
        help="Path to local .env file (default: ./.env).",
    )
    return parser


def _select_candidate(
    candidates: list[GameSearchCandidate],
    input_fn: Callable[[str], str],
    console: Console,
) -> GameSearchCandidate | None:
    if len(candidates) == 1:
        return candidates[0]

    while True:
        choice = input_fn(f"Select a game [1-{len(candidates)}] (or 'q' to cancel): ").strip()
        if choice.lower() in ("q", "quit", ""):
            return None
        if choice.isdigit():
            idx = int(choice)
            if 1 <= idx <= len(candidates):
                return candidates[idx - 1]
        console.print(f"[yellow]Please enter a number between 1 and {len(candidates)}, or 'q' to cancel.[/yellow]")


def _handle_query(
    query: str,
    client: IgdbClient,
    limit: int,
    auto_export: bool,
    output_dir: Path,
    console: Console,
    input_fn: Callable[[str], str],
) -> None:
    candidates = client.search_games(query, limit=limit)
    if not candidates:
        console.print(f"[yellow]No matching games found for '{query}'.[/yellow]")
        return

    render_candidates(candidates, console)
    selected = _select_candidate(candidates, input_fn, console)
    if selected is None:
        console.print("[dim]Selection cancelled.[/dim]")
        return

    details = client.get_game_details(selected.id)
    render_game_details(details, console)

    should_export = auto_export
    if not should_export:
        answer = input_fn("Save game details to local JSON? [y/N]: ").strip().lower()
        should_export = answer in ("y", "yes")

    if should_export:
        try:
            saved_path = export_game_details(details, output_dir)
            console.print(f"[green]Saved game details to:[/green] {saved_path}")
        except IgdbFetcherError as exc:
            console.print(f"[red]Export error:[/red] {exc}")


def run_cli(
    argv: Sequence[str] | None = None,
    console: Console | None = None,
    input_fn: Callable[[str], str] = input,
    client: IgdbClient | None = None,
) -> int:
    """Run the CLI application and return a process exit code."""
    active_console = console or Console()
    args = build_parser().parse_args(list(argv) if argv is not None else None)

    try:
        config = load_config(env_file=args.env_file, output_dir_override=args.output_dir)
    except IgdbFetcherError as exc:
        active_console.print(f"[red]Configuration error:[/red] {exc}")
        return 1

    active_client = client
    if active_client is None:
        authenticator = TwitchAuthenticator(config=config)
        active_client = IgdbClient(config=config, authenticator=authenticator)

    try:
        if args.query:
            _handle_query(
                query=args.query,
                client=active_client,
                limit=args.limit,
                auto_export=args.export,
                output_dir=config.output_dir,
                console=active_console,
                input_fn=input_fn,
            )
            return 0

        active_console.print("[bold cyan]IGDB Game Details Fetcher[/bold cyan] (type 'q' or Ctrl+C to exit)")
        while True:
            query = input_fn("\nEnter game title to search: ").strip()
            if query.lower() in ("q", "quit", "exit"):
                active_console.print("[dim]Goodbye.[/dim]")
                return 0
            if not query:
                active_console.print("[yellow]Please enter a game title or 'q' to quit.[/yellow]")
                continue
            try:
                _handle_query(
                    query=query,
                    client=active_client,
                    limit=args.limit,
                    auto_export=args.export,
                    output_dir=config.output_dir,
                    console=active_console,
                    input_fn=input_fn,
                )
            except IgdbFetcherError as exc:
                active_console.print(f"[red]Error:[/red] {exc}")
    except (KeyboardInterrupt, EOFError):
        active_console.print("\n[dim]Exited.[/dim]")
        return 0
    except IgdbFetcherError as exc:
        active_console.print(f"[red]Error:[/red] {exc}")
        return 1


def main() -> None:
    """Console script entry point."""
    raise SystemExit(run_cli())
