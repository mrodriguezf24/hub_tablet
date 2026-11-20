"""PIN y sesiones de la página Finanzas.

El PIN se comprueba AQUÍ, en el backend: un PIN que solo viviera en la pantalla no protegería nada, porque
cualquier dispositivo de tu red podría pedir los datos directamente a la API. Sin una sesión válida,
ninguna ruta privada de finanzas responde.

- El PIN se guarda como hash (scrypt con sal), nunca en claro.
- Al entrar se entrega una sesión (un token aleatorio) que caduca tras unos minutos sin actividad.
- Tras 5 fallos seguidos se bloquea la entrada un minuto; si se repite, el doble cada vez (hasta 15 min).
  Durante el bloqueo ni siquiera el PIN correcto se acepta, para que no sirva de pista.

Límites (también están en el README): el PIN no cifra el archivo de datos en disco, y las sesiones viven en la
memoria del backend (al reiniciarlo hay que volver a entrar).
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path

from fastapi import Header, HTTPException

from backend.app.core.config import load_module_config

MODULE = "finanzas"
MODULE_DIR = Path(__file__).resolve().parents[1]
ARCHIVO_PIN = MODULE_DIR / "data" / "pin.json"
_PIN = re.compile(r"^\d{4,6}$")
_SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}
FALLOS_MAXIMOS = 5
ESPERA_BASE_S = 60
ESPERA_MAXIMA_S = 900

_candado = threading.Lock()
_sesiones: dict[str, float] = {}  # token -> instante (monotónico) de su última actividad
_intentos = {"fallos": 0, "nivel": 0, "bloqueado_hasta": 0.0}


def _reloj() -> float:
    return time.monotonic()


def minutos_bloqueo() -> int:
    """Minutos sin tocar la pantalla tras los que se vuelve a pedir el PIN."""
    try:
        return max(1, min(int(load_module_config(MODULE).get("lock_minutes", 2)), 60))
    except (TypeError, ValueError):
        return 2


def _caduca_tras_s() -> float:
    # El doble que la pantalla: la pantalla se bloquea antes; esto es la red de seguridad del servidor
    return minutos_bloqueo() * 2 * 60.0


def _hash(pin: str, sal: bytes) -> bytes:
    return hashlib.scrypt(pin.encode("utf-8"), salt=sal, **_SCRYPT)


def hay_pin() -> bool:
    return ARCHIVO_PIN.exists()


def _escribir_pin(pin: str) -> None:
    if not _PIN.match(pin):
        raise HTTPException(status_code=422, detail="El PIN debe tener entre 4 y 6 números.")
    sal = os.urandom(16)
    ARCHIVO_PIN.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO_PIN.with_suffix(".json.tmp")
    temporal.write_text(json.dumps({"version": 1, "sal": sal.hex(), "hash": _hash(pin, sal).hex()}), encoding="utf-8")
    os.replace(temporal, ARCHIVO_PIN)
    try:
        ARCHIVO_PIN.chmod(0o600)  # en Windows no tiene efecto; en Linux lo deja solo para tu usuario
    except OSError:
        pass


def espera_restante_s() -> int:
    return max(0, int(round(_intentos["bloqueado_hasta"] - _reloj())))


def crear_pin(pin: str) -> str:
    """Primer PIN. Solo si todavía no hay ninguno; devuelve una sesión ya abierta."""
    with _candado:
        if hay_pin():
            raise HTTPException(status_code=409, detail="Ya hay un PIN. Para cambiarlo, entra y usa «Cambiar PIN».")
        _escribir_pin(pin)
        return _abrir()


def comprobar(pin: str) -> None:
    """Valida el PIN o lanza 401 (incorrecto) / 429 (bloqueado). Gestiona los fallos seguidos."""
    with _candado:
        espera = espera_restante_s()
        if espera > 0:
            raise HTTPException(status_code=429, detail=f"Demasiados intentos. Espera {espera} s.", headers={"Retry-After": str(espera)})
        try:
            datos = json.loads(ARCHIVO_PIN.read_text(encoding="utf-8"))
            correcto = hmac.compare_digest(_hash(pin, bytes.fromhex(datos["sal"])), bytes.fromhex(datos["hash"]))
        except (OSError, ValueError, KeyError):
            raise HTTPException(status_code=500, detail="No se puede leer el PIN guardado. Revisa modules/finanzas/data/pin.json.")
        if correcto:
            _intentos.update(fallos=0, nivel=0, bloqueado_hasta=0.0)
            return
        _intentos["fallos"] += 1
        if _intentos["fallos"] >= FALLOS_MAXIMOS:
            espera = min(ESPERA_BASE_S * 2 ** _intentos["nivel"], ESPERA_MAXIMA_S)
            _intentos.update(fallos=0, bloqueado_hasta=_reloj() + espera)
            _intentos["nivel"] += 1
            raise HTTPException(status_code=429, detail=f"Demasiados intentos. Espera {espera} s.", headers={"Retry-After": str(espera)})
        restantes = FALLOS_MAXIMOS - _intentos["fallos"]
        raise HTTPException(status_code=401, detail=f"PIN incorrecto. Te quedan {restantes} {'intento' if restantes == 1 else 'intentos'}.")


def _abrir() -> str:
    token = secrets.token_urlsafe(32)
    _sesiones[token] = _reloj()
    return token


def entrar(pin: str) -> str:
    if not hay_pin():
        raise HTTPException(status_code=409, detail="Todavía no hay un PIN: crea uno primero.")
    comprobar(pin)
    with _candado:
        return _abrir()


def cambiar_pin(actual: str, nuevo: str) -> str:
    comprobar(actual)
    with _candado:
        _escribir_pin(nuevo)
        _sesiones.clear()  # las sesiones anteriores dejan de valer
        return _abrir()


def cerrar(token: str | None) -> None:
    with _candado:
        _sesiones.pop(token or "", None)


def _token_de(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return None


def requiere_sesion(authorization: str | None = Header(default=None)) -> str:
    """Dependencia de FastAPI de todas las rutas privadas: sin sesión válida, 401."""
    token = _token_de(authorization)
    with _candado:
        ahora = _reloj()
        # Limpieza: las sesiones caducadas no se acumulan
        for t in [t for t, visto in _sesiones.items() if ahora - visto > _caduca_tras_s()]:
            del _sesiones[t]
        if not token or token not in _sesiones:
            raise HTTPException(status_code=401, detail="Sesión caducada. Vuelve a introducir el PIN.")
        _sesiones[token] = ahora
        return token
