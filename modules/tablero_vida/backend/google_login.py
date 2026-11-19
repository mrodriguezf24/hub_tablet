"""Inicio de sesión único. Se ejecuta desde la raíz del repo:

    python -m modules.tablero_vida.backend.google_login               # solo lectura
    python -m modules.tablero_vida.backend.google_login --escritura   # además, crear tareas y eventos desde el hub
"""
import sys

from .google_auth import login

if __name__ == "__main__":
    escritura = "--escritura" in sys.argv[1:]
    ruta = login(escritura=escritura)
    modo = "lectura y escritura de tareas y eventos" if escritura else "solo lectura"
    print(f"Listo ({modo}): sesión guardada en {ruta}")
