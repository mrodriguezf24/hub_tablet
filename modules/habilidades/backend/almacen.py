"""Guardado de tu árbol en data/arbol.json (fuera de Git: data/ está en .gitignore).

Mientras no exista ese archivo se muestra el árbol de ejemplo (data/sample/arbol.json); el primer cambio
lo guarda como tuyo. Escritura atómica y con candado; si el archivo no se entiende se avisa y se deja
intacto: nunca se sobrescribe lo que no se puede leer.
"""
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException

MODULE_DIR = Path(__file__).resolve().parents[1]
ARCHIVO = MODULE_DIR / "data" / "arbol.json"
SEMILLA = MODULE_DIR / "data" / "sample" / "arbol.json"
MAX_NODOS = 300
_candado = threading.RLock()


def _danado(motivo: str) -> HTTPException:
    return HTTPException(status_code=500, detail=f"El archivo del árbol no se puede leer ({motivo}). No lo he tocado: revisa {ARCHIVO}.")


def _cargar(ruta: Path) -> list[dict]:
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise _danado(type(e).__name__) from e
    lista = datos.get("nodos") if isinstance(datos, dict) else None
    if not isinstance(lista, list):
        raise _danado("formato inesperado")
    return lista


def leer() -> tuple[list[dict], bool]:
    """(nodos, es_ejemplo)."""
    if ARCHIVO.exists():
        return _cargar(ARCHIVO), False
    return (_cargar(SEMILLA) if SEMILLA.exists() else []), True


def guardar(lista: list[dict]) -> None:
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO.with_suffix(".json.tmp")
    temporal.write_text(json.dumps({"version": 1, "nodos": lista}, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temporal, ARCHIVO)


@contextmanager
def transaccion():
    """Lee, deja modificar la lista y guarda al salir. Si algo falla dentro, no se guarda nada."""
    with _candado:
        lista, _ = leer()
        yield lista
        guardar(lista)
