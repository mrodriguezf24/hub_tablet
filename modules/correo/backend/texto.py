"""Convierte el contenido de un correo en texto plano.

El hub nunca muestra HTML de correos: un correo puede cargar imágenes de rastreo (avisan al remitente
de que lo abriste) o traer código. Se convierte siempre a texto y se muestra como texto.
"""
import re
from html.parser import HTMLParser

MAX_CARACTERES = 60_000

_SALTOS = {"br", "p", "div", "tr", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "table"}
_IGNORAR = {"script", "style", "head", "title"}


class _Conversor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self._ignorando = 0

    def handle_starttag(self, tag, attrs):
        if tag in _IGNORAR:
            self._ignorando += 1
        elif tag == "li":
            self.partes.append("\n- ")
        elif tag in _SALTOS:
            self.partes.append("\n")

    def handle_endtag(self, tag):
        if tag in _IGNORAR:
            self._ignorando = max(0, self._ignorando - 1)
        elif tag in _SALTOS and tag != "li":  # cada <li> ya abre su propia línea
            self.partes.append("\n")

    def handle_data(self, data):
        if not self._ignorando:
            self.partes.append(data)


def limpiar(texto: str, maximo: int = MAX_CARACTERES) -> str:
    """Normaliza saltos de línea y espacios; recorta los mensajes enormes."""
    t = texto.replace("\r\n", "\n").replace("\r", "\n").replace("\xa0", " ")
    t = re.sub(r"[ \t]+\n", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t).strip()
    if len(t) > maximo:
        t = t[:maximo].rstrip() + "\n\n[Mensaje recortado]"
    return t


def html_a_texto(html: str) -> str:
    c = _Conversor()
    try:
        c.feed(html)
        c.close()
    except Exception:
        # HTML roto: se quitan las etiquetas a lo bruto antes que fallar
        return limpiar(re.sub(r"<[^>]+>", " ", html))
    return limpiar("".join(c.partes))
