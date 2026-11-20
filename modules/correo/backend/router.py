import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Query

from backend.app.core.cache import cached
from backend.app.core.config import module_env

from . import gmail, outlook
from .cuentas import MODULE, MODULE_DIR, CorreoAuthError, CorreoError, buscar, cuentas, opciones

router = APIRouter()
log = logging.getLogger("hub")
CACHE_SEGUNDOS = 60  # la tablet pregunta cada minuto; Gmail y Outlook se consultan como mucho una vez por minuto
_ID_MENSAJE = re.compile(r"^[A-Za-z0-9_=-]{1,300}$")


def _en_vivo() -> bool:
    return module_env(MODULE).get("MAIL_SOURCE", "sample") == "live"


def _muestra() -> list[dict]:
    """Correos de ejemplo. `minutos_atras` los mantiene siempre recientes."""
    ruta = MODULE_DIR / "data" / "sample" / "correos.json"
    ahora = datetime.now(timezone.utc)
    salida = []
    for m in json.loads(ruta.read_text(encoding="utf-8")):
        fecha = (ahora - timedelta(minutes=m["minutos_atras"])).isoformat(timespec="seconds")
        salida.append({**{k: v for k, v in m.items() if k not in ("minutos_atras", "cuerpo")}, "fecha": fecha,
                       "fragmento": " ".join(m["cuerpo"].split())[:140], "enlace": ""})
    return salida


def _oculto(direccion: str, ocultar: list[str]) -> bool:
    """True si el remitente está en `hide_senders` (una dirección, un dominio o cualquiera de sus subdominios)."""
    d = direccion.lower()
    dominio = d.rsplit("@", 1)[-1]
    return any(d == h or dominio == h or dominio.endswith("." + h) for h in ocultar)


def _leer_cuenta(cuenta: dict, todo: bool) -> list[dict]:
    op = opciones()
    solo = op["solo_importantes"] and not todo
    modulo = gmail if cuenta["tipo"] == "gmail" else outlook
    correos = cached(
        f"correo:{cuenta['id']}:{int(solo)}",
        CACHE_SEGUNDOS,
        lambda: modulo.fetch(cuenta, solo, op["excluir"], op["maximo"], op["criterio"], tuple(op["ocultar"])),
    )
    return [c for c in correos if not _oculto(c.get("remitente_email", ""), op["ocultar"])]


def _estado(cuenta: dict, correos: list[dict] | None, error: str | None) -> dict:
    return {
        "id": cuenta["id"],
        "nombre": cuenta["nombre"],
        "tipo": cuenta["tipo"],
        "ok": error is None,
        "error": error,
        "sin_leer": sum(1 for c in (correos or []) if c["no_leido"]),
        # Se trae un máximo por cuenta: si se llegó a él, puede haber más y el contador debe mostrar "30+"
        "truncado": len(correos or []) >= opciones()["maximo"],
    }


@router.get("/correos")
def correos(todo: bool = False):
    """Correos de la bandeja de entrada de todas las cuentas, del más reciente al más antiguo.

    Por defecto solo los importantes (sin leer o destacados). Una cuenta que falla no tapa a las demás:
    su problema viaja en `cuentas[].error`.
    """
    lista = cuentas()
    if not lista:
        raise HTTPException(status_code=404, detail="No hay cuentas en modules/correo/config.yaml.")

    if not _en_vivo():
        todos = _muestra()
        if not todo:
            todos = [c for c in todos if c["no_leido"] or c["destacado"]]
        return {
            "correos": sorted(todos, key=lambda c: c["fecha"], reverse=True),
            "cuentas": [_estado(c, [m for m in todos if m["cuenta"] == c["id"]], None) for c in lista],
            "demo": True,
        }

    def una(cuenta: dict):
        try:
            return cuenta, _leer_cuenta(cuenta, todo), None
        except CorreoError as e:  # incluye CorreoAuthError: el mensaje ya dice cómo seguir
            return cuenta, None, str(e)
        except Exception as e:
            log.exception("Correo: fallo leyendo %s", cuenta["id"])
            return cuenta, None, f"No se pudo leer {cuenta['nombre']} ({type(e).__name__})."

    with ThreadPoolExecutor(max_workers=len(lista)) as pool:
        resultados = list(pool.map(una, lista))

    salida: list[dict] = []
    estados = []
    for cuenta, mensajes, error in resultados:
        estados.append(_estado(cuenta, mensajes, error))
        for m in mensajes or []:
            salida.append({**m, "cuenta_nombre": cuenta["nombre"]})
    salida.sort(key=lambda c: c["fecha"], reverse=True)
    return {"correos": salida, "cuentas": estados, "demo": False}


@router.get("/mensaje")
def mensaje(cuenta: str = Query(max_length=30), id: str = Query(max_length=300)):
    """Cuerpo de un correo en texto plano. No se guarda en caché: se pide cada vez que se abre."""
    if not _ID_MENSAJE.match(id):
        raise HTTPException(status_code=422, detail="Identificador de correo no válido.")
    cta = buscar(cuenta)
    if not cta:
        raise HTTPException(status_code=404, detail="Esa cuenta no existe.")

    if not _en_vivo():
        ruta = MODULE_DIR / "data" / "sample" / "correos.json"
        for m in json.loads(ruta.read_text(encoding="utf-8")):
            if m["id"] == id and m["cuenta"] == cuenta:
                return {"cuerpo": m["cuerpo"]}
        raise HTTPException(status_code=404, detail="Ese correo ya no está.")

    try:
        return (gmail if cta["tipo"] == "gmail" else outlook).body(cta, id)
    except CorreoAuthError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except CorreoError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        log.exception("Correo: fallo abriendo un mensaje de %s", cuenta)
        raise HTTPException(status_code=502, detail=f"No se pudo abrir el correo ({type(e).__name__}).")
