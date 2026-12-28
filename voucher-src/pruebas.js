// Pruebas de regresión del parser publicado: node voucher-src/pruebas.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'voucher.html'), 'utf8');
const fuente = fs.readFileSync(path.join(__dirname, 'parse.js'), 'utf8');
const inicio = html.indexOf('<script>') + '<script>'.length;
const finDatos = html.indexOf(fuente, inicio);
assert.ok(inicio > '<script>'.length && finDatos > inicio, 'Regenerá voucher.html con build_voucher.py');
const ctx = vm.createContext({});
vm.runInContext(html.slice(inicio, finDatos) + fuente, ctx, {timeout: 3000});

const fecha = (i) => i.f ? [i.f.d, i.f.m, i.f.y].join('/') : null;
function salida(texto) {
  const res = ctx.armarVoucher(texto, '');
  return {items: Array.from(res.items, i => [i.tipo, fecha(i), i.from || '', i.to || '']), avisos: Array.from(res.warns)};
}
const origen = 'Aeropuerto Cancún';
const hotel = 'Hotel Ejemplo';
const ida = ['in', '22/4/2027', origen, hotel];
const vuelta = ['out', '24/4/2027', hotel, origen];

for (const [texto, esperado] of [
  ['Traslado IN 22/04/2027 desde Aeropuerto Cancún hasta Hotel Ejemplo', ida],
  ['Transfer OUT 24/04/27 desde Hotel Ejemplo hasta Aeropuerto Cancún', vuelta],
  ['Traslado 22/04/2027 Aeropuerto Cancún / Hotel Ejemplo', ida],
  ['Traslado 22/04/2027 Aeropuerto Cancún → Hotel Ejemplo', ida],
  ['Traslado OUT 24/04/2027 Hotel Ejemplo - Aeropuerto Cancún', vuelta],
  ['Traslado privado Aeropuerto Cancún - Hotel Ejemplo 22/04/2027', ida],
  ['22/04/2027 Traslado Aeropuerto Cancún - Hotel Ejemplo', ida],
  ['Traslado IN 22 abr 2027 desde Aeropuerto Cancún hasta Hotel Ejemplo', ida],
  ['Traslado inter-hotel Hotel Ejemplo - Hotel Modelo 23/04/2027', ['tr', '23/4/2027', hotel, 'Hotel Modelo']],
  ['22/04/2027 Excursión a Chichén Itzá', ['exc', '22/4/2027', '', '']]
]) {
  const r = salida(texto);
  assert.deepEqual(r.items, [esperado], texto);
  assert.ok(!r.avisos.some(a => /sin fecha/.test(a)), texto);
}

const cadena = salida('Traslado privado Aeropuerto Cancún / Hotel Ejemplo / Aeropuerto Cancún');
assert.deepEqual(cadena.items, [['in', null, origen, hotel], ['out', null, hotel, origen]]);
assert.equal(cadena.avisos.filter(a => /sin fecha/.test(a)).length, 2);

const par = salida('Traslado IN 22/04/2027 desde Aeropuerto Cancún hasta Hotel Ejemplo\nTransfer OUT 24/04/27 desde Hotel Ejemplo hasta Aeropuerto Cancún');
assert.deepEqual(par.items, [ida, vuelta]);
assert.deepEqual(par.avisos, []);
const pnr = (l) => l.map((x, i) => '  ' + (i + 2) + '  ' + x).join('\n');
const conEscala = salida('Traslado IN 22/04/2027 desde Aeropuerto Cancún hasta Hotel Ejemplo\nTransfer OUT 29/04/2027 desde Hotel Ejemplo hasta Aeropuerto Cancún\n' + pnr([
  'CM 701 Y 22APR 4 MVDPTY HK2  0245 0735',
  'CM 330 Y 22APR 4 PTYCUN HK2  0920 1100',
  'CM 331 Y 29APR 4 CUNPTY HK2  1240 1530',
  'CM 700 Y 29APR 4 PTYMVD HK2  1610 0050+1']));
assert.deepEqual(conEscala.avisos.filter(a => /no quedó asociado/.test(a)), [], 'las escalas no generan aviso');
const sinTraslado = salida('Traslado IN 22/04/2027 desde Aeropuerto Cancún hasta Hotel Ejemplo\n' + pnr([
  'CM 330 Y 22APR 4 PTYCUN HK2  0920 1100',
  'CM 331 Y 29APR 4 CUNPTY HK2  1240 1530']));
assert.deepEqual(sinTraslado.avisos.filter(a => /no quedó asociado/.test(a)), ['El vuelo CM 331 del 29/4 no quedó asociado a ningún traslado.'], 'un vuelo sin traslado sigue avisando');
// Pedido de Gonzalo (28/12): IN/OUT de dos lugares, nombres "APELLIDO<TAB>NOMBRE" y vuelos en bloque vertical.
const recife = ctx.armarVoucher(['traslado regular IN/OUT Aeropuerto / Recanto do Lobo', '', '4 Adultos', '',
  'DA ROZA\tIVAN', 'SVIDOVSKY\tAVRIL', 'MOLINARI\tENZO', 'COSENTINO\tSOFIA', '',
  'Vuelos de llegada', '', '13/01', 'MVD-REC', '12:35', 'JA 866', '',
  'Vuelos de salida', '20/01', 'REC-MVD', '13:45', 'JA 865'].join('\n'), '');
assert.deepEqual(Array.from(recife.items, i => [i.tipo, i.titulo, i.f.d + '/' + i.f.m, i.from, i.to, i.vuelo.n]), [
  ['in', 'Traslado Regular – IN', '13/1', 'Aeropuerto Recife', 'Recanto do Lobo', 'JA 866'],
  ['out', 'Traslado Regular – OUT', '20/1', 'Recanto do Lobo', 'Aeropuerto Recife', 'JA 865']]);
assert.deepEqual(Array.from(recife.pax), ['Ivan Da Roza', 'Avril Svidovsky', 'Enzo Molinari', 'Sofia Cosentino']);
assert.equal(recife.npax, 4);
assert.equal(recife.destNombre, 'Porto de Galinhas');
assert.deepEqual(Array.from(recife.warns), []);
console.log('15 casos del voucher: OK');

const problemas = (v) => Array.from(ctx.problemasExportacion(v));
const normal = {titulo:'Traslado', f:{d:22,m:4,y:2027}};
assert.deepEqual(problemas({items:[normal],warns:['No reconocí el destino: elegilo manualmente']}),[]);
assert.deepEqual(problemas({items:[{titulo:'Excursión'}],warns:[]}),['Falta confirmar la fecha de Excursión.']);
assert.deepEqual(problemas({items:[{titulo:'Traslado',off:true}],warns:[]}),[]);
assert.deepEqual(problemas({items:[{titulo:'Traslado',f:{d:31,m:2,y:2027}}],warns:[]}),['Falta confirmar la fecha de Traslado.']);
for (const aviso of [
  'No encontré vuelo para el traslado IN del 22/4.',
  'Hay más de un vuelo el 22/4 para el traslado IN.',
  'El vuelo LA 456 del 22/4 no quedó asociado a ningún traslado.',
  'No pude separar origen y destino en el traslado.'
]) assert.deepEqual(problemas({items:[normal],warns:[aviso]}),[aviso]);
console.log('8 casos del control de exportación: OK');
