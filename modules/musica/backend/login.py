"""Inicio de sesión de Spotify (se hace UNA vez, en el PC).

    python -m modules.musica.backend.login            # abre el navegador y guarda la sesión
    python -m modules.musica.backend.login --estado   # comprueba si hay sesión

Concede el permiso en el navegador. La sesión queda en modules/musica/data/token.json (fuera de Git).
"""
import sys

from . import spotify


def main(argv: list[str]) -> int:
    if argv and argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    if argv and argv[0] == "--estado":
        print("Con sesión." if spotify.RUTA_TOKEN.exists() else "Sin iniciar sesión.")
        return 0
    try:
        spotify.login()
    except spotify.MusicaError as e:
        print(f"No se pudo iniciar sesión: {e}")
        return 1
    print(f"Listo: sesión de Spotify guardada en {spotify.RUTA_TOKEN}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
