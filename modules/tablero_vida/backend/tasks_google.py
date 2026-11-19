"""Tareas reales de Google Tasks (las que creas desde Google Calendar o la app Tasks).

Las tareas NO aparecen en la API de eventos: tienen su propia API. Se devuelven con la
misma forma que las de ejemplo (tarea, dia, prioridad, estado) más 'fecha' (AAAA-MM-DD).
"""
from datetime import date

from googleapiclient.discovery import build

from .google_auth import get_credentials

DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def fetch_tasks() -> list[dict]:
    servicio = build("tasks", "v1", credentials=get_credentials(), cache_discovery=False)
    salida: list[dict] = []
    for lista in servicio.tasklists().list(maxResults=100).execute().get("items", []):
        resp = (
            servicio.tasks()
            .list(tasklist=lista["id"], showCompleted=False, showHidden=False, maxResults=100)
            .execute()
        )
        for t in resp.get("items", []):
            titulo = (t.get("title") or "").strip()
            if not titulo:
                continue
            # 'due' es una fecha sin hora ("2026-11-19T00:00:00.000Z"): se usa tal cual, sin convertir zona
            fecha = t["due"][:10] if t.get("due") else None
            salida.append(
                {
                    "tarea": titulo,
                    "fecha": fecha,
                    "dia": DIAS[date.fromisoformat(fecha).weekday()] if fecha else None,
                    "prioridad": "media",  # Google Tasks no tiene prioridad
                    "estado": "pendiente",
                    "lista": lista.get("title", ""),
                    # Para poder completarla desde el hub
                    "id": t["id"],
                    "lista_id": lista["id"],
                }
            )
    return sorted(salida, key=lambda x: (x["fecha"] is None, x["fecha"] or "", x["tarea"]))


# --- Escritura (requiere el permiso de `login --escritura`) ---

def _servicio_escritura():
    return build("tasks", "v1", credentials=get_credentials(escritura=True), cache_discovery=False)


def create_task(titulo: str, fecha: str | None = None, lista_id: str = "@default") -> dict:
    """Crea una tarea en Google Tasks (lista predeterminada). `fecha` = AAAA-MM-DD o None."""
    cuerpo: dict = {"title": titulo.strip()}
    if fecha:
        cuerpo["due"] = f"{fecha}T00:00:00.000Z"  # Tasks guarda solo la fecha; la hora se ignora
    t = _servicio_escritura().tasks().insert(tasklist=lista_id, body=cuerpo).execute()
    return {"id": t["id"], "lista_id": lista_id}


def complete_task(lista_id: str, tarea_id: str) -> None:
    """Marca una tarea como hecha."""
    _servicio_escritura().tasks().patch(
        tasklist=lista_id, task=tarea_id, body={"status": "completed"}
    ).execute()


def update_task(lista_id: str, tarea_id: str, titulo: str, fecha: str | None) -> None:
    """Cambia el título y la fecha de una tarea. `fecha` None = quitar la fecha."""
    cuerpo = {"title": titulo.strip(), "due": f"{fecha}T00:00:00.000Z" if fecha else None}
    _servicio_escritura().tasks().patch(tasklist=lista_id, task=tarea_id, body=cuerpo).execute()


def delete_task(lista_id: str, tarea_id: str) -> None:
    """Elimina una tarea."""
    _servicio_escritura().tasks().delete(tasklist=lista_id, task=tarea_id).execute()
