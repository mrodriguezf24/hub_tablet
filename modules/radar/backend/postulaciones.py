"""Control de las ofertas a las que aplicas: crear, editar, cambiar de estado y borrar."""
import uuid
from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from . import almacen
from .fuentes import enlace_seguro

router = APIRouter()
FECHA = r"^\d{4}-\d{2}-\d{2}$"
Estado = Literal["guardada", "enviada", "contacto", "entrevista", "oferta", "rechazada"]


def _limpia(v: str) -> str:
    return " ".join(v.split())


class _Datos(BaseModel):
    puesto: str = Field(min_length=1, max_length=100)
    empresa: str = Field(default="", max_length=80)
    portal: str = Field(default="", max_length=40)
    enlace: str = Field(default="", max_length=500)
    fecha: str = Field(pattern=FECHA)  # el día en que aplicaste (o en que guardaste la vacante)
    estado: Estado = "enviada"
    nota: str = Field(default="", max_length=500)

    @field_validator("puesto", "empresa", "portal")
    @classmethod
    def sin_espacios(cls, v: str, info) -> str:
        v = _limpia(v)
        if info.field_name == "puesto" and not v:
            raise ValueError("Pon el nombre del puesto.")
        return v

    @field_validator("enlace")
    @classmethod
    def solo_http(cls, v: str) -> str:
        v = v.strip()
        if v and not enlace_seguro(v):
            raise ValueError("El enlace debe empezar por http:// o https://.")
        return v

    @field_validator("nota")
    @classmethod
    def nota_limpia(cls, v: str) -> str:
        return v.strip()

    @field_validator("fecha")
    @classmethod
    def fecha_real(cls, v: str) -> str:
        try:
            d = date.fromisoformat(v)
        except ValueError:
            raise ValueError("Esa fecha no existe.")
        if d > datetime.now().astimezone().date():
            raise ValueError("La fecha de aplicación no puede ser en el futuro.")
        return v


class Editar(_Datos):
    id: str = Field(min_length=1, max_length=40)


class Ref(BaseModel):
    id: str = Field(min_length=1, max_length=40)


def _ahora() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _buscar(lista: list[dict], pid: str) -> dict:
    for p in lista:
        if p["id"] == pid:
            return p
    raise HTTPException(
        status_code=404,
        detail="Esa postulación ya no existe (¿la borraste desde otro dispositivo?). La pantalla se actualizará.",
    )


@router.get("/postulaciones")
def listar():
    return {"postulaciones": almacen.leer()}


@router.post("/postulaciones", status_code=201)
def crear(d: _Datos):
    with almacen.transaccion() as lista:
        if len(lista) >= almacen.MAX_POSTULACIONES:
            raise HTTPException(
                status_code=422,
                detail=f"Ya tienes {almacen.MAX_POSTULACIONES} postulaciones: borra alguna antes de añadir más.",
            )
        ahora = _ahora()
        lista.append({"id": uuid.uuid4().hex[:8], **d.model_dump(), "creada": ahora, "cambio": ahora})
        return {"postulaciones": lista}


@router.post("/postulaciones/editar")
def editar(e: Editar):
    with almacen.transaccion() as lista:
        p = _buscar(lista, e.id)
        nuevo = e.model_dump(exclude={"id"})
        if nuevo["estado"] != p["estado"]:
            p["cambio"] = _ahora()  # "desde cuándo está en este estado"
        p.update(nuevo)
        return {"postulaciones": lista}


@router.post("/postulaciones/borrar")
def borrar(r: Ref):
    with almacen.transaccion() as lista:
        _buscar(lista, r.id)
        lista[:] = [p for p in lista if p["id"] != r.id]
        return {"postulaciones": lista}
