"""Acceso a datos de cada módulo: ejemplo (demo) o reales (live)."""
import json

from fastapi import HTTPException

from .config import ROOT, settings


def load_json(module: str, name: str):
    base = ROOT / "modules" / module / "data"
    path = base / "sample" / name if settings.mode == "demo" else base / name
    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Falta {name} en modo '{settings.mode}' (módulo {module}).",
        )
    return json.loads(path.read_text(encoding="utf-8"))
