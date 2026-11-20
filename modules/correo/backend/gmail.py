"""Gmail en solo lectura (API de Google). Una sesión por cuenta en data/cuentas/<id>.json."""
import base64
import html
import json
from datetime import datetime, timezone
from email.header import decode_header, make_header
from email.utils import parseaddr
from urllib.parse import quote

from backend.app.core.config import module_env

from .cuentas import (
    MODULE,
    MODULE_DIR,
    CorreoAuthError,
    CorreoError,
    comando_login,
    guardar_token,
    ruta_token,
)
from .texto import html_a_texto, limpiar

SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
_correos: dict[str, str] = {}  # dirección de cada cuenta (no cambia mientras corre el backend)


def _client_secret():
    nombre = module_env(MODULE).get("GOOGLE_CLIENT_SECRET_FILE", "client_secret.json")
    propio = MODULE_DIR / nombre
    if propio.exists():
        return propio
    # Mismo proyecto de Google Cloud que el Tablero de vida: no hace falta crear otro cliente
    return MODULE_DIR.parent / "tablero_vida" / "client_secret.json"


def login(cuenta: dict):
    """Abre el navegador del PC para que elijas la cuenta de Google y le des permiso de lectura."""
    from google_auth_oauthlib.flow import InstalledAppFlow

    secret = _client_secret()
    if not secret.exists():
        raise CorreoError(f"No encuentro {secret.name}. Guarda el JSON de tu cliente OAuth de Google en {secret.parent}.")
    flow = InstalledAppFlow.from_client_secrets_file(str(secret), SCOPES)
    # select_account fuerza el selector de cuentas: así no se reutiliza sin querer la que ya estaba abierta
    creds = flow.run_local_server(port=0, prompt="consent select_account")
    ruta = ruta_token(cuenta["id"])
    guardar_token(ruta, creds.to_json())
    return ruta


def _credenciales(cuenta: dict):
    from google.auth.exceptions import RefreshError
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials

    ruta = ruta_token(cuenta["id"])
    cmd = comando_login(cuenta["id"])
    if not ruta.exists():
        raise CorreoAuthError(f"Falta iniciar sesión en {cuenta['nombre']}. Ejecuta: {cmd}")
    concedidos = set(json.loads(ruta.read_text(encoding="utf-8")).get("scopes") or [])
    if not set(SCOPES) <= concedidos:
        raise CorreoAuthError(f"{cuenta['nombre']} no tiene permiso de lectura de Gmail. Ejecuta: {cmd}")
    creds = Credentials.from_authorized_user_file(str(ruta), sorted(concedidos))
    if not creds.valid:
        if not creds.refresh_token:
            raise CorreoAuthError(f"Sesión de {cuenta['nombre']} inválida. Ejecuta: {cmd}")
        try:
            creds.refresh(Request())
        except RefreshError as e:
            raise CorreoAuthError(f"La sesión de {cuenta['nombre']} caducó. Ejecuta: {cmd}") from e
        guardar_token(ruta, creds.to_json())
    return creds


def _servicio(cuenta: dict):
    from googleapiclient.discovery import build

    return build("gmail", "v1", credentials=_credenciales(cuenta), cache_discovery=False)


def _explicar(e) -> str:
    estado = getattr(e.resp, "status", None)
    if estado == 403:
        return "Google no deja leer el correo: activa la Gmail API en tu proyecto de Google Cloud y vuelve a iniciar sesión."
    if estado == 429:
        return "Gmail pide esperar un poco (demasiadas consultas). Se reintentará solo."
    return f"Gmail no respondió bien (HTTP {estado})."


def _direccion(servicio, cuenta: dict) -> str:
    if cuenta["id"] not in _correos:
        _correos[cuenta["id"]] = servicio.users().getProfile(userId="me").execute().get("emailAddress", "")
    return _correos[cuenta["id"]]


def _cabecera(valor: str) -> str:
    try:
        return str(make_header(decode_header(valor)))
    except Exception:
        return valor


def _enlace(direccion: str, msg_id: str) -> str:
    return f"https://mail.google.com/mail/?authuser={quote(direccion)}#all/{quote(msg_id)}" if direccion else ""


def normalizar(msg: dict, cuenta: dict, direccion: str) -> dict:
    cab = {h["name"].lower(): h["value"] for h in msg.get("payload", {}).get("headers", [])}
    nombre, correo = parseaddr(_cabecera(cab.get("from", "")))
    etiquetas = set(msg.get("labelIds") or [])
    fecha = datetime.fromtimestamp(int(msg.get("internalDate", 0)) / 1000, tz=timezone.utc).isoformat(timespec="seconds")
    return {
        "id": msg["id"],
        "cuenta": cuenta["id"],
        "remitente": nombre or correo or "(sin remitente)",
        "remitente_email": correo,
        "asunto": _cabecera(cab.get("subject", "")).strip() or "(sin asunto)",
        "fragmento": html.unescape(msg.get("snippet", "")),  # Gmail entrega el fragmento con entidades HTML
        "fecha": fecha,
        "no_leido": "UNREAD" in etiquetas,
        "destacado": "STARRED" in etiquetas,
        "enlace": _enlace(direccion, msg["id"]),
    }


def fetch(cuenta: dict, solo_importantes: bool, excluir: list[str], maximo: int, criterio: str = "sin_leer", ocultar: tuple = ()) -> list[dict]:
    from googleapiclient.errors import HttpError

    try:
        gs = _servicio(cuenta)
        consulta = ["in:inbox"]
        if solo_importantes:
            # "gmail": lo que Gmail marca como importante y sin leer, o destacado por ti; "sin_leer": cualquier sin leer
            consulta.append("((is:important is:unread) OR is:starred)" if criterio == "gmail" else "(is:unread OR is:starred)")
        consulta += [f"-category:{c}" for c in excluir if c != "spam"]  # el spam ya no sale en in:inbox
        consulta += [f"-from:{h}" for h in ocultar]
        ids = gs.users().messages().list(userId="me", q=" ".join(consulta), maxResults=maximo).execute().get("messages", [])
        if not ids:
            return []
        resultado: dict[str, dict] = {}

        def guardar(_rid, resp, exc):
            if exc is None:
                resultado[resp["id"]] = resp

        lote = gs.new_batch_http_request(callback=guardar)
        for m in ids:
            lote.add(gs.users().messages().get(userId="me", id=m["id"], format="metadata", metadataHeaders=["From", "Subject"]))
        lote.execute()
        direccion = _direccion(gs, cuenta)
        return [normalizar(resultado[m["id"]], cuenta, direccion) for m in ids if m["id"] in resultado]
    except HttpError as e:
        raise CorreoError(_explicar(e)) from e


def _texto_de(payload: dict) -> str:
    """Texto plano del mensaje; si solo hay HTML, se convierte."""
    planos: list[str] = []
    htmls: list[str] = []

    def recorrer(p: dict):
        datos = (p.get("body") or {}).get("data")
        tipo = p.get("mimeType", "")
        if datos and tipo in ("text/plain", "text/html"):
            texto = base64.urlsafe_b64decode(datos + "=" * (-len(datos) % 4)).decode("utf-8", errors="replace")
            (planos if tipo == "text/plain" else htmls).append(texto)
        for sub in p.get("parts") or []:
            recorrer(sub)

    recorrer(payload)
    if planos:
        return limpiar("\n\n".join(planos))
    return html_a_texto("\n".join(htmls)) if htmls else ""


def body(cuenta: dict, msg_id: str) -> dict:
    from googleapiclient.errors import HttpError

    try:
        gs = _servicio(cuenta)
        msg = gs.users().messages().get(userId="me", id=msg_id, format="full").execute()
    except HttpError as e:
        if getattr(e.resp, "status", None) in (400, 404):
            raise CorreoError("Ese correo ya no está en la bandeja (¿lo archivaste o borraste desde otro sitio?).") from e
        raise CorreoError(_explicar(e)) from e
    return {"cuerpo": _texto_de(msg.get("payload") or {})}
