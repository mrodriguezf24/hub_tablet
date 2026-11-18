from datetime import date, timedelta

from fastapi import APIRouter

from backend.app.core.data import load_json

router = APIRouter()
MODULE = "tablero_vida"


@router.get("/eventos")
def eventos():
    """Eventos de ejemplo; day_offset 0 = hoy, así los datos nunca caducan."""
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
    """Mismas columnas que la hoja de Sheets: tarea, dia, prioridad, estado."""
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
