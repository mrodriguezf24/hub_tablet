"""Guardado de los hábitos en data/habitos.json (fuera de Git: data/ está en .gitignore).

Mismo patrón que Rutinas: un archivo pequeño, escritura atómica y candado. Si el archivo real no existe todavía,
se muestran los hábitos de ejemplo de data/sample/ (modo demo); el primer cambio crea el archivo real con ellos.
"""
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException

MODULE_DIR = Path(__file__).resolve().parents[1]
ARCHIVO = MODULE_DIR / "data" / "habitos.json"
EJEMPLO = MODULE_DIR / "data" / "sample" / "habitos.json"
MAX_HABITOS = 60
_candado = threading.RLock()


def _danado(motivo: str) -> HTTPException:
    # Nunca se sobrescribe un archivo que no se entiende: se avisa y se deja intacto
    return HTTPException(
        status_code=500,
        detail=f"El archivo de hábitos no se puede leer ({motivo}). No lo he tocado: revisa {ARCHIVO}.",
    )


def leer() -> list[dict]:
    origen = ARCHIVO if ARCHIVO.exists() else EJEMPLO
    if not origen.exists():
        return []
    try:
        datos = json.loads(origen.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise _danado(type(e).__name__) from e
    lista = datos.get("habitos") if isinstance(datos, dict) else None
    if not isinstance(lista, list):
        raise _danado("formato inesperado")
    return lista


def guardar(lista: list[dict]) -> None:
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO.with_suffix(".json.tmp")
    temporal.write_text(json.dumps({"version": 1, "habitos": lista}, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temporal, ARCHIVO)


@contextmanager
def transaccion():
    """Lee, deja modificar la lista y guarda al salir. Si algo falla dentro, no se guarda nada."""
    with _candado:
        lista = leer()
        yield lista
        guardar(lista)
