# Arma ticket-vintage.html (página independiente). No modifica index.html ni los archivos de la herramienta actual.
# Necesita archivos de /home/claude/hv/ que no están en el repositorio: para cambios en esta carpeta usar patch_tv.py.
# pass.js y pass-img.js (diseño Boarding pass) salen de index.html con pass_from_index.py.
import re, base64, os
from pathlib import Path
from recursos_locales import usar_recursos_locales
H='/home/claude/hv/'
ui=open(H+'ui2.js',encoding='utf-8').read()
wide=re.search(r"var WIDE_LOGOS = \{.*?\};",ui).group(0)
logo='data:image/png;base64,'+base64.b64encode(open(H+'logo.png','rb').read()).decode()
js=(open(H+'logos.js').read()+open(H+'pimg.js').read()+open(H+'apx.js',encoding='utf-8').read()
    +open(H+'app.js',encoding='utf-8').read().replace('__LOGO__',open(H+'logo.b64').read().strip().split(',')[-1])
    +'\n'+wide+'\n'+open('sellos.js',encoding='utf-8').read()+(open('fotos.js',encoding='utf-8').read() if os.path.exists('fotos.js') else '')+open('pdflines.js').read()+open('ticket.js',encoding='utf-8').read()
    +open('pass-img.js',encoding='utf-8').read()+open('pass.js',encoding='utf-8').read()
    +open('vintage.js',encoding='utf-8').read().replace('__LOGOHV__',logo))
assert '</script' not in js.lower()
css=open('vintage.css',encoding='utf-8').read()
html=('<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
 '<title>Ticket Vintage · Hiperviajes</title><link rel="icon" href="tv-fav/favicon.ico?v=2" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="tv-fav/favicon-32.png?v=2"><link rel="icon" type="image/png" sizes="192x192" href="tv-fav/icon-192.png?v=2"><link rel="apple-touch-icon" href="tv-fav/apple-touch-icon.png?v=2">'
 '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
 '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Inter:wght@400;500;600;700&family=Oswald:wght@500;600;700&display=swap">'
 '<style>'+css+'</style></head><body><div id="root"></div><script>'+js+'</script></body></html>\n')
html = usar_recursos_locales(html, Path(__file__).resolve().parent.parent)
open('ticket-vintage.html','w',encoding='utf-8').write(html); print(len(html))
