"""Clima desde Open-Meteo (gratis, sin cuenta ni clave)."""
import json
from datetime import date
from urllib.parse import urlencode
from urllib.request import urlopen

from backend.app.core.config import module_env, settings

URL = "https://api.open-meteo.com/v1/forecast"
DIAS_CORTOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]

# Códigos WMO de Open-Meteo -> (descripción, icono)
CODIGOS = {
    0: ("Despejado", "☀️"), 1: ("Casi despejado", "🌤️"), 2: ("Parcialmente nublado", "⛅"),
    3: ("Nublado", "☁️"), 45: ("Niebla", "🌫️"), 48: ("Niebla", "🌫️"),
    51: ("Llovizna", "🌦️"), 53: ("Llovizna", "🌦️"), 55: ("Llovizna fuerte", "🌦️"),
    56: ("Llovizna helada", "🌧️"), 57: ("Llovizna helada", "🌧️"),
    61: ("Lluvia débil", "🌧️"), 63: ("Lluvia", "🌧️"), 65: ("Lluvia fuerte", "🌧️"),
    66: ("Lluvia helada", "🌧️"), 67: ("Lluvia helada", "🌧️"),
    71: ("Nieve débil", "🌨️"), 73: ("Nieve", "🌨️"), 75: ("Nieve fuerte", "❄️"), 77: ("Granizo fino", "🌨️"),
    80: ("Chubascos", "🌦️"), 81: ("Chubascos", "🌧️"), 82: ("Chubascos fuertes", "⛈️"),
    85: ("Chubascos de nieve", "🌨️"), 86: ("Chubascos de nieve", "🌨️"),
    95: ("Tormenta", "⛈️"), 96: ("Tormenta con granizo", "⛈️"), 99: ("Tormenta con granizo", "⛈️"),
}


def describir(codigo: int) -> tuple[str, str]:
    return CODIGOS.get(codigo, ("—", "🌡️"))


def fetch_weather() -> dict:
    env = module_env("inicio")
    params = {
        "latitude": env.get("INICIO_WEATHER_LAT", "41.3874"),
        "longitude": env.get("INICIO_WEATHER_LON", "2.1686"),
        "current": "temperature_2m,weather_code",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        "timezone": settings.timezone,
        "forecast_days": 4,
    }
    with urlopen(f"{URL}?{urlencode(params)}", timeout=10) as r:
        d = json.load(r)

    desc, icono = describir(d["current"]["weather_code"])
    dias = []
    diario = d["daily"]
    for i, fecha in enumerate(diario["time"]):
        d_desc, d_icono = describir(diario["weather_code"][i])
        dias.append(
            {
                "fecha": fecha,
                "dia": "Hoy" if i == 0 else DIAS_CORTOS[date.fromisoformat(fecha).weekday()].capitalize(),
                "max": round(diario["temperature_2m_max"][i]),
                "min": round(diario["temperature_2m_min"][i]),
                "lluvia": diario["precipitation_probability_max"][i],
                "descripcion": d_desc,
                "icono": d_icono,
            }
        )
    return {
        "ciudad": env.get("INICIO_WEATHER_CITY", ""),
        "actual": {"temperatura": round(d["current"]["temperature_2m"]), "descripcion": desc, "icono": icono},
        "dias": dias,
    }
