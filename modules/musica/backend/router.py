"""Música: lo que suena en Spotify y sus controles (pausa, saltar, volumen, aleatorio, repetir, aparato)."""
import json
import re
import threading
import time
from pathlib import Path
from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.app.core.cache import cached, invalidar
from backend.app.core.config import load_module_config, module_env

from . import spotify

router = APIRouter()
MODULE = "musica"
MODULE_DIR = Path(__file__).resolve().parents[1]
_CLAVE = "musica:ahora"
_CLAVE_APARATOS = "musica:aparatos"
# El estado de la canción de ejemplo
_demo = {"sonando": True, "desde": time.time(), "base_ms": 61000, "volumen": 60, "aleatorio": False, "repetir": "off", "aparato": "tablet", "me_gusta": False}
_APARATOS_DEMO = [
    {"id": "tablet", "nombre": "Tablet (ejemplo)", "tipo": "Tablet", "volumen": 60},
    {"id": "movil", "nombre": "Móvil (ejemplo)", "tipo": "Smartphone", "volumen": 40},
    {"id": "pc", "nombre": "PC (ejemplo)", "tipo": "Computer", "volumen": None},
]
_candado = threading.Lock()


def _muestra() -> bool:
    return module_env(MODULE).get("MUSICA_SOURCE", "sample") != "live"


def _ttl() -> int:
    return max(1, int(load_module_config(MODULE).get("cache_seconds", 3)))


def _fallo(e: spotify.MusicaError) -> HTTPException:
    if isinstance(e, spotify.MusicaAuthError):
        return HTTPException(status_code=401, detail=str(e))
    return HTTPException(status_code=e.estado if e.estado in (429, 502) else 502, detail=str(e))


def _de_muestra() -> dict:
    pista = json.loads((MODULE_DIR / "data" / "sample" / "ahora.json").read_text(encoding="utf-8"))
    with _candado:
        progreso = _demo["base_ms"] + (int((time.time() - _demo["desde"]) * 1000) if _demo["sonando"] else 0)
        progreso %= pista["duracion_ms"]
        aparato = next(a for a in _APARATOS_DEMO if a["id"] == _demo["aparato"])
        return {
            **pista, "demo": True, "conectado": True, "hay_pista": True, "sonando": _demo["sonando"], "progreso_ms": progreso,
            "dispositivo": aparato["nombre"], "volumen": None if aparato["volumen"] is None else _demo["volumen"],
            "aleatorio": _demo["aleatorio"], "repetir": _demo["repetir"], "permite_aleatorio": True, "permite_repetir": True,
            "uri": "spotify:track:0VjIjW4GlUZAMYd2vXMi3b", "me_gusta": _demo["me_gusta"],
        }


def _portada(imagenes: list[dict]) -> str:
    """La imagen más pequeña que aún se vea nítida en pantalla (≥ 300 px)."""
    validas = [i for i in imagenes if i.get("url")]
    grandes = sorted((i for i in validas if (i.get("width") or 0) >= 300), key=lambda i: i["width"])
    return (grandes or sorted(validas, key=lambda i: -(i.get("width") or 0)) or [{}])[0].get("url", "")


def _volumen(aparato: dict) -> int | None:
    """El volumen, o None si ese aparato no se deja controlar desde fuera (los Android llevan el suyo)."""
    if aparato.get("supports_volume") is False:
        return None
    return aparato.get("volume_percent")


_mg = {"uri": None, "valor": None, "hasta": 0.0}  # si la canción actual está en tus Me gusta (se pregunta una vez por canción)
_URI = re.compile(r"^spotify:(track|episode):[A-Za-z0-9]{22}$")


def _me_gusta(uri: str) -> bool | None:
    """True/False, o None si no se puede saber (por ejemplo, falta el permiso de la biblioteca)."""
    with _candado:
        if _mg["uri"] == uri and time.monotonic() < _mg["hasta"]:
            return _mg["valor"]
    try:
        estado, d = spotify.api("GET", "/me/library/contains?uris=" + quote(uri, safe=""))
    except spotify.MusicaError:
        return None  # no tumba la lectura de lo que suena
    valor = bool(d[0]) if estado == 200 and isinstance(d, list) and d else None
    with _candado:
        _mg.update(uri=uri, valor=valor, hasta=time.monotonic() + 60)
    return valor


def _leer() -> dict:
    base = {"demo": False, "conectado": True, "hay_pista": False, "sonando": False}
    try:
        estado, d = spotify.api("GET", "/me/player?additional_types=episode")
    except spotify.MusicaAuthError as e:
        return {**base, "conectado": False, "aviso": str(e)}
    if estado == 404 or not d or not d.get("item"):  # 204: ningún aparato activo
        return base
    it = d["item"]
    if it.get("type") == "episode":
        artistas = (it.get("show") or {}).get("publisher", "")
        album = (it.get("show") or {}).get("name", "")
        imagenes = it.get("images") or (it.get("show") or {}).get("images") or []
    else:
        artistas = ", ".join(a.get("name", "") for a in it.get("artists") or [])
        album = (it.get("album") or {}).get("name", "")
        imagenes = (it.get("album") or {}).get("images") or []
    aparato = d.get("device") or {}
    prohibe = (d.get("actions") or {}).get("disallows") or {}  # lo que Spotify no deja cambiar con lo que suena ahora
    return {
        **base, "hay_pista": True, "sonando": bool(d.get("is_playing")),
        "titulo": it.get("name", ""), "artistas": artistas, "album": album, "portada": _portada(imagenes),
        "duracion_ms": int(it.get("duration_ms") or 0), "progreso_ms": int(d.get("progress_ms") or 0),
        "dispositivo": aparato.get("name", ""), "volumen": _volumen(aparato),
        "aleatorio": bool(d.get("shuffle_state")), "repetir": d.get("repeat_state") or "off",
        "permite_aleatorio": not prohibe.get("toggling_shuffle"),
        "permite_repetir": not (prohibe.get("toggling_repeat_context") or prohibe.get("toggling_repeat_track")),
        "enlace": (it.get("external_urls") or {}).get("spotify", ""),
        "uri": it.get("uri", "") if _URI.match(it.get("uri", "") or "") else "",
        "me_gusta": _me_gusta(it["uri"]) if _URI.match(it.get("uri", "") or "") else None,
    }


def _ahora() -> dict:
    if _muestra():
        return _de_muestra()
    try:
        datos = cached(_CLAVE, _ttl(), _leer)
    except spotify.MusicaError as e:
        raise _fallo(e) from e
    return {**datos, "consultado": int(time.time() * 1000)}


@router.get("/ahora")
def ahora():
    return _ahora()


class Control(BaseModel):
    accion: Literal["play", "pause", "siguiente", "anterior", "buscar", "volumen", "aleatorio", "repetir", "aparato", "megusta"]
    valor: bool | int | str | None = None  # buscar: ms · volumen: 0-100 · aleatorio y megusta: sí/no · repetir: off|context|track · aparato: id
    uri: str | None = None  # megusta: la canción que se ve en pantalla (spotify:track:…)


_RUTAS = {
    "play": ("PUT", "/me/player/play"), "pause": ("PUT", "/me/player/pause"),
    "siguiente": ("POST", "/me/player/next"), "anterior": ("POST", "/me/player/previous"),
}
_REPETIR = ("off", "context", "track")


def _422(texto: str) -> HTTPException:
    return HTTPException(status_code=422, detail=texto)


def _es_entero(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def _validar(c: Control):
    """El valor que pide cada acción, ya comprobado."""
    v = c.valor
    if c.accion == "buscar" and not (_es_entero(v) and v >= 0):
        raise _422("Posición no válida.")
    if c.accion == "volumen" and not (_es_entero(v) and 0 <= v <= 100):
        raise _422("El volumen va de 0 a 100.")
    if c.accion == "aleatorio" and not isinstance(v, bool):
        raise _422("Indica si el aleatorio está activado.")
    if c.accion == "megusta" and not (isinstance(v, bool) and c.uri and _URI.match(c.uri)):
        raise _422("No se sabe qué canción guardar.")
    if c.accion == "repetir" and v not in _REPETIR:
        raise _422("El modo de repetición no es válido.")
    if c.accion == "aparato" and not (isinstance(v, str) and 0 < len(v) <= 80):
        raise _422("Elige un aparato de la lista.")
    return v


def _control_demo(c: Control, v) -> None:
    with _candado:
        if c.accion in ("play", "pause"):
            if _demo["sonando"]:  # congela el progreso donde está
                _demo["base_ms"] += int((time.time() - _demo["desde"]) * 1000)
            _demo["sonando"] = c.accion == "play"
            _demo["desde"] = time.time()
        elif c.accion in ("siguiente", "anterior"):
            _demo["base_ms"], _demo["desde"] = 0, time.time()
        elif c.accion == "buscar":
            _demo["base_ms"], _demo["desde"] = v, time.time()
        elif c.accion == "megusta":
            _demo["me_gusta"] = v
        elif c.accion == "aparato":
            if v not in {a["id"] for a in _APARATOS_DEMO}:
                raise _422("Ese aparato ya no está. Actualiza la lista.")
            _demo["aparato"] = v
        else:  # volumen, aleatorio, repetir
            _demo[c.accion] = v


def _peticion(c: Control, v) -> tuple[str, str, dict | None]:
    if c.accion in _RUTAS:
        return (*_RUTAS[c.accion], None)
    if c.accion == "buscar":
        return "PUT", f"/me/player/seek?position_ms={v}", None
    if c.accion == "megusta":  # desde febrero de 2026 la biblioteca va por /me/library, con URIs
        return ("PUT" if v else "DELETE"), "/me/library?uris=" + quote(c.uri, safe=""), None
    if c.accion == "volumen":
        return "PUT", f"/me/player/volume?volume_percent={v}", None
    if c.accion == "aleatorio":
        return "PUT", "/me/player/shuffle?state=" + ("true" if v else "false"), None
    if c.accion == "repetir":
        return "PUT", f"/me/player/repeat?state={quote(v)}", None
    sonaba = bool((cached(_CLAVE, _ttl(), _leer) or {}).get("sonando"))  # pasar la música no la enciende si estaba en pausa
    return "PUT", "/me/player", {"device_ids": [v], "play": sonaba}


_SIN_PERMISO = {
    "volumen": "Este aparato no deja cambiar el volumen desde aquí (o la cuenta no es Premium).",
    "aparato": "Spotify no dejó pasar la música a ese aparato. Ábrelo y vuelve a intentarlo.",
    "megusta": "Falta el permiso para tus Me gusta. Vuelve a iniciar sesión una vez en el PC: python -m modules.musica.backend.login",
    "aleatorio": "Spotify no deja cambiar el aleatorio con lo que suena ahora (pasa con las mezclas que hace Spotify). Prueba con una de tus listas o un álbum.",
    "repetir": "Spotify no deja cambiar la repetición con lo que suena ahora (pasa con las mezclas que hace Spotify). Prueba con una de tus listas o un álbum.",
}


@router.post("/control")
def control(c: Control):
    v = _validar(c)
    if _muestra():
        _control_demo(c, v)
        return _ahora()
    metodo, ruta, cuerpo = _peticion(c, v)
    try:
        estado, _ = spotify.api(metodo, ruta, cuerpo)
    except spotify.MusicaError as e:
        raise _fallo(e) from e
    if estado == 403:
        raise HTTPException(status_code=403, detail=_SIN_PERMISO.get(c.accion, "Spotify solo deja controlar la reproducción desde aquí con una cuenta Premium."))
    if estado == 404:
        raise HTTPException(status_code=404, detail="No hay ningún aparato con Spotify activo. Abre Spotify en el móvil o el PC y pon algo.")
    time.sleep(0.4)  # Spotify tarda un instante en reflejar el cambio
    invalidar(_CLAVE)
    invalidar(_CLAVE_APARATOS)
    with _candado:
        _mg["hasta"] = 0.0  # vuelve a preguntar si la canción está en tus Me gusta
    return _ahora()


def _cargar_aparatos() -> list[dict]:
    estado, d = spotify.api("GET", "/me/player/devices")
    if estado != 200:
        return []
    return [
        {"id": x.get("id") or "", "nombre": x.get("name", ""), "tipo": x.get("type", ""), "activo": bool(x.get("is_active")), "volumen": _volumen(x)}
        for x in (d or {}).get("devices", []) if x.get("id")
    ]


@router.get("/aparatos")
def aparatos():
    """Los aparatos donde se puede reproducir (Spotify abierto en el móvil, el PC, la tablet, un altavoz…)."""
    if _muestra():
        with _candado:
            activo = _demo["aparato"]
        return {"aparatos": [{**a, "activo": a["id"] == activo} for a in _APARATOS_DEMO]}
    try:
        return {"aparatos": cached(_CLAVE_APARATOS, 4, _cargar_aparatos)}
    except spotify.MusicaError as e:
        raise _fallo(e) from e
