"""Caché en memoria con caducidad (TTL).

La tablet pide los datos cada minuto; el backend responde desde la caché y solo
consulta a Google cuando ha pasado el TTL. Así se cuida la cuota de la API.
"""
import time
from typing import Any, Callable

_store: dict[str, tuple[float, Any]] = {}


def cached(key: str, ttl: int, loader: Callable[[], Any]) -> Any:
    ahora = time.monotonic()
    hit = _store.get(key)
    if hit and ahora - hit[0] < ttl:
        return hit[1]
    valor = loader()
    _store[key] = (ahora, valor)
    return valor


def invalidar(key: str) -> None:
    """Olvida un dato cacheado (p. ej. tras crear una tarea) para que la siguiente lectura sea fresca."""
    _store.pop(key, None)
