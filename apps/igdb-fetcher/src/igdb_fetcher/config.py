"""Local .env configuration loading and credential validation."""

import os
from pathlib import Path

from dotenv import load_dotenv

from igdb_fetcher.errors import ConfigError
from igdb_fetcher.models import LocalConfig

DEFAULT_OUTPUT_DIR = Path("output")


def load_config(
    env_file: Path | None = None,
    output_dir_override: Path | None = None,
) -> LocalConfig:
    """Load and validate IGDB credentials from local .env and environment variables.

    Shell environment variables take precedence over .env values when both are set.
    """
    target_env = env_file if env_file is not None else Path(".env")
    if env_file is not None and not target_env.exists():
        raise ConfigError(
            f"Specified env file not found: {target_env}. "
            "Copy .env.example to .env and supply IGDB_CLIENT_ID and IGDB_CLIENT_SECRET."
        )

    if target_env.exists():
        load_dotenv(dotenv_path=target_env, override=False)

    client_id = (os.getenv("IGDB_CLIENT_ID") or "").strip()
    client_secret = (os.getenv("IGDB_CLIENT_SECRET") or "").strip()

    missing: list[str] = []
    if not client_id:
        missing.append("IGDB_CLIENT_ID")
    if not client_secret:
        missing.append("IGDB_CLIENT_SECRET")

    if missing:
        missing_str = ", ".join(missing)
        raise ConfigError(
            f"Missing required IGDB configuration: {missing_str}. "
            "Copy apps/igdb-fetcher/.env.example to .env and set your Twitch/IGDB keys."
        )

    if output_dir_override is not None:
        output_dir = output_dir_override
    else:
        raw_output_dir = (os.getenv("IGDB_OUTPUT_DIR") or "").strip()
        output_dir = Path(raw_output_dir) if raw_output_dir else DEFAULT_OUTPUT_DIR

    return LocalConfig(
        client_id=client_id,
        client_secret=client_secret,
        output_dir=output_dir,
    )
