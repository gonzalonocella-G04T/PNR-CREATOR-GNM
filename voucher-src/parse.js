/* Parser de solicitud de servicios + líneas de vuelo Amadeus. Sin dependencias de DOM. */
var MESES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
var MESES_EN=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
var SMALL={do:1,dos:1,das:1,de:1,del:1,la:1,las:1,los:1,el:1,al:1,y:1,en:1,a:1,e:1,con:1,por:1,para:1,'+':1};
function norm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();}
function titleCase(s){
  return String(s).toLowerCase().replace(/\s+/g,' ').trim().split(' ').map(function(w,i){
    if(i>0&&SMALL[w])return w;
    return w.replace(/(^|[-\/(])([a-záéíóúñü])/g,function(m,p,c){return p+c.toUpperCase();});
  }).join(' ');
}
/* Reglas para pasar la jerga del pedido a texto de voucher (se aplican sobre texto ya en Title Case). */
var GLOSARIO=[
  [/\bFull Day\b/gi,'Full Day'],[/\bHalf Day\b/gi,'Half Day'],
  [/\bExcursion\b/gi,'Excursión'],[/\bTraslado\b/gi,'Traslado'],
  [/(^|\s)(?:Glaciar )?Moreno\b/g,function(m,p,o,full){return /Perito\s*$/.test(full.slice(0,o+p.length))?m:p+'Glaciar Perito Moreno';}],
  [/\bEntrada (?!al\b|a\b)(?=Parque)/g,'Entrada al '],
  [/\bParque Nacional (los|las|el|la|del|de)\b/g,function(m,a){return 'Parque Nacional '+a.charAt(0).toUpperCase()+a.slice(1);}],
  [/\bAeropuerto\b/g,'Aeropuerto']
];
function aplicarGlosario(t){
  GLOSARIO.forEach(function(r){t=t.replace(r[0],r[1]);});
  return t.replace(/Perito Perito/g,'Perito').replace(/Glaciar Glaciar/g,'Glaciar');
}
function destinoPorTexto(txt){
  var T=' '+norm(txt)+' ',best=null,len=0;
  FOTOS.forEach(function(f){
    f.a.forEach(function(a){
      var A=' '+norm(a)+' ';
      if(T.indexOf(A)>=0&&a.length>len){best=f;len=a.length;}
    });
  });
  return best;
}
function nombreDestino(f){if(f.x)return f.n;var a=f.a.slice().sort(function(x,y){return y.length-x.length;})[0];return titleCase(a||f.n);}
function paisDe(f){return PAISES[f.n]||'';}
function selloDe(f){
  var s=null,key=f.s||f.n;
  if(f.x&&!f.s)return null; // lugar nuevo sin sello propio: no se usa el de otra ciudad que comparte aeropuerto
  SELLOS.forEach(function(x){if(!s&&norm(x.n)===norm(key))s=x;});
  if(!s&&!f.x)SELLOS.forEach(function(x){if(!s&&x.c&&f.c.some(function(c){return x.c.indexOf(c)>=0;}))s=x;});
  return s;
}
function fechaDe(txt,anioRef){
  var m=txt.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if(!m)return null;
  var y=m[3]?+m[3]:(anioRef||anioFuturo(+m[1],+m[2]));if(y<100)y+=2000;
  return {d:+m[1],m:+m[2],y:y,raw:m[0]};
}
function iso(f){return f.y*10000+f.m*100+f.d;}
function diaSemana(f){var d=new Date(Date.UTC(f.y,f.m-1,f.d));return ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d.getUTCDay()];}

/* ---- Vuelos y pasajeros (Amadeus) ---- */
var RE_AMA=/^\s*(?:\d+\s+)?[A-Z0-9]{2}\s*\d{1,4}\s+[A-Z]\s+\d{2}[A-Z]{3}\s+\d?\*?\s*[A-Z]{6}\s+[A-Z]{2}\d+/,RE_PAXA=/^\s*\d+\.\s*[A-Z'\-]+\/[A-Z]/;
var RE_VCOMP=/^\s*(?:\d+\s+)?[A-Z0-9]{2}\s*\d{1,4}\s+(?:[A-Z]\s+)?\d{1,2}[A-Za-z]{3}\s+(?:\d\*?\s*)?[A-Z]{3}\s*[-\/]?\s*[A-Z]{3}\s+/;
function sinPNR(txt){return (txt||'').split(/\r?\n/).filter(function(l){return !RE_AMA.test(l)&&!RE_VCOMP.test(l)&&!RE_PAXA.test(l)&&!/^\s*RP\/[A-Z0-9]+\//.test(l);}).join('\n');}
function parseVuelos(txt){
  var out=[],pax=[],warns=[];
  var re=/^\s*(?:\d+\s+)?([A-Z0-9]{2})\s*(\d{1,4})\s+[A-Z]\s+(\d{2})([A-Z]{3})\s+\d?\*?\s*([A-Z]{3})([A-Z]{3})\s+[A-Z]{2}\d+\s+(\d{4})\s+(\d{4})(?:\s+(\d{2})([A-Z]{3}))?/;
  txt.split(/\r?\n/).forEach(function(l){
    var m=l.match(re);
    if(m){
      var mes=MESES_EN.indexOf(m[4])+1;
      if(mes<1){warns.push('Mes no reconocido en: '+l.trim());return;}
      out.push({aero:m[1],num:m[2],d:+m[3],m:mes,from:m[5],to:m[6],dep:m[7].slice(0,2)+':'+m[7].slice(2),arr:m[8].slice(0,2)+':'+m[8].slice(2),
        arrD:m[9]?+m[9]:null,arrM:m[10]?MESES_EN.indexOf(m[10])+1:null});
      return;
    }
    var m2=l.match(/^\s*(?:\d+\s+)?([A-Z0-9]{2})\s*(\d{1,4})\s+(?:[A-Z]\s+)?(\d{1,2})([A-Za-z]{3})\s+(?:\d\*?\s*)?([A-Z]{3})\s*[-\/]?\s*([A-Z]{3})\s+(?:[A-Z]{2}\d+\s+)?(\d{1,2}):?(\d{2})\s*(?:hs?\s+)?(?:-\s*)?(\d{1,2}):?(\d{2})(?:\s*\+1)?(?:\s+(\d{2})([A-Z]{3}))?/);
    if(m2){var k2=m2[4].toLowerCase(),mes2=MES_TXT[k2];
      if(mes2){out.push({aero:m2[1],num:m2[2],d:+m2[3],m:mes2,from:m2[5],to:m2[6],dep:('0'+m2[7]).slice(-2)+':'+m2[8],arr:('0'+m2[9]).slice(-2)+':'+m2[10],
        arrD:m2[11]?+m2[11]:null,arrM:m2[12]?MESES_EN.indexOf(m2[12])+1:null});return;}}
    var pm,pr=/(\d+)\.\s*([A-ZÁÉÍÓÚÑ'\-]+)\/([A-ZÁÉÍÓÚÑ'\- ]+?)(?=\s{2,}|\s+\d+\.|$)/g;
    while((pm=pr.exec(l))){pax.push(titleCase(pm[3].replace(/\s+(MR|MRS|MS|MISS|MSTR|CHD|INF)\b/,''))+' '+titleCase(pm[2]));}
  });
  return {vuelos:out,pax:pax,warns:warns};
}

/* ---- Cotizaciones / confirmaciones de receptivos (formato libre) ---- */
var MES_TXT={ene:1,enero:1,jan:1,january:1,feb:2,febrero:2,february:2,mar:3,marzo:3,march:3,abr:4,abril:4,apr:4,april:4,may:5,mayo:5,jun:6,junio:6,june:6,jul:7,julio:7,july:7,ago:8,agosto:8,aug:8,august:8,sep:9,set:9,sept:9,septiembre:9,setiembre:9,september:9,oct:10,octubre:10,october:10,nov:11,noviembre:11,november:11,dic:12,diciembre:12,dec:12,december:12};
function kvCampos(lines){ // "Etiqueta:" en una línea y el valor en la siguiente, o "Etiqueta: valor"
  var kv={},i,l,m;
  for(i=0;i<lines.length;i++){
    l=lines[i];m=l.match(/^([A-Za-zÁÉÍÓÚÑáéíóúñºª°\.\s]{3,30}):\s*(.*)$/);if(!m)continue;
    var k=norm(m[1]).replace(/[º°ª\.]/g,'').replace(/\s+/g,' ').trim(),v=m[2].trim();
    if(!v){var j=i+1;while(j<lines.length&&!lines[j].trim())j++;if(j<lines.length&&!/:\s*$/.test(lines[j])&&!/^[A-Za-zÁÉÍÓÚÑáéíóúñº°\.\s]{3,30}:/.test(lines[j]))v=lines[j].trim();}
    if(!(k in kv))kv[k]=v;
  }
  return kv;
}
function anioDeTexto(txt){var m=txt.match(/\b(\d{1,2})\s+(?:de\s+)?([A-Za-zé]+)\s+(?:de\s+)?(20\d\d)\b/);if(m&&MES_TXT[m[2].toLowerCase()])return {y:+m[3],m:MES_TXT[m[2].toLowerCase()],d:+m[1]};m=txt.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/);if(m)return {y:+m[3],m:+m[2],d:+m[1]};m=txt.match(/\b(20\d\d)\b/);return m?{y:+m[1],m:1}:null;}
function limpiarPrecio(t){return t.replace(/\s+(sgl|dbl|tpl|single|doble|triple|usd|us\$|u\$s|\$|precio|neto|tarifa|por\s+pax)\b.*$/i,'').replace(/\s+\b[A-Z]{3}\b\s*$/,'').trim();}
var RE_LINEA_FECHA=/^[\s\-–•*·]*(?:(?:lun|mar|mi[eé]|jue|vie|s[aá]b|dom)[a-zéá]*\.?,?\s+)?(\d{1,2})[\s\-\/]*(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?|jan|apr|aug|dec)\.?\s*[\-–:]?\s*(.+)$/i;

/* ---- Itinerarios en tabla: "dd/mm/aa  descripción" con renglones de continuación ---- */
function ciudadPorCodigo(code){
  var C=norm(code),r=null;
  FOTOS.forEach(function(f){if(!r&&f.c.indexOf(C)>=0)r=f;});
  if(!r)FOTOS.forEach(function(f){if(!r&&f.a.some(function(a){return norm(a).indexOf(C)===0;}))r=f;});
  return r;
}
// El aeropuerto lleva el nombre de su ciudad (REC → Recife), no el del destino que lo usa (Porto de Galinhas).
function aptNombre(code,c){return (typeof APTC!=='undefined'&&APTC[code])||nombreDestino(c);}
function sumarDias(f,n){var d=new Date(Date.UTC(f.y,f.m-1,f.d+n));return {d:d.getUTCDate(),m:d.getUTCMonth()+1,y:d.getUTCFullYear()};}
function esTabla(txt){return txt.split(/\r?\n/).filter(function(l){return /^\s*\d{1,2}\/\d{1,2}\/\d{2,4}\s+\S/.test(l);}).length>=2;}
function parseTabla(txt,kindDef){
  var svs=[],noches={},ciudades=[],cur=null,city=null,last=null,warns=[];
  function key(f){return f.y*10000+f.m*100+f.d;}
  function linea(t,f){
    t=t.replace(/\s{2,}/g,' ').trim();if(!t||/^[-=_]{5,}$/.test(t)||/^fecha\s+descrip/i.test(t))return;
    var mh=t.match(/^(hotel|hostal|posada|pousada|lodge|resort|apart\s*hotel)\b\s*(.*)$/i);
    if(mh){noches[key(f)]={nombre:titleCase(t).replace(/\b(Nh|Hb|Ac|Ws|Gh|By)\b/g,function(x){return x==='By'?'by':x.toUpperCase();}),f:f,city:city};return;}
    var mi=t.match(/^incluye\s*:?\s*(.+)$/i);if(mi){if(last){last.det=(last.det?last.det+' · ':'')+'Incluye: '+mi[1].toLowerCase();}return;}
    if(/^(d[ií]a|ma[nñ]ana|tarde|noche)?\s*libre\b/i.test(t)||/^(ma[nñ]ana|tarde|d[ií]a) libre/i.test(t))return;
    var mc=t.match(/^([A-Z]{3})\s*:\s*/);if(mc){var cc=ciudadPorCodigo(mc[1]);if(cc){city=cc;if(ciudades.indexOf(cc)<0)ciudades.push(cc);}t=t.slice(mc[0].length);}
    var hora='',mt=t.match(/^(\d{1,2}[:.]\d{2})(?:\s*(?:a|-|–|hs\.?\s*a)\s*(\d{1,2}[:.]\d{2}))?\s*(hs\.?)?\s*/i);
    if(mt){hora=mt[2]?mt[1]+' a '+mt[2]+' hs':mt[1]+' hs';t=t.slice(mt[0].length);}
    var mtu=t.match(/^(am|pm|por la ma[nñ]ana|por la tarde|por la noche)\s*[:,-]?\s*/i);
    if(mtu){var tu=mtu[1].toLowerCase();hora=hora||({am:'Por la mañana',pm:'Por la tarde'}[tu]||tu.charAt(0).toUpperCase()+tu.slice(1));t=t.slice(mtu[0].length);}
    t=limpiarPrecio(t);if(t.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g,'').length<4)return;
    var kd=/privad/i.test(t)?'privado':(/regular|compartid|\bsib\b/i.test(t)?'regular':kindDef);
    t=t.replace(/\(\s*(privado|regular|compartido|sib)\s*\)/ig,'').trim();
    t=t.replace(/^[\-–:\s]+/,'');
    var vt=null,esAe=/\b(aeropuerto|aeroparque|airport|aeroporto)\b/i.test(t);
    if(esAe||/^(traslado|transfer|trf)\b/i.test(t)){var mv=t.match(/(?:^|[\s\-–])((?:[A-Z]{2}|[A-Z]\d|\d[A-Z]))\s?(\d{2,4})(?=[\s\-–]|$)/);
      if(mv){vt={aero:mv[1].toUpperCase(),num:mv[2]};t=t.replace(mv[0],' ').replace(/\s+[-–]\s+[-–]\s+/,' - ').replace(/\s{2,}/g,' ').replace(/^[\s\-–:]+|[\s\-–:]+$/g,'');}}
    if(esAe&&!/^(traslado|transfer|trf)\b/i.test(t)){var rl=rutaLibre(t);
      if(rl){var fr0=limLugar(rl[0]),to0=limLugar(rl[1]),tp0=/aeropuerto|airport|aeroporto/i.test(fr0)?'in':(/aeropuerto|airport|aeroporto/i.test(to0)?'out':'tr');
        last={tipo:tp0,kind:kd,rawFrom:fr0,rawTo:to0,f:f,city:city,hora:hora,ready:true,vref:vt};svs.push(last);return;}}
    if(/^(traslado|transfer|trf)\b/i.test(t)){
      var rt=t.replace(/^(traslado|transfer|trf)\s*(privado|regular|compartido)?\s*(de\s+)?/i,'');
      var ps=rt.split(/\s*\/\s*|\s+[-–>→]+\s+/);
      if(ps.length>=2){
        var fr=ps[0].trim(),to=ps.slice(1).join(' - ').trim();
        var tp=/aeropuerto|airport/i.test(fr)?'in':(/aeropuerto|airport/i.test(to)?'out':'tr');
        last={tipo:tp,kind:kd,rawFrom:fr,rawTo:to,f:f,city:city,hora:hora,ready:true,vref:vt};svs.push(last);return;
      }
    }
    var dm=destinoPorTexto(t);if(dm&&ciudades.indexOf(dm)<0&&(!ciudades.length||paisDe(dm)===paisDe(ciudades[0])))ciudades.push(dm);
    var ti=aplicarGlosario(titleCase(t)).replace(/^Embarque en (Tren .+?) con Destino (?:al Pueblo de |a la Ciudad de |al |a )(.+)$/,'$1 a $2');
    last={tipo:'exc',titulo:ti,f:f,city:city,det:hora,raw:t};svs.push(last);
  }
  txt.split(/\r?\n/).forEach(function(l){
    var m=l.match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(.*)$/);
    if(m){var y=+m[3];if(y<100)y+=2000;cur={d:+m[1],m:+m[2],y:y};linea(m[4],cur);return;}
    if(cur)linea(l,cur);
  });
  function hotelEn(f){var h=noches[key(f)];return h?h.nombre:'';}
  function lugarT(raw,s,esOrigen){
    var r=raw.trim(),c=s.city;
    if(/^hotel$/i.test(r)){var h=esOrigen?(hotelEn(sumarDias(s.f,-1))||hotelEn(s.f)):(hotelEn(s.f)||hotelEn(sumarDias(s.f,-1)));return h||'Hotel';}
    if(/^aeropuerto$/i.test(r))return 'Aeropuerto'+(c?' '+nombreDestino(c):'');
    var mae=r.match(/^(?:aeropuerto|aeroporto|airport)\s+(?:de\s+|del\s+|internacional\s+de\s+)?(.+)$/i);if(mae)return 'Aeropuerto '+titleCase(mae[1]);
    return titleCase(r).replace(/^Estacion\b/,'Estación').replace(/\bEstacion\b/g,'Estación');
  }
  svs.forEach(function(s){if(s.ready){s.from=lugarT(s.rawFrom,s,true);s.to=lugarT(s.rawTo,s,false);if(s.hora)s.det=s.hora;}});
  // agrupar noches consecutivas en un mismo hotel
  var ks=Object.keys(noches).sort(),grupos=[];
  ks.forEach(function(k){var n=noches[k],g=grupos[grupos.length-1];
    if(g&&g.nombre===n.nombre&&key(sumarDias(g.ult,1))===+k){g.ult=n.f;g.n++;}else grupos.push({nombre:n.nombre,f:n.f,ult:n.f,n:1});});
  grupos.forEach(function(g){svs.push({tipo:'hotel',hotel:g.nombre,det:[],noches:g.n,f:g.f,co:sumarDias(g.ult,1),ready:true});});
  return {svs:svs,ciudades:ciudades,warns:warns};
}

/* ---- Programas día por día: "📍 01/04/2027 · CUSCO – LLEGADA" con viñetas "•" debajo ---- */
var RE_PG_BUL=/^\s*[•●▪◦►➤✓✔✅*·\-–]\s*(\S.*)$/;
var RE_PG_EXC=/\b(excursi[oó]n|city\s*tour|tour|visita\s+guiada|paseo|full\s*day|half\s*day|navegaci[oó]n|crucero)\b/i;
var RE_PG_STOP=/^(?:.*?,\s*)?(?:visita\s+(?:a|al)|continuaci[oó]n\s+(?:hacia|a|al)|parada\s+en|recorrido\s+por|conoceremos|conocer)\s+(.+)$/i;
var PG_IDIOMA={espanol:'español',portugues:'portugués',ingles:'inglés',italiano:'italiano',frances:'francés',aleman:'alemán',bilingue:'bilingüe'};
function pgHdr(l){ // la fecha abre el renglón (después de un emoji o de "Día 1") y la separa un "·", "–", "-", ":" o "|"
  var m=l.match(/^([^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]*(?:d[ií]a\s*\d{1,2}\s*[·:\-–—|]?\s*)?)(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*([·:\-–—|])?\s*(.*)$/i);
  if(!m||!(m[1].trim()||m[5]))return null;
  var y=+m[4];if(y<100)y+=2000;
  return {f:{d:+m[2],m:+m[3],y:y},tit:m[6].trim()};
}
function esPrograma(txt){
  var h=0,b=0,dentro=false;
  txt.split(/\r?\n/).forEach(function(l){if(pgHdr(l)){h++;dentro=true;}else if(dentro&&RE_PG_BUL.test(l))b++;});
  return h>=2&&b>=h;
}
function pgCampos(txt){ // "👥 Pax/Grupo: …", "🔢 Cantidad: 2 pasajeros", "🚐 Servicios: Compartido" (antes del primer día)
  var kv={},fin=false;
  txt.split(/\r?\n/).forEach(function(l){if(fin)return;if(pgHdr(l)){fin=true;return;}
    var m=l.match(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ]*([A-Za-zÁÉÍÓÚÑáéíóúñ\/ ]{3,30}):\s*(.+)$/);if(m){var k=norm(m[1]);if(!(k in kv))kv[k]=m[2].trim();}});
  return kv;
}
function pgLugar(s){s=String(s||'').replace(/\s*\([^)]*\)\s*/g,' ').replace(/[\s.,;:]+$/,'').replace(/\s{2,}/g,' ').trim();return s&&s===s.toUpperCase()?titleCase(s):s;}
function pgPropio(s){ // "la impresionante Laguna Humantay" → "Laguna Humantay"; "la ciudadela inca" → ""
  var ws=String(s||'').trim().split(/\s+/),i=0;
  while(i<ws.length&&!/^[A-ZÁÉÍÓÚÑ(]/.test(ws[i]))i++;
  return ws.slice(i).join(' ');
}
function pgLista(s){ // "los complejos de Sacsayhuamán, Qenqo, Puka Pukara y Tambomachay, importantes…" → [Sacsayhuamán, Qenqo, Puka Pukara, Tambomachay]
  var out=[],ps=pgPropio(String(s||'').replace(/[.;]+\s*$/,'')).split(/\s*,\s*/);
  for(var i=0;i<ps.length;i++){var p=ps[i].replace(/^(?:y|e)\s+/,'').replace(/^(?:el|la|los|las)\s+/,'');
    if(!/^[A-ZÁÉÍÓÚÑ]/.test(p))break;
    p=p.replace(/\s+(?:donde|para|que|ubicad[oa]s?|situad[oa]s?|considerad[oa]s?)\b.*$/,'');
    p.split(/\s+(?:y|e)\s+(?=[A-ZÁÉÍÓÚÑ])/).forEach(function(q){q=q.trim();if(q&&out.indexOf(q)<0)out.push(q);});}
  return out;
}
function yLista(a){return a.length<2?(a[0]||''):a.slice(0,-1).join(', ')+' y '+a[a.length-1];}
function pgPunto(b){ // "en el aeropuerto de Cusco" → {k:'aeropuerto',n:'Cusco'}
  var m=b.match(/\b(aeropuerto|terminal(?:\s+terrestre|\s+de\s+buses)?|estaci[oó]n(?:\s+ferroviaria|\s+de\s+tren|\s+del\s+tren)?|puerto|muelle)\b/i);if(!m)return null;
  var k=/^aerop/i.test(m[1])?'aeropuerto':(/^estaci/i.test(m[1])?'estacion':(/^terminal/i.test(m[1])?'terminal':'puerto'));
  var r=b.slice(m.index+m[0].length).match(/^\s*(?:internacional\s+)?(?:de|del)\s+(?:la\s+ciudad\s+de\s+)?([A-ZÁÉÍÓÚÑ][^\s,.;()]*(?:\s+(?:de\s+|del\s+)?[A-ZÁÉÍÓÚÑ][^\s,.;()]*)*)/);
  return {k:k,n:r?r[1]:''};
}
function pgEtiqueta(p,ciudad){
  if(p.k==='aeropuerto')return 'Aeropuerto'+((p.n||ciudad)?' '+(p.n||ciudad):'');
  if(p.k==='estacion')return p.n?'Estación '+p.n:'Estación de tren';
  if(p.k==='terminal')return 'Terminal'+(p.n?' '+p.n:(ciudad?' '+ciudad:''));
  return 'Puerto'+(p.n?' '+p.n:(ciudad?' '+ciudad:''));
}
function pgSegmentos(tit,excl){ // "CUSCO – CITY TOUR Y CUATRO RUINAS / SALIDA" → ["City Tour y Cuatro Ruinas"]
  return String(tit||'').split(/\s*(?:\/|–|—|\|)\s*|\s+-\s+/).map(function(s){return s.trim();}).filter(function(s){
    return s&&!/^(llegada|salida|regreso|retorno|d[ií]a\s+libre|libre|traslados?|fin\s+de\s+(?:los\s+|nuestros\s+)?servicios)$/i.test(s)&&!excl.some(function(c){return norm(c)===norm(pgLugar(s));});
  }).map(pgLugar);
}
function pgNombre(f,txt){ // respeta cómo lo escribe el programa: "Cusco" y no "Cuzco"
  var T=' '+norm(txt).replace(/[^A-Z0-9]+/g,' ')+' ';
  if(T.indexOf(' '+norm(f.n)+' ')>=0)return nombreDestino(f);
  var a=f.a.filter(function(x){return T.indexOf(' '+norm(x)+' ')>=0;}).sort(function(x,y){return y.length-x.length;})[0];
  return a?titleCase(a):nombreDestino(f);
}
function pgAltura(b){var m=b.match(/(aproximadamente\s+a\s+|aprox\.?\s*a?\s*|m[aá]s\s+de\s+|a\s+)?(\d{1,2}[.,]\d{3}|\d{4})\s*(?:metros|m)\b\.?\s*(?:sobre\s+el\s+nivel\s+del\s+mar|s\.?\s?n\.?\s?m\.?|msnm)/i);
  if(!m)return '';var n=m[2].replace(',','.');if(/^\d{4}$/.test(n))n=n.charAt(0)+'.'+n.slice(1);
  return (/m[aá]s/i.test(m[1]||'')?'más de ':(/aprox/i.test(m[1]||'')?'aprox. ':''))+n+' msnm';}
function parsePrograma(txt,kindDef){
  var dias=[],cur=null,warns=[],svs=[];
  txt.split(/\r?\n/).forEach(function(l){
    var h=pgHdr(l);if(h){cur={f:h.f,tit:h.tit,bs:[]};dias.push(cur);return;}
    if(!cur)return;var t=l.trim();if(!t||/^[─━═=_\-–·.]{4,}$/.test(t))return;
    var mb=t.match(RE_PG_BUL);cur.bs.push((mb?mb[1]:t).trim());
  });
  // noches por ciudad ("Alojamiento en Cusco.")
  var noches={},ciudades=[];
  dias.forEach(function(d){d.bs.forEach(function(b){var m=b.match(/^(?:alojamiento|pernocte|noche)\s+(?:en|:)\s*(?:el\s+)?(?:hotel\b[^,.]*?\ben\s+)?(.+)$/i);if(m){d.noche=pgLugar(m[1]);}});
    if(d.noche){noches[iso(d.f)]=d.noche;if(ciudades.indexOf(d.noche)<0)ciudades.push(d.noche);}});
  function nocheDe(f){return noches[iso(f)]||'';}
  function nochePrev(f){return noches[iso(sumarDias(f,-1))]||'';}
  function hotelEn(c){return c?'Hotel en '+c:'Hotel';}
  dias.forEach(function(d){
    var libre=/\blibre\b/i.test(d.tit)||d.bs.some(function(b){return /^d[ií]a\s+libre\b/i.test(b);});
    var exc=null,lleg=null,pend=null,origenTren='',hint='',hechos=0,f=d.f,excl=ciudades.slice();
    function push(s){s.f=f;s.raw='';s.ord=svs.length;svs.push(s);hechos++;return s;}
    function tr(from,to,kd){var a=/^aeropuerto/i.test(from),b=/^aeropuerto/i.test(to);return push({tipo:a?'in':(b?'out':'tr'),kind:kd||kindDef,from:from,to:to,ready:true});}
    function cerrarPend(){if(pend){tr(pend.from,hotelEn(nocheDe(f)||nochePrev(f)),pend.kd);pend=null;}}
    d.bs.forEach(function(b){
      if(/\bopcional\b/i.test(b))return;
      var kd=/privad/i.test(b)?'privado':(/compartid|regular/i.test(b)?'regular':kindDef);
      var alHotel=/\btraslado\s+(?:al|hacia\s+el|hasta\s+el|a\s+su)\s+hotel\b/i.test(b);
      if(/\b(recepci[oó]n|bienvenida|asistencia)\b/i.test(b)&&pgPunto(b)){
        var p=pgPunto(b),from=(p.k==='estacion'&&!p.n&&lleg)?lleg:pgEtiqueta(p,nocheDe(f));
        pend={from:from,kd:kd};if(alHotel)cerrarPend();return;}
      if(alHotel){if(!pend){var o=lleg||(svs.length===0?'Aeropuerto'+(nocheDe(f)?' '+nocheDe(f):''):'');if(!o)return;pend={from:o,kd:kd};}cerrarPend();return;}
      var mo=b.match(/\btraslado\s+(?:hacia|al|a|hasta)\s+(?:el\s+|la\s+)?(?=aeropuerto|terminal|estaci[oó]n|puerto|muelle)/i);
      if(mo){var q=pgPunto(b.slice(mo.index)),et=pgEtiqueta(q,nochePrev(f)||nocheDe(f));
        if(q.k!=='aeropuerto'){origenTren=q.n||'';if(exc)return;}
        cerrarPend();tr(hotelEn(nochePrev(f)||nocheDe(f)),et,kd);return;}
      if(/\btren\b/i.test(b)&&!/\bincluid[oa]s?\b/i.test(b)){
        var mn=b.match(/\b(?:[Tt]ren|TREN)\s+([A-ZÁÉÍÓÚÑ][^\s,.;]*(?:\s+(?:(?:o|y|\/)\s+)?[A-ZÁÉÍÓÚÑ][^\s,.;]*)*)/),nom=mn?mn[1].trim():'';
        var resto=mn?b.slice(mn.index+mn[0].length):b.slice(b.search(/\btren\b/i)+4);
        var md=resto.match(/\b(?:hacia|hasta|al|a|con\s+destino\s+(?:a|al)|rumbo\s+a)\s+(?:la\s+|el\s+)?(.+?)\s*(?:[.,;]|$)/i),to='';
        if(md){var dd=md[1];if(/^estaci[oó]n/i.test(dd)){var nn=pgPropio(dd.replace(/^estaci[oó]n\s+(?:ferroviaria\s+|de\s+tren\s+|del\s+tren\s+)?(?:de\s+|del\s+)?/i,''));to=nn?'Estación '+pgLugar(nn):'Estación de tren';}else to=pgLugar(pgPropio(dd))||pgLugar(dd);}
        var fr=origenTren||nochePrev(f)||'';
        cerrarPend();exc=null;
        push({tipo:'exc',titulo:'Tren'+(nom?' '+nom:''),from:fr||'—',to:to||'—',ready:!!(fr||to),det:''});
        lleg=to?(/^estaci/i.test(to)?to:'Estación '+to):'Estación de tren';origenTren='';return;}
      if(/^(?:alojamiento|pernocte)\b/i.test(b))return;
      var mt=b.match(/^(salida\s+(?:muy\s+)?temprano|por\s+la\s+(?:ma[nñ]ana|tarde|noche))\b/i),mh=b.match(/\b(?:a\s+las\s+)?(\d{1,2})[:.](\d{2})\s*(?:hs?|horas)?\b/i);
      var mi=b.match(/^(.+?)\s+incluid[oa]s?\b/i)||b.match(/^incluye\s*:?\s*(.+?)\.?$/i);
      if(!libre&&RE_PG_EXC.test(b)&&!(mi&&!RE_PG_EXC.test(mi[1]))&&!RE_PG_STOP.test(b)){
        var mk=b.match(RE_PG_EXC),dur=/d[ií]a\s+completo|full\s*day/i.test(b)?'Full Day':(/medio\s+d[ií]a|half\s*day/i.test(b)?'Half Day':'');
        var rs=b.slice(mk.index+mk[0].length).replace(/^\s*(?:(?:compartid[oa]|privad[oa]|regular|guiad[oa]|en\s+(?:espa[nñ]ol|portugu[eé]s|ingl[eé]s|italiano|franc[eé]s|alem[aá]n|biling[uü]e)|de\s+(?:d[ií]a\s+completo|medio\s+d[ií]a)|full\s*day|half\s*day)\s*)+/i,'');
        var mob=rs.match(/^(?:por|hacia|a|al|en|para|rumbo\s+a|con\s+destino\s+a|de)\s+(.+)$/i),obj='';
        if(mob){obj=pgPropio(mob[1].split(/\s*[,.;]\s*/)[0].replace(/^(?:el|la|los|las|del|al)\s+/i,''));
          var al=mob[1].match(/tambi[eé]n\s+(?:conocid[oa]|llamad[oa])\s+como\s+(?:el\s+|la\s+)?([A-ZÁÉÍÓÚÑ][^,.;]*)/);if(obj&&al)obj+=' ('+al[1].trim()+')';}
        // sin preposición: "City tour colonial y moderno por Lima, visitando…" → lo que sigue al nombre del paseo
        var cola=mob?'':rs.split(/\s*[,.;]\s*/)[0].replace(/\s+(?:visitando|recorriendo|conociendo|disfrutando|donde|para)\b.*$/i,'').trim();
        if(cola.split(/\s+/).length>8)cola='';
        var segs=pgSegmentos(d.tit,excl),ti;
        if(/city\s*tour/i.test(mk[1]))ti=segs.filter(function(s){return /city\s*tour/i.test(s);})[0]||(cola?titleCase('City Tour '+cola):('City Tour'+(obj?' '+obj:'')));
        else if(cola&&!obj)ti=titleCase((dur&&norm(mk[1]).indexOf(norm(dur))<0?dur+' ':'')+mk[1]+' '+cola);
        else{if(!obj)obj=segs.filter(function(s){return !/city\s*tour/i.test(s);})[0]||'';
          var kw=norm(mk[1]);
          ti=/VISITA/.test(kw)?'Visita guiada'+(obj?' a '+obj:''):(dur?dur+(obj?' '+obj:''):(/NAVEGACION|CRUCERO/.test(kw)?titleCase(mk[1])+(obj?' por '+obj:''):(/^TOUR/.test(kw)?'Tour':(/PASEO/.test(kw)?'Paseo':'Excursión'))+(obj?' a '+obj:'')));}
        exc=push({tipo:'exc',titulo:aplicarGlosario(ti),hint:mt?mt[1].charAt(0).toUpperCase()+mt[1].slice(1).toLowerCase():(mh?('0'+mh[1]).slice(-2)+':'+mh[2]+' hs':hint),paradas:[],incl:[],guia:'',cam:false,alt:''});hint='';
        var mca=b.match(/\bcon\s+(.+?)\s+incluid[oa]s?\b/i);if(mca)exc.incl.push(mca[1]);
        var mvi=b.match(/\b(?:visitando|recorriendo|conociendo)\s+(.+)$/i);if(mvi)exc.paradas=pgLista(mvi[1]);
      }else if(mt&&!libre){hint=mt[1].charAt(0).toUpperCase()+mt[1].slice(1).toLowerCase();}
      if(!exc&&!libre){var ms0=b.match(RE_PG_STOP);if(ms0&&pgLista(ms0[1]).length)exc=push({tipo:'exc',titulo:'',paradas:[],incl:[],guia:'',cam:false,alt:'',hint:hint});}
      if(!exc)return;
      var mg=b.match(/\b(?:guiad[oa]|gu[ií]a)\s+(?:en\s+)?(espa[nñ]ol|portugu[eé]s|ingl[eé]s|italiano|franc[eé]s|alem[aá]n|biling[uü]e)\b/i);
      if(mg&&!exc.guia)exc.guia=PG_IDIOMA[norm(mg[1]).toLowerCase()]||mg[1].toLowerCase();
      if(/\b(caminata|a\s+pie|trekking|senderismo)\b/i.test(b))exc.cam=true;
      if(!exc.alt)exc.alt=pgAltura(b);
      if(mi&&!RE_PG_EXC.test(mi[1])){var it0=mi[1].replace(/^(?:a\s+la\s+hora\s+coordinada|por\s+la\s+(?:ma[nñ]ana|tarde))\s*,\s*/i,'').trim();exc.incl.push(it0.charAt(0).toLowerCase()+it0.slice(1));return;}
      var ms=b.match(RE_PG_STOP);if(ms)pgLista(ms[1]).forEach(function(x){if(exc.paradas.indexOf(x)<0)exc.paradas.push(x);});
    });
    cerrarPend();
    var resto=d.bs.filter(function(b){return !/^(?:alojamiento|pernocte|desayuno|fin\s+de)/i.test(b)&&!/\blibre\b/i.test(b);});
    if(!hechos&&!libre&&resto.length)warns.push('El '+f.d+'/'+f.m+' ('+(pgLugar(d.tit)||'sin título')+') no reconocí servicios: revisalo y, si hace falta, cargalo a mano.');
  });
  // armar el detalle de cada paseo
  svs.forEach(function(s){
    if(s.tipo!=='exc'||!s.paradas)return;
    if(!s.titulo)s.titulo='Visita a '+yLista(s.paradas.splice(0));
    if(s.guia&&s.guia!=='español')warns.push('El '+s.f.d+'/'+s.f.m+' "'+s.titulo+'" figura con guía en '+s.guia+': confirmá el idioma con el operador.');
    s.det=[s.hint,s.guia?'Guía en '+s.guia:'',s.paradas.length?'Visitas: '+yLista(s.paradas):'',s.cam?'Caminata'+(s.alt?' hasta '+s.alt:''):'',s.incl.length?'Incluye: '+yLista(s.incl):''].filter(Boolean).join(' · ');
    ['hint','guia','paradas','cam','alt','incl'].forEach(function(k){delete s[k];});
  });
  // hoteles: noches seguidas en la misma ciudad
  var ks=Object.keys(noches).sort(),grupos=[];
  ks.forEach(function(k){var c=noches[k],g=grupos[grupos.length-1],fk={y:Math.floor(k/1e4),m:Math.floor(k/100)%100,d:k%100};
    if(g&&g.c===c&&iso(sumarDias(g.ult,1))===+k){g.ult=fk;g.n++;}else grupos.push({c:c,f:fk,ult:fk,n:1});});
  grupos.forEach(function(g){svs.push({tipo:'hotel',hotel:hotelEn(g.c),det:[],noches:g.n,f:g.f,co:sumarDias(g.ult,1),ready:true,ord:1e6});});
  // destinos para el título y la foto
  var ds=[];
  dias.forEach(function(d){[d.noche].concat(String(d.tit).split(/\s*(?:\/|–|—|\|)\s*|\s+-\s+/)).forEach(function(s){var x=s?destinoPorTexto(s):null;if(x&&ds.indexOf(x)<0&&(!ds.length||paisDe(x)===paisDe(ds[0])))ds.push(x);});});
  var nm=[];ds.forEach(function(x){var n=pgNombre(x,txt);if(nm.indexOf(n)<0)nm.push(n);});
  return {svs:svs,ciudades:ds,destTitulo:yLista(nm),warns:warns};
}

/* ---- Pedidos en texto libre: vuelos en bloques, cadena de traslados, nombres sueltos ---- */
function anioFuturo(d,m){var h=new Date(),y=h.getFullYear();if(m<h.getMonth()+1||(m===h.getMonth()+1&&d<h.getDate()))y++;return y;}
var AL_EXTRA={'SKY':'H2','SKY AIRLINE':'H2','JETSMART':'JA','JET SMART':'JA','LATAM':'LA','GOL':'G3','AZUL':'AD','COPA':'CM','AVIANCA':'AV','AEROLINEAS':'AR','AEROLINEAS ARGENTINAS':'AR','FLYBONDI':'FO','IBERIA':'IB','AIR EUROPA':'UX','AMERICAN':'AA','UNITED':'UA','DELTA':'DL','AEROMEXICO':'AM','ARAJET':'DM','BOA':'OB','PARANAIR':'ZP','ITA':'AZ','TURKISH':'TK','EMIRATES':'EK','AIR FRANCE':'AF','KLM':'KL','LUFTHANSA':'LH','QATAR':'QR','WINGO':'P5','VIVA':'VB','VOLARIS':'Y4','SURINAM':'PY','CARIBBEAN':'BW','INTERJET':'4O'};
var AL_ALIAS=null;
function aliasAerolineas(){if(AL_ALIAS)return AL_ALIAS;var m={};if(typeof AIRN!=='undefined')Object.keys(AIRN).forEach(function(c){var n=norm(AIRN[c]).replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();if(n.length>3&&!m[n])m[n]=c;var n2=n.replace(/\s+(AIRLINES?|AIRWAYS|LINHAS AEREAS|LINEAS AEREAS)$/,'');if(n2.length>3&&!m[n2])m[n2]=c;});Object.keys(AL_EXTRA).forEach(function(k){m[k]=AL_EXTRA[k];});AL_ALIAS=Object.keys(m).sort(function(a,b){return b.length-a.length;}).map(function(k){return [k,m[k]];});return AL_ALIAS;}
function codAerolinea(l){ // "Aerolíneas Argentinas 1850" / "vuelo Sky 1815" -> "AR 1850"
  var L=norm(l).replace(/[^A-Z0-9:\/\- ]/g,' ');var A=aliasAerolineas();
  for(var i=0;i<A.length;i++){var re=new RegExp('\\b'+A[i][0].replace(/ /g,'\\s+')+'\\s*(?:VUELO|VLO|NRO|N|#)?\\s*(\\d{1,4})\\b');var m=L.match(re);if(m)return {c:A[i][1],n:m[1],t:L.replace(m[0],' ')};}
  return null;
}
function quitarVuelo(t){return (t||'').replace(/\b(?:vuelo|vlo|flight)\b\.?\s*(?:n[°ºro]*\.?\s*)?/ig,' ').replace(/\b(?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{2,4}\b/g,' ').replace(/\b\d{1,2}[:.]\d{2}\s*(?:hs?)?\b/g,' ').replace(/\b[A-Z]{3}\s*-\s*[A-Z]{3}\b/g,' ').replace(/\s{2,}/g,' ').replace(/[\s,\-–]+$/,'').trim();}
function vuelosLibres(txt){
  var out=[],cur=null,dir='';txt=sinPNR(txt);
  function cerrar(){if(cur&&(cur.from&&(cur.num||cur.dep)||cur.num&&cur.d))out.push(cur);cur=null;}
  txt.split(/\r?\n/).forEach(function(l0){
    var l=l0.trim();if(!l){return;}
    if(/vuelos?\s+de\s+(llegada|ida)|^llegada\b|^ida\b/i.test(l)&&!/\d/.test(l)){cerrar();dir='in';return;}
    if(/vuelos?\s+de\s+(salida|regreso|vuelta)|^salida\b|^regreso\b/i.test(l)&&!/\d/.test(l)){cerrar();dir='out';return;}
    var rest=l,tk={},ca=codAerolinea(l);if(ca)rest=ca.t;
    var dl=/\b(llegada|arribo|arriba|llega|ida)\b/i.test(l)?'in':(/\b(salida|regreso|vuelta|sale|retorno)\b/i.test(l)?'out':'');
    var md=rest.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);if(md){tk.f=md;rest=rest.replace(md[0],' ');}
    var mr=rest.match(/\b([A-Z]{3})\s*[-–\/>→]+\s*([A-Z]{3})\b/);if(mr){tk.r=mr;rest=rest.replace(mr[0],' ');}
    var mt=rest.match(/\b(\d{1,2})[:.](\d{2})\s*(?:hs?\.?(?![A-Za-z0-9]))?/i);if(mt){tk.t=mt;rest=rest.replace(mt[0],' ');var mt2=rest.match(/\b(\d{1,2})[:.](\d{2})\s*(?:hs?\.?(?![A-Za-z0-9]))?/i);if(mt2){tk.t2=mt2;rest=rest.replace(mt2[0],' ');}}
    if(ca)tk.v=[null,ca.c,ca.n];else{var mv=rest.match(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{1,4})\b/);if(mv){tk.v=mv;rest=rest.replace(mv[0],' ');}}
    var letras=rest.replace(/\b(vuelos?|vlo|hs|hrs|horas?|sale|salida|llega|llegada|arribo|ida|regreso|vuelta|retorno|de|del|a|al|el|la|en|con|y|nro|n°|aeropuerto|horario)\b/gi,'').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g,'');
    var n=Object.keys(tk).length;
    if(!n||(letras.length>2&&!tk.r&&!(tk.v&&(tk.f||tk.t)))){if(cur&&(cur.from||cur.num))cerrar();return;}
    if(!cur||(tk.f&&cur.d)||(tk.r&&cur.from)||(tk.v&&cur.num))cerrar();
    if(!cur)cur={aero:'',num:'',d:null,m:null,from:'',to:'',dep:'',arr:'',dir:dl||dir,libre:true};else if(dl&&!cur.dir)cur.dir=dl;
    if(tk.f){cur.d=+tk.f[1];cur.m=+tk.f[2];if(tk.f[3]){var y=+tk.f[3];cur.y=y<100?y+2000:y;}}
    if(tk.r){cur.from=tk.r[1];cur.to=tk.r[2];}
    if(tk.t)cur.dep=('0'+tk.t[1]).slice(-2)+':'+tk.t[2];if(tk.t2)cur.arr=('0'+tk.t2[1]).slice(-2)+':'+tk.t2[2];
    if(tk.v){cur.aero=tk.v[1];cur.num=tk.v[2];}
  });
  cerrar();
  return out.filter(function(v){return v.d&&v.m;});
}
function ciudadLibre(t,ctx){ // "Arraial", "Rio", "Copacabana"... con desempate por contexto
  var T=norm(t);if(!T)return null;
  var d=destinoPorTexto(t);if(d)return d;
  if(/^ARRAIAL$/.test(T)){var c=norm(ctx);var n=/PORTO SEGURO|TRANCOSO|BPS|AJUDA/.test(c)?"Arraial d'Ajuda":'Arraial do Cabo';var r=null;FOTOS.forEach(function(f){if(!r&&f.n===n)r=f;});return r;}
  return ciudadPorCodigo(T.length===3?T:'')||null;
}
function nombresSueltos(rawL){ // bloque de nombres debajo de "4 ADT" / "Pasajeros:"
  rawL=rawL.map(function(l){var t=String(l||'').split(/\t+/).map(function(x){return x.trim();}).filter(Boolean);return t.length===2&&!/\d/.test(l)?t[1]+' '+t[0]:l;}); // "APELLIDO<TAB>NOMBRE" de una planilla
  var EDAD=/\s*\((?:\s*\d{1,2}\s*(?:a[nñ]os?|yrs?|y\.?o\.?)?|chd|inf|adt|menor|ni[nñ][oa]|beb[eé])[^)]*\)\s*$/i;
  var out=[],i,j,EXC=/\b(vuelo|vuelos|fecha|horario|hotel|traslado|transfer|aeropuerto|llegada|salida|numero|contacto|solicitar|quer[ií]a|gracias|saludos|hola|buen[oa]s?)\b/i;
  for(i=0;i<rawL.length;i++){
    if(!/^(\d+\s*(adt|adultos?|paxs?|pasajeros?|chd|ni[nñ]os?|inf)\b.*|pasajeros?\s*:?\s*|nombres?\s*:?\s*)$/i.test(rawL[i]))continue;
    for(j=i+1;j<rawL.length;j++){var l=rawL[j];if(!l){if(out.length)break;continue;}
      if(/^\d+\s*(adt|chd|inf|ni[nñ]os?)\b/i.test(l))continue;
      l=l.replace(EDAD,'').trim();
      if(!/^[A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+(\s+[A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+){1,4}$/.test(l)||EXC.test(l))break;
      out.push(titleCase(l));}
    if(out.length)break;
  }
  if(!out.length){ // renglones seguidos que son nombres, sin "Pasajeros:" arriba
    var run=[],best=[];
    var esNom=function(l){var x=l.replace(/\s*[-–:,]?\s*(?:tel\.?|cel\.?)?\s*\+?\d[\d\s\-]{6,}\d\s*$/i,'').replace(EDAD,'').trim();return x&&!/[:\d]/.test(x)&&/^[A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+(\s+[A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+){1,4}$/.test(x)&&!EXC.test(x)&&!RE_TRF.test(x)&&!RE_EXC.test(x)&&!destinoPorTexto(x)?x:'';};
    for(i=0;i<=rawL.length;i++){var nn=i<rawL.length?esNom(rawL[i]):'';if(nn)run.push(titleCase(nn));else{if(run.length>best.length)best=run;run=[];}}
    if(best.length>=2)out=best;
  }
  if(!out.length)for(i=0;i<rawL.length&&!out.length;i++){var ps=rawL[i].split(/\s*(?:\/|,|;|\s+y\s+|\s+e\s+|\s+-\s+)\s*/);
    if(ps.length>=2&&ps.length<=8&&!EXC.test(rawL[i])&&!/\d/.test(rawL[i])&&ps.every(function(x){return /^[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+(\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\.]+){1,3}$/.test(x)&&!destinoPorTexto(x);}))out=ps.map(titleCase);}
  return out;
}

/* ---- Texto libre: fechas "02sep", "12 sep", "2 de septiembre", "02/09" y servicios en cualquier orden ---- */
var RE_FECHA_LIBRE=/(?:^|[^A-Za-z0-9])(\d{1,2})\s*(?:de\s+)?(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sept?(?:iembre)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?|jan(?:uary)?|apr(?:il)?|aug(?:ust)?|dec(?:ember)?)\.?(?![A-Za-z])(?:\s*(?:de\s+|\/\s*)?(20\d\d))?/i;
function fechaLibre(l,anio,ref){
  var f=fechaDe(l,anio);if(f)return f;
  var m=l.match(RE_FECHA_LIBRE);if(!m)return null;
  var k=m[2].toLowerCase(),mes=MES_TXT[k]||MES_TXT[k.slice(0,3)],d=+m[1];if(!mes||d<1||d>31)return null;
  var y=m[3]?+m[3]:(anio||(ref&&ref.y)||anioFuturo(d,mes));if(!m[3]&&!anio&&ref&&ref.y&&mes<ref.m)y=ref.y+1;
  return {d:d,m:mes,y:y,raw:m[0].replace(/^[^0-9]/,'')};
}
var RE_TRF=/\b(tfr|trf|trasl\w*|transfers?|in|out)\b/i,RE_EXC=/\b(excursi\w*|tour|paseo|visita|full\s*day|half\s*day|city|entrada|ticket|catamar\w*|buggy|navegaci\w*|snorkel\w*|degustaci\w*)\b/i;
function rutaLibre(cu){ // "desde X a Y", "de X a Y", "X a hotel Y", "X - Y", "X / Y", "X → Y"
  var m=cu.match(/\bdesde\s+(?:el\s+|la\s+)?(.+?)\s+(?:a|al|a\s+la|hasta|hacia|para)\s+(?:el\s+|la\s+)?(.+)$/i)
    ||cu.match(/^(?:de|del)\s+(?:el\s+|la\s+)?(.+?)\s+(?:a|al|a\s+la|hasta|hacia)\s+(?:el\s+|la\s+)?(.+)$/i)
    ||cu.match(/^(.+?)\s+(?:a|al|a\s+la|hasta|hacia)\s+(?:el\s+|la\s+)?((?:hotel|aeropuerto|aeroparque|aeroporto|airport|pousada|posada|resort|puerto|terminal|estaci[oó]n|muelle)\b.+)$/i);
  if(!m)m=cu.match(/^((?:aeropuerto|aeroparque|aeroporto|airport)\b.+?)\s+(?:a|al|hasta|hacia)\s+(?:el\s+|la\s+)?(.+)$/i)||cu.match(/^(.+?)\s+(?:a|al|hasta|hacia)\s+(?:el\s+|la\s+)?((?:aeropuerto|aeroparque|aeroporto|airport)\b.*)$/i);
  if(m)return [m[1],m[2]];
  else{var ps=cu.split(/\s*\/\s*|\s+[-–>→]+\s+|\s*→\s*/).filter(Boolean);if(ps.length>=2)return [ps[0],ps.slice(1).join(' - ')];}
  return null;

}
function limLugar(x){x=quitarVuelo(limpiarPrecio(x||'')).replace(/[\s.,;:]+$/,'').trim();var ma=x.match(/^(.+?)\s+(?:international\s+)?(?:airport|aeroporto|aeropuerto)$/i);if(ma)x='Aeropuerto '+ma[1];return x.replace(/^(?:aeroporto|airport)\b\s*(?:de\s+|of\s+)?/i,'Aeropuerto ');}
var RE_AERO=/\b(aeropuerto|aeroporto|airport|aeroparque)\b/i;
function codsDe(p){ // aeropuertos que nombra un tramo: "Aeropuerto de Recife" → [REC]; "Aeropuerto Rio" → [GIG,SDU,RIO]
  var cs=[],d=destinoPorTexto(p);if(d)cs=cs.concat(d.c);
  var P=' '+norm(p).replace(/[^A-Z]/g,' ').replace(/\s+/g,' ')+' ';
  if(typeof APTC!=='undefined')Object.keys(APTC).forEach(function(c){var n=norm(APTC[c]).replace(/[^A-Z]/g,' ').replace(/\s+/g,' ').trim();if(n.length>=4&&P.indexOf(' '+n+' ')>=0&&cs.indexOf(c)<0)cs.push(c);});
  var m=String(p).match(/\b([A-Z]{3})\b/);if(m&&typeof APTC!=='undefined'&&APTC[m[1]]&&cs.indexOf(m[1])<0)cs.push(m[1]);
  return cs;
}
function rutaSinFecha(l){ // "Aeropuerto Recife - Hotel Grand Oca Maragogi - Aeropuerto de Recife" sin fecha: los tramos del traslado
  if(/\d{1,2}\/\d{1,2}|\b\d{1,2}\s*(?:de\s+)?(?:ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic|jan|apr|aug|dec)[a-z]*\b/i.test(l))return null;
  var pre=l.match(/^[\s\-–•*·]*(?:(?:necesito|necesitamos|quiero|queremos|solicito|solicitamos|reservar|cotizar|pedido\s+de|favor\s+de)\s+)*(?:(?:los\s+|el\s+)?(?:traslados?|transfers?|trf|tfr)\s*(?:privados?|regular(?:es)?|compartidos?)?\s*)?((?:in\s*(?:\+|y|\/|-|e)\s*out|ida\s+y\s+vuelta)\s*)?(?:(?:de(?:sde)?|en)\s+|:\s*)?/i);
  var t=l.slice(pre?pre[0].length:0).trim();
  var ps=t.split(/\s+[-–>]+\s+|\s*\/\s*|\s*→\s*/).map(function(x){return x.replace(/^(?:desde|hasta|al?|de|del)\s+/i,'').replace(/[\s.,;:]+$/,'').trim();}).filter(Boolean);
  if(ps.length<2||ps.length>6||!ps.every(function(x){return x.length<=70&&/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(x);}))return null;
  // "Traslado IN/OUT Aeropuerto / Recanto do Lobo": IN al hotel y OUT de vuelta al aeropuerto
  if(pre&&pre[1]&&ps.length===2&&RE_AERO.test(ps[0])!==RE_AERO.test(ps[1])){var ae=RE_AERO.test(ps[0])?ps[0]:ps[1],ho=ae===ps[0]?ps[1]:ps[0];return [ae,ho,ae];}
  if(ps.some(function(x){return RE_AERO.test(x);}))return ps;
  // "Traslado in/out Recife - Grand Oca Maragogi": el primero es la ciudad del aeropuerto
  if(pre&&pre[1]&&ps.length===2&&codsDe(ps[0]).length)return ['Aeropuerto '+ps[0],ps[1],'Aeropuerto '+ps[0]];
  return null;
}
function servicioLibre(l,anio,ref,kind){ // una línea con fecha + palabra de servicio, en cualquier orden
  var f=fechaLibre(l,anio,ref);if(!f)return null;
  var aero=/\b(aeropuerto|aeroparque|airport|aeroporto)\b/i.test(l);
  if(!RE_TRF.test(l)&&!aero&&!RE_EXC.test(l))return null;
  var cu=l.replace(f.raw,' ').replace(/^[\s\-–•*·]+/,'');
  var kd=/privad/i.test(l)?'privado':(/regular|compartid|\bsib\b|shared/i.test(l)?'regular':kind);
  if(RE_EXC.test(l)&&!/\b(tfr|trf|trasl\w*|transfers?)\b/i.test(l)&&!aero){
    var t=limpiarPrecio(cu.replace(/\s{2,}/g,' ').replace(/[\s\-–:,.]+$/,'').trim()).replace(/\s+(?:el|del|para\s+el|on|for)$/i,'').replace(/^(?:el|del)\s+/i,'');
    return t.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g,'').length<4?null:{tipo:'exc',titulo:aplicarGlosario(titleCase(t)),f:f,raw:l};
  }
  var dirIn=/\b(in|llegada|arribo|arrival|llegan?)\b/i.test(l),dirOut=/\b(out|salida|regreso|departure|retorno|vuelven?)\b/i.test(l);
  cu=cu.replace(/\b(tfr|trf|traslados?|transfers?)\b\s*(privados?|regular(?:es)?|compartidos?)?/ig,' ').replace(/\(\s*(privado|regular|compartido|sib)\s*\)/ig,' ')
       .replace(/\b(in|out)\b\s*[:\-–]?/ig,' ').replace(/\s{2,}/g,' ').trim().replace(/^[\-–:,\s]+/,'');
  var rr=rutaLibre(cu),fr=rr?rr[0]:'',to=rr?rr[1]:'';
  fr=limLugar(fr);to=limLugar(to);
  var esA=function(x){return /\b(aeropuerto|aeroparque|airport|aeroporto|terminal)\b/i.test(x);};
  var tp=fr&&to?(esA(fr)?'in':(esA(to)?'out':(dirIn?'in':(dirOut?'out':'tr')))):(dirIn?'in':(dirOut?'out':(aero?'in':null)));
  if(!tp)return null;
  if(!fr||!to){fr=tp==='in'?'Aeropuerto':'__HOTEL__';to=tp==='in'?'__HOTEL__':'Aeropuerto';}
  var mv=l.match(/(?:^|[\s\-–(])((?:[A-Z]{2}|[A-Z]\d|\d[A-Z]))\s?(\d{2,4})(?=[\s\-–),.]|$)/);
  var vref=mv&&typeof AIRN!=='undefined'&&AIRN[mv[1].toUpperCase()]?{aero:mv[1].toUpperCase(),num:mv[2]}:null;
  return {tipo:tp,kind:kd,from:fr,to:to,f:f,raw:l,vref:vref};
}

var RE_TELX=/\s*[-–:,]?\s*(?:tel\.?|cel\.?)?\s*\+?\d[\d\s\-]{6,}\d(?=\s*(?:[-–,]|[xX]\s*\d|$))/i;
function titularXN(l){ // "Natalia Sosa x 6", "Natalia Sosa - +598... x 6", "Natalia Sosa x6 - +598..."
  if(/\d{1,2}\/\d{1,2}/.test(l))return null;
  var tel=null,mt=l.match(/\+\d[\d\s\-]{6,}\d/);if(mt){tel=mt[0];l=l.replace(RE_TELX,' ');}
  l=l.replace(/\s{2,}/g,' ').replace(/[\s\-–,]+$/,'').trim();
  var m=l.match(/^([A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\.\- ]{3,60}?)\s*[xX]\s*(\d{1,2})\s*(?:pax\w*|personas)?$/i)||l.match(/^([A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\.\- ]{3,60}?)\s*\(\s*(\d{1,2})\s*(?:pax\w*|personas)\s*\)$/i);
  if(!m||/^(base|ciudad|precio|menor)/i.test(m[1]))return null;
  return {nombre:m[1].replace(/[\s\-–]+$/,'').trim(),n:+m[2],tel:tel};
}
/* ---- Solicitud de servicios ---- */
function parseServicios(txt,vPNR){
  var warns=[],lines=txt.split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  var dest=destinoPorTexto(txt),svs=[],paxTxt=null,paxN=null,kind='',hdrDest=null;
  var anio=null;(txt.match(/\d{1,2}\/\d{1,2}\/(\d{2,4})/)||[])[1]&&(anio=+RegExp.$1);if(anio&&anio<100)anio+=2000;
  var kv=kvCampos(txt.split(/\r?\n/)),ref=kv['FECHA VIAJE']?anioDeTexto(kv['FECHA VIAJE']):anioDeTexto(txt);
  if(!anio&&ref)anio=ref.y;
  var opTxt=kv['OPERADOR']||kv['RECEPTIVO']||kv['PROVEEDOR']||kv['CLIENTE']||'';
  var hoteles=[],rawL=txt.split(/\r?\n/).map(function(l){return l.trim();});
  rawL.forEach(function(l,i){if(/^\(\s*\d\s*\*?\s*\)$/.test(l)||/^\*{3,5}$/.test(l)){for(var j=i-1;j>=0;j--){if(rawL[j]){if(!/:/.test(rawL[j]))hoteles.push(rawL[j]);break;}}}});
  if(!hoteles.length)rawL.forEach(function(l){if(/^(hotel|hostal|posada|pousada|resort)\s+\S+/i.test(l)&&!/\d{1,2}\/\d/.test(l)&&l.length<70)hoteles.push(l);});
  var paxKv=kv['NOMBRE PAX']||kv['PASAJERO TITULAR']||kv['TITULAR']||kv['PASAJERO']||kv['PASAJEROS']||kv['NOMBRE']||'',nKv=parseInt(kv['N PAXS']||kv['N PAX']||kv['NO PAXS']||kv['CANTIDAD DE PAX']||kv['CANTIDAD']||kv['PAXS']||0,10)||0;
  if(!nKv){var mb=txt.match(/base\s+(\d+)\s*paxs?/i)||txt.match(/\b(\d+)\s*paxs?\b/i)||txt.match(/\b(\d+)[ \t]*(?:personas|pasajeros|viajeros|integrantes)\b/i);if(mb)nKv=+mb[1];}
  if(!nKv){var ma,rea=/^\s*(\d+)\s*(adt|adultos?|chd|ni[nñ]os?|menores?|inf|infantes?)\b(?:\s*(?:,|\+|y|e)\s*(\d+)\s*(?:adt|adultos?|chd|ni[nñ]os?|menores?|inf|infantes?)\b)?(?:\s*(?:,|\+|y|e)\s*(\d+)\s*(?:adt|adultos?|chd|ni[nñ]os?|menores?|inf|infantes?)\b)?/gim;while((ma=rea.exec(txt)))nKv+=+ma[1]+(+ma[3]||0)+(+ma[4]||0);}
  var paxLista=nombresSueltos(rawL),cadena=null,cadenaLibre=false,inter=[],VL=vuelosLibres(txt);
  var TB=null,PG=null;
  if(esPrograma(txt)){ // programa día por día (encabezado con fecha + viñetas)
    var pc=pgCampos(txt),sv0=norm(pc['SERVICIOS']||pc['SERVICIOS EN']||pc['TIPO DE SERVICIO']||pc['MODALIDAD']||'');
    PG=parsePrograma(txt,/PRIVAD/.test(sv0)?'privado':(/COMPART|REGULAR|\bSIB\b/.test(sv0)?'regular':''));lines=[];hoteles=[];
    var nPg=parseInt(pc['CANTIDAD']||pc['CANTIDAD DE PAX']||pc['PAXS']||pc['PAX']||'',10);if(nPg)nKv=nPg;
    var gPg=pc['PAX/GRUPO']||pc['PASAJERO']||pc['PASAJEROS']||pc['TITULAR']||pc['NOMBRE PAX']||'';
    if(gPg&&!paxKv&&!/cotizaci|programa|grupo|^\d+\s*(?:pax|pasajer)/i.test(gPg))paxKv=gPg;
  }else if(esTabla(txt)){
    var kdef=/PRIVAD/.test(norm(kv['SERVICIOS EN']||''))?'privado':(/COMPART|REGULAR/.test(norm(kv['SERVICIOS EN']||''))?'regular':'');
    TB=parseTabla(txt,kdef);lines=[];hoteles=[];
  }

  lines.forEach(function(l){
    var low=norm(l);
    var mih=l.match(/^(?:traslado|transfer|trf)\s+(?:privado\s+|regular\s+)?inter\s*-?\s*hotel(?:es)?\s*(?:de\s+)?(.*)$/i);
    if(mih){var rr=mih[1],fi=rr.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/),hh='';
      rr=rr.replace(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/,' ');
      var mh2=rr.match(/(?:a\s+las\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(?:hs|hrs|h)\b\.?|\b(\d{1,2})[:.](\d{2})\b/i);
      if(mh2){var H=mh2[1]||mh2[3],M=mh2[2]||mh2[4]||'00';hh=('0'+H).slice(-2)+':'+M+' hs';rr=rr.replace(mh2[0],' ');}
      var cs=rr.replace(/\s{2,}/g,' ').trim().split(/\s*(?:[-–>→\/]+|\s+a\s+)\s*/);
      var fy=null;if(fi){var yy=fi[3]?+fi[3]:(anio||anioFuturo(+fi[1],+fi[2]));if(yy<100)yy+=2000;fy={d:+fi[1],m:+fi[2],y:yy};}
      inter.push({f:fy,hora:hh,de:cs[0]||'',a:cs[1]||''});return;}
    var mcad=l.match(/\b(traslados?|transfers?)\s+(privados?|regular(?:es)?|compartidos?)?\s*(?:de\s+)?(.+)$/i);
    // En una línea fechada, 22/04/2027 no es una cadena de tres lugares.
    if(mcad&&!/\b\d{1,2}\/\d{1,2}\b/.test(l)){var pc=mcad[3].replace(/^(?:in\s*(?:\+|y|\/|-|e)\s*out)\b\s*[:\-–]?\s*/i,'').split(/\s*\/\s*/).map(function(x){return x.trim();}).filter(Boolean);
      if(pc.length>=3){kind=/privad/i.test(mcad[2]||'')?'privado':(/regular|compart/i.test(mcad[2]||'')?'regular':'');cadena=pc;return;}}
    if(!cadena&&!/^(llegada|salida|ida|regreso|arribo|in|out)\b/i.test(l)){var rs=rutaSinFecha(l);
      if(rs){cadena=rs;cadenaLibre=true;if(/privad/i.test(l))kind='privado';else if(/regular|compartid/i.test(l))kind='regular';return;}}
    var mn=l.match(/^[\s\-–•*·]*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*[-–:]?\s*([A-Za-zÁÉÍÓÚÑáéíóúñ*].+)$/);
    var md=l.match(RE_LINEA_FECHA);
    if(!md&&mn)md=[mn[0],mn[1],'#'+mn[2]+(mn[3]?'/'+mn[3]:''),mn[4]];
    if(md&&(md[2].charAt(0)==='#'||!/^\d{1,2}\/\d/.test(l))){
      var mes,y;
      if(md[2].charAt(0)==='#'){var pp2=md[2].slice(1).split('/');mes=+pp2[0];y=pp2[1]?(+pp2[1]<100?+pp2[1]+2000:+pp2[1]):null;}
      else mes=MES_TXT[md[2].toLowerCase().slice(0,3)]||MES_TXT[md[2].toLowerCase()];
      if(!y){y=anio||(ref&&ref.y)||anioFuturo(+md[1],mes);if(ref&&mes<ref.m)y=ref.y+1;}
      var cu0=md[3].replace(/^\*+\s*/,''),my=cu0.match(/^(?:de\s+)?(20\d\d)\b\s*[-–:]?\s*/i);if(my){y=+my[1];cu0=cu0.slice(my[0].length);}
      var f={d:+md[1],m:mes,y:y},cuerpo=limpiarPrecio(cu0.replace(/^\*+\s*/,''));
      if(/^(de\s+)?\d{4}$/.test(cuerpo)||cuerpo.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g,'').length<4)return;
      var kd=/privad/i.test(cuerpo)?'privado':(/regular|compartid|\bsib\b|shared/i.test(cuerpo)?'regular':kind);
      cuerpo=cuerpo.replace(/\(\s*(privado|regular|compartido|sib)\s*\)/ig,'').replace(/\s{2,}/g,' ').trim().replace(/\s+\b[A-Z]{3}\b\s*$/,'').trim();
      if(/^(traslado|transfer|trf|in\b|out\b)/i.test(cuerpo)||(/\b(aeropuerto|aeroparque|airport|aeroporto)\b/i.test(cuerpo)&&/\s[-–>→]+\s|\s\/\s/.test(cuerpo))){
        var rt=cuerpo.replace(/^(traslado|transfer|trf)\s*(privado|regular|compartido)?\s*(de\s+)?/i,'').replace(/^(in|out)\s*[:\-]?\s*/i,'');
        var ps=rt.split(/\s*\/\s*|\s+[-–>→]+\s+|\s+a\s+(?=hotel|aeropuerto)/i);
        if(ps.length>=2){
          var fr=quitarVuelo(ps[0]),to=quitarVuelo(ps.slice(1).join(' - '));
          var tp=/aeropuerto|airport|terminal/i.test(fr)?'in':(/aeropuerto|airport|terminal/i.test(to)?'out':'tr');
          svs.push({tipo:tp,kind:kd,from:fr,to:to,f:f,raw:l});
        }else{svs.push({tipo:'exc',titulo:aplicarGlosario(titleCase(cuerpo)),f:f,raw:l});}
      }else{svs.push({tipo:'exc',titulo:aplicarGlosario(titleCase(cuerpo)),f:f,raw:l});}
      return;
    }
    var tx=titularXN(l);if(tx){paxTxt=titleCase(tx.nombre);paxN=tx.n;return;}
    var mp=l.match(/^(.+?)\s*[xX]\s*(\d+)\s*$/)||l.match(/^([A-Za-zÁÉÍÓÚÑáéíóúñ' ]{3,60}?)\s*\(\s*(\d+)\s*pax/i);
    if(mp&&/^(base|ciudad|precio|menor)/i.test(mp[1]))mp=null;
    if(mp&&!/\d\/\d/.test(l)){paxTxt=titleCase(mp[1]);paxN=+mp[2];return;}
    var ml=l.match(/^(llegada|salida|in|out|ida|regreso|arribo)\s*:\s*(.+)$/i)||(/\d{1,2}\/\d{1,2}/.test(l)?l.match(/^(llegada|salida|arribo|regreso|in|out)\b\s*[-–]?\s*(.+)$/i):null);
    if(ml){
      var f=fechaDe(ml[2],anio)||fechaDe(ml[2].replace(/^.*?(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?).*$/,'$1'),anio),cuerpo=ml[2].replace(/\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*$/,'').trim();
      var partes=cuerpo.split(/\s+[-–>→]+\s+/);
      var esIn=/^(llegada|in|ida|arribo)/i.test(ml[1]);
      if(partes.length<2||/\b[A-Z]{3}\s*-\s*[A-Z]{3}\b|\bvuelo\b/i.test(cuerpo)){ // "Llegada 14/03 vuelo CM 383 ..." → traslado implícito
        if(!f){warns.push('No pude separar origen y destino en: "'+l+'"');return;}
        svs.push({tipo:esIn?'in':'out',kind:kind,from:esIn?'Aeropuerto':'__HOTEL__',to:esIn?'__HOTEL__':'Aeropuerto',f:f,raw:l});return;}
      svs.push({tipo:esIn?'in':'out',kind:kind,from:quitarVuelo(partes[0]),to:quitarVuelo(partes.slice(1).join(' - ')),f:f,raw:l});
      if(!f)warns.push('Servicio sin fecha: "'+l+'"');
      return;
    }
    if(!/^traslado/i.test(low)&&/\b(aeropuerto|aeroparque|airport|aeroporto)\b/i.test(l)&&/\d{1,2}\/\d{1,2}/.test(l)){
      var cu2=l.replace(/\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*/,' ').trim(),pp3=cu2.split(/\s+[-–>→]+\s+|\s+\/\s+/);
      if(pp3.length>=2){var fx=fechaDe(l,anio),kd3=/privad/i.test(l)?'privado':(/regular|compartid/i.test(l)?'regular':kind);
        var a0=/aeropuerto|aeroparque|airport|aeroporto/i.test(pp3[0]);
        svs.push({tipo:a0?'in':'out',kind:kd3,from:quitarVuelo(pp3[0]),to:quitarVuelo(pp3.slice(1).join(' - ')),f:fx,raw:l});return;}
    }
    if(/^traslado/i.test(low)){
      kind=/PRIVAD/.test(low)?'privado':(/REGULAR|COMPARTID/.test(low)?'regular':'');
      var d=destinoPorTexto(l);if(d)hdrDest=d;
      var f2=fechaDe(l,anio);
      var hecho=false;
      if(f2){ // traslado suelto con fecha en la misma línea
        var cu=l.replace(f2.raw,' ').replace(/\s+/g,' ').trim();
        var pp=cu.split(/\s+[-–>→]+\s+/);
        if(pp.length>=2){
          var origen=pp[0].replace(/^traslado\s+(?:(?:regular|privado|compartido)\s+)?(?:(?:in|out)\b\s*[:\-–]?\s*)?/i,'');
          var destino=pp.slice(1).join(' - '),esAero=RE_AERO.test(origen),esAeroFin=RE_AERO.test(destino);
          var llegada=esAero!==esAeroFin?esAero:/^traslado\s+(?:(?:regular|privado|compartido)\s+)?in\b/i.test(pp[0])||esAero;
          hecho=true;
          svs.push({tipo:llegada?'in':'out',kind:kind,from:origen,to:destino,f:f2,raw:l});}
      }
      if(!hecho){var g0=servicioLibre(l,anio,ref,kind);if(g0)svs.push(g0);}
      return;
    }
    if(/^(excursi|tour|paseo|entrada|city tour|visita|full day|half day)/i.test(low)){
      var f3=fechaLibre(l,anio,ref),t=(f3?l.replace(f3.raw,' '):l).replace(/\s{2,}/g,' ').replace(/[\s\-–:,]+$/,'').trim().replace(/\s+(?:el|del|para\s+el|on|for)$/i,'');
      svs.push({tipo:'exc',titulo:aplicarGlosario(titleCase(t)),f:f3,raw:l});
      if(!f3)warns.push('Excursión sin fecha: "'+l+'"');
      return;
    }
    var g=servicioLibre(l,anio,ref,kind);
    if(g){svs.push(g);return;}
    if(/\b(traslados?|transfers?|tfr|trf)\b/i.test(l)){if(/privad/i.test(l))kind='privado';else if(/regular|compartid/i.test(l))kind='regular';}
  });
  if(!paxTxt)rawL.some(function(l){var tx=titularXN(l);if(tx){paxTxt=titleCase(tx.nombre);paxN=tx.n;}return !!tx;});
  if(hdrDest)dest=hdrDest;
  var destTitulo='';
  // una ruta sin fecha ("Aeropuerto - Hotel - Aeropuerto") no se usa si el pedido ya trae los traslados con fecha
  if(cadena&&cadenaLibre&&svs.some(function(x){return (x.tipo==='in'||x.tipo==='out')&&x.f;}))cadena=null;
  if(cadena){
    var FL=VL.length?VL:(vPNR||[]),usC=[]; // vuelos escritos a mano o, si no hay, los del PNR
    var lleg=FL.filter(function(v){return v.dir==='in';}),sal=FL.filter(function(v){return v.dir==='out';});
    if(!lleg.length&&FL.length)lleg=[FL[0]];if(!sal.length&&FL.length>1)sal=[FL[FL.length-1]];
    var ctx=txt,ord=[];
    function fv(v,lle){var d=lle&&v.arrD?v.arrD:v.d,m=lle&&v.arrM?v.arrM:v.m;return {d:d,m:m,y:v.y||anio||anioFuturo(d,m)};}
    function addC(c){if(c&&ord.indexOf(c)<0)ord.push(c);}
    function tomar(cs,campo,ult){ // vuelo que llega a (o sale de) el aeropuerto que nombra el tramo
      var c=cs.length?FL.filter(function(v){return usC.indexOf(v)<0&&cs.indexOf(v[campo])>=0;}):[];var v=ult?c[c.length-1]:c[0];if(v)usC.push(v);return v||null;}
    var ih=inter.slice();
    inter.forEach(function(x){addC(ciudadLibre(x.de,ctx));addC(ciudadLibre(x.a,ctx));});
    if(!ord.length)cadena.forEach(function(p){if(!RE_AERO.test(p))addC(destinoPorTexto(p));}); // "Hotel Grand Oca Maragogi" → Maragogi
    for(var ci2=0;ci2<cadena.length-1;ci2++){
      var fr=cadena[ci2],to=cadena[ci2+1],aF=/^(aeropuerto|airport|aeroporto|aeroparque)\b/i.test(fr),aT=/^(aeropuerto|airport|aeroporto|aeroparque)\b/i.test(to);
      var sv={tipo:aF?'in':(aT?'out':'tr'),kind:kind,from:fr,to:to,raw:''};
      var cF=aF?codsDe(fr):[],cT=aT?codsDe(to):[],v1=aF?tomar(cF,'to',false):null,v2=(!aF&&aT)?tomar(cT,'from',true):null;
      if(aF&&!v1&&lleg.length){v1=lleg.shift();if(usC.indexOf(v1)<0)usC.push(v1);}
      if(!aF&&aT&&!v2&&sal.length){v2=sal.pop();if(usC.indexOf(v2)<0)usC.push(v2);}
      // el nombre del aeropuerto: si el texto ya nombra la ciudad (Recife) queda como está; si no, el de la ciudad del vuelo
      if(v1){sv.f=fv(v1,true);sv.vueloL=v1;var c1=ciudadPorCodigo(v1.to),d1=destinoPorTexto(fr);if(c1&&(d1||!cF.length))sv.from='Aeropuerto '+(d1&&d1.c.indexOf(v1.to)>=0?nombreDestino(d1):aptNombre(v1.to,c1));if(!ord.length)addC(c1);}
      else if(v2){sv.f=fv(v2);sv.vueloL=v2;var c2=ciudadPorCodigo(v2.from),d2=destinoPorTexto(to);if(c2&&(d2||!cT.length))sv.to='Aeropuerto '+(d2&&d2.c.indexOf(v2.from)>=0?nombreDestino(d2):aptNombre(v2.from,c2));}
      else if(!aF&&!aT&&ih.length){var x=ih.shift();sv.f=x.f;sv.inter=true;if(x.hora)sv.det=x.hora;}
      if(!sv.f)warns.push('Traslado '+fr+' → '+to+' sin fecha: completala en el voucher.');
      svs.push(sv);
    }
    if(ord.length){dest=ord.filter(function(c){return c.p||c.f;})[0]||ord[0];
      var nm0=[];ord.forEach(function(c){var n=nombreDestino(c);if(nm0.indexOf(n)<0)nm0.push(n);});
      if(nm0.length>1)destTitulo=nm0.length===2?nm0.join(' y '):nm0.slice(0,-1).join(', ')+' y '+nm0[nm0.length-1];}
  }else inter.forEach(function(x){svs.push({tipo:'tr',inter:true,kind:kind,from:x.de,to:x.a,f:x.f,det:x.hora,raw:''});});
  var hotelSvs=[];
  var RE_VU=/\bvuelos?\b|\b[A-Z]{3}\s*[-\/]\s*[A-Z]{3}\b|\b(?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{2,4}\b/;
  var conF=svs.filter(function(x){return x.f;}).map(function(x){return iso(x.f);}),fmin=Math.min.apply(null,conF),fmax=Math.max.apply(null,conF);
  svs.forEach(function(x){ // un "servicio" con vuelo es un traslado
    if(x.tipo!=='exc'||!x.raw||!(RE_VU.test(x.raw)||codAerolinea(x.raw))||/excursi|tour|visita|paseo|city|entrada|ticket/i.test(x.raw))return;
    var dir=/\b(llegada|arribo|llega|in)\b/i.test(x.raw)?'in':(/\b(salida|regreso|sale|out|retorno)\b/i.test(x.raw)?'out':(x.f&&iso(x.f)===fmax&&fmax!==fmin?'out':'in'));
    x.tipo=dir;x.kind=/privad/i.test(x.raw)?'privado':(/regular|compartid/i.test(x.raw)?'regular':kind);x.from=dir==='in'?'Aeropuerto':'__HOTEL__';x.to=dir==='in'?'__HOTEL__':'Aeropuerto';delete x.titulo;x.deVuelo=true;});
  // "Llegada: Aeropuerto - Hotel" sin fecha + "21/02 GRU-REC 07:35 LA 3374": el traslado toma la fecha del vuelo
  svs.forEach(function(x){if(!x.deVuelo||!x.f||x.junto)return;
    var ys=svs.filter(function(y){return !y.deVuelo&&!y.f&&y.tipo===x.tipo&&(y.tipo==='in'||y.tipo==='out');}),y=x.tipo==='in'?ys[0]:ys[ys.length-1];
    if(y){y.f=x.f;x.junto=true;warns=warns.filter(function(w){return !(y.raw&&w.indexOf(y.raw)>=0);});}});
  svs=svs.filter(function(x){return !x.junto;});
  // Si el pedido ya trae ese traslado (mismo sentido, ese día), la línea del vuelo solo aporta el vuelo: no suma otro traslado.
  // El IN puede caer al día siguiente del vuelo (nocturno o conexión) y el OUT la noche anterior (vuelo de madrugada).
  svs=svs.filter(function(x){if(!x.deVuelo||!x.f)return true;var k=iso(x.f),k2=iso(sumarDias(x.f,x.tipo==='in'?1:-1));
    return !svs.some(function(y){if(y.deVuelo||y.tipo!==x.tipo||!y.f)return false;var ky=iso(y.f);return ky===k||ky===k2;});});
  svs.forEach(function(x){if(x.from==='__HOTEL__')x.from=hoteles[0]||'Hotel';if(x.to==='__HOTEL__')x.to=hoteles[0]||'Hotel';});
  hoteles.forEach(function(h){
    var i0=rawL.indexOf(h),det=[],noches=null,j,l2;
    for(j=i0+1;j<rawL.length&&j<i0+25;j++){l2=rawL[j];if(!l2)continue;if(/^ciudad\s*:/i.test(l2)||RE_LINEA_FECHA.test(l2)||hoteles.indexOf(l2)>=0)break;
      var mN=l2.match(/(\d+)\s*noches?/i);if(mN&&!noches)noches=+mN[1];
      if(/desayuno|media pensi|pensi[oó]n completa|all inclusive|todo incluido|solo alojamiento|\bsuperior\b|standard|est[aá]ndar|deluxe|\bsuite\b|habitaci[oó]n (doble|triple|single|cu[aá]druple)/i.test(l2)&&!/usd|u\$s|precio|neto|\$/i.test(l2))det.push(l2.replace(/\s{2,}/g,' '));}
    var ci=(ref&&ref.d)?{d:ref.d,m:ref.m,y:ref.y}:null,co=null;
    if(ci&&noches){var dt=new Date(Date.UTC(ci.y,ci.m-1,ci.d+noches));co={d:dt.getUTCDate(),m:dt.getUTCMonth()+1,y:dt.getUTCFullYear()};}
    hotelSvs.push({tipo:'hotel',hotel:h,det:det,noches:noches,f:ci,co:co});
    if(!ci&&hoteles.length===1){var tin=svs.filter(function(x){return x.tipo==='in'&&x.f;})[0],tout=svs.filter(function(x){return x.tipo==='out'&&x.f;}).slice(-1)[0];
      if(tin){ci={d:tin.f.d,m:tin.f.m,y:tin.f.y};if(tout){co={d:tout.f.d,m:tout.f.m,y:tout.f.y};noches=Math.round((Date.UTC(co.y,co.m-1,co.d)-Date.UTC(ci.y,ci.m-1,ci.d))/864e5);}hotelSvs[hotelSvs.length-1]={tipo:'hotel',hotel:h,det:det,noches:noches,f:ci,co:co};}}
    if(!ci)warns.push('Hotel "'+h+'" sin fecha de entrada: completala en el voucher.');
  });
  if(!paxLista.length&&paxKv&&/[,;\/]|\s+y\s+/.test(paxKv)){var lp=paxKv.split(/\s*(?:,|;|\/|\s+y\s+)\s*/).filter(Boolean);if(lp.length>=2&&lp.every(function(x){return /^[A-Za-zÁÉÍÓÚÑáéíóúñüÜ'´\-\. ]{3,60}$/.test(x);})){paxLista=lp.map(titleCase);paxKv='';}}
  if(!paxTxt&&paxKv){var pm2=paxKv.match(/^(.+?)\s*\(\s*(\d+)\s*pax/i)||paxKv.match(/^(.+?)\s*[xX]\s*(\d+)\s*$/);paxTxt=titleCase(pm2?pm2[1]:paxKv);if(pm2&&!nKv)nKv=+pm2[2];}if(!paxN&&nKv)paxN=nKv;
  if(TB){svs=TB.svs;warns=warns.concat(TB.warns);
    if(TB.ciudades.length){dest=TB.ciudades.filter(function(c){return c.p||c.f;})[0]||TB.ciudades[0];
      var nm=[];TB.ciudades.forEach(function(c){var n=nombreDestino(c);if(nm.indexOf(n)<0)nm.push(n);});
      if(nm.length>1)destTitulo=nm.length===2?nm.join(' y '):nm.slice(0,-1).join(', ')+' y '+nm[nm.length-1];}
  }
  if(PG){svs=PG.svs;warns=warns.concat(PG.warns);
    if(PG.ciudades.length)dest=PG.ciudades.filter(function(c){return c.p||c.f;})[0]||PG.ciudades[0];
    if(PG.destTitulo)destTitulo=PG.destTitulo;}
  var mtel=txt.match(/(?:n[uú]mero\s+de\s+)?(?:contacto|tel[eé]fono|celular|cel|whatsapp)\s*(?:del?\s+pasajero)?\s*:?\s*(\+?\d[\d\s\-]{6,}\d)/i)||txt.match(/^[A-Za-zÁÉÍÓÚÑáéíóúñ' ]{4,60}?\s*(?:[xX]\s*\d{1,2}\s*)?[-–:,]\s*(\+\d[\d\s\-]{6,}\d)\s*(?:[xX]\s*\d{1,2})?\s*$/m);
  return {dest:dest,destTitulo:destTitulo,svs:svs.concat(hotelSvs),paxTxt:paxTxt,paxN:paxN,paxLista:paxLista,vuelosL:VL,tel:mtel?mtel[1].replace(/\s+/g,' ').trim():'',warns:warns,anio:anio,opTxt:opTxt,hoteles:hoteles};
}

function lugar(t,dest,hoteles){
  var s=t.trim();
  if(hoteles&&hoteles.length===1&&/^hotel(\s+en\s+.+|\s*)$/i.test(s))return titleCase(hoteles[0]).replace(/\b(Nh|Hb|Ac|Ws|Gh)\b/g,function(x){return x.toUpperCase();});
  if(/^aeropuerto\b/i.test(s)){
    var resto=s.replace(/^aeropuerto\s*/i,'').replace(/^(de|del|internacional de)\s+/i,'');
    if(!resto&&dest)return 'Aeropuerto '+nombreDestino(dest);
    var d=destinoPorTexto(resto)||dest;
    if(d&&norm(resto)===norm(d.n)||(d&&d.a.some(function(a){return norm(a)===norm(resto);})))return 'Aeropuerto '+nombreDestino(d);
    return 'Aeropuerto '+titleCase(resto);
  }
  return titleCase(s);
}

/* ---- Armado del voucher ---- */
function armarVoucher(txtServ,txtVuelos){
  var todo=(txtServ||'')+'\n'+(txtVuelos||''),V=parseVuelos(todo),S=parseServicios(sinPNR(txtServ),V.vuelos),warns=S.warns.concat(V.warns),dest=S.dest;
  if(!V.vuelos.length){V.vuelos=vuelosLibres(todo);}
  if(!dest&&V.vuelos.length){var vi=V.vuelos.filter(function(v){return v.to&&S.svs.some(function(x){return x.tipo==='in'&&x.f&&(v.arrD||v.d)===x.f.d&&(v.arrM||v.m)===x.f.m;});})[0]||V.vuelos.filter(function(v){return v.to;})[0];
    var dv=vi?ciudadPorCodigo(vi.to):null;if(dv){dest=dv;warns=warns.filter(function(w){return !/No reconoc[ií] el destino/.test(w);});}}
  var usados=[],usadosDir=[];
  if(!dest)warns.push('No reconocí el destino: elegilo manualmente o revisá el texto.');
  var codes=dest?dest.c:[];
  var items=[];
  S.svs.forEach(function(s){
    var it={f:s.f,tipo:s.tipo};if(s.ord!=null)it.ord=s.ord; // programa día por día: se respeta su orden dentro del día
    if(s.tipo==='exc'){it.titulo=s.titulo;if(s.ready&&s.from){it.from=s.from;it.to=s.to;}if(s.det)it.det=s.det;items.push(it);return;} // con ruta: trenes de un programa
    if(s.tipo==='hotel'){
      it.titulo=(s.ready?s.hotel:titleCase(s.hotel).replace(/\b(Nh|Hb|Ac|Ws|Gh)\b/g,function(x){return x.toUpperCase();})).replace(/^(Hotel|Hostal|Posada|Pousada|Lodge) (el|la|los|las|del|de)\b/,function(m,a,b){return a+' '+b.charAt(0).toUpperCase()+b.slice(1);});
      var d=s.det.map(function(x){return x.charAt(0).toUpperCase()+x.slice(1).toLowerCase();}).join(' · ');
      it.co=s.co;
      var rango=(s.f&&s.co)?'del '+s.f.d+' '+MESES[s.f.m-1]+' al '+s.co.d+' '+MESES[s.co.m-1]:(s.co?'salida '+s.co.d+' '+MESES[s.co.m-1]:'');
      it.det=['Alojamiento',s.noches?(s.noches+(s.noches===1?' noche':' noches')):'',rango,d].filter(Boolean).join(' · ');
      items.push(it);return;
    }
    var k=s.kind==='privado'?'Privado':(s.kind==='regular'?'Regular':'');
    it.titulo=('Traslado '+k).trim()+(s.tipo==='tr'?(s.inter?' – Interhotel':''):' – '+(s.tipo==='in'?'IN':'OUT'));
    if(s.ready){it.from=s.from;it.to=s.to;if(s.det)it.det=s.det;}else{it.from=lugar(s.from,dest,S.hoteles);it.to=lugar(s.to,dest,S.hoteles);if(s.det)it.det=s.det;}
    function vObj(w){usados.push(w);usadosDir.push(s.tipo);return {aero:w.aero,num:w.num,n:w.aero+' '+w.num,from:w.from,to:w.to,dep:w.dep,arr:w.arr||'',dir:s.tipo,libre:!!w.libre,sig:!!(w.arrD&&w.arrD!==w.d)};}
    if(s.vref&&!s.vueloL){var wr=V.vuelos.filter(function(v){return v.num===s.vref.num&&norm(v.aero)===norm(s.vref.aero);})[0]||{aero:s.vref.aero,num:s.vref.num,d:s.f&&s.f.d,m:s.f&&s.f.m,from:'',to:'',dep:'',arr:'',libre:true};
      var o=vObj(wr);if(!o.from&&!o.to){var apx=destinoPorTexto((s.tipo==='in'?it.from:it.to).replace(/^aeropuerto\s*/i,''))||dest,cx=apx&&apx.c&&apx.c[0];if(cx){if(s.tipo==='in')o.to=cx;else o.from=cx;}}
      it.vuelo=o;items.push(it);return;}
    if(s.vueloL){var w0=V.vuelos.filter(function(v){return v.num===s.vueloL.num&&v.aero===s.vueloL.aero;})[0]||s.vueloL;it.vuelo=vObj(w0);items.push(it);return;}
    // traslado sin fecha: la fecha y el vuelo salen del vuelo que llega a (o sale de) ese aeropuerto
    if(!s.f&&(s.tipo==='in'||s.tipo==='out')&&V.vuelos.length){
      var esIn=s.tipo==='in',cs=codsDe(esIn?(s.from||''):(s.to||''));if(!cs.length)cs=codes;
      var libres=V.vuelos.filter(function(v){return usados.indexOf(v)<0;}),cnd=libres.filter(function(v){return cs.indexOf(esIn?v.to:v.from)>=0;});
      if(!cnd.length&&V.vuelos.length===2)cnd=[esIn?V.vuelos[0]:V.vuelos[1]].filter(function(v){return usados.indexOf(v)<0;});
      var wv=esIn?cnd[0]:cnd[cnd.length-1];
      if(wv){var dd=esIn&&wv.arrD?wv.arrD:wv.d,mm=esIn&&wv.arrM?wv.arrM:wv.m;it.f={d:dd,m:mm,y:wv.y||S.anio||anioFuturo(dd,mm)};it.vuelo=vObj(wv);
        warns=warns.filter(function(w){return !(s.raw&&w.indexOf(s.raw)>=0)&&w.indexOf('Traslado '+s.from+' → '+s.to+' sin fecha')<0;});items.push(it);return;}
    }
    // vuelo asociado
    if(s.f&&V.vuelos.length&&s.tipo!=='tr'){
      var porFecha=V.vuelos.filter(function(v){if(s.tipo==='in'){var dd=v.arrD||v.d,mm=v.arrM||v.m;return dd===s.f.d&&mm===s.f.m;}return v.d===s.f.d&&v.m===s.f.m;});
      var ap=destinoPorTexto(s.tipo==='in'?s.from:s.to),cc=codes.concat(ap?ap.c:[]);
      var cand=porFecha.filter(function(v){return v.from&&cc.indexOf(s.tipo==='in'?v.to:v.from)>=0;});
      if(!cand.length)cand=porFecha.filter(function(v){return v.dir===s.tipo;});
      if(!cand.length)cand=porFecha.filter(function(v){return !v.from&&!v.dir;});
      if(!cand.length&&porFecha.length===1)cand=porFecha;
      cand.sort(function(a,b){return s.tipo==='in'?((b.arr||b.dep)>(a.arr||a.dep)?1:-1):((a.dep>b.dep)?1:-1);});
      if(cand.length){it.vuelo=vObj(cand[0]);if(!it.vuelo.from&&!it.vuelo.to&&codes.length){if(s.tipo==='in')it.vuelo.to=codes[0];else it.vuelo.from=codes[0];}if(cand.length>1)warns.push('Hay más de un vuelo el '+s.f.d+'/'+s.f.m+' para el traslado '+s.tipo.toUpperCase()+': tomé el '+cand[0].aero+' '+cand[0].num+', revisalo.');}
      else warns.push('No encontré vuelo para el traslado '+s.tipo.toUpperCase()+' del '+s.f.d+'/'+s.f.m+'.');
    }
    items.push(it);
  });
  items.forEach(function(x,i){x._i=i;});
  var RK={in:0,tr:1,exc:1,out:2,hotel:3};function hr(x){var m=(x.det||'').match(/(\d{1,2}):(\d{2})/);return m?+m[1]*60+ +m[2]:(x.vuelo?((x.tipo==='in'?(x.vuelo.arr||x.vuelo.dep):x.vuelo.dep)||'').replace(':','')*0.6:0);}
  var dias={};items.forEach(function(x){if(x.f){var k=iso(x.f);dias[k]=dias[k]||{};dias[k][x.tipo]=1;}});
  function rk(x){var r=RK[x.tipo]==null?1:RK[x.tipo];if(x.tipo==='out'&&x.f&&dias[iso(x.f)].in)r=-1;return r;} // cambio de ciudad: primero el OUT, después el IN
  items.sort(function(a,b){return (a.f?iso(a.f):0)-(b.f?iso(b.f):0)||((a.ord!=null&&b.ord!=null)?a.ord-b.ord:0)||(rk(a)-rk(b))||(hr(a)-hr(b))||(a._i-b._i);});
  // Tramo de conexión: llega al aeropuerto donde sale el vuelo del IN, o sale de donde llega el vuelo del OUT, con hasta un día de diferencia. No lleva traslado, así que no se avisa.
  function esEscala(v){return !!v.from&&usados.some(function(u,k){if(!u.from||!u.d||!v.d)return false;var y=v.y||u.y||2000,dif=Math.abs(Date.UTC(y,v.m-1,v.d)-Date.UTC(u.y||y,u.m-1,u.d));if(dif>864e5)return false;return (usadosDir[k]==='in'&&v.to===u.from)||(usadosDir[k]==='out'&&v.from===u.to);});}
  V.vuelos.forEach(function(v){if(usados.indexOf(v)<0&&!esEscala(v)&&!usados.some(function(u){return u.num===v.num&&u.aero===v.aero&&u.d===v.d;}))warns.push('El vuelo '+v.aero+' '+v.num+' del '+v.d+'/'+v.m+' no quedó asociado a ningún traslado.');});
  // pasajeros
  var pax=V.pax.length?V.pax:(S.paxLista.length?S.paxLista:(S.paxTxt?[S.paxTxt]:[]));
  if(S.paxN&&pax.length>1&&pax.length!==S.paxN)warns.push('La solicitud dice x'+S.paxN+' pero hay '+pax.length+' nombre(s) en el PNR/solicitud.');
  if(S.paxTxt&&V.pax.length&&!V.pax.some(function(p){return norm(p)===norm(S.paxTxt);}))warns.push('El pasajero de la solicitud ("'+S.paxTxt+'") no figura en el PNR.');
  var n=S.paxN||pax.length;
  if(!items.length)warns.push('No detecté ningún servicio.');
    // operador mencionado en el texto
  var opDet=null,T=norm(txtServ+'\n'+(txtVuelos||''));
  var TT=' '+T.replace(/[^A-Z0-9]+/g,' ')+' ',hall=OPERADORES.filter(function(o){return (o.k||[]).some(function(k){return TT.indexOf(' '+norm(k)+' ')>=0;});});
  opDet=hall.filter(function(o){return !o.prestador;})[0]||null;
  var prest=hall.filter(function(o){return o.prestador;})[0]||null;
  var opTxt=opDet?'':(S.opTxt||'');
  if(!pax.length&&n)warns.push('La solicitud no trae nombres de pasajeros: completalos en el voucher ('+n+' pax).');
  if(opTxt)warns.push('Operador detectado: "'+opTxt+'". No tiene logo cargado; se muestra el nombre. Podés subir el logo.');
  return {prest:prest,tel:S.tel,dest:dest,destNombre:S.destTitulo||(dest?nombreDestino(dest):''),pais:dest?paisDe(dest):'',pax:pax,npax:n,items:items,warns:warns,op:opDet,opTxt:opTxt};
}

/* Solo dudas operativas de fechas, rutas o vuelos justifican confirmar el envío. */
function problemasExportacion(v){
  var pendientes=v.items.filter(function(it){
    if(it.off)return false;
    var f=it.f;
    if(!f)return true;
    var d=new Date(Date.UTC(f.y,f.m-1,f.d));
    return d.getUTCFullYear()!==f.y||d.getUTCMonth()+1!==f.m||d.getUTCDate()!==f.d;
  }).map(function(it){return 'Falta confirmar la fecha de '+it.titulo+'.';});
  var vuelos=v.warns.filter(function(w){
    return /^(?:No encontré vuelo para el traslado|Hay más de un vuelo el|El vuelo .*no quedó asociado a ningún traslado|No pude separar origen y destino)/i.test(w);
  });
  pendientes=pendientes.concat(vuelos);
  return pendientes;
}
