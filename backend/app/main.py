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
_dist = ROOT / "frontend" / "dist"
if _dist.exists():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")
