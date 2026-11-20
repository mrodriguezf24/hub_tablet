"""Spotify: inicio de sesión (PKCE, sin secreto de cliente) y llamadas a la Web API, solo con la biblioteca estándar.

La sesión se guarda en data/token.json (fuera de Git: data/ está en .gitignore). El inicio de sesión se hace
UNA vez, en el PC (`python -m modules.musica.backend.login`); después el backend renueva el token solo.
"""
import base64
import hashlib
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from backend.app.core.config import module_env

MODULE = "musica"
MODULE_DIR = Path(__file__).resolve().parents[1]
RUTA_TOKEN = MODULE_DIR / "data" / "token.json"
LOGIN_CMD = "python -m modules.musica.backend.login"
API = "https://api.spotify.com/v1"
TOKEN_URL = "https://accounts.spotify.com/api/token"
AUTH_URL = "https://accounts.spotify.com/authorize"
SCOPES = "user-read-playback-state user-read-currently-playing user-modify-playback-state user-library-read user-library-modify"
_candado = threading.Lock()


class MusicaError(RuntimeError):
    """Algo falló al hablar con Spotify; el mensaje explica qué y cómo seguir."""

    def __init__(self, mensaje: str, estado: int = 502):
        super().__init__(mensaje)
        self.estado = estado


class MusicaAuthError(MusicaError):
    """Falta iniciar sesión o la sesión caducó."""

    def __init__(self, mensaje: str):
        super().__init__(mensaje, 401)


def client_id() -> str:
    cid = module_env(MODULE).get("SPOTIFY_CLIENT_ID", "").strip()
    if not cid:
        raise MusicaAuthError("Falta SPOTIFY_CLIENT_ID en modules/musica/.env (el README explica cómo crear la app de Spotify).")
    return cid


def redirect_uri() -> str:
    puerto = module_env(MODULE).get("SPOTIFY_REDIRECT_PORT", "8888").strip() or "8888"
    return f"http://127.0.0.1:{puerto}/callback"


def _pedir_token(datos: dict) -> dict:
    cuerpo = urllib.parse.urlencode(datos).encode()
    peticion = urllib.request.Request(TOKEN_URL, data=cuerpo, headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(peticion, timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            detalle = json.loads(e.read()).get("error_description") or ""
        except (ValueError, OSError):
            detalle = ""
        if e.code in (400, 401):  # refresh_token revocado o caducado, o código de login inválido
            raise MusicaAuthError(f"Spotify rechazó la sesión ({detalle or e.code}). Vuelve a iniciarla: {LOGIN_CMD}") from e
        raise MusicaError(f"Spotify no respondió bien al iniciar sesión ({e.code}).") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise MusicaError("No hay conexión con Spotify desde el PC.") from e


def _guardar(token: dict) -> None:
    RUTA_TOKEN.parent.mkdir(parents=True, exist_ok=True)
    temporal = RUTA_TOKEN.with_suffix(".json.tmp")
    temporal.write_text(json.dumps(token), encoding="utf-8")
    os.replace(temporal, RUTA_TOKEN)


def _con_caducidad(r: dict, anterior: dict | None = None) -> dict:
    return {
        "access_token": r["access_token"],
        # Al renovar, Spotify a veces no devuelve un refresh_token nuevo: se conserva el de antes
        "refresh_token": r.get("refresh_token") or (anterior or {}).get("refresh_token", ""),
        "expira": time.time() + int(r.get("expires_in", 3600)),
    }


def token_valido() -> str:
    """Un access_token vigente (lo renueva si está por caducar)."""
    with _candado:
        if not RUTA_TOKEN.exists():
            raise MusicaAuthError(f"Spotify no está conectado. Inicia sesión una vez en el PC: {LOGIN_CMD}")
        try:
            token = json.loads(RUTA_TOKEN.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise MusicaAuthError(f"La sesión de Spotify no se puede leer. Vuelve a iniciarla: {LOGIN_CMD}") from e
        if token.get("expira", 0) - 30 > time.time():
            return token["access_token"]
        if not token.get("refresh_token"):
            raise MusicaAuthError(f"La sesión de Spotify caducó. Vuelve a iniciarla: {LOGIN_CMD}")
        nuevo = _con_caducidad(
            _pedir_token({"grant_type": "refresh_token", "refresh_token": token["refresh_token"], "client_id": client_id()}), token
        )
        _guardar(nuevo)
        return nuevo["access_token"]


def api(metodo: str, ruta: str, cuerpo: dict | None = None) -> tuple[int, dict | None]:
    """Llama a la Web API. Devuelve (estado, json o None). 204 = sin contenido; 403 y 404 los decide quien llama."""
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    cab = {"Authorization": f"Bearer {token_valido()}"}
    if datos is not None:
        cab["Content-Type"] = "application/json"
    peticion = urllib.request.Request(API + ruta, data=datos, method=metodo, headers=cab)
    try:
        with urllib.request.urlopen(peticion, timeout=10) as r:
            texto = r.read()
            try:
                return r.status, (json.loads(texto) if texto else None)
            except ValueError:  # las órdenes (pausa, aleatorio…) a veces responden 200 con un texto suelto, no con JSON
                return r.status, None
    except urllib.error.HTTPError as e:
        if e.code in (403, 404):
            return e.code, None
        if e.code == 401:
            raise MusicaAuthError(f"Spotify no aceptó la sesión. Vuelve a iniciarla: {LOGIN_CMD}") from e
        if e.code == 429:
            raise MusicaError("Spotify pide esperar un momento. Se reintenta solo.", 429) from e
        raise MusicaError(f"Spotify respondió con un error ({e.code}).") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise MusicaError("No hay conexión con Spotify desde el PC.") from e


def login() -> None:
    """Abre el navegador del PC, pide permiso y guarda la sesión. Espera hasta 3 minutos."""
    from http.server import BaseHTTPRequestHandler, HTTPServer
    import webbrowser

    verificador = secrets.token_urlsafe(64)[:96]
    desafio = base64.urlsafe_b64encode(hashlib.sha256(verificador.encode()).digest()).rstrip(b"=").decode()
    estado = secrets.token_urlsafe(16)
    resultado: dict = {}

    class Manejador(BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if urllib.parse.urlparse(self.path).path != "/callback":
                self.send_response(404)
                self.end_headers()
                return
            resultado.update({k: v[0] for k, v in q.items()})
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write("<h2>Listo. Ya puedes cerrar esta pestaña y volver al terminal.</h2>".encode())

        def log_message(self, *a):  # sin ruido en el terminal
            pass

    puerto = int(urllib.parse.urlparse(redirect_uri()).port or 8888)
    try:
        servidor = HTTPServer(("127.0.0.1", puerto), Manejador)
    except OSError as e:
        raise MusicaError(f"El puerto {puerto} está ocupado. Cambia SPOTIFY_REDIRECT_PORT en modules/musica/.env (y la redirect URI en tu app de Spotify).") from e
    servidor.timeout = 180
    url = AUTH_URL + "?" + urllib.parse.urlencode({
        "client_id": client_id(), "response_type": "code", "redirect_uri": redirect_uri(), "scope": SCOPES,
        "code_challenge_method": "S256", "code_challenge": desafio, "state": estado,
    })
    print("Se abrirá el navegador del PC. Si no se abre, copia esta dirección:\n", url)
    webbrowser.open(url)
    try:
        servidor.handle_request()
    finally:
        servidor.server_close()
    if resultado.get("error"):
        raise MusicaError(f"Spotify no dio permiso ({resultado['error']}).")
    if resultado.get("state") != estado or not resultado.get("code"):
        raise MusicaError("No se completó el inicio de sesión (tiempo agotado o respuesta inesperada). Inténtalo de nuevo.")
    token = _con_caducidad(_pedir_token({
        "grant_type": "authorization_code", "code": resultado["code"], "redirect_uri": redirect_uri(),
        "client_id": client_id(), "code_verifier": verificador,
    }))
    _guardar(token)
