"""No incrustar un logo o sello si el repo ya publica exactamente la misma imagen."""
import base64
from binascii import Error
import hashlib
import re
from urllib.parse import quote

PATRON = re.compile(r"data:image/(?:png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)")


def usar_recursos_locales(html, raiz):
    activos = {}
    for carpeta in ("img", "sellos", "tv-fav", "tv-fotos"):
        for ruta in sorted((raiz / carpeta).rglob("*")):
            if ruta.is_file() and ruta.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
                huella = hashlib.sha256(ruta.read_bytes()).digest()
                activos.setdefault(huella, "./" + quote(ruta.relative_to(raiz).as_posix(), safe="/"))

    def cambiar(m):
        try:
            imagen = base64.b64decode(m.group(1), validate=True)
        except Error:
            return m.group(0)
        return activos.get(hashlib.sha256(imagen).digest(), m.group(0))

    return PATRON.sub(cambiar, html)
