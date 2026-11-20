"""Árbol de habilidades: nodos con prerrequisitos y recursos (cursos, libros, prácticas)."""
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator, model_validator

from backend.app.core.config import load_module_config

from . import almacen

router = APIRouter()
MODULE = "habilidades"
TIPOS = Literal["curso", "libro", "practica", "proyecto"]
ESTADOS = Literal["planeado", "curso", "hecho"]


def _ramas() -> list[dict]:
    return [
        {"id": str(r["id"]), "label": str(r.get("label", r["id"])), "jp": str(r.get("jp", "")), "forma": str(r.get("forma", "hexagono"))}
        for r in load_module_config(MODULE).get("ramas") or []
        if r.get("id")
    ]


class Recurso(BaseModel):
    tipo: TIPOS = "curso"
    titulo: str = Field(min_length=1, max_length=100)
    enlace: str = Field(default="", max_length=500)
    estado: ESTADOS = "planeado"
    hecho: int = Field(default=0, ge=0, le=100000)  # lecciones, páginas o pasos hechos
    total: int = Field(default=0, ge=0, le=100000)  # 0 = sin medir

    @field_validator("titulo")
    @classmethod
    def titulo_limpio(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon un nombre al recurso.")
        return v

    @field_validator("enlace")
    @classmethod
    def solo_http(cls, v: str) -> str:
        v = v.strip()
        if v and not v.lower().startswith(("http://", "https://")):
            raise ValueError("El enlace debe empezar por http:// o https://.")
        return v

    @model_validator(mode="after")
    def coherente(self):
        if self.total and self.hecho > self.total:
            raise ValueError("Lo hecho no puede superar el total.")
        return self


class _Datos(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    rama: str = Field(min_length=1, max_length=40)
    requiere: list[str] = Field(default_factory=list, max_length=12)
    recursos: list[Recurso] = Field(default_factory=list, max_length=12)
    nota: str = Field(default="", max_length=500)
    dominada: bool = False

    @field_validator("nombre")
    @classmethod
    def nombre_limpio(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon el nombre de la habilidad.")
        return v

    @field_validator("nota")
    @classmethod
    def nota_limpia(cls, v: str) -> str:
        return v.strip()


class Editar(_Datos):
    id: str = Field(min_length=1, max_length=40)


class Ref(BaseModel):
    id: str = Field(min_length=1, max_length=40)


def _buscar(lista: list[dict], nid: str) -> dict:
    for n in lista:
        if n["id"] == nid:
            return n
    raise HTTPException(status_code=404, detail="Esa habilidad ya no existe (¿la borraste desde otro dispositivo?). La pantalla se actualizará.")


def _validar(lista: list[dict], nodo: dict) -> None:
    """La rama existe, los prerrequisitos existen y no forman un ciclo."""
    if nodo["rama"] not in {r["id"] for r in _ramas()}:
        raise HTTPException(status_code=422, detail="Esa rama no existe. Elige una de la lista.")
    ids = {n["id"] for n in lista}
    pide = nodo["requiere"]
    if nodo["id"] in pide or len(set(pide)) != len(pide) or any(r not in ids for r in pide):
        raise HTTPException(status_code=422, detail="Los prerrequisitos no son válidos. Elige habilidades que existan, sin repetir.")
    previos = {n["id"]: n["requiere"] for n in lista if n["id"] != nodo["id"]}
    pendientes, vistos = list(pide), set()
    while pendientes:  # si desde sus prerrequisitos se vuelve a la propia habilidad, hay un ciclo
        actual = pendientes.pop()
        if actual == nodo["id"]:
            raise HTTPException(status_code=422, detail="Eso crearía un círculo: una habilidad no puede depender de otra que depende de ella.")
        if actual not in vistos:
            vistos.add(actual)
            pendientes += previos.get(actual, [])


def _salida(lista: list[dict]) -> dict:
    return {"ramas": _ramas(), "nodos": lista, "ejemplo": False}


@router.get("/arbol")
def arbol():
    lista, ejemplo = almacen.leer()
    return {**_salida(lista), "ejemplo": ejemplo}


@router.post("/nodos", status_code=201)
def crear(d: _Datos):
    with almacen.transaccion() as lista:
        if len(lista) >= almacen.MAX_NODOS:
            raise HTTPException(status_code=422, detail=f"Ya tienes {almacen.MAX_NODOS} habilidades: borra alguna antes de añadir más.")
        nodo = {"id": uuid.uuid4().hex[:8], **d.model_dump()}
        _validar(lista, nodo)
        lista.append(nodo)
        return _salida(lista)


@router.post("/nodos/editar")
def editar(e: Editar):
    with almacen.transaccion() as lista:
        actual = _buscar(lista, e.id)
        nuevo = e.model_dump()
        _validar(lista, nuevo)
        actual.update(nuevo)
        return _salida(lista)


@router.post("/nodos/borrar")
def borrar(r: Ref):
    with almacen.transaccion() as lista:
        _buscar(lista, r.id)
        lista[:] = [n for n in lista if n["id"] != r.id]
        for n in lista:  # los que la necesitaban ya no la piden
            n["requiere"] = [x for x in n["requiere"] if x != r.id]
        return _salida(lista)
