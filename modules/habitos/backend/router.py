import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from . import almacen

router = APIRouter()
HORA = r"^([01]\d|2[0-3]):[0-5]\d$"
AVISOS = (0, 5, 10, 15, 30)


class _Datos(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    hora: str = Field(pattern=HORA)
    # Días de la semana en que toca (0 = domingo … 6 = sábado, como getDay() de JavaScript). Vacío = todos los días.
    dias: list[int] = Field(default_factory=list, max_length=7)
    avisoMin: int = 0

    @field_validator("nombre")
    @classmethod
    def sin_espacios(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon un nombre.")
        return v

    @field_validator("dias")
    @classmethod
    def dias_validos(cls, v: list[int]) -> list[int]:
        if any(d < 0 or d > 6 for d in v):
            raise ValueError("Día de la semana no válido.")
        v = sorted(set(v))
        return [] if len(v) == 7 else v  # los siete días son "todos los días"

    @field_validator("avisoMin")
    @classmethod
    def aviso_valido(cls, v: int) -> int:
        if v not in AVISOS:
            raise ValueError("El aviso previo debe ser 0, 5, 10, 15 o 30 minutos.")
        return v


class Editar(_Datos):
    id: str = Field(min_length=1, max_length=40)


class Ref(BaseModel):
    id: str = Field(min_length=1, max_length=40)


class Hecho(Ref):
    hecho: bool = True


class Mover(Ref):
    delta: Literal[1, -1]


def _hoy() -> str:
    return date.today().isoformat()


def _buscar(lista: list[dict], habito_id: str) -> dict:
    for h in lista:
        if h["id"] == habito_id:
            return h
    raise HTTPException(
        status_code=404,
        detail="Ese hábito ya no existe (¿lo borraste desde otro dispositivo?). La pantalla se actualizará.",
    )


def _respuesta(lista: list[dict]) -> dict:
    return {"habitos": lista, "hoy": _hoy()}


@router.get("/habitos")
def habitos():
    return _respuesta(almacen.leer())


@router.post("/habitos", status_code=201)
def crear(n: _Datos):
    with almacen.transaccion() as lista:
        if len(lista) >= almacen.MAX_HABITOS:
            raise HTTPException(status_code=422, detail=f"Ya tienes {almacen.MAX_HABITOS} hábitos: borra alguno antes de añadir más.")
        nuevo = {"id": uuid.uuid4().hex[:8], **n.model_dump(), "hecho": None}
        # Se coloca según su hora, antes del primer hábito más tarde (luego se puede reordenar)
        pos = next((i for i, h in enumerate(lista) if h["hora"] > nuevo["hora"]), len(lista))
        lista.insert(pos, nuevo)
        return _respuesta(lista)


@router.post("/habitos/editar")
def editar(e: Editar):
    with almacen.transaccion() as lista:
        h = _buscar(lista, e.id)
        h.update(nombre=e.nombre, hora=e.hora, dias=e.dias, avisoMin=e.avisoMin)
        return _respuesta(lista)


@router.post("/habitos/borrar")
def borrar(ref: Ref):
    with almacen.transaccion() as lista:
        _buscar(lista, ref.id)
        lista[:] = [h for h in lista if h["id"] != ref.id]
        return _respuesta(lista)


@router.post("/habitos/hecho")
def hecho(h: Hecho):
    """Marca (o desmarca) el hábito como hecho hoy."""
    with almacen.transaccion() as lista:
        _buscar(lista, h.id)["hecho"] = _hoy() if h.hecho else None
        return _respuesta(lista)


@router.post("/habitos/mover")
def mover(m: Mover):
    """Sube (-1) o baja (+1) un hábito una posición en la lista."""
    with almacen.transaccion() as lista:
        h = _buscar(lista, m.id)
        i = lista.index(h)
        j = i + m.delta
        if 0 <= j < len(lista):
            lista[i], lista[j] = lista[j], lista[i]
        return _respuesta(lista)
