"""Location of the per-user configuration directory and simple JSON settings."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any


def config_dir() -> Path:
    """``$POSTADDRPRINTER_CONFIG_DIR`` or ``~/.config/postaddrprinter``."""
    override = os.environ.get("POSTADDRPRINTER_CONFIG_DIR")
    base = Path(override) if override else Path.home() / ".config" / "postaddrprinter"
    base.mkdir(parents=True, exist_ok=True)
    return base


def _settings_path() -> Path:
    return config_dir() / "settings.json"


def load_settings() -> dict[str, Any]:
    path = _settings_path()
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def save_settings(values: dict[str, Any]) -> dict[str, Any]:
    """Merge ``values`` into the stored settings and return the result."""
    settings = load_settings()
    settings.update(values)
    path = _settings_path()
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(settings, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)
    return settings
