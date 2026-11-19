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
                }
            )
    return sorted(salida, key=lambda x: (x["fecha"] is None, x["fecha"] or "", x["tarea"]))
