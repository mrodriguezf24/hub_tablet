"""Lectura de fuentes abiertas: RSS de noticias y listados de ofertas remotas. Solo biblioteca estándar."""
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from urllib.request import Request, urlopen

USER_AGENT = "Mozilla/5.0 (compatible; hub-radar/1.0)"
MAX_BYTES = 6_000_000  # tope por respuesta: una fuente rota no debe llenar la memoria
_ETIQUETAS = re.compile(r"<[^>]+>")
_ESPACIOS = re.compile(r"\s+")


class FuenteError(RuntimeError):
    """Una fuente no respondió o devolvió algo ilegible."""


def descargar(url: str, timeout: int = 12) -> bytes:
    if not url.lower().startswith(("http://", "https://")):
        raise FuenteError("Dirección no válida.")
    try:
        with urlopen(Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"}), timeout=timeout) as r:
            datos = r.read(MAX_BYTES + 1)
    except Exception as e:  # red caída, DNS, HTTP 4xx/5xx, tiempo agotado
        raise FuenteError(f"No respondió ({type(e).__name__}).") from e
    if len(datos) > MAX_BYTES:
        raise FuenteError("La respuesta es demasiado grande.")
    return datos


def texto_plano(html: str, largo: int = 220) -> str:
    """HTML a texto sin etiquetas ni entidades, recortado en una palabra completa."""
    html = html or ""
    if "â" in html or "Ã" in html:  # algunas fuentes publican UTF-8 leído como Latin-1
        for codec in ("latin-1", "cp1252"):
            try:
                html = html.encode(codec).decode("utf-8")
                break
            except (UnicodeEncodeError, UnicodeDecodeError):
                continue
    t = _ESPACIOS.sub(" ", unescape(_ETIQUETAS.sub(" ", html))).strip()
    return t if len(t) <= largo else t[:largo].rsplit(" ", 1)[0].rstrip(" ,;:.") + "…"


def enlace_seguro(url: str) -> str:
    """Solo http(s): una fuente no puede colar javascript: ni data: en un enlace de la pantalla."""
    u = (url or "").strip()
    return u if u.lower().startswith(("http://", "https://")) else ""


def a_iso(valor: str | int | float | None) -> str | None:
    """Fecha RFC 822, ISO 8601 o epoch a ISO 8601 en UTC."""
    if valor in (None, ""):
        return None
    try:
        if isinstance(valor, (int, float)):
            d = datetime.fromtimestamp(valor, timezone.utc)
        else:
            s = str(valor).strip()
            try:
                d = parsedate_to_datetime(s)
            except (TypeError, ValueError):
                d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return d.astimezone(timezone.utc).isoformat(timespec="seconds")
    except (TypeError, ValueError, OverflowError, OSError):
        return None


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def _hijo(el: ET.Element, *nombres: str) -> str:
    for h in el:
        if _local(h.tag) in nombres and (h.text or "").strip():
            return h.text.strip()
    return ""


def leer_rss(url: str) -> list[dict]:
    """Entradas de un feed RSS 2.0 o Atom: [{titulo, enlace, fecha, resumen}]."""
    try:
        raiz = ET.fromstring(descargar(url))
    except ET.ParseError as e:
        raise FuenteError("El feed no es un XML válido.") from e
    salida = []
    for el in raiz.iter():
        if _local(el.tag) not in ("item", "entry"):
            continue
        enlace = _hijo(el, "link")
        if not enlace:  # Atom: <link href="...">
            for h in el:
                if _local(h.tag) == "link" and h.get("href"):
                    enlace = h.get("href")
                    break
        titulo = texto_plano(_hijo(el, "title"), 200)
        enlace = enlace_seguro(enlace)
        if titulo and enlace:
            salida.append({
                "titulo": titulo,
                "enlace": enlace,
                "fecha": a_iso(_hijo(el, "pubDate", "published", "updated", "date")),
                "resumen": texto_plano(_hijo(el, "description", "summary", "encoded", "content")),
                "region": _hijo(el, "region"),  # solo We Work Remotely lo trae
            })
    return salida


def leer_json(url: str):
    try:
        return json.loads(descargar(url))
    except ValueError as e:
        raise FuenteError("La respuesta no es JSON válido.") from e
