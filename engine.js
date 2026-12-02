/* Parking calculation engine: Port Hedland LPS7 Schedule 1, R-Codes Vol 1 (Parts B and C), R-Codes Vol 2 Table 3.9 */
(function (root) {
  'use strict';

  var up = function (n) { return Math.ceil(n - 1e-9); };
  var num = function (v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; };

  /* ---------- Source documents and page references ----------
     'offset' = PDF page minus printed page. LPS 7 prints page 1 on the cover, so its offset is 0.
     The R-Codes PDFs have unnumbered/roman front matter, so their offsets are estimates (about +8)
     and can be corrected on the page. Printed page numbers were read from each document. For LPS 7, 'url' is the PDF stored in the repository root and 'official' is the wa.gov.au original. The R-Codes link straight to wa.gov.au. */
  var DOCS = {
    lps7: { short: 'LPS 7', name: 'Town of Port Hedland Local Planning Scheme No. 7 (updated to Amendment 5, 24/04/2025)', url: 'port_hedland_7_scheme_text.pdf', official: 'https://www.wa.gov.au/system/files/2026-01/port_hedland_7_scheme_text.pdf', offset: 0 },
    vol1: { short: 'R-Codes Vol 1', name: 'Residential Design Codes Volume 1 (wa.gov.au copy dated 10 April 2026)', url: 'https://www.wa.gov.au/system/files/2026-08/r-codes-volume-1-10-april-2026.pdf', offset: 8 },
    vol2: { short: 'R-Codes Vol 2', name: 'Residential Design Codes Volume 2 - Apartments (March 2024)', url: 'https://www.wa.gov.au/system/files/2024-03/r-codes-vol-2-mar2024.pdf', offset: 8 }
  };
  /* doc key, provision label, printed pages (display), printed page to open, text to search for */
  function R(doc, label, pages, go, find) { return { doc: doc, label: label, pages: String(pages), go: go, find: find || '' }; }
  /* Schedule 1 occupies pages 84-86 of the scheme PDF (printed page = PDF page). Pages checked against the PDF itself. */
  var SCHED_P84 = ['Abattoir', 'Aerodrome', 'Agriculture - extensive', 'Agriculture - intensive', 'Amusement parlour / Cinema / Theatre', 'Animal establishment', 'Animal husbandry - intensive', 'Art gallery', 'Bed and breakfast', 'Betting agency', 'Brewery', 'Bulky goods showroom', 'Caravan park', "Caretaker's dwelling", 'Child care premises', 'Civic use / Community purpose', 'Club premises', 'Consulting rooms', 'Convenience store', 'Corrective institution', 'Educational establishment', 'Exhibition centre', 'Family day care', 'Fast food outlet / Lunch bar', 'Funeral parlour', 'Garden centre', 'Holiday accommodation', 'Holiday house'];
  var SCHED_P86 = ['Residential aged care facility', 'Renewable energy facility', 'Resource recovery centre', 'Restaurant / Cafe', 'Restricted premises', 'Road house', 'Rural home business', 'Rural pursuit / Hobby farm', 'Serviced apartment', 'Service station', 'Shop', 'Small bar', 'Tavern', 'Tourist development', 'Trade display', 'Trade supplies', 'Transport depot', 'Veterinary centre', 'Warehouse / Storage', 'Waste disposal facility', 'Waste storage facility', 'Workforce accommodation'];
  function schedulePage(name) {
    if (SCHED_P84.indexOf(name) >= 0) return { pages: '84', go: 84 };
    if (SCHED_P86.indexOf(name) >= 0) return { pages: '86', go: 86 };
    if (name === 'Recreation - private') return { pages: '85-86', go: 85 };
    return { pages: '85', go: 85 };
  }
  function refLink(ref, offsets) {
    var off = offsets && offsets[ref.doc] != null ? Number(offsets[ref.doc]) : DOCS[ref.doc].offset;
    var pdfPage = Math.max(1, ref.go + (isFinite(off) ? off : 0));
    return { url: DOCS[ref.doc].url + '#page=' + pdfPage, pdfPage: pdfPage };
  }
  function uniqRefs(list) {
    var seen = {}, out = [];
    list.forEach(function (r) { if (!r) return; var k = r.doc + '|' + r.label; if (!seen[k]) { seen[k] = 1; out.push(r); } });
    return out;
  }

  /* ---------- LPS7 Schedule 1 ---------- */
  /* component: {label, alts:[{in, div|mul, desc}], min?, kind?}  result = max of alts. */
  /* kind: 'car' (default), 'visitor', 'service' */
  var IN = {
    area:       ['Floor area', 'm²'],
    nla:        ['Net lettable area (NLA)', 'm²'],
    emp:        ['Employees', 'no.'],
    seats:      ['Seats', 'no.'],
    persons:    ['Persons the facility is designed to accommodate', 'no.'],
    bedrooms:   ['Bedrooms', 'no.'],
    rooms:      ['Consulting rooms', 'no.'],
    children:   ['Children the facility is designed to accommodate', 'no.'],
    beds:       ['Beds', 'no.'],
    units:      ['Accommodation units', 'no.'],
    openArea:   ['Open floor area', 'm²'],
    tableArea:  ['Area of tables and/or chairs', 'm²'],
    audSeats:   ['Spectator / audience seats in rows', 'no.'],
    displayArea:['Display area', 'm²'],
    saleArea:   ['Display and sales area', 'm²'],
    unenclosed: ['Unenclosed space used for the purpose', 'm²'],
    enclosed:   ['Enclosed space', 'm²'],
    longStay:   ['Long stay bays', 'no.'],
    shortStay:  ['Short stay bays', 'no.'],
    residents:  ['Residents', 'no.'],
    workBays:   ['Working (service) bays', 'no.'],
    washBays:   ['Wash bays', 'no.'],
    indoorArea: ['Unmarked indoor floor area', 'm²'],
    poolArea:   ['Pool, skating or other free-movement area', 'm²'],
    players:    ['Players accommodated on marked courts or lanes', 'no.'],
    pumps:      ['Fuel pumps', 'no.'],
    shopArea:   ['Shop area', 'm²'],
    diningArea: ['Dining space', 'm²'],
    seatArea:   ['Seating area', 'm²'],
    barArea:    ['Bar and lounge area', 'm²'],
    restArea:   ['Restaurant area', 'm²'],
    landArea:   ['Land and/or buildings used for the purpose', 'm²']
  };

  var LG = 'As determined by the local government';
  var U = []; /* uses */
  function use(name, comps, opts) {
    opts = opts || {};
    U.push({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      name: name, comps: comps || [], discretion: !!opts.discretion,
      totalMin: opts.totalMin || 0, note: opts.note || '', quoted: opts.quoted || ''
    });
  }
  function c(label, alts, extra) {
    var o = { label: label, alts: alts };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  function div(inp, d, desc) { return { in: inp, div: d, desc: desc }; }
  function mul(inp, m, desc) { return { in: inp, mul: m, desc: desc }; }

  use('Abattoir', [c('Employee bays', [mul('emp', 1, '1 bay per employee')]),
    c('Visitor bays', [div('emp', 10, '1 visitor bay per 10 employees')], { min: 1, kind: 'visitor' })]);
  use('Aerodrome', [], { discretion: true });
  use('Agriculture - extensive', [c('Employee bays', [mul('emp', 1, '1 bay per employee')])]);
  use('Agriculture - intensive', [c('Employee bays', [mul('emp', 1, '1 bay per employee')])]);
  use('Amusement parlour / Cinema / Theatre', [
    c('Open floor area', [div('openArea', 5, '1 bay per 5 m² open floor area')]),
    c('Tables and/or chairs', [div('tableArea', 10, '1 bay per 10 m² of tables and/or chairs')]),
    c('Spectator seats', [div('audSeats', 4, '1 bay per 4 spectator/audience seats in rows')])
  ], { note: 'All other areas and facilities are at the local government\'s discretion.' });
  use('Animal establishment', [], { discretion: true });
  use('Animal husbandry - intensive', [], { discretion: true });
  use('Art gallery', [c('Floor area', [div('area', 20, '1 bay per 20 m² floor area')])], { totalMin: 3, note: 'Minimum 3 bays per tenancy or unit.' });
  use('Bed and breakfast', [c('Guest bedrooms', [mul('bedrooms', 1, '1 additional bay per bedroom')])],
    { note: 'Additional to the parking required for the dwelling itself under the R-Codes.' });
  use('Betting agency', [c('Floor area', [div('area', 30, '1 bay per 30 m² floor area')])]);
  use('Brewery', [c('Floor area', [div('area', 40, '1 bay per 40 m² floor area')])]);
  use('Bulky goods showroom', [c('Floor area', [div('area', 50, '1 bay per 50 m² floor area')])], { totalMin: 3, note: 'Minimum 3 bays per tenancy or unit.' });
  use('Caravan park', [
    c('Visitor: long stay bays', [div('longStay', 10, '1 bay per 10 long stay bays')], { kind: 'visitor' }),
    c('Visitor: short stay bays', [div('shortStay', 20, '1 bay per 20 short stay bays')], { kind: 'visitor' })
  ]);
  use("Caretaker's dwelling", [c('Bedrooms', [mul('bedrooms', 1, '1 bay per bedroom')])]);
  use('Child care premises', [
    c('Children', [div('children', 10, '1 bay per 10 children the facility is designed to accommodate')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')], { min: 3 })
  ], { note: 'Minimum 3 spaces applies to the employee component.' });
  use('Civic use / Community purpose', [c('Floor area', [div('area', 35, '1 bay per 35 m² floor area')])]);
  use('Club premises', [c('Persons', [div('persons', 4, '1 bay per 4 persons to be accommodated')])]);
  use('Consulting rooms', [c('Consulting rooms', [mul('rooms', 4, '4 bays per consulting room')])]);
  use('Convenience store', [c('Floor area', [div('area', 25, '1 bay per 25 m² floor area')])]);
  use('Corrective institution', [
    c('Visitors', [div('residents', 5, '1 visitor bay per 5 residents')], { kind: 'visitor' }),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Educational establishment', [c('Employees', [mul('emp', 1, '1 bay per person employed')])],
    { note: 'Also requires adequate on-site pick-up/set-down areas, on-site bus standing and turning areas, and visitor and student parking at the local government\'s discretion. Not calculated here.' });
  use('Exhibition centre', [c('Floor area', [div('area', 30, '1 bay per 30 m² floor area')])]);
  use('Family day care', [c('Children', [mul('children', 2 / 7, '2 bays per 7 children')])]);
  use('Fast food outlet / Lunch bar', [c('Floor area', [div('area', 10, '1 bay per 10 m² floor area')])]);
  use('Funeral parlour', [
    c('Assembly area', [div('persons', 4, '1 bay per 4 persons for which any assembly area is designed')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Garden centre', [c('Display and sales area', [div('saleArea', 100, '1 bay per 100 m² display and sales area')])]);
  use('Holiday accommodation', [], { discretion: true });
  use('Holiday house', [], { discretion: true });
  use('Home business', [], { discretion: true });
  use('Home office', [], { note: 'No parking requirement in Schedule 1.' });
  use('Home store', [c('Floor area', [div('area', 40, '1 bay per 40 m² floor area or part thereof')])]);
  use('Hospital', [
    c('Patient beds', [div('beds', 4, '1 bay per 4 patient beds')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Hotel', [
    c('Bedrooms', [mul('bedrooms', 1, '1 bay per bedroom')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ], { note: 'Schedule 1 lists "Hotel & Motel" together, but also lists "Motel" separately as determined by the local government. Confirm which applies.' });
  use('Industry', [
    c('Unenclosed space', [div('unenclosed', 100, '1 bay per 100 m² unenclosed space')]),
    c('Enclosed space or employees (greater)', [div('enclosed', 50, '1 bay per 50 m² enclosed space'), mul('emp', 1, '1 bay per employee')])
  ], { totalMin: 3, note: 'Total minimum 3 bays per tenancy or unit.' });
  use('Industry - extractive', [
    c('Employees', [mul('emp', 1, '1 bay per employee')]),
    c('Visitors', [div('emp', 10, '1 visitor bay per 10 employees')], { kind: 'visitor' })
  ]);
  use('Industry - light', [
    c('Unenclosed space', [div('unenclosed', 100, '1 bay per 100 m² unenclosed space')]),
    c('Enclosed space or employees (greater)', [div('enclosed', 50, '1 bay per 50 m² enclosed space'), mul('emp', 1, '1 bay per employee')])
  ], { totalMin: 3, note: 'Total minimum 3 bays per tenancy or unit.' });
  use('Industry - primary production', [], { discretion: true });
  use('Liquor store - large', [c('Floor area', [div('area', 50, '1 bay per 50 m² floor area')])]);
  use('Liquor store - small', [c('Floor area', [div('area', 30, '1 bay per 30 m² floor area')])]);
  use('Market', [c('Land and/or buildings', [div('landArea', 20, '1 bay per 20 m² of land and/or buildings used for the purpose')])]);
  use('Medical centre', [c('Consulting rooms', [mul('rooms', 4, '4 bays per consulting room')])]);
  use('Mining operations', [], { discretion: true });
  use('Motel', [], { discretion: true, note: 'Listed separately from "Hotel & Motel" in Schedule 1. See the note on Hotel.' });
  use('Motor vehicle, boat or caravan sales', [
    c('Display area', [div('displayArea', 100, '1 bay per 100 m² display area')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ], { totalMin: 3, note: 'Total minimum 3 bays.' });
  use('Motor vehicle repair', [
    c('Working bays or NLA (greater)', [mul('workBays', 4, '4 bays per working bay'), div('nla', 50, '1 bay per 50 m² NLA')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Motor vehicle wash', [
    c('Queuing bays', [mul('washBays', 1, '1 queuing bay per wash bay')]),
    c('Employees present at any one time', [mul('emp', 1, '1 bay per employee present at any one time')])
  ]);
  use('Nightclub', [c('Floor area', [div('area', 50, '1 bay per 50 m² floor area')])]);
  use('Office', [c('NLA', [div('nla', 30, '1 bay per 30 m² NLA')])], { totalMin: 3, note: 'Minimum 3 bays per tenancy or office unit.' });
  use('Park home park', [c('Accommodation units', [mul('units', 1, '1 bay per accommodation unit')])]);
  use('Place of worship', [c('Seats or persons (greater)', [div('seats', 4, '1 bay per 4 seats'), div('persons', 4, '1 bay per 4 persons the facility is designed to accommodate')])],
    { note: 'Schedule 1 states "or"; this calculator takes the greater of the two measures you enter.' });
  use('Reception centre', [c('Seats or persons (greater)', [div('seats', 4, '1 bay per 4 seats'), div('persons', 4, '1 bay per 4 persons the facility is designed to accommodate')])],
    { note: 'Schedule 1 states "or"; this calculator takes the greater of the two measures you enter.' });
  use('Recreation - private', [
    c('Unmarked indoor floor area', [div('indoorArea', 20, '1 bay per 20 m² unmarked indoor floor area')]),
    c('Pool / free-movement area', [div('poolArea', 40, '1 bay per 40 m² pool, skating or other free-movement area')]),
    c('Players on courts or lanes', [mul('players', 1, '1 bay per player accommodated on marked courts or lanes')]),
    c('Spectator seats', [div('audSeats', 4, '1 bay per 4 spectator/audience seats')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ], { note: 'All other non-specified areas and facilities are at the local government\'s discretion.' });
  use('Residential aged care facility', [
    c('Beds', [div('beds', 4, '1 bay per 4 beds')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Renewable energy facility', [], { discretion: true });
  use('Resource recovery centre', [], { discretion: true });
  use('Restaurant / Cafe', [c('Seats or seating area (greater)', [div('seats', 4, '1 bay per 4 seats'), div('seatArea', 5, '1 bay per 5 m² seating area')])]);
  use('Restricted premises', [c('NLA', [div('nla', 40, '1 bay per 40 m² NLA')])], { totalMin: 3, note: 'Minimum 3 bays.' });
  use('Road house', [
    c('Fuel pumps', [mul('pumps', 2, '2 bays per pump')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')]),
    c('Shop area', [div('shopArea', 15, '1 bay per 15 m² shop area')])
  ]);
  use('Rural home business', [], { discretion: true });
  use('Rural pursuit / Hobby farm', [], { discretion: true });
  use('Serviced apartment', [c('Accommodation units', [mul('units', 1.5, '1.5 bays per accommodation unit')])]);
  use('Service station', [
    c('Vehicle repair bays', [mul('workBays', 1, '1 bay per motor vehicle repair bay')]),
    c('Floor area', [div('area', 20, '1 bay per 20 m² floor area')]),
    c('Dining space', [div('diningArea', 6, '1 bay per 6 m² dining space')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Shop', [c('Floor area', [div('area', 20, '1 bay per 20 m² floor area')])], { totalMin: 3, note: 'Minimum 3 bays per tenancy or unit.' });
  use('Small bar', [
    c('Bar and lounge areas', [div('barArea', 20, '1 bay per 20 m² bar and lounge areas')]),
    c('Restaurant', [div('restArea', 10, '1 bay per 10 m² restaurant')])
  ]);
  use('Tavern', [
    c('Bar and lounge areas', [div('barArea', 20, '1 bay per 20 m² bar and lounge areas')]),
    c('Restaurant', [div('restArea', 10, '1 bay per 10 m² restaurant')])
  ]);
  use('Tourist development', [
    c('Accommodation units', [mul('units', 1.5, '1.5 bays per accommodation unit, rounded up')], { forceRound: true }),
    c('Employees', [mul('emp', 1, '1 bay per employee')]),
    c('Restaurant', [div('restArea', 10, '1 bay per 10 m² restaurant')])
  ]);
  use('Trade display', [
    c('Display area', [div('displayArea', 100, '1 bay per 100 m² display area')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ]);
  use('Trade supplies', [
    c('Display area', [div('displayArea', 100, '1 bay per 100 m² display area')]),
    c('Employees', [mul('emp', 1, '1 bay per employee')])
  ], { note: 'At the local government\'s discretion, oversized vehicle bays may be required (minimum 1 bay). Not added here.' });
  use('Transport depot', [], { discretion: true });
  use('Veterinary centre', [
    c('Consulting rooms', [mul('rooms', 4, '4 bays per consulting room')]),
    c('Staff', [mul('emp', 1, '1 bay per staff member')])
  ]);
  use('Warehouse / Storage', [c('Floor area', [div('area', 200, '1 bay per 200 m² floor area')])]);
  use('Waste disposal facility', [], { discretion: true });
  use('Waste storage facility', [], { discretion: true });
  use('Workforce accommodation', [], { discretion: true });

  U.sort(function (a, b) { return a.name.localeCompare(b.name); });

  /* inputs needed by a use, in first-seen order */
  function useInputs(u) {
    var seen = {}, out = [];
    u.comps.forEach(function (cp) {
      cp.alts.forEach(function (a) { if (!seen[a.in]) { seen[a.in] = 1; out.push(a.in); } });
    });
    return out;
  }

  function fmt(n) {
    return (Math.round(n * 1000) / 1000).toString();
  }

  /* roundMode: 'component' | 'total' */
  function calcNonRes(useId, values, roundMode) {
    var u = U.filter(function (x) { return x.id === useId; })[0];
    if (!u) throw new Error('Unknown use: ' + useId);
    var res = {
      kind: 'lps7', title: u.name, source: 'LPS7 Schedule 1 (Car Parking Standards), via cl. 32 Table 7 item 1',
      rows: [], car: 0, visitor: 0, bicycle: 0, motorcycle: 0, discretion: u.discretion,
      notes: [], bicycleNote: 'No bicycle parking requirement in LPS7 or Schedule 1.',
      motorcycleNote: 'No motorcycle parking requirement in LPS7 or Schedule 1.'
    };
    var sp = schedulePage(u.name);
    var schedRef = R('lps7', 'Schedule 1 (Car Parking Standards): ' + u.name, sp.pages, sp.go, u.name.split(' / ')[0]);
    res.refs = [R('lps7', 'cl. 32 Table 7 item 1(1): R-Codes development excluded; round up to whole number', '41', 41, 'rounding up'), schedRef];
    if (u.discretion) {
      res.notes.push(LG + ' (Schedule 1). No rate to calculate.');
      if (u.note) res.notes.push(u.note);
      return res;
    }
    var raw = [], sumRaw = 0;
    u.comps.forEach(function (cp) {
      var best = 0;
      cp.alts.forEach(function (a) {
        var v = num(values[a.in]);
        var r = a.div ? v / a.div : v * a.mul;
        if (r > best) best = r;
      });
      var work = cp.alts.map(function (a) {
        var v = num(values[a.in]);
        var r = a.div ? v / a.div : v * a.mul;
        return (a.div ? fmt(v) + ' ÷ ' + a.div : fmt(v) + ' × ' + fmt(a.mul)) + ' = ' + fmt(r);
      }).join('  |  greater of: ');
      var round = (roundMode !== 'total') || cp.forceRound;
      var bays = round ? up(best) : best;
      if (cp.min && bays < cp.min) bays = cp.min;
      raw.push({ cp: cp, best: best, bays: bays, work: work, desc: cp.alts.map(function (a) { return a.desc; }).join(' / ') });
    });
    var sum = raw.reduce(function (s, r) { return s + r.bays; }, 0);
    var total = roundMode === 'total' ? up(sum) : sum;
    if (u.totalMin && total < u.totalMin) {
      total = u.totalMin;
      res.notes.push('Minimum of ' + u.totalMin + ' bays applied (Schedule 1).');
    }
    raw.forEach(function (r) {
      res.rows.push({ label: r.cp.label, rule: r.desc, work: r.work, bays: roundMode === 'total' && !r.cp.forceRound ? r.best : r.bays, kind: r.cp.kind === 'visitor' ? 'visitor' : 'car', ref: schedRef });
    });
    var visitorSum = raw.filter(function (r) { return r.cp.kind === 'visitor'; }).reduce(function (s, r) { return s + up(r.bays); }, 0);
    res.visitor = Math.min(visitorSum, total);
    res.car = total - res.visitor;
    if (u.note) res.notes.push(u.note);
    res.refs.push(R('lps7', 'Schedule 1 notes: service/loading bays in addition', '86', 86, 'service/loading bay'));
    res.notes.push('Service/loading bays are required in addition to this total where a land use needs one (Schedule 1 note). Accessible bays must be provided under the NCC and sit within the total.');
    return res;
  }

  /* ---------- R-Codes ---------- */
  var RCODES = ['R10', 'R12.5', 'R15', 'R17.5', 'R20', 'R25', 'R30', 'R35', 'R40', 'R50', 'R60', 'R80', 'R100', 'R-AC'];
  function rnum(code) {
    if (code === 'R-AC') return 9999;
    return parseFloat(String(code).replace(/^R/, ''));
  }
  /* Table 1.4a (R-Codes Vol 1) */
  function pathway(devType, code) {
    var n = rnum(code);
    if (devType === 'single') {
      if (n <= 40) return 'B';
      return 'C';
    }
    if (devType === 'grouped') {
      if (n <= 25) return 'B';
      return 'C';
    }
    /* multiple */
    if (n >= 10 && n <= 25) return 'B';
    if (n >= 30 && n <= 60) return 'C';
    if (n >= 80) return 'V2';
    return 'B';
  }
  function pathLabel(p) {
    return p === 'B' ? 'R-Codes Vol 1 Part B (cl. 5.3.3)' : p === 'C' ? 'R-Codes Vol 1 Part C (element 2.3)' : 'R-Codes Vol 2 (element 3.9)';
  }

  function resBase(title, source) {
    return { kind: 'rcodes', title: title, source: source, rows: [], car: 0, visitor: 0, bicycle: 0, motorcycle: 0, notes: [], bicycleNote: '', motorcycleNote: '' };
  }

  /* d: {n1 (studio/1 bed), n2 (2 bed), n3 (3+ bed), nSmall (aged/accessible/small), nAnc (ancillary), locA, big (>=110m2 count for Part B multiple)} */
  function calcResidentialCore(opts) {
    var devType = opts.devType, code = opts.code, locA = !!opts.locA, path = opts.pathway || pathway(devType, code);
    var n1 = num(opts.n1), n2 = num(opts.n2), n3 = num(opts.n3), nSm = num(opts.nSmall), nAn = num(opts.nAnc), nBig = num(opts.nBigPlot);
    var loc = locA ? 'A' : 'B';
    var title = ({ single: 'Single house', grouped: 'Grouped dwellings', multiple: 'Multiple dwellings' })[devType] + ' (' + code + ')';
    var r;

    if (path === 'B') {
      r = resBase(title, pathLabel('B'));
      var total = n1 + n2 + n3 + nSm + nAn;
      if (devType === 'multiple') {
        /* C3.3: plot ratio area / bedrooms */
        var small = n1 + n2, large = n3 + nBig;
        /* nBigPlot is the count of 1-2 bedroom dwellings with plot ratio area >= 110 m2 treated as 'large' */
        var smallEff = Math.max(0, small - nBig);
        var rateS = locA ? 1 : 1.25, rateL = locA ? 1.25 : 1.5;
        var occS = smallEff * rateS, occL = large * rateL;
        var occ = up(occS + occL);
        r.rows.push({ label: 'Smaller dwellings (<110 m² and/or 1 or 2 bedrooms)', rule: 'C3.3, Location ' + loc + ': ' + rateS + ' per dwelling', work: fmt(smallEff) + ' × ' + rateS + ' = ' + fmt(occS), bays: occS });
        r.rows.push({ label: 'Larger dwellings (≥110 m² and/or 3+ bedrooms)', rule: 'C3.3, Location ' + loc + ': ' + rateL + ' per dwelling', work: fmt(large) + ' × ' + rateL + ' = ' + fmt(occL), bays: occL });
        r.car = occ;
        var vis = up(total * 0.25);
        r.rows.push({ label: 'Visitor bays', rule: 'C3.3: 0.25 per dwelling', work: fmt(total) + ' × 0.25 = ' + fmt(total * 0.25), bays: total * 0.25, kind: 'visitor' });
        r.visitor = vis;
        r.notes.push('Part B multiple dwellings are assessed under C3.3. Enter dwellings with a plot ratio area of 110 m² or more (but only 1 or 2 bedrooms) in the "larger" field below.');
      } else {
        var rows = [
          ['1 bedroom dwellings', n1, 1, 1],
          ['2+ bedroom dwellings', n2 + n3, 1, 2],
          ['Aged persons\', accessible or small dwellings', nSm, 1, 1],
          ['Ancillary dwellings', nAn, 0, 1]
        ];
        var occ2 = 0;
        rows.forEach(function (x) {
          var rate = locA ? x[2] : x[3];
          var b = x[1] * rate; occ2 += b;
          r.rows.push({ label: x[0], rule: 'C3.1, Location ' + loc + ': ' + (rate === 0 ? 'nil' : rate + ' per dwelling'), work: fmt(x[1]) + ' × ' + rate + ' = ' + fmt(b), bays: b });
        });
        r.car = up(occ2);
        if (devType === 'grouped') {
          var dw = total, v = 0;
          if (dw <= 4) v = 0; else if (dw <= 8) v = 1; else if (dw <= 12) v = 2; else if (dw <= 16) v = 3; else v = 3 + up((dw - 16) / 4);
          r.rows.push({ label: 'Visitor bays', rule: 'C3.2: 0-4 nil; 5-8: 1; 9-12: 2; 13-16: 3; 17+ one more per 4 dwellings or part thereof', work: fmt(dw) + ' dwellings → ' + v, bays: v, kind: 'visitor' });
          r.visitor = v;
          r.notes.push('C3.2 applies to grouped dwellings sharing common access.');
        } else {
          r.notes.push('Visitor bays do not apply to a single house.');
        }
      }
      r.bicycleNote = 'No bicycle parking requirement in Part B (cl. 5.3.3).';
      r.motorcycleNote = 'No motorcycle parking requirement in Part B (cl. 5.3.3).';
      r.notes.push('Location ' + loc + (locA ? ': within 800 m of a high-frequency train station, 250 m of a high-frequency transit route, or an activity centre boundary.' : ': all other land.'));
      r.notes.push('Part B principles (P3.1 to P3.3) allow a reduced or off-site provision where on-street parking is controlled by the local government and nearby.');
      return r;
    }

    if (path === 'C') {
      r = resBase(title, pathLabel('C'));
      var total2 = n1 + n2 + n3 + nSm + nAn;
      /* Table 2.3a occupant min */
      var rowsC = [
        ['Studio and 1 bedroom', n1, locA ? 0 : 1, 1],
        ['2 bedroom', n2, locA ? 0 : 1, 2],
        ['3+ bedroom', n3, 1, 2],
        ['Ancillary dwelling', nAn, 0, 1]
      ];
      var min = 0, maxG = 0;
      rowsC.forEach(function (x) {
        var b = x[1] * x[2]; min += b; maxG += x[1] * x[3];
        r.rows.push({ label: x[0], rule: 'Table 2.3a, Location ' + loc + ': min ' + x[2] + ' per dwelling', work: fmt(x[1]) + ' × ' + x[2] + ' = ' + fmt(b), bays: b });
      });
      if (nSm > 0) {
        r.notes.push('Part C Table 2.3a has no separate aged/accessible/small dwelling rate. Count those dwellings under their bedroom number instead.');
      }
      r.car = up(min);
      r.notes.push('Maximum (garages and carports only): ' + fmt(maxG) + ' bays. The maximum does not restrict uncovered, undercroft or basement bays.');
      var vp = 0;
      if (devType === 'grouped' || devType === 'multiple') {
        var dw2 = total2;
        if (dw2 <= 4) vp = 0; else if (dw2 <= 8) vp = 1; else if (dw2 <= 12) vp = 2; else vp = 3 + up((dw2 - 12) / 4);
        r.rows.push({ label: 'Visitor bays', rule: 'C2.3.4 / Table 2.3a: 0-4 nil; 5-8: 1; 9-12: 2; 13+: 3 plus 1 additional per four dwellings or part thereof', work: fmt(dw2) + ' dwellings → ' + vp, bays: vp, kind: 'visitor' });
        r.visitor = vp;
        if (dw2 >= 13) r.notes.push('Visitor bays, 13 or more dwellings: Table 2.3a reads "3, plus 1 additional space per four dwellings or part thereof" without saying what the additional spaces count from. This calculator counts them from the 13th dwelling (3 + 1 per four dwellings above 12). Confirm the Town\'s reading.');
      } else {
        r.notes.push('Visitor bays do not apply to a single house.');
      }
      if (devType === 'multiple') {
        var carAll = r.car + r.visitor;
        var mc = total2 >= 20 ? up(carAll / 10) : 0;
        r.motorcycle = mc;
        r.motorcycleNote = total2 >= 20 ? '1 space per 10 car spaces (C2.3.2, Table 2.3a): ' + carAll + ' ÷ 10 = ' + fmt(carAll / 10) + '. Calculated on occupant plus visitor bays.' : 'None required below 20 dwellings (Table 2.3a).';
        r.bicycle = up(total2 * 0.5) + (total2 >= 10 ? up(total2 * 0.1) : 0);
        r.bicycleNote = 'C2.3.6, Table 2.3b: occupant 0.5 × ' + fmt(total2) + ' = ' + up(total2 * 0.5) + (total2 >= 10 ? '; visitor 0.1 × ' + fmt(total2) + ' = ' + up(total2 * 0.1) + '.' : '; visitor none below 10 dwellings.');
        r.bicycleParts = { occupant: up(total2 * 0.5), visitor: total2 >= 10 ? up(total2 * 0.1) : 0 };
      } else {
        r.bicycleNote = devType === 'grouped' ? 'Table 2.3b: no occupant or visitor bicycle minimum for grouped dwellings (the visitor column was read from flattened table text; check Table 2.3b).' : 'Table 2.3b: no minimum for single houses.';
        r.motorcycleNote = 'Motorcycle/scooter parking applies to multiple dwellings only (C2.3.2).';
      }
      r.notes.push('Location ' + loc + (locA ? ': within 800 m of a high-frequency train station, 250 m of a high-frequency transit route, or an activity centre boundary.' : ': all other land.'));
      r.notes.push('Table 2.3a minimums apply to all on-site parking (garage, carport, uncovered, undercroft, basement).');
      return r;
    }

    /* Volume 2 */
    r = resBase(title, pathLabel('V2'));
    var t = n1 + n2 + n3 + nSm + nAn;
    var rateOne = locA ? 0.75 : 1, rateTwo = locA ? 1 : 1.25;
    var oneBed = n1 + nSm + nAn, twoPlus = n2 + n3;
    var carRaw = oneBed * rateOne + twoPlus * rateTwo;
    r.rows.push({ label: '1 bedroom dwellings', rule: 'Table 3.9, Location ' + loc + ': ' + rateOne + ' per dwelling', work: fmt(oneBed) + ' × ' + rateOne + ' = ' + fmt(oneBed * rateOne), bays: oneBed * rateOne });
    r.rows.push({ label: '2+ bedroom dwellings', rule: 'Table 3.9, Location ' + loc + ': ' + rateTwo + ' per dwelling', work: fmt(twoPlus) + ' × ' + rateTwo + ' = ' + fmt(twoPlus * rateTwo), bays: twoPlus * rateTwo });
    r.car = up(carRaw);
    var visRaw = Math.min(t, 12) / 4 + Math.max(t - 12, 0) / 8;
    r.visitor = up(visRaw);
    r.rows.push({ label: 'Visitor bays', rule: 'Table 3.9: 1 per 4 dwellings up to 12, then 1 per 8 dwellings from the 13th', work: fmt(Math.min(t, 12)) + ' ÷ 4 + ' + fmt(Math.max(t - 12, 0)) + ' ÷ 8 = ' + fmt(visRaw), bays: visRaw, kind: 'visitor' });
    var allCar = r.car + r.visitor;
    var bikeRes = up(t * 0.5), bikeVis = up(t / 10);
    r.bicycle = bikeRes + bikeVis;
    r.bicycleParts = { occupant: bikeRes, visitor: bikeVis };
    r.bicycleNote = 'Table 3.9 / A3.9.1: residents 0.5 × ' + fmt(t) + ' = ' + bikeRes + '; visitors 1 per 10 dwellings = ' + bikeVis + '. Secure and undercover.';
    var mcN = t > 20 ? up(allCar / 10) : 0;
    r.motorcycle = mcN;
    r.motorcycleNote = t > 20 ? 'Table 3.9: 1 per 10 car bays for developments exceeding 20 dwellings: ' + allCar + ' ÷ 10 = ' + fmt(allCar / 10) + '. Calculated on occupant plus visitor bays.' : 'None required for 20 dwellings or fewer (Table 3.9).';
    if (mcN > 0) r.notes.push('For each five motorcycle/scooter bays provided, the car bays may be reduced by one (Table 3.9 footnote). Up to ' + Math.floor(mcN / 5) + ' car bay(s) in this case.');
    r.notes.push('Maximum parking must not exceed double the Table 3.9 minimum (A3.9.3): ' + (2 * r.car) + ' occupant and ' + (2 * r.visitor) + ' visitor bays.');
    r.notes.push('Location ' + loc + (locA ? ': within 800 m of a high-frequency train station, 250 m of a high-frequency transit route, or an activity centre boundary.' : ': all other land.'));
    r.notes.push('Parking ratios are rounded up to the next whole number (Table 3.9 footnote).');
    if (nSm > 0 || nAn > 0) r.notes.push('Vol 2 has no aged/accessible/small or ancillary dwelling rate. Those dwellings were counted as 1 bedroom.');
    return r;
  }

  function calcResidential(opts) {
    var r = calcResidentialCore(opts);
    var path = opts.pathway || pathway(opts.devType, opts.code);
    var occ, vis, bike = null, moto = null, applic;
    if (path === 'B') {
      applic = R('vol1', 'Table 1.4a: which Part applies', '2', 2, 'Table 1.4a');
      if (opts.devType === 'multiple') {
        occ = R('vol1', 'Part B cl. 5.3.3 C3.3 (multiple dwellings)', '26', 26, 'C3.3'); vis = occ;
      } else {
        occ = R('vol1', 'Part B cl. 5.3.3 C3.1 (single houses, grouped dwellings)', '26', 26, 'C3.1');
        vis = R('vol1', 'Part B cl. 5.3.3 C3.2 (visitor bays)', '26', 26, 'C3.2');
      }
      r.refs = [applic, occ, vis];
    } else if (path === 'C') {
      applic = R('vol1', 'Table 1.4a: which Part applies', '2', 2, 'Table 1.4a');
      occ = R('vol1', 'Part C element 2.3 C2.3.1 / Table 2.3a (occupant)', '78-79', 79, 'Table 2.3a');
      vis = R('vol1', 'Part C element 2.3 C2.3.4 / Table 2.3a (visitor)', '78-79', 79, 'Table 2.3a');
      moto = R('vol1', 'Part C element 2.3 C2.3.2 / Table 2.3a (motorcycle)', '78-79', 79, 'Motorcycle');
      bike = R('vol1', 'Part C element 2.3 C2.3.6 / Table 2.3b (bicycle)', '80', 80, 'Table 2.3b');
      r.refs = [applic, occ, vis];
      if (opts.devType === 'multiple') r.refs.push(moto, bike); else { moto = null; bike = R('vol1', 'Part C Table 2.3b (bicycle)', '80', 80, 'Table 2.3b'); r.refs.push(bike); }
    } else {
      applic = R('vol2', 'Part 1 Application: Vol 2 applies to R80 and above and R-AC', '3', 3, 'R80');
      occ = R('vol2', 'Element 3.9 Table 3.9 (parking ratio)', '56', 56, 'Table 3.9'); vis = occ; bike = occ; moto = occ;
      r.refs = [applic, occ, R('vol2', 'Element 3.9 A3.9.1-A3.9.10 (acceptable outcomes, maximum)', '56', 56, 'A3.9.3')];
    }
    r.rows.forEach(function (x) { x.ref = x.kind === 'visitor' ? vis : occ; });
    r.bikeRef = bike; r.motoRef = moto;
    return r;
  }

  function totals(results) {
    var t = { car: 0, visitor: 0, bicycle: 0, motorcycle: 0 };
    results.forEach(function (r) { t.car += r.car; t.visitor += r.visitor; t.bicycle += r.bicycle; t.motorcycle += r.motorcycle; });
    t.carAll = t.car + t.visitor;
    return t;
  }

  var api = { schedulePage: schedulePage, DOCS: DOCS, refLink: refLink, uniqRefs: uniqRefs, USES: U, INPUTS: IN, RCODES: RCODES, calcNonRes: calcNonRes, calcResidential: calcResidential, pathway: pathway, pathLabel: pathLabel, useInputs: useInputs, totals: totals, up: up };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PARK = api;
})(typeof window !== 'undefined' ? window : this);
