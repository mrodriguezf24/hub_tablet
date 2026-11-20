"""Guardado de las rutinas en data/rutinas.json (fuera de Git: data/ está en .gitignore).

Un solo archivo pequeño. Se escribe de forma atómica (archivo temporal + reemplazo) y con un candado:
un corte de luz o dos toques casi a la vez no pueden dejarlo a medias.
"""
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException

MODULE_DIR = Path(__file__).resolve().parents[1]
ARCHIVO = MODULE_DIR / "data" / "rutinas.json"
MAX_RUTINAS = 100
MAX_HISTORIAL = 60  # veces hechas que se recuerdan por rutina (de sobra para calcular el ritmo real)
_candado = threading.RLock()


def _danado(motivo: str) -> HTTPException:
    # Nunca se sobrescribe un archivo que no se entiende: se avisa y se deja intacto para poder revisarlo
    return HTTPException(
        status_code=500,
        detail=f"El archivo de rutinas no se puede leer ({motivo}). No lo he tocado: revisa {ARCHIVO}.",
    )


def leer() -> list[dict]:
    if not ARCHIVO.exists():
        return []
    try:
        datos = json.loads(ARCHIVO.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise _danado(type(e).__name__) from e
    lista = datos.get("rutinas") if isinstance(datos, dict) else None
    if not isinstance(lista, list):
        raise _danado("formato inesperado")
    return lista


def guardar(lista: list[dict]) -> None:
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO.with_suffix(".json.tmp")
    temporal.write_text(json.dumps({"version": 1, "rutinas": lista}, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temporal, ARCHIVO)


@contextmanager
def transaccion():
    """Lee, deja modificar la lista y guarda al salir. Si algo falla dentro, no se guarda nada."""
    with _candado:
        lista = leer()
        yield lista
        guardar(lista)
