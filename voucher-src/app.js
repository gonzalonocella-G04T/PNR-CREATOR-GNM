var REMOTE='https://raw.githubusercontent.com/gonzalonocella-G04T/PNR-CREATOR-GNM/main/';
var HV_LOGO='img/hv-plano.png',state={logoPos:'auto',ver:'dig',col:'verde',v:null,opLogo:null,hvLogo:null};
try{if(localStorage.getItem('vch-color')==='celeste')state.col='celeste';}catch(e){}
/* Versión celeste Hiperviajes: el voucher es el mismo; se cambian los verdes por los tonos de celeste.json
   (las reglas CSS .c-hv las arma build_voucher.py; acá se pintan los colores que van dentro del HTML y los logos). */
function hvPaint(h){
  if(state.col!=='celeste'||typeof HVC==='undefined')return h;
  h=h.replace('class="sheet ','class="sheet c-hv ');
  h=h.replace(/#[0-9a-fA-F]{6}\b/g,function(c){return HVC.hex[c.toUpperCase()]||c;});
  h=h.replace(/rgba\((\d+,\d+,\d+),/g,function(m,t){return 'rgba('+(HVC.rgb[t]||t)+',';});
  Object.keys(HVC.img).forEach(function(k){h=h.split(k).join(HVC.img[k]);});
  return h;
}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function ciudadAp(c){if(!c)return '';var d=typeof ciudadPorCodigo==='function'?ciudadPorCodigo(c):null,a=typeof APTC!=='undefined'?APTC[c]:'';
  if(d&&d.x&&a&&d.c.indexOf(c)>=0&&a.indexOf('/')<0&&norm(a).replace(/[^A-Z]/g,'').indexOf(norm(d.n).replace(/[^A-Z]/g,''))<0&&!d.a.some(function(z){return norm(z)===norm(a);}))return a; // REC es Recife aunque el destino sea Porto de Galinhas
  return d?nombreDestino(d):(a||c);}
function vueloHtml(q,ico){
  var al=q.al||(typeof AIRN!=='undefined'&&AIRN[q.aero])||'',num=(q.aero+' '+q.num).trim();
  var ruta=q.from&&q.to?ciudadAp(q.from)+' ('+q.from+') → '+ciudadAp(q.to)+' ('+q.to+')':(q.to?'Llega a '+ciudadAp(q.to)+' ('+q.to+')':(q.from?'Sale de '+ciudadAp(q.from)+' ('+q.from+')':''));
  // al pasajero le importa una sola hora: llegada del vuelo en el IN, salida del vuelo en el OUT
  if(q.dir==='in'&&q.arr)return vueloHtml(Object.assign({},q,{dep:'',dir:'',man:true}),ico);
  if(q.dir==='out'&&q.dep)return vueloHtml(Object.assign({},q,{arr:'',dir:'',man:true}),ico);
  var hs=q.dep&&q.arr?'<span>Sale <b>'+q.dep+'</b></span><span>Llega <b>'+q.arr+(q.sig?' (+1)':'')+'</b></span>':(q.dep?(q.man?'<span>Sale <b>'+q.dep+'</b></span>':'<span><b>'+q.dep+' hs</b></span>'):(q.arr?'<span>Llega <b>'+q.arr+'</b></span>':''));
  return '<div class="fl">'+(ico||'')+'<div class="fx" contenteditable><b>'+esc(al?al+' · '+num:'Vuelo '+num)+'</b>'+(ruta?'<span>'+esc(ruta)+'</span>':'')+'</div>'+(hs?'<div class="fh" contenteditable>'+hs+'</div>':'')+'</div>';
}
function im(path,cls,alt){
  var rel=/^(data:|blob:|https?:)/.test(path);
  return '<img'+(cls?' class="'+cls+'"':'')+' crossorigin="anonymous" src="'+esc(path)+'" alt="'+esc(alt||'')+'"'+(rel?'':' onerror="if(!this.dataset.r){this.dataset.r=1;this.src=REMOTE+this.getAttribute(\'src\')}"')+'>';
}
function opImg(path,cls){
  var o=OPERADORES.filter(function(x){return x.logo===path;})[0];
  var h=im(path,cls,'Operador');
  return (o&&o.bg)?h.replace('<img','<img style="background:'+o.bg+';border-radius:1.4mm"'):h;
}
var IC={
 hielo:'<path d="M12 2v20M4 7l16 10M4 17L20 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
 cataratas:'<path d="M4 4h16M7 4v6M12 4v10M17 4v8"/><path d="M4 20c2-2 4-2 6 0s4 2 6 0 3-2 4-1"/>',
 barco:'<path d="M3 15h18l-3 5H6z"/><path d="M12 3v12M12 4l6 9h-6"/>',
 buceo:'<path d="M3 10c0-2 2-3 5-3h8c3 0 5 1 5 3v3c0 3-2 4-4 4-2 0-3-1-4-3h-2c-1 2-2 3-4 3-2 0-4-1-4-4z"/><path d="M19 7l2-4"/>',
 ciudad:'<path d="M4 21V9h6v12M10 21V4h10v17M3 21h18M13 8h2M13 12h2M13 16h2M6 12h2M6 16h2"/>',
 vino:'<path d="M8 3h8l-1 7a3 3 0 01-6 0z"/><path d="M12 13v7M8 21h8"/>',
 montana:'<path d="M2 20l7-12 4 7 3-4 6 9z"/>',
 playa:'<circle cx="12" cy="8" r="3.5"/><path d="M12 1.5v2M4.5 4.5l1.4 1.4M19.5 4.5l-1.4 1.4M2 8h2M20 8h2"/><path d="M2 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
 jeep:'<path d="M3 15v-4l3-4h9l4 4v4z"/><circle cx="7" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
 historia:'<path d="M3 9l9-5 9 5zM5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 21h18"/>',
 show:'<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.4l6-.9z"/>',
 naturaleza:'<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/>',
 avion:'<path d="M21 4L3 11l6 2 2 6 3-5z"/>',
 traslado:'<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 12h16"/><circle cx="8" cy="17.5" r="1.6"/><circle cx="16" cy="17.5" r="1.6"/>',
 brujula:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'};
IC.nieve=IC.hielo;
IC.tren='<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M8.5 21l1.5-4M15.5 21l-1.5-4"/><circle cx="9" cy="13" r=".9"/><circle cx="15" cy="13" r=".9"/>';
IC.hotel='<path d="M3 18V7M3 13h18v5M21 18v-3a3 3 0 00-3-3h-7v1"/><circle cx="7" cy="10" r="2"/><path d="M3 18h18"/>';
IC.hielo='<path d="M3 17l3-8 3 3 3-7 3 6 3-2 3 8z"/><path d="M2 20.5c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0"/>';
IC.piramide='<path d="M12 3L2 20h20z"/><path d="M12 3l3 17M7.5 11.5h9"/>';
IC.lago='<path d="M3 13l5-6 3 4 3-3 7 5"/><path d="M2 17c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M4 20.5c2-1.2 4-1.2 6 0s4 1.2 6 0"/>';
IC.delfin='<path d="M3 15c3-6 9-9 15-8l2-3 .5 4c1 1 1.5 2 1.5 3-3-1-5 0-7 2l1 3-3-2c-3 1-7 1-10 1z"/><path d="M2 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/>';
IC.ruinas='<path d="M3 21h18M5 21V10M9 21V8M15 21V12M19 21V9M4 8h6M14 9.5l5-1.5"/>';
IC.animales='<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="6.5" r="1.8"/><circle cx="18.5" cy="10.5" r="1.8"/><path d="M8 17c0-3 2.5-5.5 5-5.5s5 2.5 5 5c0 2-1.6 3-3 2.5-1.2-.4-1.4-1-2-1s-.8.6-2 1C9.6 19.5 8 19 8 17z"/>';
IC.parque='<path d="M2 18c3 0 4-10 7-10s3 8 6 8 3-6 7-6"/><path d="M4 21v-5M9 21V10M15 21v-6M20 21V12M2 21h20"/>';
IC.rascacielos='<path d="M3 21h18M5 21V10h4v11M9 21V3h6v18M15 21V8h4v13M11 7h2M11 11h2M11 15h2"/>';
IC.monumento='<path d="M10 21l1-14 1-4 1 4 1 14z"/><path d="M6 21h12M8 18h8"/>';
var ICMAP=[
 [/\btren\b|train|ferrocarril|expedition|vistadome|hiram bingham/i,'tren'],
 [/parque tem[aá]tico|disney|universal studios|six flags|beto carrero|seaworld|monta[nñ]a rusa|xcaret|xplor|xel-?h[aá]|parque de diversiones/i,'parque'],
 [/delf[ií]n|ballena|nado con/i,'delfin'],
 [/pir[aá]mide|teotihuac|chich[eé]n|giza|cob[aá]\b/i,'piramide'],
 [/ruinas|maya|inca|tulum|machu|templo|arqueol|sacsayhuam|pisac|ollantay/i,'ruinas'],
 [/monumento|obelisco|estatua|cristo redentor|corcovado|torre eiffel|coliseo|arco de/i,'monumento'],
 [/rascacielos|empire state|top of the rock|one world|skyline|edificio|burj|observatorio/i,'rascacielos'],
 [/nieve|esqu[ií]|\bski\b|cerro catedral|chapelco|valle nevado|farellones|trineo/i,'nieve'],
 [/glaciar|moreno|hielo|iceberg/i,'hielo'],
 [/catarata|iguaz|iguacu|garganta del diablo|salto|cascada/i,'cataratas'],
 [/lago|laguna|cruce andino|cruce de lagos|nahuel huapi|todos los santos|titicaca/i,'lago'],
 [/catamar|barco|navega|crucero|lancha|velero|jangada|canal|isla/i,'barco'],
 [/snorkel|buceo|bucear|arrecife|piscinas? naturales?|cenote/i,'buceo'],
 [/vino|bodega|vi[nñ]edo|cata\b|degustaci/i,'vino'],
 [/helic|sobrevuelo|avioneta|globo/i,'avion'],
 [/animal|zool|safari|ping[uü]in|aves|avistaje|fauna|lobos? marinos?|tortuga|cocodril|caballo|cabalgata/i,'animales'],
 [/4x4|buggy|jeep|dunas|quebrada|cuatriciclo|desierto|salinas/i,'jeep'],
 [/trekking|caminata|senderis|mirador|cerro|valle|monta[nñ]a|volc[aá]n|cordillera|andes|torres|fitz|chalt[eé]n|osorno/i,'montana'],
 [/city tour|ciudad|centro hist|recorrida|panor[aá]mic|visita de la|museo|iglesia|cultural|hist[oó]ric/i,'ciudad'],
 [/show|tango|cena|noche|folklor|espect/i,'show'],
 [/parque|reserva|selva|bosque|jard|naturaleza/i,'naturaleza'],
 [/playa|beach|day pass|cayo|sol\b/i,'playa']];
function iconKey(it){
  if(it.tipo==='hotel')return 'hotel';
  if(it.tipo!=='exc')return 'traslado';
  var t=it.titulo||'';for(var i=0;i<ICMAP.length;i++)if(ICMAP[i][0].test(t))return ICMAP[i][1];return 'brujula';
}
function iconSvg(it){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+IC[iconKey(it)]+'</svg>';}
function excFoto(t){
  var T=norm(t),port=fotoDe();
  for(var k=0;k<EXC_FOTOS.length;k++){var ks=EXC_FOTOS[k].k.split('|');for(var m=0;m<ks.length;m++)if(T.indexOf(norm(ks[m]))>=0){var f=EXC_FOTOS[k].f;return f===port?'':f;}}
  return '';
}
function fotoDe(){if(state.fotoUp)return state.fotoUp;var d=state.v&&state.v.dest;return d?(d.p||(d.f?'tv-fotos/'+d.f:'')):'';}
function $(id){return document.getElementById(id);}
function fechaHtml(f,co){
  if(!f)return '<div class="dt"><b>--</b><i>---</i><u>&nbsp;</u></div>';
  return '<div class="dt'+(co?' rng':'')+'"><b>'+String(f.d).padStart(2,'0')+'</b><i>'+MESES[f.m-1]+'</i>'+(co?'<s>al '+co.d+' '+MESES[co.m-1]+'</s>':'')+'<u>'+f.y+'</u></div>';
}
function itemHtml(it){
  var fo=(it.tipo==='exc'&&state.ver==='foto')?excFoto(it.titulo||''):'';
  var h='<div class="sv'+(fo?' exc':'')+'">'+(fo?'<div class="strip">'+im(fo,'','')+'<div class="fade"></div></div>':'')+fechaHtml(it.f,it.tipo==='hotel'?it.co:null)+'<div class="tx"><div class="ti"><span class="icw">'+iconSvg(it)+'</span><span contenteditable>'+esc(it.titulo)+'</span></div>';
  if(it.det)h+='<div class="rt" contenteditable>'+esc(it.det)+'</div>';
  if(it.from)h+='<div class="rt"><span contenteditable>'+esc(it.from)+'</span><em>→</em><span contenteditable>'+esc(it.to)+'</span></div>';
  if(it.vuelo)h+=vueloHtml(it.vuelo,'');
  return h+'</div></div>';
}
function render(){
  var v0=state.v,st=$('stage'),v=v0?Object.assign({},v0,{items:v0.items.filter(function(x){return !x.off;})}):v0;
  if(!v){st.innerHTML='<p class="hint" style="text-align:center;margin-top:60px">Pegá la solicitud con los vuelos y el voucher se arma solo,<br>o cargá los servicios a mano con el formulario.</p>';return;}
  var dest=v.dest,foto=state.fotoUp||(dest?(dest.p||(dest.f?'tv-fotos/'+dest.f:'')):''),sel=dest?selloDe(dest):null;
  var hv=state.hvLogo||HV_LOGO,op=state.opLogo;
  var abajo=state.logoPos==='abajo'||state.autoAbajo;
  function opHtml(cls){if(op)return opImg(op,cls);if(state.opTxt)return '<span class="optxt '+cls+'" contenteditable>'+esc(state.opTxt)+'</span>';return '';}
  var hasOp=!!(op||state.opTxt);
  var pr=OPERADORES.filter(function(o){return o.id===$('prs').value;})[0]||null;
  var opSel=OPERADORES.filter(function(o){return o.id===$('op').value;})[0],ct=opSel&&opSel.contacto&&!state.opUpload?opSel.contacto:null;
  var CONT=ct?'<div class="opct" contenteditable><b>'+esc(ct.razon)+'</b>'+(ct.dir?'<span>'+esc(ct.dir)+'</span>':'')+(ct.tel?'<span>Tel. '+esc(ct.tel)+'</span>':'')+(ct.emerg?'<span class="em">Tel. emergencia: '+esc(ct.emerg)+'</span>':'')+'</div>':'';
  // quién presta el servicio: el prestador si se eligió; si no, el operador (logo + nombre, para que quede claro)
  var quien=pr?{logo:pr.logo,nombre:pr.nombre}:(opSel&&!state.opUpload?{logo:opSel.logo,nombre:opSel.nombre}:(state.opTxt?{logo:null,nombre:state.opTxt}:(state.opUpload&&op?{logo:op,nombre:''}:null)));
  var PREST=quien?'<div class="prst"><span class="pk">'+(v.items.filter(function(x){return !x.off;}).length>1?'Servicios prestados por':'Servicio prestado por')+'</span><div class="pv">'+(quien.logo?im(quien.logo,'prlogo',quien.nombre):'')+(quien.nombre?'<b contenteditable>'+esc(quien.nombre)+'</b>':'')+'</div></div>':'';
  var LOGOS=im(hv,'lg hvlogo','Hiperviajes')+(hasOp?'<i></i>'+opHtml('lg2 oplogo'):'');
  var cls={foto:'v-foto',ink:'v-ink',dig:'v-dig2'}[state.ver];
  var titulo=(v.destNombre||'Destino')+(v.pais?'':'' );
  var lug='<span contenteditable>'+esc((v.destNombre||'').toUpperCase())+'</span>'+(v.pais?' – <span contenteditable>'+esc(v.pais.toUpperCase())+'</span>':'');
  var head=((state.ver==='foto'&&!abajo)||state.ver==='ink')?'':'<div class="hd">'+LOGOS+'</div>';
  var stamp='';
  var hero,intro;
  if(state.ver==='foto'){
    hero='<div class="hero">'+(foto?im(foto,'ph',''):'')+'<div class="veil"></div><div class="logos">'+im(hv,'lg','Hiperviajes')+(op?'<i></i>'+opImg(op,'lg2'):'')+'</div><div class="tt"><small>VOUCHER DE SERVICIOS</small><b>'+esc((v.destNombre||'').toUpperCase())+'</b><span>'+esc(v.pais)+'</span></div>'+stamp+'</div>';
    intro='';
  }else{
    hero='';
    intro='<div class="ihd"><div class="lgs">'+im(state.hvUpload?hv:'img/hv-plano-imprimir.png','lg','Hiperviajes')+(hasOp?'<i></i>'+opHtml('lg2'):'')+'</div>'+
      '<div class="row"><div class="tt"><small><i></i>VOUCHER DE SERVICIOS<i></i></small><b contenteditable style="font-size:'+((v.destNombre||'').length>22?10:(v.destNombre||'').length>14?12.5:15.5)+'mm">'+esc(titleCase(v.destNombre||''))+'</b>'+
      '<svg class="sw" viewBox="0 0 300 16" preserveAspectRatio="none"><path d="M6 12C80 3 210 1 294 8" fill="none" stroke="url(#swg)" stroke-width="3.2" stroke-linecap="round"/><defs><linearGradient id="swg" x1="0" x2="1"><stop offset="0" stop-color="#24686D"/><stop offset="1" stop-color="#409FA5"/></linearGradient></defs></svg>'+
      (v.pais?'<span><svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z" fill="currentColor"/><circle cx="12" cy="10" r="2.4" fill="#fff"/></svg><em contenteditable>'+esc(v.pais.toUpperCase())+'</em></span>':'')+'</div>'+
      '</div>'+ // sin sello en la versión para imprimir: no suma y compite con el título
      '<svg class="iw" viewBox="0 0 600 24" preserveAspectRatio="none"><path d="M0 14C100 2 200 2 300 12S500 24 600 8" fill="none" stroke="#24686D" stroke-width="1.2" opacity=".55"/><path d="M0 19C110 9 210 9 310 17S500 26 600 14" fill="none" stroke="#24686D" stroke-width=".8" opacity=".35"/></svg></div>';
  }
  if(state.ver==='dig'){
    var n=v.items.length;
    function mix(c1,c2,t){var a=parseInt(c1.slice(1),16),b=parseInt(c2.slice(1),16);function ch(s){return Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t);}return 'rgb('+ch(16)+','+ch(8)+','+ch(0)+')';}
    var SV=function(d,c){return '<svg class="'+(c||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';};
    var CAL='<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14.5h.01M12 14.5h.01M16 14.5h.01" stroke-width="2.6"/>';
    var PLANE='<path d="M10.5 13.5L4 11l1.2-1.2 7.3.9 4.2-4.2c.8-.8 2.1-.8 2.6-.3.5.5.5 1.8-.3 2.6l-4.2 4.2.9 7.3L14.5 21l-2.5-6.5-3.2 3.2.3 2.3-1 1-1.4-3-3-1.4 1-1 2.3.3z" fill="currentColor" stroke="none"/>';
    var PEOPLE='<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="16.5" cy="9" r="2.6"/><path d="M15.5 14.2c3 .1 5.5 2.2 5.5 5.8"/>';
    var PIN='<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z" fill="currentColor" stroke="none"/><circle cx="12" cy="10" r="2.4" fill="#fff" stroke="none"/>';
    var TICKET='<g transform="rotate(-35 12 12)"><path d="M2.5 8h19v2.6a1.6 1.6 0 000 2.8V16h-19v-2.6a1.6 1.6 0 000-2.8z"/><path d="M15 8.5v7" stroke-dasharray="1.4 1.6"/></g>';
    var rows=v.items.map(function(it,idx){
      var bg='linear-gradient(135deg,#2F878D,#205D60)',fg='#fff';
      var fch=it.f?('<b>'+it.f.d+' '+MESES[it.f.m-1]+'</b>'+(it.tipo==='hotel'&&it.co?'<em>al '+it.co.d+' '+MESES[it.co.m-1]+'</em>':'')+'<span>'+it.f.y+'</span>'):'<b>—</b>';
      var chip='<div class="chip" style="background:'+bg+';color:'+fg+'">'+SV(CAL,'cal')+'<div>'+fch+'</div></div>';
      var tit=it.titulo||'',main=tit,sub='';
      if(it.tipo==='exc'){var ps=tit.split(/\s+\+\s+/);main=ps[0];sub=ps.length>1?'+ '+ps.slice(1).join(' + '):'';}
      var body='<div class="tp">'+SV(IC[iconKey(it)],'ico')+'<div class="x"><div class="t" contenteditable>'+esc(main)+'</div>'+
        (it.from?'<div class="o"><span contenteditable>'+esc(it.from)+'</span><em>→</em><span contenteditable>'+esc(it.to)+'</span></div>':'')+
        (it.det?'<div class="o" contenteditable>'+esc(it.det)+'</div>':'')+(sub?'<div class="sub" contenteditable>'+esc(sub)+'</div>':'')+'</div></div>';
      if(it.vuelo)body+=vueloHtml(it.vuelo,SV(PLANE,'pl'));
      var fo=it.tipo==='exc'?excFoto(tit):'';
      return '<div class="r'+(fo?' exc':'')+'">'+(fo?'<div class="strip">'+im(fo,'','')+'<div class="fade"></div></div>':'')+chip+'<div class="vl"></div><div class="bd">'+body+'</div></div>';
    }).join('');
    var ob=$('obs').value.trim();
    st.innerHTML=hvPaint('<div class="sheet v-dig2" id="sheet">'+
      '<div class="hero">'+(foto?im(foto,'ph','').replace('<img','<img style="object-position:center '+(state.fotoUp||!dest||dest.y==null?40:Math.round(dest.y*100))+'%"'):'')+(abajo?'':'<div class="veil"></div><div class="logos">'+LOGOS+'</div>')+
      '<svg class="wave" viewBox="0 0 610 70" preserveAspectRatio="none"><path d="M0 18C120 52 230 62 340 44S520 4 610 22V70H0Z" fill="#d1edef" opacity=".85"/><path d="M0 40C140 66 260 70 360 56S520 26 610 40V70H0Z" fill="#f4fcfb"/></svg></div>'+
      (abajo?'<div class="logos-below">'+LOGOS+'</div>':'')+'<div class="mid"><svg class="deco" viewBox="0 0 610 300" preserveAspectRatio="none"><path d="M0 40C60 70 90 140 40 200S0 280 0 300Z" fill="#d8eeef" opacity=".7"/><path d="M610 20C540 60 520 120 570 170S610 250 610 300Z" fill="#d8eeef" opacity=".7"/></svg>'+
      '<div class="tit"><div class="kick"><i></i><span>VOUCHER DE SERVICIOS</span><i></i></div><b contenteditable style="font-size:'+((v.destNombre||'').length>23?42:(v.destNombre||'').length>19?48:(v.destNombre||'').length>14?58:64)+'px">'+esc(v.destNombre||'')+'</b>'+
      (v.pais?'<div class="ctry">'+SV(PIN,'pin')+'<span contenteditable>'+esc(v.pais.toUpperCase())+'</span></div>':'')+'</div>'+
      '<div class="card">'+rows+'</div>'+
      '<div class="px">'+SV(PEOPLE,'pp')+'<span class="k">PASAJEROS</span><i></i><div class="nm" contenteditable>'+(v.pax.length?v.pax.map(function(x){return '<span class="pn">'+esc(x)+'</span>';}).join('<em>|</em><wbr>'):'<span class="ph">Nombre y apellido</span>')+'</div>'+(v.npax&&v.npax!==v.pax.length?'<span class="cnt">'+v.npax+' PAX</span>':'')+'</div>'+
      PREST+(ob?'<div class="ob" contenteditable>'+esc(ob)+'</div>':'')+CONT+'<div class="bye"><b contenteditable>¡Buen viaje!</b><span contenteditable>Gracias por elegirnos</span></div>'+'</div>'+
      '<div class="foot"><svg viewBox="0 0 610 90" preserveAspectRatio="none"><path d="M0 22C150 2 300 4 420 16S560 34 610 20V90H0Z" fill="#c1e5e7"/><path d="M0 40C140 20 290 22 420 34S560 50 610 36V90H0Z" fill="url(#fg)"/><defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#59bbbf"/><stop offset="1" stop-color="#287378"/></linearGradient></defs></svg>'+
      '<div class="vft"><i></i>'+SV(TICKET,'tk')+'<span>VOUCHER DE SERVICIO</span><i></i></div></div>'+
      (dest&&dest.cr?'<div class="cr">Foto: '+esc(dest.cr)+'</div>':'')+'</div>');
    marcarBotones();
    ajustarLogos();
    return;
  }
  var pax='<div class="pax"><span class="k">Pasajeros</span><span class="v" contenteditable>'+(v.pax.length?v.pax.map(function(x){return '<span class="pn">'+esc(x)+'</span>';}).join('  |  '):'<span class="ph">Nombre y apellido</span>')+'</span><span class="n">'+v.npax+' pax</span></div>';
  var obs=$('obs').value.trim();
  var html='<div class="sheet '+cls+'" id="sheet">'+head+hero+intro+'<div class="body">'+pax+v.items.map(itemHtml).join('')+PREST+CONT+
    '<div class="obs" contenteditable>'+esc(obs)+'</div>'+'<div class="bye"><b contenteditable>¡Buen viaje!</b><span contenteditable>Gracias por elegirnos</span></div>'+'</div><div class="ft"><span>Hiperviajes</span><span>Voucher de servicios</span></div></div>';
  st.innerHTML=hvPaint(html);
  ajustarLogos();
  var du=st.querySelector('img.duo');if(du)duotono(du);
  marcarBotones();
}
/* ---- Integración automática de logos según la foto ---- */
function tintWhite(img,cb){
  try{var c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;var x=c.getContext('2d');x.drawImage(img,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);cb(c.toDataURL('image/png'));}catch(e){cb(null);}
}
function medirArriba(ph,hero,posY){
  var W=hero.clientWidth,H=hero.clientHeight,w=ph.naturalWidth,h=ph.naturalHeight,k=Math.max(W/w,H/h),dw=w*k,dh=h*k,ox=(W-dw)/2,oy=(H-dh)*posY;
  var rx=W*.12,ry=0,rw=W*.76,rh=H*.45;
  var sx=(rx-ox)/k,sy=(ry-oy)/k,sw=rw/k,sh=rh/k;
  var c=document.createElement('canvas');c.width=96;c.height=36;var x=c.getContext('2d');x.drawImage(ph,sx,sy,sw,sh,0,0,96,36);
  var d=x.getImageData(0,0,96,36).data,n=0,sum=0,sq=0;
  for(var i=0;i<d.length;i+=4){var L=(0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2])/255;sum+=L;sq+=L*L;n++;}
  var m=sum/n;return {m:m,sd:Math.sqrt(Math.max(0,sq/n-m*m))};
}
function ajustarLogos(){
  var sh=$('sheet');if(!sh)return;var hero=sh.querySelector('.hero'),veil=sh.querySelector('.hero .veil'),hvI=sh.querySelector('.hvlogo'),opI=sh.querySelector('.oplogo');
  if(!hero||!veil)return;
  var mode=state.logoPos,ph=hero.querySelector('img.ph'),posY=(state.v&&state.v.dest&&state.v.dest.y!=null&&!state.fotoUp)?state.v.dest.y:(state.ver==='dig'?.4:.5);
  function setHv(f){if(hvI&&!state.hvUpload)hvI.src=hvPaint(f);}
  if(mode==='oscuro'){
    veil.style.background=hvPaint('linear-gradient(180deg,rgba(12,34,35,.74) 0%,rgba(12,34,35,.5) 45%,rgba(12,34,35,0) 92%)');
    if(state.hvUpload&&hvI)tintWhite(hvI,function(u){if(u)hvI.src=u;});else setHv('img/hv-plano-blanco.png');
    if(opI){var go=function(){tintWhite(opI,function(u){if(u){opI.src=u;opI.style.background='none';}});};if(opI.complete&&opI.naturalWidth)go();else opI.addEventListener('load',go,{once:true});}
    return;
  }
  function apply(s){
    s=Math.max(s,.62);
    var a0=.86+.13*s,a1=.5+.45*s,a2=.12+.38*s;
    veil.style.height=(60+16*s)+'%';
    veil.style.background='linear-gradient(180deg,rgba(255,255,255,'+a0+') 0%,rgba(255,255,255,'+a1+') 45%,rgba(255,255,255,'+a2+') 78%,rgba(255,255,255,0) 100%)';
    setHv(s>.3?'img/hv-plano-oscuro.png':'img/hv-plano.png');
  }
  if(mode==='claro'){apply(1);return;}
  if(!ph){apply(.2);return;}
  var run=function(){try{var r=medirArriba(ph,hero,posY);apply(Math.max(0,Math.min(1,(0.82-r.m)*1.4+r.sd*2.2)));}catch(e){apply(.7);}};
  if(ph.complete&&ph.naturalWidth)run();else{ph.addEventListener('load',run,{once:true});ph.addEventListener('error',function(){apply(.7);},{once:true});}
}
function duotono(img){
  function go(){try{var c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;var x=c.getContext('2d');x.drawImage(img,0,0);
    var d=x.getImageData(0,0,c.width,c.height),p=d.data,D=[27,77,80],L=[244,250,250];
    for(var i=0;i<p.length;i+=4){var l=(0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2])/255;l=Math.pow(l,1.15);p[i]=D[0]+(L[0]-D[0])*l;p[i+1]=D[1]+(L[1]-D[1])*l;p[i+2]=D[2]+(L[2]-D[2])*l;}
    x.putImageData(d,0,0);img.onload=null;img.src=c.toDataURL('image/png');img.classList.add('ok');}catch(e){img.classList.add('ok');}}
  if(img.complete&&img.naturalWidth)go();else img.addEventListener('load',go,{once:true});
}
function listaItems(){
  var box=$('items');if(!box)return;if(!state.v){box.innerHTML='';return;}
  box.innerHTML='<label>Servicios en el voucher</label>'+state.v.items.map(function(it,i){var f=it.f?(it.f.d+' '+MESES[it.f.m-1]):'s/f';return '<div class="itm"><input type="checkbox" id="it'+i+'" '+(it.off?'':'checked')+'><label for="it'+i+'">'+f+' · '+esc(it.titulo)+(it.man?' <i style="color:#6c8b8d;font-style:normal">(a mano)</i>':'')+'</label>'+(it.man||it.tipo==='hotel'?'':'<button type="button" class="ed" data-ed="'+i+'" title="Pasar al formulario para corregirlo">✎ Editar</button>')+'</div>';}).join('');
  state.v.items.forEach(function(it,i){$('it'+i).onchange=function(){it.off=!this.checked;render();};});
  [].forEach.call(box.querySelectorAll('[data-ed]'),function(b){b.onclick=function(){var it=state.v.items[+b.getAttribute('data-ed')];
    state.ocultos[claveItem(it)]=1;state.manual.push(itemAManual(it));state.mEdit=state.manual.length-1;mLista();mCargar(state.manual[state.mEdit]);$('mAdd').textContent='Guardar cambios';$('mCancel').hidden=false;generar();};});
}
function mostrarWarns(){
  var w=state.v?state.v.warns:[],ul=$('warns');
  ul.innerHTML=!state.v?'':(w.length?w.map(function(x){return '<li>⚠ '+esc(x)+'</li>';}).join(''):'<li class="ok">Todo coincide: fechas, vuelos y pasajeros.</li>');
}
/* ---------- Carga guiada (formulario) ---------- */
state.manual=[];state.ocultos={};state.mEdit=-1;
var M_TIPOS={in:'Traslado de llegada (In)',out:'Traslado de salida (Out)',tr:'Traslado inter-hoteles',exc:'Excursión / Paseo'};
function mDefaults(t){var d={in:['Aeropuerto','Hotel'],out:['Hotel','Aeropuerto'],tr:['Hotel','Hotel']}[t];return d||['',''];}
function mCond(){
  var t=$('mTipo').value;
  [].forEach.call(document.querySelectorAll('#man .cond'),function(c){c.hidden=c.getAttribute('data-t').split(' ').indexOf(t)<0;});
  var d=mDefaults(t);$('mDesde').placeholder=d[0]+(t!=='tr'&&d[0]==='Aeropuerto'?' (se completa con el destino)':'');$('mHasta').placeholder=d[1]+(d[1]==='Aeropuerto'?' (se completa con el destino)':'');
  $('mVHoraL').textContent=t==='out'?'Hora de salida del vuelo':'Hora de llegada del vuelo';
}
function mVueloDec(){ // "H2 169" -> Sky Airlines, vuelo 169
  var raw=$('mVuelo').value.trim(),m=raw.match(/^([A-Za-z0-9]{2})\s*-?\s*(\d{1,4})\b/),info=$('mVInfo');
  if(!raw){info.textContent='';if(!$('mAero').dataset.manual)$('mAero').value='';return null;}
  if(!m){info.textContent='Escribí el código de la aerolínea y el número, por ejemplo H2 169.';return null;}
  var c=m[1].toUpperCase(),al=AIRN[c]||'';
  if(!$('mAero').dataset.manual)$('mAero').value=al;
  var a=$('mAero').value.trim();
  info.textContent=a?('✓ '+a+' · vuelo '+m[2]):('No tengo el código '+c+' en la lista: escribí el nombre de la aerolínea.');
  return {aero:c,num:m[2]};
}
function mFecha(v){var m=(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?{d:+m[3],m:+m[2],y:+m[1]}:null;}
function mLeer(){
  var t=$('mTipo').value,f=mFecha($('mFecha').value),err=[];
  if(!f)err.push('Falta la fecha.');
  var x={tipo:t,fecha:$('mFecha').value,hora:$('mHora').value,det:$('mDet').value.trim()};
  if(t==='exc'){x.dur=$('mDur').value;x.exc=$('mExc').value.trim();if(!x.exc)err.push('Escribí el nombre o detalle del paseo.');}
  else{x.kind=$('mKind').value;x.desde=$('mDesde').value.trim();x.hasta=$('mHasta').value.trim();
    if(t!=='tr'){var fv=mVueloDec();x.vuelo=$('mVuelo').value.trim();x.aero=$('mAero').value.trim();x.vhora=$('mVHora').value;if(x.vuelo&&!fv)err.push('El vuelo no tiene el formato código + número (ej.: H2 169).');}}
  return {x:x,err:err};
}
function mLimpiar(){['mFecha','mHora','mDesde','mHasta','mVuelo','mAero','mVHora','mExc','mDet'].forEach(function(id){$(id).value='';});delete $('mAero').dataset.manual;$('mDur').value='';$('mVInfo').textContent='';$('mErr').textContent='';
  state.mEdit=-1;$('mAdd').textContent='Agregar al voucher';$('mCancel').hidden=true;}
function mCargar(x){
  $('mTipo').value=x.tipo;mCond();$('mFecha').value=x.fecha||'';$('mHora').value=x.hora||'';$('mDet').value=x.det||'';
  if(x.tipo==='exc'){$('mDur').value=x.dur||'';$('mExc').value=x.exc||'';}
  else{$('mKind').value=x.kind==='Privado'?'Privado':'Regular';$('mDesde').value=x.desde||'';$('mHasta').value=x.hasta||'';
    $('mVuelo').value=x.vuelo||'';$('mVHora').value=x.vhora||'';$('mAero').value=x.aero||'';
    if(x.aero&&x.vuelo&&AIRN[(x.vuelo.match(/^[A-Za-z0-9]{2}/)||[''])[0].toUpperCase()]!==x.aero)$('mAero').dataset.manual='1';else delete $('mAero').dataset.manual;mVueloDec();}
  $('man').open=true;$('mTipo').focus();
}
function mTitulo(x){
  if(x.tipo==='exc'){var t=x.exc;if(x.dur&&norm(t).indexOf(norm(x.dur))<0)t+=' · '+x.dur;return t;}
  return ('Traslado '+(x.kind||'')).trim()+(x.tipo==='tr'?' – Interhotel':' – '+(x.tipo==='in'?'IN':'OUT'));
}
function mLista(){
  var b=$('mList');
  b.innerHTML=state.manual.length?state.manual.map(function(x,i){var f=mFecha(x.fecha);
    var sub=x.tipo==='exc'?'':((x.desde||mDefaults(x.tipo)[0])+' → '+(x.hasta||mDefaults(x.tipo)[1]))+(x.vuelo?' · '+(x.aero?x.aero+' ':'')+x.vuelo.replace(/^[A-Za-z0-9]{2}\s*/,''):'');
    return '<div class="mli'+(state.mEdit===i?' ed':'')+'"><span><b>'+(f?f.d+' '+MESES[f.m-1]:'s/f')+'</b> · '+esc(mTitulo(x))+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><button type="button" data-e="'+i+'" title="Editar">✎</button><button type="button" class="x" data-x="'+i+'" title="Quitar">✕</button></div>';}).join(''):'';
  [].forEach.call(b.querySelectorAll('[data-e]'),function(el){el.onclick=function(){var i=+el.getAttribute('data-e');state.mEdit=i;mCargar(state.manual[i]);$('mAdd').textContent='Guardar cambios';$('mCancel').hidden=false;mLista();};});
  [].forEach.call(b.querySelectorAll('[data-x]'),function(el){el.onclick=function(){var i=+el.getAttribute('data-x');state.manual.splice(i,1);if(state.mEdit===i)mLimpiar();else if(state.mEdit>i)state.mEdit--;mLista();generar();};});
}
function mAgregar(){
  var r=mLeer();if(r.err.length){$('mErr').textContent=r.err.join(' ');return;}
  if(state.mEdit>=0)state.manual[state.mEdit]=r.x;else state.manual.push(r.x);
  mLimpiar();mLista();generar();
  if(state.mEdit<0){$('mTipo').focus();}
}
function itemDeManual(x,dest){ // mismo formato que los servicios leídos del texto
  var f=mFecha(x.fecha),it={f:f,tipo:x.tipo,man:true};
  var hr=x.hora?('Hora: '+x.hora):'';
  if(x.tipo==='exc'){it.titulo=aplicarGlosario(x.exc.charAt(0).toUpperCase()+x.exc.slice(1));it.det=[x.dur,hr,x.det].filter(Boolean).join(' · ');return it;}
  var dn=dest?nombreDestino(dest):'',d=mDefaults(x.tipo);
  function lugarM(v,def){v=v||def;if(/^aeropuerto$/i.test(v)&&dn)return 'Aeropuerto '+dn;return v;}
  it.titulo=mTitulo(x);it.from=lugarM(x.desde,d[0]);it.to=lugarM(x.hasta,d[1]);
  it.det=[hr,x.det].filter(Boolean).join(' · ');
  if(x.vuelo){var m=x.vuelo.match(/^([A-Za-z0-9]{2})\s*-?\s*(\d{1,4})/);
    if(m){var c=m[1].toUpperCase(),ap=destinoPorTexto((x.tipo==='in'?it.from:it.to).replace(/^aeropuerto\s*/i,''))||dest,cx=ap&&ap.c?ap.c[0]:'';
      it.vuelo={aero:c,num:m[2],n:c+' '+m[2],al:x.aero||'',from:x.tipo==='out'?cx:'',to:x.tipo==='in'?cx:'',dep:x.tipo==='out'?(x.vhora||''):'',arr:x.tipo==='in'?(x.vhora||''):'',dir:x.tipo,man:true};}}
  return it;
}
function claveItem(it){return [it.tipo,it.f?iso(it.f):'',norm(it.titulo||''),norm(it.from||'')].join('|');}
function itemAManual(it){ // un servicio leído del texto pasa al formulario para corregirlo
  var x={tipo:it.tipo==='hotel'?'exc':it.tipo,fecha:it.f?it.f.y+'-'+('0'+it.f.m).slice(-2)+'-'+('0'+it.f.d).slice(-2):'',hora:'',det:''};
  var mh=(it.det||'').match(/(\d{1,2}):(\d{2})/);if(mh)x.hora=('0'+mh[1]).slice(-2)+':'+mh[2];
  if(x.tipo==='exc'){x.exc=it.titulo||'';x.det=(it.det||'').replace(/(?:Hora:\s*)?\d{1,2}:\d{2}(\s*hs)?/,'').replace(/^[\s·]+|[\s·]+$/g,'');if(it.from&&it.to)x.det=[it.from+' → '+it.to,x.det].filter(Boolean).join(' · ');var md=x.exc.match(/\b(medio d[ií]a|d[ií]a completo|full day|half day)\b/i);if(md)x.dur=/medio|half/i.test(md[1])?'Medio día':'Día completo';}
  else{x.kind=/privad/i.test(it.titulo||'')?'Privado':'Regular';x.desde=it.from||'';x.hasta=it.to||'';
    if(it.vuelo){x.vuelo=it.vuelo.aero+' '+it.vuelo.num;x.aero=it.vuelo.al||AIRN[it.vuelo.aero]||'';x.vhora=(it.tipo==='in'?it.vuelo.arr||it.vuelo.dep:it.vuelo.dep)||'';if(x.vhora&&!/^\d{2}:\d{2}$/.test(x.vhora))x.vhora='';}}
  return x;
}
function mPaxLista(){var t=$('mPax').value.trim();if(!t)return null;var tx=titularXN(t);if(tx)return {pax:[titleCase(tx.nombre)],n:tx.n};
  var l=t.split(/\s*(?:,|;|\n|\s+y\s+)\s*/).filter(Boolean).map(titleCase);return {pax:l,n:l.length};}
function mezclarManual(v){
  if(v.items)v.items=v.items.filter(function(it){return !state.ocultos[claveItem(it)];});
  var ms=state.manual;
  if(!v.dest&&ms.length){var pista=ms.map(function(x){return [x.desde,x.hasta,x.exc].join(' ');}).join(' ');var d=null;
    ms.some(function(x){return [x.hasta,x.desde,x.exc].some(function(z){d=z?destinoPorTexto(z):null;return !!d;});});
    if(d){v.dest=d;v.destNombre=nombreDestino(d);v.pais=paisDe(d);}}
  // los cargados a mano se insertan en su fecha, sin reordenar los leídos del texto (que ya traen su orden: OUT antes que IN si cambia de ciudad)
  var RK={in:0,tr:1,exc:1,out:2,hotel:3};function hm(x){var m=(x.det||'').match(/(\d{1,2}):(\d{2})/);return m?+m[1]*60+ +m[2]:((x.vuelo&&(x.vuelo.arr||x.vuelo.dep)||'').replace(':','')*0.6||0);}
  ms.forEach(function(x){var it=itemDeManual(x,v.dest),k=it.f?iso(it.f):0,pos=v.items.length;
    for(var q=0;q<v.items.length;q++){var o=v.items[q],ko=o.f?iso(o.f):0;
      if(ko>k||(ko===k&&((RK[o.tipo]==null?1:RK[o.tipo])>(RK[it.tipo]==null?1:RK[it.tipo])||((RK[o.tipo]==null?1:RK[o.tipo])===(RK[it.tipo]==null?1:RK[it.tipo])&&hm(o)>hm(it))))){pos=q;break;}}
    v.items.splice(pos,0,it);});
  if(ms.length){v.warns=v.warns.filter(function(w){return !/No detect[eé] ning[uú]n servicio/.test(w)&&!(v.dest&&/No reconoc[ií] el destino/.test(w));});}
  var mp=mPaxLista();
  if(mp&&!v.pax.length){v.pax=mp.pax;v.npax=mp.n;v.warns=v.warns.filter(function(w){return w.indexOf('no trae nombres de pasajeros')<0;});}
  if(ms.length&&!v.pax.length&&!$('serv').value.trim())v.warns.push('Faltan los pasajeros: completalos abajo del formulario o en el voucher.');
  return v;
}
function initManual(){
  mCond();
  $('mTipo').onchange=function(){mCond();};
  $('mVuelo').oninput=function(){mVueloDec();};
  $('mAero').oninput=function(){this.dataset.manual=this.value.trim()?'1':'';if(!this.value.trim())delete this.dataset.manual;mVueloDec();};
  $('mAdd').onclick=mAgregar;
  [].forEach.call(document.querySelectorAll('#man .mf input,#man .mf select'),function(el){el.addEventListener('input',function(){$('mErr').textContent='';});});
  $('mCancel').onclick=function(){mLimpiar();mLista();};
  $('mPax').onchange=function(){generar();};
  [].forEach.call(document.querySelectorAll('#man input[type=text],#man input[type=date],#man input[type=time]'),function(el){if(el.id!=='mPax')el.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();mAgregar();}});});
}
function limpiarTodo(){
  $('serv').value='';$('mPax').value='';$('obs').value='';state.obsAuto='';$('dtit').value='';$('dest').value='';
  state.manual=[];state.ocultos={};mLimpiar();mLista();
  $('op').value='';state.opLogo=null;state.opUpload=false;$('opf').value='';state.opTxt='';state.opAuto=false;
  state.prsManual=false;$('prs').value='';state.fotoUp=null;state.fotoUpOk=false;$('fotof').value='';
  state.v=null;mostrarWarns();listaItems();render();$('serv').focus();
}
function generar(){
  state.autoAbajo=false;
  var hayTxt=!!$('serv').value.trim();
  if(!hayTxt&&!state.manual.length&&!$('mPax').value.trim()){state.v=null;mostrarWarns();listaItems();render();return;}
  var v=mezclarManual(armarVoucher($('serv').value,''));
  var forced=$('dest').value;
  if(forced){var f=FOTOS.filter(function(x){return x.n===forced;})[0];v.dest=f;v.destNombre=nombreDestino(f);v.pais=paisDe(f);v.warns=v.warns.filter(function(w){return w.indexOf('destino')<0;});}
  state.v=v;
  if(v.op&&!state.opUpload){$('op').value=v.op.id;state.opLogo=v.op.logo;state.opTxt='';state.opAuto=true;}
  else if(v.opTxt&&!state.opUpload){$('op').value='';state.opLogo=null;state.opTxt=v.opTxt;state.opAuto=true;}
  else{state.opTxt='';if(state.opAuto&&!state.opUpload){$('op').value='';state.opLogo=null;}state.opAuto=false;var op=OPERADORES.filter(function(o){return o.id===$('op').value;})[0];if(op&&!state.opUpload)state.opLogo=op.logo;}
  var ob=$('obs');if(!ob.value.trim()||ob.value===state.obsAuto){ob.value=v.tel?'Contacto del pasajero: '+v.tel:'';state.obsAuto=ob.value;}
  if(!state.prsManual)$('prs').value=v.prest?v.prest.id:'';
  mostrarWarns();listaItems();$('dtit').value=v.destNombre||'';render();
}
function cargarLogo(inp,key,upKey){
  var f=inp.files[0];if(!f)return;
  var r=new FileReader();r.onload=function(){state[key]=r.result;state[upKey]=true;render();};r.readAsDataURL(f);
}
function cargarH2C(){
  return new Promise(function(ok,ko){
    if(window.html2canvas)return ok();
    var sc=document.createElement('script');sc.src='vendor/html2canvas.min.js';sc.onload=function(){ok();};sc.onerror=function(){var s2=document.createElement('script');s2.src='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';s2.onload=function(){ok();};s2.onerror=function(){ko(new Error('lib'));};document.head.appendChild(s2);};document.head.appendChild(sc);
  });
}
function capturar(){
  var s=$('sheet');if(!s)return Promise.reject(new Error('sin voucher'));
  var sel=window.getSelection&&window.getSelection();if(sel)sel.removeAllRanges();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  return cargarH2C().then(function(){return window.html2canvas(s,{scale:2,useCORS:true,backgroundColor:'#fff'});});
}
function nombreArchivo(){return 'voucher-'+(state.v&&state.v.destNombre||'servicios').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').toLowerCase()+'-'+(state.ver==='ink'?'imprimir':'digital')+(state.col==='celeste'?'-celeste':'')+'.png';}
function marcarBotones(){document.querySelectorAll('.seg button').forEach(function(b){b.classList.toggle('on',b.dataset.v?b.dataset.v===state.ver:b.dataset.c===state.col);});}
function aviso(btn,txt,ms){var t=btn.dataset.t||btn.textContent;btn.dataset.t=t;btn.textContent=txt;clearTimeout(btn._t);btn._t=setTimeout(function(){btn.textContent=t;},ms||2500);}
// Confirmación nativa: mantiene el clic del usuario para el portapapeles.
function permitirExportar(){
  if(!state.v||!$('sheet'))return false;
  var pendientes=problemasExportacion(state.v);
  if(!pendientes.length)return true;
  return window.confirm('Hay datos del voucher para revisar antes de compartirlo:\n\n'+pendientes.map(function(w){return '• '+w;}).join('\n')+
    '\n\nAceptar exporta igual. Cancelar te deja corregirlo.');
}
function exportarPNG(){
  if(!permitirExportar())return;
  capturar().then(function(c){var a=document.createElement('a');a.download=nombreArchivo();a.href=c.toDataURL('image/png');document.body.appendChild(a);a.click();a.remove();})
  .catch(function(){alert('No se pudo exportar la imagen. Probá desde la web publicada o usá Imprimir → Guardar como PDF.');});
}
function copiarImagen(){
  var btn=$('cpy');if(!permitirExportar())return;
  aviso(btn,'Copiando…',8000);
  var blobP=capturar().then(function(c){return new Promise(function(ok,ko){c.toBlob(function(b){b?ok(b):ko(new Error('blob'));},'image/png');});});
  var puede=navigator.clipboard&&navigator.clipboard.write&&window.ClipboardItem;
  if(!puede){blobP.then(function(){aviso(btn,'Tu navegador no permite copiar: usá Bajar PNG',4000);});return;}
  var item;
  try{item=new ClipboardItem({'image/png':blobP});}catch(e){item=null;}
  var w=item?navigator.clipboard.write([item]):blobP.then(function(b){return navigator.clipboard.write([new ClipboardItem({'image/png':b})]);});
  w.then(function(){aviso(btn,'✓ Copiada: pegala en WhatsApp o en el mail',3500);})
   .catch(function(){
     blobP.then(function(b){return navigator.clipboard.write([new ClipboardItem({'image/png':b})]);})
      .then(function(){aviso(btn,'✓ Copiada: pegala en WhatsApp o en el mail',3500);})
      .catch(function(){aviso(btn,'No se pudo copiar: usá Bajar PNG',4000);});
   });
}
function init(){
  function cmp(x,y){return x.localeCompare(y,'es',{sensitivity:'base'});}
  function grupos(list,pais,nom,opt){
    var g={};list.forEach(function(x){var ps=pais(x);ps=Array.isArray(ps)?ps:[ps||''];if(!ps.length)ps=[''];ps.forEach(function(p){(g[p]=g[p]||[]).push(x);});});
    return Object.keys(g).sort(function(a,b){if(!a)return 1;if(!b)return -1;return cmp(a,b);}).map(function(p){
      return '<optgroup label="'+esc(p||'Sin país asignado')+'">'+g[p].sort(function(a,b){return cmp(nom(a),nom(b));}).map(opt).join('')+'</optgroup>';}).join('');
  }
  $('prs').innerHTML='<option value="">(sin prestador)</option>'+grupos(OPERADORES.filter(function(o){return o.prestador;}),function(o){return o.pais;},function(o){return o.nombre;},function(o){return '<option value="'+esc(o.id)+'">'+esc(o.nombre)+'</option>';});
  $('prs').onchange=function(){state.prsManual=true;if(state.v)render();};
  $('op').innerHTML='<option value="">(sin logo de operador)</option>'+grupos(OPERADORES.filter(function(o){return !o.prestador;}),function(o){return o.pais;},function(o){return o.nombre;},function(o){return '<option value="'+esc(o.id)+'">'+esc(o.nombre)+'</option>';});
  var vistos={},DL=[];
  FOTOS.forEach(function(f){var nm=f.n,k=norm(nm);if(f.x===undefined){var dup=FOTOS_NEW.some(function(n){return n.a.some(function(al){return norm(al)===norm(f.n);})||norm(n.n)===norm(f.n);});if(dup)return;}if(vistos[k])return;vistos[k]=1;DL.push({f:f,nm:nm});});
  $('dest').innerHTML='<option value="">Detectar automáticamente</option>'+grupos(DL,function(d){return paisDe(d.f);},function(d){return d.nm;},function(d){return '<option value="'+esc(d.f.n)+'">'+esc(d.nm)+'</option>';});
  $('go').onclick=function(){generar();};
  $('dest').onchange=function(){if($('serv').value.trim()||state.manual.length)generar();};
  initManual();
  $('clr').onclick=limpiarTodo;
  ['serv'].forEach(function(id){
    var el=$(id),pegado=false;
    el.addEventListener('paste',function(){pegado=true;state.prsManual=false;setTimeout(function(){pegado=false;if($('serv').value.trim())generar();},0);});
  });
  $('op').onchange=function(){state.opUpload=false;state.opTxt='';state.opAuto=false;var o=OPERADORES.filter(function(x){return x.id===$('op').value;})[0];state.opLogo=o?o.logo:null;if(state.v)render();};
  $('opf').onchange=function(){cargarLogo(this,'opLogo','opUpload');};
  $('dtit').oninput=function(){if(state.v){state.v.destNombre=this.value;render();}};
  $('fotof').onchange=function(){cargarLogo(this,'fotoUp','fotoUpOk');};
  $('hvf').onchange=function(){cargarLogo(this,'hvLogo','hvUpload');};
  $('obs').oninput=function(){if(state.v)render();};
  document.querySelectorAll('.seg button[data-v]').forEach(function(b){b.onclick=function(){state.ver=b.dataset.v;if(state.v)render();else marcarBotones();};});
  document.querySelectorAll('.seg button[data-c]').forEach(function(b){b.onclick=function(){state.col=b.dataset.c;try{localStorage.setItem('vch-color',state.col);}catch(e){}if(state.v)render();else marcarBotones();};});
  marcarBotones();
  $('lpos').onchange=function(){state.logoPos=this.value;state.autoAbajo=false;if(state.v)render();};
  $('prn').onclick=function(){if(permitirExportar())window.print();};
  $('png').onclick=exportarPNG;
  $('cpy').onclick=copiarImagen;
  cargarH2C().catch(function(){});
  render();
}
document.addEventListener('DOMContentLoaded',init);
