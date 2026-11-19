from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from backend.app.core.cache import cached
from backend.app.core.config import module_env
from backend.app.core.data import load_json

router = APIRouter()
MODULE = "tablero_vida"
CACHE_SEGUNDOS = 30  # un evento nuevo tarda como mucho ~30 s en llegar a la pantalla


def _desde_google(clave: str, loader_path: str, nombre: str):
    """Llama al módulo de Google pedido, con caché corta y errores legibles para la pantalla."""
    # Importación tardía: sin las librerías de Google el modo demo sigue funcionando
    from importlib import import_module

    from .google_auth import GoogleAuthError

    loader = getattr(import_module(f"{__package__}.{loader_path.split(':')[0]}"), loader_path.split(":")[1])
    try:
        return cached(clave, CACHE_SEGUNDOS, loader)
    except GoogleAuthError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=502, detail=f"Error al consultar {nombre} ({type(e).__name__})"
        )


@router.get("/eventos")
def eventos():
    """Eventos de tu Google Calendar (CALENDAR_SOURCE=google) o de ejemplo."""
    if module_env(MODULE).get("CALENDAR_SOURCE", "sample") == "google":
        return _desde_google("tablero_vida:eventos", "calendar_google:fetch_events", "Google Calendar")

    # Ejemplo: day_offset 0 = hoy, así los datos nunca caducan
    hoy = date.today()
    salida = []
    for e in load_json(MODULE, "eventos.json"):
        dia = (hoy + timedelta(days=e["day_offset"])).isoformat()
        salida.append(
            {
                "titulo": e["titulo"],
                "inicio": f"{dia}T{e['inicio']}",
                "fin": f"{dia}T{e['fin']}",
                "calendario": e["calendario"],
            }
        )
    return sorted(salida, key=lambda x: x["inicio"])


@router.get("/tareas")
def tareas():
    """tarea, dia, prioridad, estado. TASKS_SOURCE=google_tasks usa tus tareas de Google."""
    if module_env(MODULE).get("TASKS_SOURCE", "sample") == "google_tasks":
        return _desde_google("tablero_vida:tareas", "tasks_google:fetch_tasks", "Google Tasks")
    return load_json(MODULE, "tareas.json")


@router.get("/correos")
def correos():
    """Solo lo importante, agrupado por cuenta. Lista vacía = 'Al día'."""
    cuentas: dict[str, list] = {}
    for c in load_json(MODULE, "correos.json"):
        cuentas.setdefault(c["cuenta"], []).append(c)
    return [
        {"cuenta": nombre, "pendientes": len(items), "ultimos": items[:3]}
        for nombre, items in cuentas.items()
    ]
