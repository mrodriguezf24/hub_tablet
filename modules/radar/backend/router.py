import json
import logging
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter

from backend.app.core.cache import cached
from backend.app.core.config import load_module_config, module_env

from . import fuentes, postulaciones

router = APIRouter()
router.include_router(postulaciones.router)
log = logging.getLogger("hub")
MODULE = "radar"
MODULE_DIR = Path(__file__).resolve().parents[1]
_SIN_FECHA = "0000"  # ordena al final las entradas sin fecha


def _cfg() -> dict:
    return load_module_config(MODULE)


def _muestra() -> bool:
    return module_env(MODULE).get("RADAR_SOURCE", "live") == "sample"


def _de_muestra(nombre: str) -> dict:
    """Datos de ejemplo; `horas_atras` los mantiene siempre recientes."""
    datos = json.loads((MODULE_DIR / "data" / "sample" / nombre).read_text(encoding="utf-8"))
    ahora = datetime.now(timezone.utc)
    for it in datos["items"]:
        it["fecha"] = (ahora - timedelta(hours=it.pop("horas_atras"))).isoformat(timespec="seconds")
    return datos


def _por_fecha(items: list[dict]) -> list[dict]:
    return sorted(items, key=lambda i: i.get("fecha") or _SIN_FECHA, reverse=True)


# --- Búsquedas en portales -----------------------------------------------------------------
PORTALES = ["LinkedIn", "Indeed", "OCC", "Computrabajo"]
_DIAS = (1, 3, 7)


def _slug(texto: str) -> str:
    """'Técnico de MES Jr.' -> 'tecnico-de-mes-jr' (el formato de las URL de OCC y Computrabajo)."""
    sin_acentos = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sin_acentos.lower()).strip("-")


def _enlaces(texto: str, lugar: str, dias: int) -> list[dict]:
    q, l = quote(texto), quote(lugar)
    return [
        # f_TPR: segundos de antigüedad máxima; sortBy=DD: las más nuevas primero
        {"portal": "LinkedIn", "enlace": f"https://www.linkedin.com/jobs/search/?keywords={q}&location={l}&f_TPR=r{dias * 86400}&sortBy=DD"},
        {"portal": "Indeed", "enlace": f"https://mx.indeed.com/jobs?q={q}&l={l}&fromage={dias}&sort=date"},
        # tm=días de antigüedad (1 = desde ayer, 3, 7) y sort=2 (por fecha): comprobados en occ.com.mx
        {"portal": "OCC", "enlace": f"https://www.occ.com.mx/empleos/de-{_slug(texto)}?tm={dias}&sort=2"},
        {"portal": "Computrabajo", "enlace": f"https://mx.computrabajo.com/trabajo-de-{_slug(texto)}?pubdate={dias}"},
    ]


@router.get("/busquedas")
def busquedas(dias: int = 1):
    """Búsquedas guardadas (config.yaml), cada una con un enlace por portal ya filtrado."""
    dias = dias if dias in _DIAS else 1
    cfg = _cfg().get("search") or {}
    lugar = str(cfg.get("location", "México"))
    grupos = []
    for g in cfg.get("groups") or []:
        consultas = [str(c).strip() for c in g.get("queries") or [] if str(c).strip()]
        if g.get("label") and consultas:
            grupos.append({"id": str(g.get("id", g["label"])), "label": str(g["label"]),
                           "busquedas": [{"texto": c, "enlaces": _enlaces(c, lugar, dias)} for c in consultas]})
    return {"dias": dias, "lugar": lugar, "portales": PORTALES, "grupos": grupos}


# --- Noticias ------------------------------------------------------------------------------
def _leer_feed(feed: dict, tema: str, ttl: int, por_feed: int) -> tuple[dict, list[dict]]:
    estado = {"nombre": feed["name"], "ok": True, "error": None}
    try:
        entradas = cached(f"radar:feed:{feed['url']}", ttl, lambda: fuentes.leer_rss(feed["url"]))
    except fuentes.FuenteError as e:
        log.warning("Radar: %s: %s", feed["name"], e)
        return {**estado, "ok": False, "error": str(e)}, []
    items = [
        {"titulo": e["titulo"], "enlace": e["enlace"], "fecha": e["fecha"], "resumen": e["resumen"],
         "fuente": feed["name"], "idioma": feed.get("lang", "en"), "tema": tema}
        for e in entradas
    ]
    return estado, _por_fecha(items)[:por_feed]


@router.get("/noticias")
def noticias():
    if _muestra():
        return {**_de_muestra("noticias.json"), "demo": True}
    cfg = _cfg().get("news") or {}
    ttl = int(cfg.get("cache_minutes", 30)) * 60
    por_feed = int(cfg.get("per_feed", 8))
    temas = cfg.get("topics") or []
    pedidos = [(f, t["id"]) for t in temas for f in t.get("feeds") or [] if f.get("name") and f.get("url")]
    with ThreadPoolExecutor(max_workers=8) as pool:
        resultados = list(pool.map(lambda p: _leer_feed(p[0], p[1], ttl, por_feed), pedidos))
    items = _por_fecha([i for _, lista in resultados for i in lista])
    return {
        "demo": False,
        "temas": [{"id": t["id"], "label": t["label"]} for t in temas],
        "items": items[: int(cfg.get("max_items", 70))],
        "fuentes": [e for e, _ in resultados],
    }


# --- Ofertas remotas -----------------------------------------------------------------------
def _remotive() -> list[dict]:
    datos = fuentes.leer_json("https://remotive.com/api/remote-jobs?limit=200")
    return [
        {"titulo": j.get("title", ""), "empresa": j.get("company_name", ""), "ubicacion": j.get("candidate_required_location", ""),
         "fecha": fuentes.a_iso(j.get("publication_date")), "enlace": fuentes.enlace_seguro(j.get("url", "")),
         "etiquetas": [str(t) for t in (j.get("tags") or [])], "fuente": "Remotive"}
        for j in datos.get("jobs", [])
    ]


def _remoteok() -> list[dict]:
    datos = fuentes.leer_json("https://remoteok.com/api")
    return [
        {"titulo": j.get("position", ""), "empresa": j.get("company", ""), "ubicacion": j.get("location", "") or "",
         "fecha": fuentes.a_iso(j.get("date")), "enlace": fuentes.enlace_seguro(j.get("url", "")),
         "etiquetas": [str(t) for t in (j.get("tags") or [])], "fuente": "RemoteOK"}
        for j in datos if isinstance(j, dict) and j.get("position")  # el primer elemento es un aviso legal
    ]


def _wwr() -> list[dict]:
    salida = []
    for e in fuentes.leer_rss("https://weworkremotely.com/categories/remote-programming-jobs.rss"):
        empresa, _, titulo = e["titulo"].partition(": ")  # "Empresa: Puesto"
        salida.append({"titulo": titulo or e["titulo"], "empresa": empresa if titulo else "", "ubicacion": e.get("region", ""),
                       "fecha": e["fecha"], "enlace": e["enlace"], "etiquetas": [], "fuente": "We Work Remotely"})
    return salida


FUENTES_EMPLEO = {"remotive": ("Remotive", _remotive), "remoteok": ("RemoteOK", _remoteok), "weworkremotely": ("We Work Remotely", _wwr)}


def _patron(palabras: list[str]) -> re.Pattern:
    return re.compile(r"\b(?:" + "|".join(re.escape(str(p).lower()) for p in palabras) + r")\b")


@router.get("/empleos")
def empleos():
    if _muestra():
        return {**_de_muestra("empleos.json"), "demo": True}
    cfg = _cfg().get("jobs") or {}
    ttl = int(cfg.get("cache_hours", 6)) * 3600
    temas = [(t["id"], _patron(t.get("keywords") or ["\0"])) for t in cfg.get("topics") or []]
    abiertas = _patron(cfg.get("open_regions") or ["worldwide"])
    excluir = _patron(cfg["exclude"]) if cfg.get("exclude") else None

    crudas: list[dict] = []
    estados = []
    for clave in cfg.get("sources") or []:
        if clave not in FUENTES_EMPLEO:
            continue
        nombre, cargar = FUENTES_EMPLEO[clave]
        try:
            crudas += cached(f"radar:empleo:{clave}", ttl, cargar)
            estados.append({"nombre": nombre, "ok": True, "error": None})
        except fuentes.FuenteError as e:
            log.warning("Radar: %s: %s", nombre, e)
            estados.append({"nombre": nombre, "ok": False, "error": str(e)})

    vistos: set[str] = set()
    por_tema: dict[str, list[dict]] = {t: [] for t, _ in temas}
    for j in _por_fecha(crudas):
        if not j["titulo"] or not j["enlace"] or j["enlace"] in vistos:
            continue
        vistos.add(j["enlace"])
        if excluir and excluir.search(j["titulo"].lower()):
            continue
        titulo = j["titulo"].lower()  # solo el título: las etiquetas de las fuentes son demasiado generosas
        tema = next((t for t, p in temas if p.search(titulo)), None)
        if tema is None:
            continue
        ubic = j["ubicacion"].strip()
        por_tema[tema].append({
            "titulo": fuentes.texto_plano(j["titulo"], 140), "empresa": fuentes.texto_plano(j["empresa"], 80),
            "ubicacion": fuentes.texto_plano(ubic, 60), "fecha": j["fecha"], "enlace": j["enlace"], "fuente": j["fuente"],
            "tema": tema, "abierta": (not ubic) or bool(abiertas.search(ubic.lower())),
        })
    tope = int(cfg.get("max_items", 80))
    items = _por_fecha([i for lista in por_tema.values() for i in lista[:tope]])
    return {
        "demo": False,
        "temas": [{"id": t["id"], "label": t["label"]} for t in cfg.get("topics") or []],
        "items": items,
        "fuentes": estados,
    }
