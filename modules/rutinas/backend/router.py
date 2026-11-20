import calendar
import uuid
from datetime import date, datetime, time
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator, model_validator

from backend.app.core.config import load_module_config

from . import almacen

router = APIRouter()
MODULE = "rutinas"
HORA = r"^([01]\d|2[0-3]):[0-5]\d$"
FECHA = r"^\d{4}-\d{2}-\d{2}$"
MAX_USOS = 100_000


def _hora_defecto() -> str:
    hora = str(load_module_config(MODULE).get("default_time", "09:00"))
    ok = len(hora) == 5 and hora[2] == ":" and hora[:2].isdigit() and hora[3:].isdigit() and int(hora[:2]) < 24 and int(hora[3:]) < 60
    return hora if ok else "09:00"


class Regla(BaseModel):
    """Cuándo toca: cada N días, cada N usos o cada año en una fecha (mes y día)."""

    tipo: Literal["dias", "usos", "fecha"]
    cada: int | None = Field(default=None, ge=1, le=3650)
    mes: int | None = Field(default=None, ge=1, le=12)
    dia: int | None = Field(default=None, ge=1, le=31)

    @model_validator(mode="after")
    def completa(self):
        if self.tipo == "fecha":
            if self.mes is None or self.dia is None:
                raise ValueError("Indica el mes y el día.")
            if self.dia > calendar.monthrange(2024, self.mes)[1]:  # 2024 es bisiesto: el 29 de febrero vale
                raise ValueError("Ese día no existe en ese mes.")
        else:
            if self.cada is None:
                raise ValueError("Indica cada cuánto.")
            if self.tipo == "usos" and self.cada > 1000:
                raise ValueError("Demasiados usos.")
        return self

    def limpia(self) -> dict:
        """Solo los campos que corresponden al tipo (nada de mes/día sueltos en una regla de días)."""
        if self.tipo == "fecha":
            return {"tipo": "fecha", "mes": self.mes, "dia": self.dia}
        return {"tipo": self.tipo, "cada": self.cada}


class _ConNombre(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)

    @field_validator("nombre")
    @classmethod
    def sin_espacios(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon un nombre.")
        return v


class NuevaRutina(_ConNombre):
    regla: Regla
    hora: str = Field(default="09:00", pattern=HORA)
    # Última vez que la hiciste (AAAA-MM-DD). Sin dato, el ciclo cuenta desde ahora.
    ultima: str | None = Field(default=None, pattern=FECHA)


class EditarRutina(_ConNombre):
    id: str = Field(min_length=1, max_length=40)
    regla: Regla
    hora: str = Field(default="09:00", pattern=HORA)


class RutinaRef(BaseModel):
    id: str = Field(min_length=1, max_length=40)


class Uso(RutinaRef):
    delta: Literal[1, -1] = 1


def _ahora() -> datetime:
    return datetime.now().astimezone()


def _instante_de(fecha: str) -> str:
    """Una fecha del calendario como instante: a mediodía, o ahora mismo si es hoy (nunca en el futuro)."""
    try:
        d = date.fromisoformat(fecha)
    except ValueError:
        raise HTTPException(status_code=422, detail="Esa fecha no existe.")
    ahora = _ahora()
    if d > ahora.date():
        raise HTTPException(status_code=422, detail="La última vez no puede ser en el futuro.")
    if d == ahora.date():
        return ahora.isoformat(timespec="seconds")
    return datetime.combine(d, time(12, 0)).astimezone().isoformat(timespec="seconds")


def _respuesta(lista: list[dict]) -> dict:
    return {"rutinas": lista, "config": {"hora_defecto": _hora_defecto()}}


def _buscar(lista: list[dict], rutina_id: str) -> dict:
    for r in lista:
        if r["id"] == rutina_id:
            return r
    raise HTTPException(
        status_code=404,
        detail="Esa rutina ya no existe (¿la borraste desde otro dispositivo?). La pantalla se actualizará.",
    )


@router.get("/rutinas")
def rutinas():
    """Todas las rutinas con su estado guardado. El progreso (lo que falta) se calcula en la pantalla, con su reloj."""
    return _respuesta(almacen.leer())


@router.post("/rutinas", status_code=201)
def crear(n: NuevaRutina):
    ahora = _ahora().isoformat(timespec="seconds")
    with almacen.transaccion() as lista:
        if len(lista) >= almacen.MAX_RUTINAS:
            raise HTTPException(
                status_code=422, detail=f"Ya tienes {almacen.MAX_RUTINAS} rutinas: borra alguna antes de añadir más."
            )
        lista.append(
            {
                "id": uuid.uuid4().hex[:8],
                "nombre": n.nombre,
                "regla": n.regla.limpia(),
                "hora": n.hora,
                "creada": ahora,
                "ultima": _instante_de(n.ultima) if n.ultima and n.regla.tipo != "usos" else None,
                "usos": 0,
                "historial": [],
            }
        )
        return _respuesta(lista)


@router.post("/rutinas/editar")
def editar(e: EditarRutina):
    with almacen.transaccion() as lista:
        r = _buscar(lista, e.id)
        nueva = e.regla.limpia()
        if nueva["tipo"] != r["regla"]["tipo"]:
            # Otro tipo de regla: el historial anterior no sirve para calcular el ritmo de la nueva
            r["historial"] = []
            r["usos"] = 0
        r.update(nombre=e.nombre, regla=nueva, hora=e.hora)
        return _respuesta(lista)


@router.post("/rutinas/borrar")
def borrar(ref: RutinaRef):
    with almacen.transaccion() as lista:
        _buscar(lista, ref.id)
        lista[:] = [r for r in lista if r["id"] != ref.id]
        return _respuesta(lista)


@router.post("/rutinas/hecha")
def hecha(ref: RutinaRef):
    """La has hecho ahora: reinicia el ciclo y lo apunta en el historial (con lo necesario para poder deshacerlo)."""
    with almacen.transaccion() as lista:
        r = _buscar(lista, ref.id)
        ahora = _ahora().isoformat(timespec="seconds")
        r["historial"].append({"cuando": ahora, "usos": r["usos"], "previa": r["ultima"]})
        del r["historial"][: -almacen.MAX_HISTORIAL]
        r["ultima"] = ahora
        r["usos"] = 0
        return _respuesta(lista)


@router.post("/rutinas/deshacer")
def deshacer(ref: RutinaRef):
    """Deshace la última vez marcada (la más reciente): vuelve a como estaba justo antes."""
    with almacen.transaccion() as lista:
        r = _buscar(lista, ref.id)
        if not r["historial"]:
            raise HTTPException(status_code=409, detail="No hay nada que deshacer en esta rutina.")
        ultimo = r["historial"].pop()
        r["ultima"] = ultimo.get("previa")
        r["usos"] = ultimo.get("usos", 0)
        return _respuesta(lista)


@router.post("/rutinas/uso")
def uso(u: Uso):
    """Suma (o resta) un uso en una rutina de tipo 'por usos'."""
    with almacen.transaccion() as lista:
        r = _buscar(lista, u.id)
        if r["regla"]["tipo"] != "usos":
            raise HTTPException(status_code=422, detail="Esta rutina no cuenta usos.")
        r["usos"] = max(0, min(MAX_USOS, r["usos"] + u.delta))
        return _respuesta(lista)
