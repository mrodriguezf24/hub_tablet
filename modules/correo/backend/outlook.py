"""Microsoft en solo lectura (Graph, permiso Mail.Read): Hotmail / Outlook.com y cuentas de trabajo o escuela.

Una sesión por cuenta en data/cuentas/<id>.json (la caché de tokens de MSAL).
"""
from urllib.parse import quote

from backend.app.core.config import module_env

from .cuentas import MODULE, CorreoAuthError, CorreoError, comando_login, guardar_token, ruta_token
from .texto import limpiar

SCOPES = ["Mail.Read"]
AUTORIDAD = "https://login.microsoftonline.com/common"  # personales (hotmail, outlook, live) y de trabajo o escuela
GRAPH = "https://graph.microsoft.com/v1.0"


def _client_id() -> str:
    cid = module_env(MODULE).get("MS_CLIENT_ID", "").strip()
    if not cid:
        raise CorreoAuthError("Falta MS_CLIENT_ID en modules/correo/.env (el README explica cómo registrar la app de Microsoft).")
    return cid


def _aplicacion(cuenta: dict):
    import msal

    cache = msal.SerializableTokenCache()
    ruta = ruta_token(cuenta["id"])
    if ruta.exists():
        cache.deserialize(ruta.read_text(encoding="utf-8"))
    app = msal.PublicClientApplication(_client_id(), authority=AUTORIDAD, token_cache=cache)
    return app, cache, ruta


def login(cuenta: dict):
    """Abre el navegador del PC para que elijas la cuenta de Microsoft y des permiso de lectura."""
    app, cache, ruta = _aplicacion(cuenta)
    r = app.acquire_token_interactive(SCOPES, prompt="select_account")
    if "access_token" not in r:
        raise CorreoError(r.get("error_description") or "Microsoft no completó el inicio de sesión.")
    guardar_token(ruta, cache.serialize())
    return ruta


def _token(cuenta: dict) -> str:
    app, cache, ruta = _aplicacion(cuenta)
    cmd = comando_login(cuenta["id"])
    cuentas_ms = app.get_accounts()
    if not cuentas_ms:
        raise CorreoAuthError(f"Falta iniciar sesión en {cuenta['nombre']}. Ejecuta: {cmd}")
    r = app.acquire_token_silent(SCOPES, account=cuentas_ms[0])
    if not r or "access_token" not in r:
        raise CorreoAuthError(f"La sesión de {cuenta['nombre']} caducó. Ejecuta: {cmd}")
    if cache.has_state_changed:
        guardar_token(ruta, cache.serialize())
    return r["access_token"]


def _get(cuenta: dict, ruta: str, params: dict | None = None, cabeceras: dict | None = None) -> dict:
    import requests

    cmd = comando_login(cuenta["id"])
    try:
        r = requests.get(
            GRAPH + ruta,
            headers={"Authorization": f"Bearer {_token(cuenta)}", **(cabeceras or {})},
            params=params,
            timeout=15,
        )
    except requests.RequestException as e:
        raise CorreoError(f"No hay conexión con Microsoft ({type(e).__name__}).") from e
    if r.status_code in (401, 403):
        raise CorreoAuthError(f"Microsoft no dejó leer {cuenta['nombre']}. Ejecuta: {cmd}")
    if r.status_code == 404:
        raise CorreoError("Ese correo ya no está en la bandeja (¿lo moviste o borraste desde otro sitio?).")
    if r.status_code == 429:
        raise CorreoError("Microsoft pide esperar un poco (demasiadas consultas). Se reintentará solo.")
    if not r.ok:
        raise CorreoError(f"Microsoft no respondió bien (HTTP {r.status_code}).")
    return r.json()


def normalizar(m: dict, cuenta: dict) -> dict:
    de = (m.get("from") or {}).get("emailAddress") or {}
    return {
        "id": m["id"],
        "cuenta": cuenta["id"],
        "remitente": de.get("name") or de.get("address") or "(sin remitente)",
        "remitente_email": de.get("address", ""),
        "asunto": (m.get("subject") or "").strip() or "(sin asunto)",
        "fragmento": (m.get("bodyPreview") or "").replace("\r\n", " ").replace("\n", " ").strip(),
        "fecha": m.get("receivedDateTime", ""),
        "no_leido": not m.get("isRead", True),
        "destacado": (m.get("flag") or {}).get("flagStatus") == "flagged",
        "enlace": m.get("webLink", ""),
    }


def fetch(cuenta: dict, solo_importantes: bool, excluir: list[str], maximo: int, criterio: str = "sin_leer", ocultar: tuple = ()) -> list[dict]:
    # `criterio` no aplica: Outlook no tiene la marca de "importante" de Gmail; se usa sin leer o con bandera
    datos = _get(
        cuenta,
        "/me/mailFolders/inbox/messages",
        {
            "$top": 50,
            "$orderby": "receivedDateTime desc",
            "$select": "id,from,subject,bodyPreview,receivedDateTime,isRead,flag,inferenceClassification,webLink",
        },
    )
    salida = []
    for m in datos.get("value", []):
        # Outlook separa lo secundario (promociones, redes) en "Otros"; se corresponde con las categorías excluidas
        if excluir and m.get("inferenceClassification") == "other":
            continue
        c = normalizar(m, cuenta)
        if solo_importantes and not (c["no_leido"] or c["destacado"]):
            continue
        salida.append(c)
        if len(salida) >= maximo:
            break
    return salida


def body(cuenta: dict, msg_id: str) -> dict:
    # Prefer pide el cuerpo ya en texto plano: Microsoft hace la conversión y no llega HTML
    m = _get(cuenta, f"/me/messages/{quote(msg_id, safe='')}", {"$select": "body"}, {"Prefer": 'outlook.body-content-type="text"'})
    return {"cuerpo": limpiar((m.get("body") or {}).get("content", ""))}
