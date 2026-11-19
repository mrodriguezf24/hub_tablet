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
                    # Para poder editarlo o eliminarlo desde el hub
                    "id": e["id"],
                    "calendario_id": cal_id,
                }
            )
    return sorted(salida, key=lambda x: x["inicio"])


def create_event(
    titulo: str,
    fecha: str,
    hora_inicio: str | None = None,
    hora_fin: str | None = None,
    todo_el_dia: bool = False,
) -> dict:
    """Crea un evento (requiere el permiso de `login --escritura`).

    `fecha` = AAAA-MM-DD; `hora_inicio`/`hora_fin` = HH:MM en la zona del hub.
    El calendario es EVENTS_CALENDAR_ID del .env (por defecto, el principal).
    """
    if todo_el_dia:
        siguiente = (datetime.fromisoformat(fecha) + timedelta(days=1)).date().isoformat()
        cuerpo = {"summary": titulo.strip(), "start": {"date": fecha}, "end": {"date": siguiente}}
    else:
        cuerpo = {
            "summary": titulo.strip(),
            "start": {"dateTime": f"{fecha}T{hora_inicio}:00", "timeZone": settings.timezone},
            "end": {"dateTime": f"{fecha}T{hora_fin}:00", "timeZone": settings.timezone},
        }
    calendario = module_env("tablero_vida").get("EVENTS_CALENDAR_ID", "primary") or "primary"
    servicio = build("calendar", "v3", credentials=get_credentials(escritura=True), cache_discovery=False)
    e = servicio.events().insert(calendarId=calendario, body=cuerpo).execute()
    return {"id": e["id"]}


def _servicio_escritura():
    return build("calendar", "v3", credentials=get_credentials(escritura=True), cache_discovery=False)


def update_event(
    calendario_id: str,
    evento_id: str,
    titulo: str,
    fecha: str | None = None,
    hora_inicio: str | None = None,
    hora_fin: str | None = None,
    todo_el_dia: bool = False,
) -> None:
    """Cambia el título de un evento y, si se da `fecha`, también el día y la hora.

    Sin `fecha` solo cambia el título (así no se estropean eventos de varios días).
    En eventos repetidos solo se modifica esa ocurrencia.
    """
    cuerpo: dict = {"summary": titulo.strip()}
    if fecha:
        if todo_el_dia:
            siguiente = (datetime.fromisoformat(fecha) + timedelta(days=1)).date().isoformat()
            # None borra el otro formato (dateTime) para que el evento pase a ser de todo el día
            cuerpo["start"] = {"date": fecha, "dateTime": None, "timeZone": None}
            cuerpo["end"] = {"date": siguiente, "dateTime": None, "timeZone": None}
        else:
            cuerpo["start"] = {"dateTime": f"{fecha}T{hora_inicio}:00", "timeZone": settings.timezone, "date": None}
            cuerpo["end"] = {"dateTime": f"{fecha}T{hora_fin}:00", "timeZone": settings.timezone, "date": None}
    _servicio_escritura().events().patch(calendarId=calendario_id, eventId=evento_id, body=cuerpo).execute()


def delete_event(calendario_id: str, evento_id: str) -> None:
    """Elimina un evento (en eventos repetidos, solo esa ocurrencia)."""
    _servicio_escritura().events().delete(calendarId=calendario_id, eventId=evento_id).execute()
