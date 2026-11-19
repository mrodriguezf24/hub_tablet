"""Credenciales de Google del módulo.

El inicio de sesión se hace UNA vez en el PC (login) y guarda un token en
data/token.json (ignorado por Git). Después el backend lo renueva solo.
"""
import json
from pathlib import Path

from google.auth.exceptions import RefreshError
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow

from backend.app.core.config import module_env

MODULE_DIR = Path(__file__).resolve().parents[1]
# Por defecto, solo lectura: sin más permisos el hub no modifica tu calendario ni tus hojas.
SCOPES = [
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/spreadsheets.readonly",
    "https://www.googleapis.com/auth/tasks.readonly",  # tareas de Google Tasks (las del Calendar)
]
# Opcional: crear/completar tareas y crear eventos desde el hub. Solo se piden con `login --escritura`;
# Calendar y Hojas siguen en lectura salvo para crear eventos (calendar.events).
SCOPES_ESCRITURA = [
    "https://www.googleapis.com/auth/tasks",
    "https://www.googleapis.com/auth/calendar.events",
]
LOGIN_CMD = "python -m modules.tablero_vida.backend.google_login"
LOGIN_CMD_ESCRITURA = LOGIN_CMD + " --escritura"


class GoogleAuthError(RuntimeError):
    """Falta iniciar sesión o la sesión de Google caducó."""


def _paths() -> tuple[Path, Path]:
    env = module_env("tablero_vida")
    secret = MODULE_DIR / env.get("GOOGLE_CLIENT_SECRET_FILE", "client_secret.json")
    token = MODULE_DIR / "data" / "token.json"
    return secret, token


def login(escritura: bool = False) -> Path:
    secret, token = _paths()
    if not secret.exists():
        raise GoogleAuthError(f"No encuentro {secret.name} en {MODULE_DIR}.")
    permisos = SCOPES + SCOPES_ESCRITURA if escritura else SCOPES
    flow = InstalledAppFlow.from_client_secrets_file(str(secret), permisos)
    # prompt="consent" asegura que Google entregue un refresh token
    creds = flow.run_local_server(port=0, prompt="consent")
    token.parent.mkdir(parents=True, exist_ok=True)
    token.write_text(creds.to_json(), encoding="utf-8")
    return token


def get_credentials(escritura: bool = False) -> Credentials:
    """Credenciales de Google. Con `escritura=True` exige además el permiso de crear tareas y eventos."""
    _, token = _paths()
    if not token.exists():
        raise GoogleAuthError(f"Falta iniciar sesión en Google. Ejecuta: {LOGIN_CMD}")
    concedidos = set(json.loads(token.read_text(encoding="utf-8")).get("scopes") or [])
    # Un token guardado antes de añadir un permiso nuevo no sirve: hay que iniciar sesión otra vez
    if not set(SCOPES) <= concedidos:
        raise GoogleAuthError(f"Hay permisos nuevos de Google. Vuelve a ejecutar: {LOGIN_CMD}")
    if escritura and not set(SCOPES_ESCRITURA) <= concedidos:
        raise GoogleAuthError(
            f"Falta el permiso para crear tareas y eventos desde el hub. Ejecuta una vez: {LOGIN_CMD_ESCRITURA}"
        )
    # Se usan los permisos ya concedidos (no solo los de lectura): así renovar el token no pierde el de escritura
    creds = Credentials.from_authorized_user_file(str(token), sorted(concedidos))
    if not creds.valid:
        if creds.refresh_token:
            try:
                creds.refresh(Request())
            except RefreshError as e:
                raise GoogleAuthError(
                    f"La sesión de Google caducó. Vuelve a ejecutar: {LOGIN_CMD}"
                ) from e
            token.write_text(creds.to_json(), encoding="utf-8")
        else:
            raise GoogleAuthError(f"Sesión de Google inválida. Ejecuta: {LOGIN_CMD}")
    return creds
