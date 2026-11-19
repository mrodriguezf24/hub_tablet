"""Eventos reales de Google Calendar, con la misma forma que los de ejemplo."""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from googleapiclient.discovery import build

from backend.app.core.config import module_env, settings

from .google_auth import get_credentials


def _a_hora_local(texto: str, tz: ZoneInfo) -> str:
    """'2026-11-19T09:30:00+01:00' -> '2026-11-19T09:30:00' en la zona del hub."""
    dt = datetime.fromisoformat(texto.replace("Z", "+00:00"))  # "Z" = UTC
    return dt.astimezone(tz).replace(tzinfo=None).isoformat(timespec="seconds")


def fetch_events(dias: int = 7) -> list[dict]:
    tz = ZoneInfo(settings.timezone)
    pedidos = [
        c.strip()
        for c in module_env("tablero_vida").get("CALENDAR_IDS", "all").split(",")
        if c.strip()
    ]
    inicio = datetime.combine(datetime.now(tz).date(), time.min, tzinfo=tz)
    fin = inicio + timedelta(days=dias)

    servicio = build("calendar", "v3", credentials=get_credentials(), cache_discovery=False)
    if "all" in pedidos:
        # Todos los calendarios que ves marcados en Google Calendar (propios y compartidos)
        lista = servicio.calendarList().list().execute().get("items", [])
        ids = [c["id"] for c in lista if c.get("selected")]
    else:
        ids = pedidos
    salida: list[dict] = []
    for cal_id in ids:
        resp = (
            servicio.events()
            .list(
                calendarId=cal_id,
                timeMin=inicio.isoformat(),
                timeMax=fin.isoformat(),
                singleEvents=True,  # expande los eventos repetidos
                orderBy="startTime",
                maxResults=100,
            )
            .execute()
        )
        nombre = resp.get("summary", cal_id)
        for e in resp.get("items", []):
            if e.get("status") == "cancelled":
                continue
            s, f = e["start"], e["end"]
            todo_el_dia = "dateTime" not in s  # los de todo el día solo traen 'date'
            if todo_el_dia:
                ini, fi = f"{s['date']}T00:00:00", f"{f['date']}T00:00:00"
            else:
                ini, fi = _a_hora_local(s["dateTime"], tz), _a_hora_local(f["dateTime"], tz)
            salida.append(
                {
                    "titulo": e.get("summary", "(sin título)"),
                    "inicio": ini,
                    "fin": fi,
                    "calendario": nombre,
                    "todo_el_dia": todo_el_dia,
                }
            )
    return sorted(salida, key=lambda x: x["inicio"])
