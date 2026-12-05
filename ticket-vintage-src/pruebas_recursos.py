"""python3 ticket-vintage-src/pruebas_recursos.py"""
import base64
from pathlib import Path
from tempfile import TemporaryDirectory
from recursos_locales import usar_recursos_locales


def url(blob):
    return 'data:image/png;base64,' + base64.b64encode(blob).decode('ascii')


with TemporaryDirectory() as carpeta:
    raiz = Path(carpeta)
    (raiz / 'sellos').mkdir()
    sello = b'bytes del sello'
    (raiz / 'sellos' / "Sello de prueba.png").write_bytes(sello)
    original = '<img src="' + url(sello) + '"><img src="' + url(b'otro recurso') + '">'
    esperado = '<img src="./sellos/Sello%20de%20prueba.png"><img src="' + url(b'otro recurso') + '">'
    assert usar_recursos_locales(original, raiz) == esperado
    assert usar_recursos_locales(esperado, raiz) == esperado
    assert usar_recursos_locales("data:image/png;base64,abc", raiz) == "data:image/png;base64,abc"
print('Coincidencia exacta de imagen, fallback y build repetible: OK')
