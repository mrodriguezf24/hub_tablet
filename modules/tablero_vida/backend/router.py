from datetime import date, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.app.core.cache import cached, invalidar
from backend.app.core.config import module_env
from backend.app.core.data import load_json

router = APIRouter()
MODULE = "tablero_vida"
CACHE_SEGUNDOS = 30  # un evento nuevo tarda como mucho ~30 s en llegar a la pantalla
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]

# Modo ejemplo: lo que se crea, edita o borra desde el hub vive en memoria (se pierde al reiniciar el backend)
_demo: dict = {
    "tareas": [],          # tareas creadas
    "quitadas": set(),     # tareas hechas o eliminadas (ids)
    "tareas_editadas": {},  # id -> campos cambiados
    "eventos": [],         # eventos creados
    "ev_borrados": set(),
    "ev_editados": {},     # id -> campos cambiados
}

HORA = r"^([01]\d|2[0-3]):[0-5]\d$"
FECHA = r"^\d{4}-\d{2}-\d{2}$"


class NuevaTarea(BaseModel):
    titulo: str = Field(min_length=1, max_length=200)
    fecha: str | None = Field(default=None, pattern=FECHA)


class TareaRef(BaseModel):
    id: str = Field(min_length=1, max_length=200)
    lista_id: str = Field(min_length=1, max_length=200)


class EditarTarea(TareaRef):
    titulo: str = Field(min_length=1, max_length=200)
    fecha: str | None = Field(default=None, pattern=FECHA)  # None = sin fecha


class NuevoEvento(BaseModel):
    titulo: str = Field(min_length=1, max_length=200)
    fecha: str = Field(pattern=FECHA)
    hora_inicio: str | None = Field(default=None, pattern=HORA)
    hora_fin: str | None = Field(default=None, pattern=HORA)
    todo_el_dia: bool = False


class EventoRef(BaseModel):
    id: str = Field(min_length=1, max_length=300)
    calendario_id: str = Field(min_length=1, max_length=300)


class EditarEvento(EventoRef):
    titulo: str = Field(min_length=1, max_length=200)
    # Sin fecha = solo cambia el título (eventos de varios días o repetidos)
    fecha: str | None = Field(default=None, pattern=FECHA)
    hora_inicio: str | None = Field(default=None, pattern=HORA)
    hora_fin: str | None = Field(default=None, pattern=HORA)
    todo_el_dia: bool = False


def _validar_horas(todo_el_dia: bool, inicio: str | None, fin: str | None) -> None:
    if todo_el_dia:
        return
    if not inicio or not fin:
        raise HTTPException(status_code=422, detail="Indica la hora de inicio y la de fin, o marca 'Todo el día'.")
    if fin <= inicio:
        raise HTTPException(status_code=422, detail="La hora de fin debe ser posterior a la de inicio.")


def _en_google(que: str, hacer, *args):
    """Ejecuta una escritura en Google con errores legibles para la pantalla."""
    from googleapiclient.errors import HttpError

    from .google_auth import GoogleAuthError

    try:
        return hacer(*args)
    except GoogleAuthError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except HttpError as e:
        estado = getattr(e.resp, "status", None)
        if estado == 403:
            raise HTTPException(
                status_code=403,
                detail=f"Google no te deja modificar esto en {que}: puede ser un calendario compartido de solo lectura.",
            )
        if estado in (404, 410):
            raise HTTPException(
                status_code=404,
                detail=f"Ya no existe en {que} (¿lo borraste desde otro dispositivo?). La pantalla se actualizará.",
            )
        raise HTTPException(status_code=502, detail=f"No se pudo guardar en {que} (HTTP {estado})")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"No se pudo guardar en {que} ({type(e).__name__})")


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


def _es_google_calendar() -> bool:
    return module_env(MODULE).get("CALENDAR_SOURCE", "sample") == "google"


def _es_google_tasks() -> bool:
    return module_env(MODULE).get("TASKS_SOURCE", "sample") == "google_tasks"


# ---------------------------------------------------------------- eventos

@router.get("/eventos")
def eventos():
    """Eventos de tu Google Calendar (CALENDAR_SOURCE=google) o de ejemplo."""
    if _es_google_calendar():
        return _desde_google("tablero_vida:eventos", "calendar_google:fetch_events", "Google Calendar")

    # Ejemplo: day_offset 0 = hoy, así los datos nunca caducan
    hoy = date.today()
    salida = []
    for i, e in enumerate(load_json(MODULE, "eventos.json")):
        dia = (hoy + timedelta(days=e["day_offset"])).isoformat()
        salida.append(
            {
                "titulo": e["titulo"],
                "inicio": f"{dia}T{e['inicio']}",
                "fin": f"{dia}T{e['fin']}",
                "calendario": e["calendario"],
                "todo_el_dia": False,
                "id": f"demo-e{i}",
                "calendario_id": "demo",
            }
        )
    salida.extend(_demo["eventos"])
    resultado = [{**e, **_demo["ev_editados"].get(e["id"], {})} for e in salida if e["id"] not in _demo["ev_borrados"]]
    return sorted(resultado, key=lambda x: x["inicio"])


@router.post("/eventos", status_code=201)
def crear_evento(e: NuevoEvento):
    """Crea un evento en Google Calendar (CALENDAR_SOURCE=google, con permiso de escritura) o en memoria (ejemplo)."""
    _validar_horas(e.todo_el_dia, e.hora_inicio, e.hora_fin)

    if _es_google_calendar():
        from .calendar_google import create_event

        _en_google("Google Calendar", create_event, e.titulo, e.fecha, e.hora_inicio, e.hora_fin, e.todo_el_dia)
        invalidar("tablero_vida:eventos")
        return {"ok": True}

    _demo["eventos"].append(
        {
            "titulo": e.titulo.strip(),
            "inicio": f"{e.fecha}T{(e.hora_inicio or '00:00')}:00",
            "fin": f"{e.fecha}T{(e.hora_fin or '00:00')}:00",
            "calendario": "Demo",
            "todo_el_dia": e.todo_el_dia,
            "id": f"demo-en{len(_demo['eventos'])}",
            "calendario_id": "demo",
        }
    )
    return {"ok": True}


@router.post("/eventos/editar")
def editar_evento(e: EditarEvento):
    """Cambia el título (y, si se indica la fecha, el día y la hora) de un evento."""
    if e.fecha:
        _validar_horas(e.todo_el_dia, e.hora_inicio, e.hora_fin)

    if _es_google_calendar():
        from .calendar_google import update_event

        _en_google(
            "Google Calendar", update_event, e.calendario_id, e.id, e.titulo, e.fecha, e.hora_inicio, e.hora_fin, e.todo_el_dia
        )
        invalidar("tablero_vida:eventos")
        return {"ok": True}

    cambios: dict = {"titulo": e.titulo.strip()}
    if e.fecha:
        cambios.update(
            inicio=f"{e.fecha}T{(e.hora_inicio or '00:00')}:00",
            fin=f"{e.fecha}T{(e.hora_fin or '00:00')}:00",
            todo_el_dia=e.todo_el_dia,
        )
    _demo["ev_editados"].setdefault(e.id, {}).update(cambios)
    return {"ok": True}


@router.post("/eventos/eliminar")
def eliminar_evento(e: EventoRef):
    """Elimina un evento de Google Calendar o de la memoria (ejemplo)."""
    if _es_google_calendar():
        from .calendar_google import delete_event

        _en_google("Google Calendar", delete_event, e.calendario_id, e.id)
        invalidar("tablero_vida:eventos")
        return {"ok": True}

    _demo["ev_borrados"].add(e.id)
    return {"ok": True}


# ----------------------------------------------------------------- tareas

@router.get("/tareas")
def tareas():
    """tarea, dia, prioridad, estado. TASKS_SOURCE=google_tasks usa tus tareas de Google."""
    if _es_google_tasks():
        return _desde_google("tablero_vida:tareas", "tasks_google:fetch_tasks", "Google Tasks")
    base = [{**t, "id": f"demo-{i}", "lista_id": "demo"} for i, t in enumerate(load_json(MODULE, "tareas.json"))]
    return [
        {**t, **_demo["tareas_editadas"].get(t["id"], {})}
        for t in base + _demo["tareas"]
        if t["id"] not in _demo["quitadas"]
    ]


@router.post("/tareas", status_code=201)
def crear_tarea(t: NuevaTarea):
    """Crea una tarea en Google Tasks (TASKS_SOURCE=google_tasks, con permiso de escritura) o en memoria (ejemplo)."""
    if _es_google_tasks():
        from .tasks_google import create_task

        _en_google("Google Tasks", create_task, t.titulo, t.fecha)
        invalidar("tablero_vida:tareas")
        return {"ok": True}

    _demo["tareas"].append(
        {
            "tarea": t.titulo.strip(),
            "fecha": t.fecha,
            "dia": DIAS[date.fromisoformat(t.fecha).weekday()] if t.fecha else None,
            "prioridad": "media",
            "estado": "pendiente",
            "id": f"demo-n{len(_demo['tareas'])}",
            "lista_id": "demo",
        }
    )
    return {"ok": True}


@router.post("/tareas/completar")
def completar_tarea(t: TareaRef):
    """Marca una tarea como hecha en Google Tasks o en memoria (ejemplo)."""
    if _es_google_tasks():
        from .tasks_google import complete_task

        _en_google("Google Tasks", complete_task, t.lista_id, t.id)
        invalidar("tablero_vida:tareas")
        return {"ok": True}

    _demo["quitadas"].add(t.id)
    return {"ok": True}


@router.post("/tareas/editar")
def editar_tarea(t: EditarTarea):
    """Cambia el título y la fecha de una tarea (fecha vacía = sin fecha)."""
    if _es_google_tasks():
        from .tasks_google import update_task

        _en_google("Google Tasks", update_task, t.lista_id, t.id, t.titulo, t.fecha)
        invalidar("tablero_vida:tareas")
        return {"ok": True}

    _demo["tareas_editadas"].setdefault(t.id, {}).update(
        tarea=t.titulo.strip(),
        fecha=t.fecha,
        dia=DIAS[date.fromisoformat(t.fecha).weekday()] if t.fecha else None,
    )
    return {"ok": True}


@router.post("/tareas/eliminar")
def eliminar_tarea(t: TareaRef):
    """Elimina una tarea de Google Tasks o de la memoria (ejemplo)."""
    if _es_google_tasks():
        from .tasks_google import delete_task

        _en_google("Google Tasks", delete_task, t.lista_id, t.id)
        invalidar("tablero_vida:tareas")
        return {"ok": True}

    _demo["quitadas"].add(t.id)
    return {"ok": True}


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
