"""Cuentas de correo del módulo: la lista (config.yaml) y dónde se guarda la sesión de cada una."""
import logging
import re
from pathlib import Path

from backend.app.core.config import load_module_config

log = logging.getLogger("hub")

MODULE = "correo"
MODULE_DIR = Path(__file__).resolve().parents[1]
DATA_CUENTAS = MODULE_DIR / "data" / "cuentas"  # tokens: fuera de Git (data/ está en .gitignore)
LOGIN_CMD = "python -m modules.correo.backend.login"
TIPOS = ("gmail", "outlook")
_ID = re.compile(r"^[a-z0-9_-]{1,30}$")


class CorreoError(RuntimeError):
    """Algo falló al leer una cuenta; el mensaje explica qué y cómo seguir."""


class CorreoAuthError(CorreoError):
    """Falta iniciar sesión o la sesión caducó."""


def cuentas() -> list[dict]:
    """Cuentas válidas de config.yaml: [{id, tipo, nombre}]. Las mal escritas se ignoran con un aviso en el log."""
    cfg = load_module_config(MODULE)
    salida: list[dict] = []
    vistos: set[str] = set()
    for c in cfg.get("accounts") or []:
        if c.get("enabled", True) is False:  # cuenta apagada en config.yaml: no se lee ni se muestra
            continue
        cid = str(c.get("id", "")).strip()
        tipo = str(c.get("type", "")).strip()
        if not _ID.match(cid) or tipo not in TIPOS or cid in vistos:
            log.warning("Correo: cuenta ignorada en config.yaml (id=%r, type=%r)", cid, tipo)
            continue
        vistos.add(cid)
        salida.append({"id": cid, "tipo": tipo, "nombre": str(c.get("name") or cid.title())})
    return salida


def buscar(cuenta_id: str) -> dict | None:
    return next((c for c in cuentas() if c["id"] == cuenta_id), None)


def ruta_token(cuenta_id: str) -> Path:
    """El id ya viene validado por `cuentas()`, así que no puede salirse de la carpeta."""
    return DATA_CUENTAS / f"{cuenta_id}.json"


def guardar_token(ruta: Path, contenido: str) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(contenido, encoding="utf-8")
    try:
        ruta.chmod(0o600)  # en Windows no tiene efecto; en Linux deja el token solo para tu usuario
    except OSError:
        pass


def comando_login(cuenta_id: str) -> str:
    return f"{LOGIN_CMD} {cuenta_id}"


def opciones() -> dict:
    mail = load_module_config(MODULE).get("mail") or {}
    return {
        "solo_importantes": bool(mail.get("only_unread_or_starred", True)),
        "excluir": [str(x) for x in (mail.get("exclude_categories") or [])],
        "maximo": max(1, min(int(mail.get("max_messages", 30)), 50)),
        # gmail = importantes según Gmail (sin leer) o destacados | sin_leer = cualquier sin leer o destacado
        "criterio": "sin_leer" if str(mail.get("importance", "gmail")).strip() == "unread" else "gmail",
        "ocultar": [str(x).strip().lower().lstrip("@") for x in (mail.get("hide_senders") or []) if str(x).strip()],
    }
