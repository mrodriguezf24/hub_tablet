"""Inicio de sesión único. Se ejecuta desde la raíz del repo:

    python -m modules.tablero_vida.backend.google_login
"""
from .google_auth import login

if __name__ == "__main__":
    ruta = login()
    print(f"Listo: sesión guardada en {ruta}")
