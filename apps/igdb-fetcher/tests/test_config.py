"""Unit tests for local .env configuration loading and validation."""

from pathlib import Path

import pytest

from igdb_fetcher.config import load_config
from igdb_fetcher.errors import ConfigError


def test_load_config_from_env_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("IGDB_CLIENT_ID", raising=False)
    monkeypatch.delenv("IGDB_CLIENT_SECRET", raising=False)
    monkeypatch.delenv("IGDB_OUTPUT_DIR", raising=False)

    env_file = tmp_path / ".env"
    env_file.write_text(
        "IGDB_CLIENT_ID=my_id\nIGDB_CLIENT_SECRET=my_secret\nIGDB_OUTPUT_DIR=./custom_out\n",
        encoding="utf-8",
    )

    config = load_config(env_file=env_file)
    assert config.client_id == "my_id"
    assert config.client_secret == "my_secret"
    assert config.output_dir == Path("./custom_out")


def test_load_config_missing_keys_raises_without_secrets(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("IGDB_CLIENT_ID", raising=False)
    monkeypatch.delenv("IGDB_CLIENT_SECRET", raising=False)

    env_file = tmp_path / ".env"
    env_file.write_text("IGDB_CLIENT_ID=   \n", encoding="utf-8")

    with pytest.raises(ConfigError) as exc_info:
        load_config(env_file=env_file)

    message = str(exc_info.value)
    assert "IGDB_CLIENT_ID" in message
    assert "IGDB_CLIENT_SECRET" in message


def test_load_config_missing_explicit_env_file(tmp_path: Path) -> None:
    missing = tmp_path / "does_not_exist.env"
    with pytest.raises(ConfigError, match="Specified env file not found"):
        load_config(env_file=missing)


def test_load_config_output_dir_override(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IGDB_CLIENT_ID", "env_id")
    monkeypatch.setenv("IGDB_CLIENT_SECRET", "env_secret")

    override_dir = tmp_path / "override"
    config = load_config(output_dir_override=override_dir)
    assert config.output_dir == override_dir
