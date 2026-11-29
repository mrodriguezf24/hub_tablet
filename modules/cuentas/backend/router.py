"""Estado de las cuentas conectadas (Google Calendar y Tareas, y las cuentas de correo).

Solo informa: dice si cada sesión funciona, caducó o falta, con qué permisos y qué comando ejecutar en el PC para
conectarla. NO inicia sesión, NO guarda nada y NUNCA devuelve tokens, claves ni direcciones de correo.
La comprobación es la misma que hace la app al leer datos (renovar el token si hace falta), y se recuerda unos
segundos para que abrir y cerrar la pestaña no consulte a Google cada vez.
"""
import json
import logging
import threading
import time

from fastapi import APIRouter

from backend.app.core.config import load_module_config, settings

log = logging.getLogger("hub")
router = APIRouter()

RECORDAR_S = 20
_candado = threading.Lock()
_cache: dict = {"t": 0.0, "datos": None}


def _cuenta(cid, nombre, tipo, estado, detalle, permisos=None, comando=None) -> dict:
    # estado: ok | falta | caducada | permisos | desactivada | error
    return {"id": cid, "nombre": nombre, "tipo": tipo, "estado": estado, "detalle": detalle, "permisos": permisos, "comando": comando}


def _google() -> dict:
    nombre = "Google Calendar y Tareas"
    try:
        from modules.tablero_vida.backend import google_auth as ga
    except Exception:  # librerías de Google sin instalar
        log.exception("Cuentas: no se pudo cargar google_auth")
        return _cuenta("google", nombre, "google", "error", "No se pudieron cargar las librerías de Google del backend.")

    secret, token = ga._paths()
    if not token.exists():
        if not secret.exists():
            return _cuenta(
                "google", nombre, "google", "falta",
                f"Falta {secret.name} (el cliente OAuth de tu proyecto de Google Cloud) en modules/tablero_vida/. Guárdalo ahí y luego inicia sesión.",
                comando=ga.LOGIN_CMD_ESCRITURA,
            )
        return _cuenta("google", nombre, "google", "falta", "Todavía no has iniciado sesión.", comando=ga.LOGIN_CMD_ESCRITURA)

    try:
        concedidos = set(json.loads(token.read_text(encoding="utf-8")).get("scopes") or [])
    except (OSError, ValueError):
        return _cuenta("google", nombre, "google", "error", "El archivo de la sesión no se puede leer. Vuelve a iniciar sesión.", comando=ga.LOGIN_CMD_ESCRITURA)
    escritura = set(ga.SCOPES_ESCRITURA) <= concedidos
    permisos = "Lectura y escritura" if escritura else "Solo lectura"

    try:
        ga.get_credentials()  # renueva el token si hace falta, igual que cualquier consulta del hub
    except ga.GoogleAuthError as e:
        texto = str(e)
        estado = "caducada" if "caduc" in texto else "permisos" if "permisos" in texto else "falta"
        return _cuenta("google", nombre, "google", estado, texto.split(" Ejecuta")[0].split(" Vuelve")[0].rstrip(".") + ".", permisos, ga.LOGIN_CMD_ESCRITURA)
    except ValueError:  # el archivo de la sesión está incompleto (p. ej. sin refresh token)
        return _cuenta("google", nombre, "google", "falta", "La sesión guardada está incompleta. Vuelve a iniciar sesión.", permisos, ga.LOGIN_CMD_ESCRITURA)
    except Exception:
        log.exception("Cuentas: fallo al comprobar Google")
        return _cuenta("google", nombre, "google", "error", "No se pudo comprobar (¿sin internet?). Se reintentará.", permisos)

    detalle = "La sesión funciona." if escritura else "La sesión funciona, pero el hub no puede crear tareas ni eventos. Inicia sesión con --escritura para permitirlo."
    return _cuenta("google", nombre, "google", "ok", detalle, permisos, None if escritura else ga.LOGIN_CMD_ESCRITURA)


def _correo() -> list[dict]:
    try:
        from modules.correo.backend import gmail, outlook
        from modules.correo.backend.cuentas import CorreoError, TIPOS, comando_login, ruta_token
    except Exception:
        log.exception("Cuentas: no se pudo cargar el módulo de correo")
        return []

    salida = []
    for c in load_module_config("correo").get("accounts") or []:
        cid = str(c.get("id", "")).strip()
        tipo = str(c.get("type", "")).strip()
        if not cid or tipo not in TIPOS:
            continue
        nombre = str(c.get("name") or cid.title())
        etiqueta = f"Correo · {nombre}"
        if c.get("enabled", True) is False:
            msg = "Apagada en config.yaml hasta registrar la app de Microsoft." if tipo == "outlook" else "Apagada en config.yaml."
            salida.append(_cuenta(cid, etiqueta, tipo, "desactivada", msg))
            continue
        cuenta = {"id": cid, "tipo": tipo, "nombre": nombre}
        cmd = comando_login(cid)
        permisos = "Solo lectura"
        if not ruta_token(cid).exists():
            salida.append(_cuenta(cid, etiqueta, tipo, "falta", "Todavía no has iniciado sesión.", permisos, cmd))
            continue
        try:
            (gmail._credenciales if tipo == "gmail" else outlook._token)(cuenta)
        except CorreoError as e:
            texto = str(e)
            estado = "caducada" if "caduc" in texto else "falta"
            salida.append(_cuenta(cid, etiqueta, tipo, estado, texto.split(" Ejecuta")[0].rstrip(".") + ".", permisos, cmd))
        except ValueError:
            salida.append(_cuenta(cid, etiqueta, tipo, "falta", "La sesión guardada está incompleta. Vuelve a iniciar sesión.", permisos, cmd))
        except Exception:
            log.exception("Cuentas: fallo al comprobar %s", cid)
            salida.append(_cuenta(cid, etiqueta, tipo, "error", "No se pudo comprobar (¿sin internet?). Se reintentará.", permisos))
        else:
            salida.append(_cuenta(cid, etiqueta, tipo, "ok", "La sesión funciona.", permisos))
    return salida


@router.get("/estado")
def estado(forzar: int = 0):
    """Estado de cada cuenta. `forzar` ignora lo recordado y vuelve a comprobar."""
    with _candado:
        if not forzar and _cache["datos"] and time.monotonic() - _cache["t"] < RECORDAR_S:
            return _cache["datos"]
        datos = {"modo": settings.mode, "cuentas": [_google(), *_correo()]}
        _cache.update(t=time.monotonic(), datos=datos)
        return datos
