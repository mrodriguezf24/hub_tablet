"""Descubre y registra los módulos de modules/ que estén activados.

Un módulo se activa con `enabled: true` en su config.yaml y debe exponer
`modules/<nombre>/backend/router.py` con una variable `router`.
Si un módulo falla al cargar, se registra el error y los demás siguen.
"""
import importlib
import logging

import yaml
from fastapi import FastAPI

from .config import ROOT

log = logging.getLogger("hub")
MODULES_DIR = ROOT / "modules"


def register_modules(app: FastAPI) -> list[str]:
    loaded: list[str] = []
    for folder in sorted(MODULES_DIR.iterdir()):
        cfg_file = folder / "config.yaml"
        if not folder.is_dir() or not cfg_file.exists():
            continue
        cfg = yaml.safe_load(cfg_file.read_text(encoding="utf-8")) or {}
        if not cfg.get("enabled", True):
            continue
        try:
            mod = importlib.import_module(f"modules.{folder.name}.backend.router")
            app.include_router(mod.router, prefix=f"/api/{folder.name}", tags=[folder.name])
            loaded.append(folder.name)
        except Exception:
            log.exception("No se pudo cargar el módulo %s", folder.name)
    return loaded
