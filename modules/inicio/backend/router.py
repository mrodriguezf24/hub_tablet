from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from backend.app.core.cache import cached
from backend.app.core.config import load_module_config, module_env
from backend.app.core.data import load_json

router = APIRouter()


@router.get("/config")
def config():
    return load_module_config("inicio")


@router.get("/resumen")
def resumen():
    return load_json("inicio", "resumen.json")


@router.get("/alarmas")
def alarmas():
    """Alarmas de hoy y mañana: id, titulo, inicio (hora local). Por ahora solo datos de ejemplo."""
    # Ejemplo: day_offset 0 = hoy, así los datos nunca caducan
    hoy = date.today()
    salida = []
    for a in load_json("inicio", "alarmas.json"):
        dia = (hoy + timedelta(days=a["day_offset"])).isoformat()
        salida.append({"id": f"{dia}-{a['id']}", "titulo": a["titulo"], "inicio": f"{dia}T{a['hora']}"})
    return sorted(salida, key=lambda x: x["inicio"])


@router.get("/clima")
def clima():
    """Clima actual y próximos días (WEATHER_SOURCE=open_meteo) o datos de ejemplo."""
    if module_env("inicio").get("WEATHER_SOURCE", "sample") == "open_meteo":
        from .clima import fetch_weather

        try:
            return cached("inicio:clima", 600, fetch_weather)  # el clima cambia despacio: 10 min
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Error al consultar el clima ({type(e).__name__})")
    return load_json("inicio", "clima.json")
