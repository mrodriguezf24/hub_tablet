import calendar
import re
import unicodedata
import uuid
from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

from . import almacen, seguridad

router = APIRouter()  # público: solo lo necesario para entrar
privado = APIRouter(dependencies=[Depends(seguridad.requiere_sesion)])  # todo lo demás exige sesión

FECHA = r"^\d{4}-\d{2}-\d{2}$"
MES = r"^\d{4}-(0[1-9]|1[0-2])$"
MAX_CENTAVOS = 10_000_000_000  # 100 millones de pesos: de sobra, y evita cifras absurdas
PIN_CAMPO = Field(min_length=1, max_length=12)


# ------------------------------------------------------------------ utilidades

def _hoy() -> date:
    return date.today()


def _id() -> str:
    return uuid.uuid4().hex[:8]


def _fecha(texto: str) -> str:
    """Valida una fecha AAAA-MM-DD: existente, de este siglo y no más allá de mañana (margen por la zona horaria)."""
    try:
        d = date.fromisoformat(texto)
    except ValueError:
        raise HTTPException(status_code=422, detail="Esa fecha no existe.")
    if d.year < 2000 or d > _hoy() + timedelta(days=1):
        raise HTTPException(status_code=422, detail="La fecha debe estar entre el año 2000 y hoy.")
    return texto


def _mes_anterior(mes: str) -> str:
    a, m = int(mes[:4]), int(mes[5:])
    return f"{a - 1}-12" if m == 1 else f"{a}-{m - 1:02d}"


def _slug(nombre: str, usados: set[str]) -> str:
    base = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode().lower()
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")[:24] or "categoria"
    candidato, n = base, 2
    while candidato in usados:
        candidato, n = f"{base}-{n}", n + 1
    return candidato


def _buscar(lista: list[dict], item_id: str, que: str) -> dict:
    for x in lista:
        if x["id"] == item_id:
            return x
    raise HTTPException(status_code=404, detail=f"Ese {que} ya no existe (¿lo borraste desde otro dispositivo?). La pantalla se actualizará.")


def _categoria_valida(datos: dict, categoria: str) -> str:
    if not any(c["id"] == categoria for c in datos["categorias"]):
        raise HTTPException(status_code=422, detail="Esa categoría no existe.")
    return categoria


class _ConNota(BaseModel):
    nota: str = Field(default="", max_length=80)

    @field_validator("nota")
    @classmethod
    def limpia(cls, v: str) -> str:
        return " ".join(v.split())


class _ConNombre(BaseModel):
    nombre: str = Field(min_length=1, max_length=40)

    @field_validator("nombre")
    @classmethod
    def sin_espacios(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon un nombre.")
        return v


class _Ref(BaseModel):
    id: str = Field(min_length=1, max_length=40)


# ------------------------------------------------------------------ entrar (público)

class PinIn(BaseModel):
    pin: str = PIN_CAMPO


class CambiarPin(BaseModel):
    actual: str = PIN_CAMPO
    nuevo: str = PIN_CAMPO


@router.get("/estado")
def estado():
    """Lo que la pantalla necesita saber antes de pedir nada: ¿hay PIN?, ¿está bloqueado?, ¿cuánto dura la sesión?"""
    return {"pin": seguridad.hay_pin(), "espera_s": seguridad.espera_restante_s(), "bloqueo_min": seguridad.minutos_bloqueo()}


@router.post("/pin/crear", status_code=201)
def crear_pin(p: PinIn):
    return {"token": seguridad.crear_pin(p.pin)}


@router.post("/entrar")
def entrar(p: PinIn):
    return {"token": seguridad.entrar(p.pin)}


@router.post("/salir")
def salir(authorization: str | None = Header(default=None)):
    seguridad.cerrar(seguridad._token_de(authorization))
    return {"ok": True}


@privado.post("/pin/cambiar")
def cambiar_pin(c: CambiarPin):
    return {"token": seguridad.cambiar_pin(c.actual, c.nuevo)}


# ------------------------------------------------------------------ resumen

def _totales(movs: list[dict], mes: str) -> dict:
    gasto = sum(m["importe"] for m in movs if m["fecha"][:7] == mes and m["tipo"] == "gasto")
    ingreso = sum(m["importe"] for m in movs if m["fecha"][:7] == mes and m["tipo"] == "ingreso")
    return {"gasto": gasto, "ingreso": ingreso, "balance": ingreso - gasto}


@privado.get("/resumen")
def resumen(mes: str | None = None):
    """Todo lo que pinta la página para un mes (por defecto, el actual)."""
    hoy = _hoy()
    mes = mes or hoy.strftime("%Y-%m")
    if not re.match(MES, mes):
        raise HTTPException(status_code=422, detail="Mes no válido.")
    datos = almacen.leer()
    movs = datos["movimientos"]
    # Más reciente primero. Se recorre del último al primero y el orden de `sorted` es estable: a igual fecha y segundo,
    # gana el que se apuntó después.
    del_mes = sorted((m for m in reversed(movs) if m["fecha"][:7] == mes), key=lambda m: (m["fecha"], m["creado"]), reverse=True)
    por_categoria: dict[str, int] = {}
    for m in del_mes:
        if m["tipo"] == "gasto":
            por_categoria[m["categoria"]] = por_categoria.get(m["categoria"], 0) + m["importe"]
    ahora_mes = hoy.strftime("%Y-%m")
    pagos = {m["fijo_id"]: m["fecha"] for m in movs if m.get("fijo_id") and m["fecha"][:7] == ahora_mes}
    return {
        "mes": mes,
        "hoy": hoy.isoformat(),
        "categorias": datos["categorias"],
        "movimientos": del_mes,
        "totales": _totales(movs, mes),
        "anterior": {"mes": _mes_anterior(mes), **_totales(movs, _mes_anterior(mes))},
        "por_categoria": por_categoria,
        "presupuestos": datos["presupuestos"],
        "fijos": [{**f, "pagado": pagos.get(f["id"])} for f in datos["fijos"]],
        "metas": [
            {"id": g["id"], "nombre": g["nombre"], "objetivo": g["objetivo"],
             "aportado": sum(a["importe"] for a in g["aportaciones"]), "aportaciones": len(g["aportaciones"])}
            for g in datos["metas"]
        ],
    }


# ------------------------------------------------------------------ movimientos

class MovimientoIn(_ConNota):
    fecha: str = Field(pattern=FECHA)
    importe: int = Field(ge=1, le=MAX_CENTAVOS)
    tipo: Literal["gasto", "ingreso"]
    categoria: str = Field(min_length=1, max_length=40)


class MovimientoEditar(MovimientoIn):
    id: str = Field(min_length=1, max_length=40)


@privado.post("/movimientos", status_code=201)
def crear_movimiento(m: MovimientoIn):
    with almacen.transaccion() as datos:
        if len(datos["movimientos"]) >= almacen.MAX_MOVIMIENTOS:
            raise HTTPException(status_code=422, detail="Se alcanzó el máximo de movimientos guardados.")
        nuevo = {
            "id": _id(), "fecha": _fecha(m.fecha), "importe": m.importe, "tipo": m.tipo,
            "categoria": _categoria_valida(datos, m.categoria), "nota": m.nota, "origen": "manual",
            "fijo_id": None, "creado": datetime.now().isoformat(timespec="seconds"),
        }
        datos["movimientos"].append(nuevo)
        return {"ok": True, "id": nuevo["id"]}


@privado.post("/movimientos/editar")
def editar_movimiento(m: MovimientoEditar):
    with almacen.transaccion() as datos:
        x = _buscar(datos["movimientos"], m.id, "movimiento")
        x.update(fecha=_fecha(m.fecha), importe=m.importe, tipo=m.tipo, categoria=_categoria_valida(datos, m.categoria), nota=m.nota)
        return {"ok": True}


@privado.post("/movimientos/borrar")
def borrar_movimiento(ref: _Ref):
    with almacen.transaccion() as datos:
        _buscar(datos["movimientos"], ref.id, "movimiento")
        datos["movimientos"] = [m for m in datos["movimientos"] if m["id"] != ref.id]
        return {"ok": True}


# ------------------------------------------------------------------ categorías y presupuestos

class CategoriaIn(BaseModel):
    id: str | None = Field(default=None, max_length=40)
    nombre: str = Field(min_length=1, max_length=30)

    @field_validator("nombre")
    @classmethod
    def sin_espacios(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Pon un nombre.")
        return v


@privado.post("/categorias")
def guardar_categoria(c: CategoriaIn):
    """Crea una categoría nueva (sin id) o la renombra (con id)."""
    with almacen.transaccion() as datos:
        cats = datos["categorias"]
        if any(x["nombre"].lower() == c.nombre.lower() and x["id"] != c.id for x in cats):
            raise HTTPException(status_code=422, detail="Ya hay una categoría con ese nombre.")
        if c.id:
            _buscar(cats, c.id, "categoría")["nombre"] = c.nombre
            return {"ok": True, "id": c.id}
        if len(cats) >= almacen.MAX_CATEGORIAS:
            raise HTTPException(status_code=422, detail="Demasiadas categorías: borra alguna antes de añadir más.")
        nueva = {"id": _slug(c.nombre, {x["id"] for x in cats}), "nombre": c.nombre}
        cats.append(nueva)
        return {"ok": True, "id": nueva["id"]}


@privado.post("/categorias/borrar")
def borrar_categoria(ref: _Ref):
    """Los movimientos y pagos fijos de la categoría pasan a «Otros»; su presupuesto se quita."""
    if ref.id == "otros":
        raise HTTPException(status_code=422, detail="«Otros» no se puede borrar: es donde caen las categorías que quitas.")
    with almacen.transaccion() as datos:
        _buscar(datos["categorias"], ref.id, "categoría")
        datos["categorias"] = [c for c in datos["categorias"] if c["id"] != ref.id]
        for x in (*datos["movimientos"], *datos["fijos"]):
            if x["categoria"] == ref.id:
                x["categoria"] = "otros"
        datos["presupuestos"].pop(ref.id, None)
        return {"ok": True}


class PresupuestoIn(BaseModel):
    categoria: str = Field(min_length=1, max_length=40)
    importe: int | None = Field(default=None, ge=1, le=MAX_CENTAVOS)  # sin importe = quitar el presupuesto


@privado.post("/presupuestos")
def fijar_presupuesto(p: PresupuestoIn):
    """Presupuesto mensual de una categoría (se repite cada mes)."""
    with almacen.transaccion() as datos:
        _categoria_valida(datos, p.categoria)
        if p.importe is None:
            datos["presupuestos"].pop(p.categoria, None)
        else:
            datos["presupuestos"][p.categoria] = p.importe
        return {"ok": True}


# ------------------------------------------------------------------ pagos fijos

class FijoIn(_ConNombre):
    importe: int = Field(ge=1, le=MAX_CENTAVOS)
    dia: int = Field(ge=1, le=31)  # día del mes; en meses más cortos cae el último día
    categoria: str = Field(min_length=1, max_length=40)


class FijoEditar(FijoIn):
    id: str = Field(min_length=1, max_length=40)


@privado.post("/fijos", status_code=201)
def crear_fijo(f: FijoIn):
    with almacen.transaccion() as datos:
        if len(datos["fijos"]) >= almacen.MAX_FIJOS:
            raise HTTPException(status_code=422, detail="Demasiados pagos fijos: borra alguno antes de añadir más.")
        nuevo = {"id": _id(), "nombre": f.nombre, "importe": f.importe, "dia": f.dia, "categoria": _categoria_valida(datos, f.categoria)}
        datos["fijos"].append(nuevo)
        return {"ok": True, "id": nuevo["id"]}


@privado.post("/fijos/editar")
def editar_fijo(f: FijoEditar):
    with almacen.transaccion() as datos:
        x = _buscar(datos["fijos"], f.id, "pago fijo")
        x.update(nombre=f.nombre, importe=f.importe, dia=f.dia, categoria=_categoria_valida(datos, f.categoria))
        return {"ok": True}


@privado.post("/fijos/borrar")
def borrar_fijo(ref: _Ref):
    with almacen.transaccion() as datos:
        _buscar(datos["fijos"], ref.id, "pago fijo")
        datos["fijos"] = [f for f in datos["fijos"] if f["id"] != ref.id]
        for m in datos["movimientos"]:  # los pagos ya hechos se conservan, solo dejan de estar ligados
            if m.get("fijo_id") == ref.id:
                m["fijo_id"] = None
        return {"ok": True}


@privado.post("/fijos/pagar", status_code=201)
def pagar_fijo(ref: _Ref):
    """Registra el pago de este mes como un gasto de hoy. Para deshacerlo, se borra ese movimiento."""
    with almacen.transaccion() as datos:
        f = _buscar(datos["fijos"], ref.id, "pago fijo")
        hoy = _hoy()
        if any(m.get("fijo_id") == f["id"] and m["fecha"][:7] == hoy.strftime("%Y-%m") for m in datos["movimientos"]):
            raise HTTPException(status_code=409, detail="Ese pago ya está registrado este mes.")
        if len(datos["movimientos"]) >= almacen.MAX_MOVIMIENTOS:
            raise HTTPException(status_code=422, detail="Se alcanzó el máximo de movimientos guardados.")
        mov = {
            "id": _id(), "fecha": hoy.isoformat(), "importe": f["importe"], "tipo": "gasto", "categoria": f["categoria"],
            "nota": f["nombre"], "origen": "fijo", "fijo_id": f["id"], "creado": datetime.now().isoformat(timespec="seconds"),
        }
        datos["movimientos"].append(mov)
        return {"ok": True, "movimiento_id": mov["id"]}


# ------------------------------------------------------------------ metas de ahorro

class MetaIn(_ConNombre):
    objetivo: int = Field(ge=1, le=MAX_CENTAVOS)


class MetaEditar(MetaIn):
    id: str = Field(min_length=1, max_length=40)


class Aporte(_Ref):
    importe: int = Field(ge=-MAX_CENTAVOS, le=MAX_CENTAVOS)  # negativo = retirar dinero de la meta

    @field_validator("importe")
    @classmethod
    def no_cero(cls, v: int) -> int:
        if v == 0:
            raise ValueError("El importe no puede ser cero.")
        return v


@privado.post("/metas", status_code=201)
def crear_meta(m: MetaIn):
    with almacen.transaccion() as datos:
        if len(datos["metas"]) >= almacen.MAX_METAS:
            raise HTTPException(status_code=422, detail="Demasiadas metas: borra alguna antes de añadir más.")
        nueva = {"id": _id(), "nombre": m.nombre, "objetivo": m.objetivo, "aportaciones": []}
        datos["metas"].append(nueva)
        return {"ok": True, "id": nueva["id"]}


@privado.post("/metas/editar")
def editar_meta(m: MetaEditar):
    with almacen.transaccion() as datos:
        _buscar(datos["metas"], m.id, "meta").update(nombre=m.nombre, objetivo=m.objetivo)
        return {"ok": True}


@privado.post("/metas/borrar")
def borrar_meta(ref: _Ref):
    with almacen.transaccion() as datos:
        _buscar(datos["metas"], ref.id, "meta")
        datos["metas"] = [g for g in datos["metas"] if g["id"] != ref.id]
        return {"ok": True}


@privado.post("/metas/aportar")
def aportar(a: Aporte):
    """Suma (o resta, si es negativo) dinero a una meta. El ahorro no cuenta como gasto del mes."""
    with almacen.transaccion() as datos:
        g = _buscar(datos["metas"], a.id, "meta")
        total = sum(x["importe"] for x in g["aportaciones"]) + a.importe
        if total < 0:
            raise HTTPException(status_code=422, detail="No puedes retirar más de lo que hay ahorrado en la meta.")
        if len(g["aportaciones"]) >= almacen.MAX_APORTACIONES:
            raise HTTPException(status_code=422, detail="Esta meta tiene demasiadas aportaciones.")
        g["aportaciones"].append({"fecha": _hoy().isoformat(), "importe": a.importe})
        return {"ok": True}


@privado.post("/metas/deshacer")
def deshacer_aporte(ref: _Ref):
    """Quita la última aportación o retirada de la meta."""
    with almacen.transaccion() as datos:
        g = _buscar(datos["metas"], ref.id, "meta")
        if not g["aportaciones"]:
            raise HTTPException(status_code=409, detail="Esta meta no tiene nada que deshacer.")
        g["aportaciones"].pop()
        return {"ok": True}


router.include_router(privado)
