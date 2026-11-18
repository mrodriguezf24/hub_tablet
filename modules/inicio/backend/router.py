from fastapi import APIRouter

from backend.app.core.config import load_module_config
from backend.app.core.data import load_json

router = APIRouter()


@router.get("/config")
def config():
    return load_module_config("inicio")


@router.get("/resumen")
def resumen():
    return load_json("inicio", "resumen.json")
