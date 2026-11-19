"""Configuración común del hub. Lee el .env de la raíz del repositorio."""
import os
from pathlib import Path
from typing import Literal

import yaml
from dotenv import dotenv_values
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> parents[3] es la raíz del repo
ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env", env_prefix="HUB_", extra="ignore"
    )
    mode: Literal["demo", "live"] = "demo"
    host: str = "0.0.0.0"
    port: int = 8000
    public_url: str = "http://localhost:8000"
    timezone: str = "Europe/Madrid"


settings = Settings()


def load_module_config(module: str) -> dict:
    """Lee modules/<module>/config.yaml."""
    path = ROOT / "modules" / module / "config.yaml"
    return yaml.safe_load(path.read_text(encoding="utf-8")) or {}


def module_env(module: str) -> dict[str, str]:
    """Variables de modules/<module>/.env; las del sistema tienen prioridad."""
    path = ROOT / "modules" / module / ".env"
    values = {k: v for k, v in dotenv_values(path).items() if v is not None}
    return {k: os.environ.get(k, v) for k, v in values.items()}
