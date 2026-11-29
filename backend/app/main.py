from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .core.config import ROOT, settings
from .core.modules import register_modules

app = FastAPI(title="Hub personal", version="0.1.0")
loaded_modules = register_modules(app)


@app.get("/api/health")
def health():
    return {"estado": "ok", "modo": settings.mode, "modulos": loaded_modules}


# Debe ir al final: "/" captura todo lo que no sea /api/...
class _Estaticos(StaticFiles):
    """Sirve el frontend compilado. Sin Cache-Control, los navegadores guardan index.html por heurística y no ven una versión
    nueva hasta pasadas horas o días: aquí se les pide revisar siempre (si no cambió, responde 304 y no se descarga nada).
    Los archivos de assets/ llevan un hash en el nombre, así que esos sí pueden guardarse mucho tiempo."""

    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        if r.status_code in (200, 304):
            r.headers["Cache-Control"] = "public, max-age=31536000, immutable" if path.replace("\\", "/").lstrip("/").startswith("assets/") else "no-cache"
        return r


_dist = ROOT / "frontend" / "dist"
if _dist.exists():
    app.mount("/", _Estaticos(directory=_dist, html=True), name="frontend")
