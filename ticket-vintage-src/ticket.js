/* Ticket Vintage HV — lector de boletos / itinerarios en PDF.
   Entrada: { lines: [texto por renglón, columnas separadas por 4+ espacios], pages: [[{s,x,y}]] }
   Salida: { format, gdsLoc, airlineLocs, issueDate, pax, segs, issues }
   Regla: nunca inventar. Lo que no figura queda en null y se agrega a issues. */
(function (root) {
  var HV = root.HV;
  var MES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
  var MON3 = { ENE: 1, JAN: 1, FEB: 2, MAR: 3, ABR: 4, APR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, AUG: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12, DEC: 12 };
  var DOWS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, DO: 0, LU: 1, MA: 2, MI: 3, JU: 4, VI: 5, SA: 6 };
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function cols(l) { return l.split(/\s{3,}/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + p2(m) + '-' + p2(d); }
  function hm(t) { var m = /(\d{1,2}):(\d{2})/.exec(t); return m ? p2(+m[1]) + ':' + m[2] : null; }
  function dow(y, m, d) { return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
  function cleanName(s) { return String(s || '').replace(/\s*\((PFA|ADT|CHD|INF|CNN|MR|MRS|MS)\)\s*/gi, ' ').replace(/\s+/g, ' ').trim(); }
  function titleName(s) {
    s = cleanName(s);
    var m = /^([^\/,]+)[\/,]\s*(.+)$/.exec(s);           // APELLIDO/NOMBRE o APELLIDO, NOMBRE
    if (m) s = m[2] + ' ' + m[1];
    return s.toLowerCase().replace(/(^|[\s\-'])([a-záéíóúñü])/g, function (a, b, c) { return b + c.toUpperCase(); }).replace(/\s+(Mr|Mrs|Ms|Miss|Mstr)$/i, '');
  }
  var TITLES = { MR: 1, MRS: 1, MS: 1, MSTR: 1, MISS: 1, DR: 1, CHD: 1, INF: 1, ADT: 1, SR: 1, SRA: 1 };
  function paxToks(x) { return norm(cleanName(x)).toUpperCase().split(/[\s\/,]+/).filter(function (t) { return t && !TITLES[t]; }); }
  /* mismo pasajero: mismos nombres, o uno contenido en el otro (falta un segundo nombre). Dos personas con el mismo
     primer nombre y apellido pero distinto segundo nombre NO son la misma (p. ej. Guillermo Christian / Guillermo Rodolfo). */
  function samePax(a, b) {
    var A = paxToks(a), B = paxToks(b); if (!A.length || !B.length) return false;
    var S = A.length <= B.length ? A : B, L = S === A ? B : A;
    var all = S.every(function (t) { return L.indexOf(t) >= 0; });
    return all && (S.length >= 2 || S.length === L.length);
  }
  /* ---- aeropuertos: texto libre -> IATA ---- */
  var ALIAS = { london: 'londres', 'panama city': 'ciudad de panama', 'sao paulo': 'sao paulo', geneva: 'ginebra', rome: 'roma', milan: 'milan', lisbon: 'lisboa', munich: 'munich', brussels: 'bruselas', copenhagen: 'copenhague', stockholm: 'estocolmo', athens: 'atenas', istanbul: 'estambul', moscow: 'moscu', cairo: 'el cairo', tokyo: 'tokio', beijing: 'pekin', 'new york': 'nueva york', 'mexico city': 'ciudad de mexico', florence: 'florencia', venice: 'venecia', naples: 'napoles', seville: 'sevilla', vienna: 'viena', prague: 'praga', warsaw: 'varsovia', 'the hague': 'la haya', amsterdam: 'amsterdam', dublin: 'dublin', zurich: 'zurich', 'rio de janeiro': 'rio de janeiro', 'santiago': 'santiago de chile', 'havana': 'la habana', 'cape town': 'ciudad del cabo', 'frankfurt': 'francfort', 'belem': 'belem', 'asuncion': 'asuncion', 'bogota': 'bogota' };
  var STOP = { international: 1, intl: 1, internacional: 1, airport: 1, aeropuerto: 1, apt: 1, terminal: 1, de: 1, del: 1, la: 1, el: 1, city: 1, the: 1, airfield: 1 };
  function toks(s) { return norm(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (t) { return t.length > 2 && !STOP[t]; }); }
  function resolveAirport(raw, code) {
    var AP = HV.AP;
    if (code && AP[code]) return { code: code, conf: 'alta' };
    if (code && /^[A-Z]{3}$/.test(code)) return { code: code, conf: 'media' };
    var txt = norm(raw).replace(/\(\+\)/g, ' ');
    Object.keys(ALIAS).forEach(function (k) { if (txt.indexOf(k) === 0) txt = ALIAS[k] + txt.slice(k.length); });
    var pm = /^([^,(]+),?\s*\((.+)\)/.exec(txt);           // "Ciudad, (Aeropuerto)"
    var T = toks(txt), TC = pm ? toks(pm[1]) : T, TA = pm ? toks(pm[2]) : T;
    if (!T.length) return { code: null, conf: 'nula' };
    var sc = {};
    Object.keys(AP).forEach(function (c) {
      var a = AP[c], cT = toks(a.c), nT = toks(a.n).filter(function (t) { return cT.indexOf(t) < 0; }), v = 0;
      if (!cT.length && !nT.length) return;
      if (cT.length && cT.every(function (t) { return TC.indexOf(t) >= 0; })) v += 2;
      nT.forEach(function (t) { if (TA.indexOf(t) >= 0 && (!pm || TC.indexOf(t) < 0)) v += 3; });
      if (/todos los aeropuertos/i.test(a.n)) v -= 1;
      if (v > 0) sc[c] = v;
    });
    function top(filter) { var bb = [], m = 0; Object.keys(sc).forEach(function (c) { if (!filter(c)) return; if (sc[c] > m) { m = sc[c]; bb = [c]; } else if (sc[c] === m) bb.push(c); }); return { b: bb, s: m }; }
    var tc = top(function (c) { return AP[c].cur; }), ta = top(function () { return true; });
    // Lista principal primero; un aeropuerto fuera de ella solo gana si su nombre coincide claramente mejor
    var pick = (tc.b.length && ta.s < tc.s + 3) ? tc : ta, best = pick.b, bs = pick.s;
    if (!best.length) return { code: null, conf: 'nula' };
    if (best.length === 1) return { code: best[0], conf: bs >= 3 ? 'alta' : 'media' };
    return { code: null, conf: 'ambigua', options: best.slice(0, 5) };
  }
  /* ---- cálculos de tiempo ---- */
  function utcMin(dateIso, time, code) {
    var a = HV.AP[code]; if (!a || !dateIso || !time) return null;
    var p = dateIso.split('-').map(Number), t = time.split(':').map(Number);
    return Math.round(HV.toUTC({ y: p[0], m: p[1], d: p[2] }, { h: t[0], mi: t[1] }, { tz: a.tz }) / 60000);
  }
  function durMin(s) { var m = /(\d{1,2}):(\d{2})/.exec(s); if (m) return +m[1] * 60 + +m[2]; m = /(\d+)\s*h\w*\s*(\d+)\s*m/i.exec(s); return m ? +m[1] * 60 + +m[2] : null; }
  function addDaysIso(dIso, n) { var p = dIso.split('-').map(Number); var t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
  function cabinFromWord(w) {
    var n = norm(w);
    if (/premium/.test(n)) return 'Premium Economy';
    if (/primera|first/.test(n)) return 'Primera';
    if (/business|ejecutiv|negocio/.test(n)) return 'Business';
    if (/econ|turista|coach/.test(n)) return 'Economy';
    return null;
  }
  var CABIN_CODE = { Y: 'Economy', M: 'Economy', W: 'Premium Economy', C: 'Business', J: 'Business', F: 'Primera', P: 'Primera' };
  function newSeg() {
    return { al: null, fn: null, opBy: null, depDate: null, depTime: null, arrDate: null, arrTime: null, from: { raw: '', code: null, conf: 'nula' }, to: { raw: '', code: null, conf: 'nula' }, depTerm: null, arrTerm: null, durText: null, cabin: null, rbd: null, fareBrand: null, status: null, equip: null, seats: {}, bags: {}, cabinBag: null, personalItem: null, src: {} };
  }

  /* ================= AMADEUS (CheckMyTrip / Su viaje) ================= */
  function parseAmadeus(L, out) {
    var j, m, issueY = null;
    for (j = 0; j < L.length; j++) {
      if ((m = /Localizador de\s+([A-Z0-9]{6})\b/.exec(L[j]))) out.gdsLoc = m[1];
      if ((m = /Fecha de emisi[oó]n:\s+(\d{1,2}) (\w+)/.exec(L[j]))) {
        var y = /^\s*(\d{4})\s*$/.exec(L[j + 1] || '') ? +L[j + 1].trim() : null;
        if (MES[norm(m[2])] && y) { out.issueDate = iso(y, MES[norm(m[2])], +m[1]); issueY = y; }
      }
    }
    // viajeros
    var LBL = /^(Agencia|Tel[eé]fono|Fax|Correo)/;
    for (j = 0; j < L.length; j++) {
      var c = cols(L[j]);
      if (c[0] === 'Viajero') {
        if (c[1] && !LBL.test(c[1])) out.pax.push({ name: c[1], tickets: [] });
        for (var k = j + 1; k < L.length && L[k].trim() !== '.'; k++) {
          var cc = cols(L[k]); if (cc[0] && !LBL.test(cc[0])) out.pax.push({ name: cc[0], tickets: [] });
        }
        break;
      }
    }
    // tramos
    var DAYH = /^(Lunes|Martes|Mi[eé]rcoles|Jueves|Viernes|S[aá]bado|Domingo) (\d{1,2}) (\w+) (\d{4})$/i;
    var LABELS = ['Salida', 'Llegada', 'Duración', 'Duracion', 'Estatus de la reserva', 'Clase', 'Equipaje permitido', 'Asiento', 'Equipo', 'Flight meal', 'Número de viajero frecuente', 'Check-in', 'Comida'];
    var blocks = [];
    for (j = 0; j < L.length; j++) { if ((m = DAYH.exec(L[j].trim()))) blocks.push({ i: j, y: +m[4], mo: MES[norm(m[3])], d: +m[2] }); }
    blocks.forEach(function (b, bi) {
      var end = bi + 1 < blocks.length ? blocks[bi + 1].i : L.length, s = newSeg(), cur = null, k;
      for (k = b.i + 1; k < end; k++) {
        var line = L[k].trim();
        if (!line || line === '.' || line === '<<PAGE>>' || /^P[aá]gina \d+ de \d+$/.test(line)) { if (line === '.' && s.depTime) break; continue; }
        if (/^(Detalles de billete|Informaci[oó]n general|Travel emission|Localizador\(es\))/.test(line)) break;
        var c = cols(line), lab = LABELS.filter(function (x) { return c[0] === x; })[0];
        if (!lab && !s.al && (m = /^(.*?)\b([A-Z0-9]{2})\s?(\d{1,4})\b(.*)$/.exec(line))) {
          s.al = m[2]; s.fn = String(+m[3]); s.alName = m[1].trim();
          var op = /Operado por ([^,)]+)/i.exec(line); if (op) s.opBy = op[1].trim();
          continue;
        }
        if (!lab && (m = /^\(Operado por ([^,)]+)/i.exec(line))) { s.opBy = m[1].trim(); continue; }
        if (lab) { cur = lab; c = c.slice(1); }
        var v = c.join('    ');
        if (cur === 'Salida' || cur === 'Llegada') {
          var key = cur === 'Salida' ? 'dep' : 'arr', place = cur === 'Salida' ? s.from : s.to;
          if ((m = /^(\d{1,2}) (\w+) (\d{1,2}:\d{2})\s*(.*)$/.exec(v))) {
            var mo = MES[norm(m[2])], y2 = b.y;
            if (mo && mo < b.mo) y2 = b.y + 1;            // cruza de año
            s[key + 'Date'] = iso(y2, mo, +m[1]); s[key + 'Time'] = hm(m[3]);
            var rest = m[4], tm = /Terminal:\s*(.+)$/.exec(rest);
            if (tm) { s[key + 'Term'] = tm[1].trim(); rest = rest.slice(0, tm.index); }
            place.raw = rest.replace(/\(\+\)/g, '').replace(/\s+/g, ' ').trim();
          } else if (v && !/^\(\+\)$/.test(v)) {
            var tm2 = /Terminal:\s*(.+)$/.exec(v); if (tm2) s[key + 'Term'] = tm2[1].trim();
          }
        } else if (/^Duraci/.test(cur || '') && lab) { s.durText = v; }
        else if (cur === 'Estatus de la reserva' && lab) { s.status = v; }
        else if (cur === 'Clase' && lab) { if ((m = /^(.*?)\s*\(([A-Z])\)/.exec(v))) { s.cabin = cabinFromWord(m[1]); s.cabinRaw = m[1]; s.rbd = m[2]; } else s.cabinRaw = v; }
        else if (cur === 'Equipaje permitido') {
          if ((m = /(\d+)\s*(Piece\(s\)|Pieza|Pc|Kilo|Kg|K)\w*\s*(?:\(s\))?\s*para (.+)$/i.exec(v))) {
            var isKg = /^k/i.test(m[2]); s.bags[m[3].trim()] = { pcs: isKg ? null : +m[1], kg: isKg ? +m[1] : null, raw: v };
          }
        } else if (cur === 'Asiento') {
          if ((m = /^(\d{1,3}[A-Z])\s+\w+\s+para (.+)$/.exec(v))) s.seats[m[2].trim()] = m[1];
        } else if (cur === 'Equipo' && lab) { s.equip = v; }
      }
      if (s.al) out.segs.push(s);
    });
    // boletos
    L.forEach(function (l) {
      if ((m = /Billete electr[oó]nico\s+([A-Z0-9]{2})?\s*([0-9]{3}-?[0-9]{10}(?:-\d{2})?)\s+para (.+)$/.exec(l.trim()))) {
        var p = out.pax.filter(function (x) { return samePax(x.name, m[3]); })[0];
        if (p) p.tickets.push(m[2]); else out.issues.push('Boleto ' + m[2] + ' a nombre de ' + m[3] + ' no coincide con ningún viajero.');
      }
    });
    // localizadores de aerolínea
    var inLoc = false;
    L.forEach(function (l) {
      var t = l.trim();
      if (/^Localizador\(es\) de reserva de la aerol/.test(t)) { inLoc = true; return; }
      if (inLoc) { if ((m = /^([A-Z0-9]{2}) \((.+)\):\s*([A-Z0-9]{5,8})$/.exec(t))) out.airlineLocs.push({ al: m[1], name: m[2], loc: m[3] }); else if (t === '.' ) inLoc = false; }
    });
  }

  /* ================= SABRE (Reserva de viaje / Trip) ================= */
  function parseSabre(L, out) {
    var m, j, baseY = null;
    if ((m = /^(\d{2}) ([A-Z]{3}) (\d{4})/.exec(L[0] ? L[0].trim() : ''))) baseY = +m[3];
    for (j = 0; j < L.length; j++) {
      var t = L[j].trim();
      if ((m = /^C[OÓ]DIGO DE RESERVACI[OÓ]N\s+([A-Z0-9]{6})/.exec(t))) out.gdsLoc = m[1];
      if ((m = /^AIRLINE RESERVATION CODE\s+(.+)$/.exec(t))) m[1].split(',').forEach(function (x) { var q = /([A-Z0-9]{5,8})\s*\(([A-Z0-9]{2})\)/.exec(x); if (q) out.airlineLocs.push({ al: q[2], loc: q[1] }); });
      if (/^PREPARADO PARA/.test(t)) {
        for (var k = j + 1; k < L.length && !/^C[OÓ]DIGO/.test(L[k].trim()); k++) { var nm = cols(L[k])[0] || ''; if (/^[A-ZÑ' \-]+\/[A-ZÑ' \-]+$/.test(nm)) out.pax.push({ name: nm, tickets: [] }); }
      }
    }
    var starts = [];
    L.forEach(function (l, i) { if ((m = /PARTIDA:\s+([A-ZÁÉÍÓÚ]+)\s+(\d{2}) ([A-Z]{3})/.exec(l))) starts.push({ i: i, d: +m[2], mo: MON3[m[3]], dow: DOWS[norm(m[1])] }); });
    starts.forEach(function (st, si) {
      var end = si + 1 < starts.length ? starts[si + 1].i : L.length, s = newSeg(), k, blk = L.slice(st.i, end);
      var y = baseY;
      if (y && dow(y, st.mo, st.d) !== st.dow && dow(y + 1, st.mo, st.d) === st.dow) y = y + 1;
      if (y && dow(y, st.mo, st.d) !== st.dow) out.issues.push('El día de la semana de la partida ' + st.d + '/' + st.mo + ' no coincide con el año ' + y + '.');
      s.depDate = y ? iso(y, st.mo, st.d) : null;
      var times = [], codes = null;
      blk.forEach(function (l, bi) {
        var t = l.trim(), c = cols(l);
        if (!codes && c.length >= 3 && /^[A-Z]{3}$/.test(c[1]) && /^[A-Z]{3}$/.test(c[2])) { codes = [c[1], c[2]]; s.alName = c[0]; }
        if (!s.al && (m = /^([A-Z0-9]{2}) (\d{1,4})\b/.exec(t))) { s.al = m[1]; s.fn = String(+m[2]); var cc = cols(l); s.from.raw = cc[1] || ''; s.to.raw = cc[2] || ''; }
        if ((m = /(\d+)\s*horas?\s*(\d+)\s*minutos?/i.exec(t))) s.durText = m[1] + 'h ' + m[2] + 'm';
        var tt = t.match(/\b\d{2}:\d{2}\b/g); if (tt && !/emission/i.test(t)) tt.forEach(function (x) { if (times.length < 2) times.push(x); });
        if (/^Cabina:/.test(c[0] || '')) { for (var q = bi + 1; q < blk.length; q++) { var w = cols(blk[q])[0] || ''; if (w && !/:$|^Terminal|^No disponible|kg CO2|^Comidas/.test(w)) { s.cabinRaw = w; s.cabin = cabinFromWord(w); break; } } }
        if (/^Estado:/.test(c[0] || '')) { for (var q2 = bi + 1; q2 < blk.length; q2++) { var w2 = cols(blk[q2])[0]; if (w2) { s.status = w2; break; } } }
        if ((m = /^Equipaje facturado:\s*(.+)$/.exec(t))) { var g = /(\d+)x(\d+)\s*kg/i.exec(m[1]); s.bagAll = { pcs: g ? +g[1] : null, kg: g ? +g[2] : null, raw: m[1] }; }
        if ((m = /^Equipaje de cabina:\s*(.+)$/.exec(t))) { var g2 = /(\d+)x(\d+)\s*kg/i.exec(m[1]); s.cabinBag = { pcs: g2 ? +g2[1] : null, kg: g2 ? +g2[2] : null, raw: m[1] }; }
        if ((m = /^»\s*(.+)$/.exec(t))) {
          var pc = cols(m[1]), name = pc[0], seat = pc[1], tk = (pc[2] || '').replace(/\D/g, '');
          if (seat && !/sin asignar/i.test(seat)) s.seats[name] = seat;
          var p = out.pax.filter(function (x) { return samePax(x.name, name); })[0];
          if (!p) { p = { name: name, tickets: [] }; out.pax.push(p); }
          if (tk && p.tickets.indexOf(tk) < 0) p.tickets.push(tk);
          s.paxOn = (s.paxOn || []).concat(name);
        }
      });
      if (codes) { s.from.code = codes[0]; s.to.code = codes[1]; }
      if (times[0]) s.depTime = hm(times[0]); if (times[1]) s.arrTime = hm(times[1]);
      if (s.bagAll) (s.paxOn || out.pax.map(function (p) { return p.name; })).forEach(function (n) { s.bags[n] = s.bagAll; });
      s.arrDateNote = 'calculada';
      if (s.al) out.segs.push(s);
    });
  }

  /* ================= GWC / Netviax (confirmación de reserva) ================= */
  /* Con varios pasajeros, GWC repite la confirmación completa para cada uno (su tabla "Nombre / Doc. de identidad" y
     después sus vuelos). Un vuelo que se repite (misma aerolínea, número, fecha y ruta) es UN solo vuelo con todos esos
     pasajeros: no se duplica. Si los pasajeros no tienen todos los mismos vuelos, se arma out.groups (un grupo por
     itinerario) para que la pantalla haga un boleto por itinerario. */
  function parseGWC(L, out) {
    var m, j;
    L.forEach(function (l) {
      var t = l.trim();
      if ((m = /^C[oó]digo de reserva:\s*([A-Z0-9]{5,8})/.exec(t))) out.gdsLoc = m[1];
      if ((m = /^C[oó]digo de reserva de la aerol[ií]nea:\s*(.+)$/.exec(t))) m[1].split(',').forEach(function (x) { var q = /([A-Z0-9]{5,8})\s*\(([A-Z0-9]{2})\)/.exec(x); if (q) out.airlineLocs.push({ al: q[2], loc: q[1] }); });
    });
    var pending = [], brand = null, blockPax = null, byKey = {}, paxKeys = {};
    function onBlock() { return blockPax || out.pax.map(function (p) { return p.name; }); }
    for (j = 0; j < L.length; j++) {
      var t = L[j].trim(), c2 = cols(L[j]);
      if (/^Nombre\s{3,}Doc\. de identidad/.test(t)) {
        blockPax = []; pending = [];
        for (var k = j + 1; k < L.length; k++) {
          var c = cols(L[k]); if (!c.length || /^Tramo/.test(c[0])) break;
          var tk = c.filter(function (x) { return /^\d{3}-?\d{10}$/.test(x); })[0];
          var p = out.pax.filter(function (x) { return samePax(x.name, c[0]); })[0];
          if (!p) { p = { name: c[0], tickets: [] }; out.pax.push(p); }
          if (tk && p.tickets.indexOf(tk) < 0) p.tickets.push(tk);
          if (blockPax.indexOf(p.name) < 0) blockPax.push(p.name);
        }
        continue;
      }
      if (/^[A-Z][A-Z ]+$/.test(t) && !/^[A-Z]{3} \d/.test(t) && t.split(' ').length >= 2 && t.length < 40) brand = t;
      if ((m = /^(\d{1,2}) de (\w+) de (\d{4})\s{3,}(\d{1,2}) de (\w+) de (\d{4})/.exec(t))) {
        var s = newSeg(), seat = null;
        s.depDate = iso(+m[3], MES[norm(m[2])], +m[1]); s.arrDate = iso(+m[6], MES[norm(m[5])], +m[4]); s.arrDateNote = 'documento';
        s.fareBrand = brand;
        for (var q = j + 1; q < Math.min(L.length, j + 6); q++) {
          var mm = /^([A-Z]{3}) (\d{1,2}:\d{2})\s{3,}([A-Z]{3}) (\d{1,2}:\d{2})\s{3,}([A-Z0-9]{2}) (\d{1,4})$/.exec(L[q].trim());
          if (mm) {
            s.from.code = mm[1]; s.depTime = hm(mm[2]); s.to.code = mm[3]; s.arrTime = hm(mm[4]); s.al = mm[5]; s.fn = String(+mm[6]);
            var nm = cols(L[q + 1] || ''); s.from.raw = nm[0] || ''; s.to.raw = nm[1] || '';
            for (var r = q + 2; r < Math.min(L.length, q + 5); r++) if (/^Asiento$/.test(L[r].trim())) { var sv = (L[r + 1] || '').trim(); if (sv && sv !== '-') seat = sv; }
            break;
          }
        }
        if (s.al) {
          var key = [s.al, s.fn, s.depDate, s.from.code, s.to.code].join('|'), seg = byKey[key];
          if (!seg) { seg = byKey[key] = s; seg.paxOn = []; out.segs.push(seg); }
          onBlock().forEach(function (n) {
            if (seg.paxOn.indexOf(n) < 0) seg.paxOn.push(n);
            if (seat) seg.seats[n] = seat;
            (paxKeys[n] = paxKeys[n] || []).push(key);
          });
          pending.push(seg);
        }
      }
      if (/^Equipaje en bodega/.test(t)) {
        var bl = (L[j + 1] || '') + ' ' + t, g = /(\d+)\s*pieza[s]?(?:\s*(?:de\s*)?(\d+)\s*KG?)?/i.exec(bl), none = /NO INCLUIDO/i.test(bl);
        pending.forEach(function (s) { onBlock().forEach(function (n) { s.bags[n] = none ? { pcs: 0, kg: null, raw: 'No incluido' } : { pcs: g ? +g[1] : null, kg: g && g[2] ? +g[2] : null, raw: (g ? g[0] : bl).trim() }; }); });
      }
      if (/^Equipaje de mano/.test(t)) { var h = /(\d+)\s*pieza/i.exec((L[j + 1] || '') + ' ' + t); var ni = /NO INCLUIDO/i.test(t); pending.forEach(function (s) { s.cabinBag = ni ? { pcs: 0, raw: 'No incluido' } : { pcs: h ? +h[1] : null, raw: h ? h[0] : 'Incluido' }; }); }
      if (/^Art[ií]culo personal/.test(t)) { var ap = /(\d+)\s*pieza/i.exec((L[j + 1] || '') + ' ' + t); pending.forEach(function (s) { s.personalItem = { pcs: ap ? +ap[1] : null }; }); }
      if (/^Informaci[oó]n [uú]til/.test(t)) pending = [];
    }
    makeGroups(out, paxKeys);
  }

  /* ================= LATAM NDC (detalle de la orden) ================= */
  /* Una página por pasajero (código de reserva, tabla del pasajero e itinerario), una de "Aerolineas" (operado por) y al
     final los términos de la tarifa con el equipaje. Igual que en GWC: un vuelo repetido es uno solo con todos sus
     pasajeros; si no todos tienen los mismos vuelos, out.groups. */
  var PAX_TYPE = /^(Adult[oa]?|Niñ[oa]|Nin[oa]|Menor|Infante|Beb[eé]|Child|Infant)\b/i;
  function parseLatam(L, out, pages) {
    var m, j, blockPax = null, byKey = {}, paxKeys = {}, opMap = {};
    function yr(y) { y = +y; return y < 100 ? 2000 + y : y; }
    function dmy(x) { var q = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(x || ''); return q ? iso(yr(q[3]), +q[2], +q[1]) : null; }
    var DD = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s{3,}(\d{1,2}\/\d{1,2}\/\d{2,4}),?$/, TT = /^(\d{1,2}:\d{2})\s{3,}(\d{1,2}:\d{2})$/;
    for (j = 0; j < L.length; j++) {
      var t = L[j].trim(), c = cols(L[j]);
      if ((m = /^C[oó]digo de Reserva\s{3,}([A-Z0-9]{5,8})\b/i.exec(t))) out.gdsLoc = m[1];
      if ((m = /N[º°o]\.? de orden\s{3,}([A-Z0-9]{6,})/i.exec(t))) out.orderId = m[1];
      if (!out.issueDate && (m = /^Fecha de emisi[oó]n\s{3,}(\d{1,2}\/\d{1,2}\/\d{2,4})/i.exec(t))) out.issueDate = dmy(m[1]);
      if ((m = /^([A-Z0-9]{2}) ?(\d{1,4})\s{3,}(.+?)\s*\(([A-Z0-9]{2})\)$/.exec(t))) opMap[m[1] + String(+m[2])] = { name: m[3].trim(), code: m[4] };
      // tabla del pasajero: renglones con el tipo de pasajero en la segunda columna, hasta "Itinerario"
      if (/^Pasajero(\s{3,}Identificaci[oó]n)?$/.test(t) || /^Nombre del Pasajero/i.test(t)) {
        blockPax = [];
        for (var k = j + 1; k < L.length; k++) {
          var pc = cols(L[k]); if (!pc.length) continue; if (/^Itinerario$/i.test(pc[0]) || L[k] === '<<PAGE>>') break;
          if (pc.length < 2 || !PAX_TYPE.test(pc[1])) continue;
          var tk = pc.filter(function (x) { return /^\d{13}$/.test(x) || /^\d{3}-\d{10}$/.test(x); })[0];
          if (tk && tk.indexOf('-') < 0) tk = tk.slice(0, 3) + '-' + tk.slice(3);
          var p = out.pax.filter(function (x) { return samePax(x.name, pc[0]); })[0];
          if (!p) { p = { name: pc[0], tickets: [], type: pc[1] }; out.pax.push(p); }
          if (tk && p.tickets.indexOf(tk) < 0) p.tickets.push(tk);
          if (blockPax.indexOf(p.name) < 0) blockPax.push(p.name);
        }
        continue;
      }
      // vuelo: "LA2933  MVD  LIM  OHESLZ0L/DD15Economy  Light", con las fechas en el renglón de arriba y las horas en el de abajo
      if (c.length >= 3 && (m = /^([A-Z0-9]{2}) ?(\d{1,4})$/.exec(c[0])) && /^[A-Z]{3}$/.test(c[1]) && /^[A-Z]{3}$/.test(c[2])) {
        var s = newSeg(), rest = c.slice(3);
        s.al = m[1]; s.fn = String(+m[2]); s.from.code = c[1]; s.to.code = c[2];
        var dd = null, tt = null, q;
        for (q = j - 1; q >= Math.max(0, j - 2) && !dd; q--) dd = DD.exec(L[q].trim());
        for (q = j + 1; q <= Math.min(L.length - 1, j + 2) && !tt; q++) tt = TT.exec(L[q].trim());
        if (!dd || !tt) { // fecha y hora en el mismo renglón: "26/12/26, 04:20"
          var dts = t.match(/\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}:\d{2}/g);
          if (dts && dts.length >= 2) { dd = [null, dts[0], dts[1]]; tt = [null, /\d{1,2}:\d{2}$/.exec(dts[0])[0], /\d{1,2}:\d{2}$/.exec(dts[1])[0]]; rest = rest.filter(function (x) { return !/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(x); }); }
        }
        if (dd) { s.depDate = dmy(dd[1]); s.arrDate = dmy(dd[2]); s.arrDateNote = 'documento'; }
        if (tt) { s.depTime = hm(tt[1]); s.arrTime = hm(tt[2]); }
        var rj = rest.join('  '), cw = /(Premium Business|Premium Economy|Economy|Business|Premium|Primera|First|Turista|Econ[oó]mica)/i.exec(rj);
        if (cw) { s.cabinRaw = cw[1]; s.cabin = /premium business/i.test(cw[1]) ? 'Business' : cabinFromWord(cw[1]); }
        var last = rest[rest.length - 1];
        if (last && rest.length >= 2 && !(cw && last.indexOf(cw[1]) >= 0)) s.fareBrand = last;
        var key = [s.al, s.fn, s.depDate, s.from.code, s.to.code].join('|'), seg = byKey[key];
        if (!seg) { seg = byKey[key] = s; seg.paxOn = []; out.segs.push(seg); }
        (blockPax || out.pax.map(function (x) { return x.name; })).forEach(function (n) {
          if (seg.paxOn.indexOf(n) < 0) seg.paxOn.push(n);
          (paxKeys[n] = paxKeys[n] || []).push(key);
        });
      }
    }
    if (out.gdsLoc && out.segs.length) out.airlineLocs.push({ al: out.segs[0].al, loc: out.gdsLoc });
    out.segs.forEach(function (s) { var o = opMap[s.al + s.fn]; if (o && o.code !== s.al) s.opBy = o.name; });
    latamBags(pages, out, /pasajeros infantes[^.]*no tienen incluido el\s+equipaje de bodega/i.test(L.join(' ')));
    makeGroups(out, paxKeys);
  }
  /* Equipaje: sección "Equipaje permitido de acuerdo a la(s) tarifa(s)" (columna derecha de los términos), por tarifa:
     • Bolso o mochila: …  • Maleta pequeña: … 12 kg  • (bodega) … 23 kg.
     Se toma solo si el bloque termina en la misma página (si sigue en otra, podría faltar algo). Si todos los ítems de la
     tarifa se reconocen y ninguno es de bodega, el despachado queda "No incluido"; si hay alguno que no se reconoce, no se
     asume nada. Bodega sin kilos: 23 kg; sin cantidad: 1. */
  function latamBags(pages, out, infNoBag) {
    var fares = {}, done = false;
    (pages || []).forEach(function (items) {
      if (done) return;
      var h = items.filter(function (it) { return /^Equipaje permitido de acuerdo a la/i.test(it.s); })[0];
      if (!h) return;
      var col = items.filter(function (it) { return it.x >= h.x - 4 && it.y < h.y - 1; }).sort(function (a, b) { return b.y - a.y || a.x - b.x; });
      var rows = [];
      col.forEach(function (it) { var r = rows.filter(function (r) { return Math.abs(r.y - it.y) < 2.5; })[0]; if (!r) { r = { y: it.y, it: [] }; rows.push(r); } r.it.push(it); });
      rows.forEach(function (r) { r.it.sort(function (a, b) { return a.x - b.x; }); r.x = r.it[0].x; r.t = r.it.map(function (x) { return x.s; }).join(' ').replace(/\s+/g, ' ').trim(); });
      var cur = null, item = null, fareX = null, closed = false;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (/^(Ten en cuenta|Elementos de valor|Los pasajeros infantes)/i.test(r.t) || (fareX != null && r.x < fareX - 6)) { closed = true; break; }
        if (/^[•·\-]\s*/.test(r.t)) { item = { t: r.t.replace(/^[•·\-]\s*/, '') }; if (cur) cur.items.push(item); continue; }
        if (fareX == null || Math.abs(r.x - fareX) < 3) { fareX = r.x; cur = fares[norm(r.t)] = { name: r.t, items: [] }; item = null; continue; }
        if (item) item.t += ' ' + r.t;
      }
      done = true;
      Object.keys(fares).forEach(function (k) {
        var f = fares[k]; f.closed = closed; f.known = closed && f.items.length > 0; f.hold = null;
        f.items.forEach(function (it) {
          var nm = norm((/^([^:]+):/.exec(it.t) || [0, it.t])[1]), kg = /(\d+)\s*kg/i.exec(it.t);
          if (/bodega|despachad|documentad|facturad|checked/.test(nm)) {
            var n = /(\d+)\s*(maletas?|piezas?|equipajes?|bultos?|valijas?)/i.exec(it.t);
            f.hold = { pcs: n ? +n[1] : 1, kg: kg ? +kg[1] : 23, raw: it.t };
          } else if (/bolso|mochila|articulo personal/.test(nm)) f.personal = { pcs: 1 };
          else if (/maleta pequena|equipaje de mano|cabina|carry/.test(nm)) f.cabinBag = { pcs: 1, kg: kg ? +kg[1] : null, raw: it.t };
          else f.known = false;
        });
      });
    });
    out.segs.forEach(function (s) {
      var f = s.fareBrand && fares[norm(s.fareBrand)]; if (!f) return;
      if (f.cabinBag) s.cabinBag = f.cabinBag; if (f.personal) s.personalItem = f.personal;
      var b = f.hold ? f.hold : f.known ? { pcs: 0, kg: null, raw: 'No incluido' } : null; if (!b) return;
      s.paxOn.forEach(function (n) {
        var p = out.pax.filter(function (x) { return x.name === n; })[0];
        s.bags[n] = infNoBag && p && /^(infante|beb|infant)/i.test(p.type || '') ? { pcs: 0, kg: null, raw: 'No incluido (infante)' } : b;
      });
    });
  }
  /* ¿todos los pasajeros tienen los mismos vuelos? Si no, un grupo por itinerario (en el orden en que aparecen). */
  function makeGroups(out, paxKeys) {
    var groups = [], sigOf = {};
    out.pax.forEach(function (p) {
      var sig = (paxKeys[p.name] || []).filter(function (k, i, a) { return a.indexOf(k) === i; }).sort().join('#');
      if (!(sig in sigOf)) { sigOf[sig] = groups.length; groups.push({ pax: [] }); }
      groups[sigOf[sig]].pax.push(p.name);
    });
    if (groups.length < 2) return;
    out.groups = groups;
    // vuelos de distintos itinerarios mezclados: se ordenan por salida (hora local)
    out.segs = out.segs.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) {
      var x = (a.s.depDate || '') + ' ' + (a.s.depTime || ''), y = (b.s.depDate || '') + ' ' + (b.s.depTime || '');
      return x < y ? -1 : x > y ? 1 : a.i - b.i;
    }).map(function (o) { return o.s; });
    out.issues.push('Los pasajeros no tienen todos los mismos vuelos: ' + groups.map(function (g, i) { return 'itinerario ' + (i + 1) + ' (' + g.pax.map(titleName).join(', ') + ')'; }).join('; ') + '.');
  }

  /* ================= SPRK / Farelogix (tabla) ================= */
  function parseSPRK(L, out, pages) {
    var m;
    L.forEach(function (l) {
      var t = l.trim();
      if ((m = /localizador de reserva\s+([A-Z0-9]{6})/i.exec(t)) && /^Itinerario/.test(t)) out.gdsLoc = m[1];
      if ((m = /^(.*?)\s*Localizador de reserva\s+([A-Z0-9]{5,8})$/.exec(t)) && !/^Itinerario/.test(t)) out.airlineLocs.push({ al: null, name: m[1], loc: m[2] });
    });
    // boletos: bloque "Información de la factura": NOMBRE ... / Billete electrónico NNN FECHA
    var issueY = null;
    for (var j = 0; j < L.length; j++) {
      var c = cols(L[j]);
      if (/^Billete electr/.test(c[0] || '') && /^\d{13}$/.test(c[1] || '')) {
        var nameLine = null; for (var k = j - 1; k >= 0 && k > j - 4; k--) { var cc = cols(L[k]); if (/\(PFA|ADT|CHD|INF\)/.test(cc[0] || '') || (cc[1] === 'Número de documento')) { nameLine = cc[0]; break; } }
        var p = out.pax.filter(function (x) { return nameLine && samePax(x.name, nameLine); })[0];
        if (!p && nameLine) { p = { name: nameLine, tickets: [] }; out.pax.push(p); }
        if (p) p.tickets.push(c[1]);
        if ((m = /(\d{2})([A-Z]{3})\.?(\d{2})/.exec(c[2] || ''))) { issueY = 2000 + +m[3]; out.issueDate = iso(issueY, MON3[m[2]], +m[1]); }
      }
    }
    // tabla por posiciones
    (pages || []).forEach(function (items) {
      var hdr = {}, ys;
      items.forEach(function (it) {
        if (it.s === 'Aeropuerto') (hdr.ap = hdr.ap || []).push(it.x);
        if (it.s === 'Fecha y Hora') (hdr.fh = hdr.fh || []).push(it.x);
        if (it.s === 'Clase') hdr.cl = it.x; if (it.s === 'Cabina') hdr.cab = it.x; if (it.s === 'Comidas') hdr.com = it.x;
        if (it.s === 'vuelo' || it.s === 'N.º de') hdr.fl = it.x;
      });
      if (!hdr.ap || hdr.ap.length < 2 || !hdr.fh || hdr.fh.length < 2) return;
      hdr.ap.sort(function (a, b) { return a - b; }); hdr.fh.sort(function (a, b) { return a - b; });
      var B = [hdr.ap[0] - 30, hdr.fh[0] - 8, (hdr.fh[0] + hdr.ap[1]) / 2, hdr.fh[1] - 8, (hdr.cl || 999) - 10, (hdr.cab || 999) - 8, (hdr.com || 999) - 8, 9999];
      function col(x) { for (var i = 0; i < B.length - 1; i++) if (x >= B[i] && x < B[i + 1]) return i; return -1; }
      var anchors = items.filter(function (it) { return /^\d{1,4}$/.test(it.s) && Math.abs(it.x - (hdr.fl || 105)) < 25; }).sort(function (a, b) { return b.y - a.y; });
      anchors.forEach(function (a, ai) {
        var s = newSeg(); s.fn = String(+a.s);
        var top = a.y + 16, bot = a.y - 16;
        var nextY = ai + 1 < anchors.length ? anchors[ai + 1].y : -1e9;
        var cell = [[], [], [], [], [], [], []];
        items.forEach(function (it) { if (it.y <= top && it.y >= bot) { var ci = col(it.x); if (ci >= 0) cell[ci].push(it); } });
        cell.forEach(function (cl) { cl.sort(function (p, q) { return q.y - p.y || p.x - q.x; }); });
        var txt = function (i) { return cell[i].map(function (x) { return x.s; }).join(' ').replace(/\s+/g, ' ').trim(); };
        s.from.raw = txt(0).replace(/Terminal:\s*\S+/, '').trim(); s.to.raw = txt(2).replace(/Terminal:\s*\S+/, '').trim();
        var t1 = /Terminal:\s*(\S+)/.exec(txt(0)); if (t1) s.depTerm = t1[1];
        var t2 = /Terminal:\s*(\S+)/.exec(txt(2)); if (t2) s.arrTerm = t2[1];
        [[1, 'dep'], [3, 'arr']].forEach(function (pp) {
          var tx = txt(pp[0]), dm = /([A-Z]{2})\.\s*(\d{2})([A-Z]{3})\./.exec(tx), tm = /(\d{1,2}:\d{2})/.exec(tx);
          if (tm) s[pp[1] + 'Time'] = hm(tm[1]);
          if (dm) {
            var mo = MON3[dm[3]], d = +dm[2], wd = DOWS[dm[1]], base = issueY || new Date().getFullYear(), y = null;
            for (var yy = base; yy <= base + 1; yy++) if (dow(yy, mo, d) === wd) { y = yy; break; }
            if (y) s[pp[1] + 'Date'] = iso(y, mo, d); else out.issues.push('No se pudo determinar el año de ' + dm[0] + ' (vuelo ' + s.fn + ').');
          }
        });
        s.rbd = txt(4) || null; var cb = txt(5); s.cabinCode = cb || null; s.cabin = CABIN_CODE[cb] || null; if (cb && !s.cabin) s.cabinRaw = cb;
        s.arrDateNote = 'documento';
        // aerolínea y pasajeros (debajo del tramo, hasta el próximo)
        var below = items.filter(function (it) { return it.y < bot && it.y > nextY + 16; });
        var alTxt = items.filter(function (it) { return it.x < (hdr.fl || 100) - 20 && it.y <= top + 10 && it.y >= bot - 45 && it.y > nextY + 16 && !/^\d+$/.test(it.s); }).sort(function (p, q) { return q.y - p.y; }).map(function (x) { return x.s; }).join(' ');
        s.alName = alTxt.replace(/\s+/g, ' ').trim();
        var code = HV.AIR && Object.keys(HV.AIR).filter(function (k) { return norm(HV.AIR[k].name) === norm(s.alName); })[0];
        if (!code && HV.AIR) { var cands = Object.keys(HV.AIR).filter(function (k) { return norm(HV.AIR[k].name).indexOf(norm(s.alName)) === 0; }); if (cands.length === 1) code = cands[0]; }
        s.al = code || null; if (!code) s.alNameOnly = true;
        below.filter(function (it) { return /\((PFA|ADT|CHD|INF)\)/.test(it.s); }).forEach(function (pi) {
          var name = pi.s, row = below.filter(function (it) { return Math.abs(it.y - pi.y) < 3; });
          var seat = row.filter(function (it) { return /Seat|Asiento|^\d{1,2}[A-K]$/.test(it.s); })[0];
          if (!out.pax.filter(function (x) { return samePax(x.name, name); }).length) out.pax.push({ name: name, tickets: [] });
          if (seat && !/No Seat|Sin asiento/i.test(seat.s)) s.seats[name] = seat.s;
        });
        out.segs.push(s);
      });
    });
  }

  /* ================= detección y armado ================= */
  function detect(L) {
    var T = L.join('\n');
    if (/CheckMyTrip|Localizador de\s+[A-Z0-9]{6}/.test(T) && /Viajero/.test(T)) return 'Amadeus';
    if (/PREPARADO PARA|AIRLINE RESERVATION CODE/.test(T)) return 'Sabre';
    if (/Datos del pasajero/.test(T) && /N° de vuelo/.test(T)) return 'GWC';
    if (/farelogix|Itinerario para localizador de reserva/i.test(T)) return 'SPRK';
    if (/LATAM Airlines/i.test(T) && /N[º°o]\.? de orden/i.test(T) && /C[oó]digo de Reserva/i.test(T)) return 'LATAM NDC';
    return null;
  }
  function parseTicket(inp) {
    var L = inp.lines, out = { format: detect(L), gdsLoc: null, airlineLocs: [], issueDate: null, pax: [], segs: [], issues: [] };
    if (!out.format) { out.issues.push('No se reconoció el formato del documento. Por ahora se leen boletos/itinerarios de Amadeus (CheckMyTrip), Sabre, GWC, SPRK y LATAM NDC.'); return out; }
    ({ Amadeus: parseAmadeus, Sabre: parseSabre, GWC: parseGWC, 'LATAM NDC': parseLatam, SPRK: parseSPRK })[out.format](L, out, inp.pages);
    finish(out);
    return out;
  }
  function finish(out) {
    out.pax.forEach(function (p) { p.display = titleName(p.name); });
    out.airlineLocs = out.airlineLocs.filter(function (a, i, A) { return !A.slice(0, i).some(function (b) { return b.al === a.al && b.loc === a.loc && b.name === a.name; }); });
    out.segs.forEach(function (s, i) {
      var tag = (s.al || '?') + ' ' + (s.fn || '?');
      ['from', 'to'].forEach(function (k) {
        var r = resolveAirport(s[k].raw, s[k].code); s[k].code = r.code; s[k].conf = r.conf; if (r.options) s[k].options = r.options;
        if (!r.code) out.issues.push('Vuelo ' + tag + ': no se pudo identificar el aeropuerto de ' + (k === 'from' ? 'salida' : 'llegada') + ' "' + s[k].raw + '"' + (r.options ? ' (posibles: ' + r.options.join(', ') + ')' : '') + '.');
      });
      if (!s.al) out.issues.push('Vuelo ' + (s.fn || '?') + ': no se pudo identificar el código de la aerolínea ("' + (s.alName || '') + '").');
      // fecha de llegada: si no figura, se calcula con husos y duración; si no se puede, queda pendiente
      var dm = s.durText ? durMin(s.durText) : null;
      if (!s.arrDate && s.depDate && s.depTime && s.arrTime) {
        if (dm != null && s.from.code && s.to.code && HV.AP[s.from.code] && HV.AP[s.to.code]) {
          var u0 = utcMin(s.depDate, s.depTime, s.from.code);
          for (var dd = -1; dd <= 2; dd++) { var ad = addDaysIso(s.depDate, dd), u1 = utcMin(ad, s.arrTime, s.to.code); if (u1 - u0 === dm) { s.arrDate = ad; break; } }
        }
        if (!s.arrDate) out.issues.push('Vuelo ' + tag + ': no figura la fecha de llegada y no se pudo calcular con seguridad.');
      }
      // duración: del documento o calculada; se marca si no coinciden
      s.durMin = dm;
      if (s.depDate && s.arrDate && s.from.code && s.to.code && HV.AP[s.from.code] && HV.AP[s.to.code]) {
        var calc = utcMin(s.arrDate, s.arrTime, s.to.code) - utcMin(s.depDate, s.depTime, s.from.code);
        if (dm == null) { s.durMin = calc; s.durSrc = 'calculada'; }
        else { s.durSrc = 'documento'; if (Math.abs(calc - dm) > 1) out.issues.push('Vuelo ' + tag + ': la duración del documento (' + s.durText + ') no coincide con la calculada por horarios (' + Math.floor(calc / 60) + 'h ' + (calc % 60) + 'm).'); }
      }
      if (s.depDate && s.arrDate) s.dayDiff = Math.round((Date.parse(s.arrDate) - Date.parse(s.depDate)) / 864e5);
      if (!s.cabin) out.issues.push('Vuelo ' + tag + ': la cabina no figura en el documento' + (s.fareBrand ? ' (solo la tarifa "' + s.fareBrand + '")' : '') + '.');

      if (s.status && !/confirm/i.test(s.status)) out.issues.push('Vuelo ' + tag + ': estado "' + s.status + '".');
    });
    /* Reglas de presentación (pedidas por Gonzalo):
       - la clase de reserva no se muestra;
       - el asiento de un pasajero se muestra solo si lo tiene en todos los tramos;
       - el equipaje despachado se muestra solo si figura claramente en todos los tramos; si no, no se muestra (no se inventa). */
    // equipaje despachado en piezas sin kilos: se toma como de 23 kg (pedido de Gonzalo, 30/11/2026)
    out.segs.forEach(function (s) { Object.keys(s.bags).forEach(function (n) { var b = s.bags[n]; if (b && b.pcs >= 1 && b.kg == null) { b.kg = 23; b.kgAssumed = true; } }); });
    out.show = { seats: {}, bags: {} };
    out.pax.forEach(function (p) {
      var key = function (obj) { return Object.keys(obj).filter(function (n) { return samePax(n, p.name); })[0]; };
      out.show.seats[p.name] = out.segs.length > 0 && out.segs.every(function (s) { return key(s.seats); });
      out.show.bags[p.name] = out.segs.length > 0 && out.segs.every(function (s) { var k = key(s.bags); return k && (s.bags[k].pcs != null || s.bags[k].kg != null); });
    });
    out.pax.forEach(function (p) { if (!p.tickets.length) out.issues.push('No figura número de boleto para ' + titleName(p.name) + ' (puede ser una reserva sin emitir).'); });
    if (!out.gdsLoc) out.issues.push('No figura el localizador de la reserva.');
    if (!out.segs.length) out.issues.push('No se encontraron vuelos en el documento.');
  }
  root.TV = { parseTicket: parseTicket, resolveAirport: resolveAirport, titleName: titleName, samePax: samePax, detect: detect };
})(typeof window !== 'undefined' ? window : global);
