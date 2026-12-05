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
console.log('12 casos del voucher: OK');
