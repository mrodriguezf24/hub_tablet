from fastapi import FastAPI

from .core.config import settings
from .core.modules import register_modules

app = FastAPI(title="Hub personal", version="0.1.0")
loaded_modules = register_modules(app)


@app.get("/api/health")
def health():
    return {"estado": "ok", "modo": settings.mode, "modulos": loaded_modules}
