"""Inicio de sesión de una cuenta de correo (se hace UNA vez, en el PC).

    python -m modules.correo.backend.login --lista     # qué cuentas hay y cuáles tienen sesión
    python -m modules.correo.backend.login personal    # abre el navegador para esa cuenta

Se abre el navegador del PC; elige la cuenta que corresponde y concede el permiso de LECTURA.
El token queda en modules/correo/data/cuentas/<id>.json (fuera de Git).
"""
import sys

from . import gmail, outlook
from .cuentas import CorreoError, buscar, cuentas, ruta_token


def main(argv: list[str]) -> int:
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    if argv[0] == "--lista":
        for c in cuentas():
            estado = "con sesión" if ruta_token(c["id"]).exists() else "sin iniciar sesión"
            print(f"  {c['id']:<12} {c['tipo']:<8} {c['nombre']:<14} {estado}")
        return 0
    cuenta = buscar(argv[0])
    if not cuenta:
        print(f"No hay ninguna cuenta '{argv[0]}' en modules/correo/config.yaml. Cuentas: " + ", ".join(c["id"] for c in cuentas()))
        return 1
    try:
        ruta = (gmail if cuenta["tipo"] == "gmail" else outlook).login(cuenta)
    except CorreoError as e:
        print(f"No se pudo iniciar sesión: {e}")
        return 1
    print(f"Listo: sesión de {cuenta['nombre']} guardada en {ruta}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
