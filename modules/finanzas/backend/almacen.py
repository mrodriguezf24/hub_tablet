"""Guardado de las finanzas en data/finanzas.json (fuera de Git: data/ está en .gitignore).

Importes SIEMPRE en centavos enteros (pesos mexicanos): sumar con decimales de coma flotante acumula errores.
Escritura atómica (archivo temporal + reemplazo) y con candado, igual que Rutinas.
"""
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException

from backend.app.core.config import load_module_config

MODULE = "finanzas"
MODULE_DIR = Path(__file__).resolve().parents[1]
ARCHIVO = MODULE_DIR / "data" / "finanzas.json"
MAX_MOVIMIENTOS = 50_000
MAX_CATEGORIAS = 40
MAX_FIJOS = 60
MAX_METAS = 30
MAX_APORTACIONES = 500
_candado = threading.RLock()


def _categorias_iniciales() -> list[dict]:
    cfg = load_module_config(MODULE).get("default_categories") or []
    cats = [{"id": str(c["id"]), "nombre": str(c["nombre"])} for c in cfg if isinstance(c, dict) and c.get("id") and c.get("nombre")]
    if not any(c["id"] == "otros" for c in cats):
        cats.append({"id": "otros", "nombre": "Otros"})
    return cats


def _vacio() -> dict:
    return {"version": 1, "categorias": _categorias_iniciales(), "movimientos": [], "presupuestos": {}, "fijos": [], "metas": []}


def _danado(motivo: str) -> HTTPException:
    # Nunca se sobrescribe un archivo que no se entiende: se avisa y se deja intacto para poder revisarlo
    return HTTPException(status_code=500, detail=f"El archivo de finanzas no se puede leer ({motivo}). No lo he tocado: revisa {ARCHIVO}.")


def leer() -> dict:
    if not ARCHIVO.exists():
        return _vacio()
    try:
        datos = json.loads(ARCHIVO.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise _danado(type(e).__name__) from e
    if not isinstance(datos, dict):
        raise _danado("formato inesperado")
    base = _vacio()
    for clave, defecto in base.items():
        if not isinstance(datos.get(clave), type(defecto)):
            if clave in datos:
                raise _danado(f"«{clave}» tiene un formato inesperado")
            datos[clave] = defecto
    return datos


def guardar(datos: dict) -> None:
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO.with_suffix(".json.tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temporal, ARCHIVO)


@contextmanager
def transaccion():
    """Lee, deja modificar los datos y guarda al salir. Si algo falla dentro, no se guarda nada."""
    with _candado:
        datos = leer()
        yield datos
        guardar(datos)
