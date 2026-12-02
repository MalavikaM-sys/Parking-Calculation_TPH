const P = require('./engine.js');
let fails = 0;
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name + ' got ' + got + ' want ' + want); };
const nr = (id, v, m) => P.calcNonRes(id, v, m || 'component');
const tot = r => r.car + r.visitor;
eq('office 450', tot(nr('office', {nla:450})), 15);
eq('shop 95', tot(nr('shop', {area:95})), 5);
eq('shop 40 min3', tot(nr('shop', {area:40})), 3);
eq('restaurant', tot(nr('restaurant-cafe', {seats:60, seatArea:200})), 40);
eq('hotel', tot(nr('hotel', {bedrooms:30, emp:5})), 35);
eq('tourist', tot(nr('tourist-development', {units:7, emp:3, restArea:40})), 18);
eq('industry', tot(nr('industry', {unenclosed:250, enclosed:600, emp:8})), 15);
eq('industry min3', tot(nr('industry', {unenclosed:0, enclosed:20, emp:1})), 3);
eq('fdc', tot(nr('family-day-care', {children:8})), 3);
eq('childcare emp min3', tot(nr('child-care-premises', {children:20, emp:2})), 2+3);
eq('abattoir visitor', nr('abattoir', {emp:25}).visitor, 3);
eq('mv repair', tot(nr('motor-vehicle-repair', {workBays:3, nla:200, emp:4})), 12+4);
eq('mv repair nla', tot(nr('motor-vehicle-repair', {workBays:1, nla:200, emp:4})), 4+4);
eq('discretion', tot(nr('aerodrome', {})), 0);
eq('total rounding', tot(nr('small-bar', {barArea:25, restArea:15}, 'total')), 3); // 1.25+1.5=2.75 -> 3
eq('component rounding', tot(nr('small-bar', {barArea:25, restArea:15}, 'component')), 4); // 2+2
// pathways
eq('path multi R40', P.pathway('multiple','R40'), 'C');
eq('path multi R25', P.pathway('multiple','R25'), 'B');
eq('path multi R80', P.pathway('multiple','R80'), 'V2');
eq('path multi R-AC', P.pathway('multiple','R-AC'), 'V2');
eq('path single R40', P.pathway('single','R40'), 'B');
eq('path single R50', P.pathway('single','R50'), 'C');
eq('path grouped R25', P.pathway('grouped','R25'), 'B');
eq('path grouped R30', P.pathway('grouped','R30'), 'C');
// Vol 2
let v = P.calcResidential({devType:'multiple', code:'R80', n1:10, n2:30, n3:0, locA:false});
eq('v2 car B', v.car, 48); eq('v2 visitor', v.visitor, 7); eq('v2 bike', v.bicycle, 24); eq('v2 moto', v.motorcycle, 6);
v = P.calcResidential({devType:'multiple', code:'R80', n1:10, n2:30, n3:0, locA:true});
eq('v2 car A', v.car, 38);
v = P.calcResidential({devType:'multiple', code:'R80', n1:20, n2:0, n3:0, locA:false});
eq('v2 20 dw no moto', v.motorcycle, 0);
// Part B grouped
v = P.calcResidential({devType:'grouped', code:'R20', n1:2, n2:4, n3:0, locB:true});
eq('B grouped car', v.car, 10); eq('B grouped visitor', v.visitor, 1);
v = P.calcResidential({devType:'grouped', code:'R20', n1:0, n2:0, n3:0, nAnc:1, locA:false});
eq('B ancillary', v.car, 1);
v = P.calcResidential({devType:'single', code:'R30', n2:1});
eq('B single', v.car, 2); eq('B single visitor', v.visitor, 0);
// Part B multiple
v = P.calcResidential({devType:'multiple', code:'R25', n1:2, n2:2, n3:2, locA:false});
eq('B multi car', v.car, 2*1.25+2*1.25+2*1.5 > 0 ? Math.ceil(2*1.25*2+3) : 0); // 5+3=8
eq('B multi visitor', v.visitor, 2); // 6*0.25=1.5 -> 2
// Part C
v = P.calcResidential({devType:'multiple', code:'R40', n1:4, n2:12, n3:8, locA:false});
eq('C car B', v.car, 24); eq('C visitor', v.visitor, 6); eq('C moto', v.motorcycle, 3); eq('C bike', v.bicycle, 15);
v = P.calcResidential({devType:'multiple', code:'R40', n1:4, n2:12, n3:8, locA:true});
eq('C car A', v.car, 8);
const L = P.refLink({doc:'lps7', go:82}, {});
eq('ref link lps7', L.pdfPage, 82);
eq('ref link vol1 offset', P.refLink({doc:'vol1', go:79}, {vol1:7}).pdfPage, 86);
eq('res refs', P.calcResidential({devType:'multiple', code:'R80', n1:30}).refs.length, 3);
const nrr = P.calcNonRes('office', {nla:100}, 'component');
eq('lps7 url', P.DOCS.lps7.url, 'port_hedland_7_scheme_text.pdf');
eq('vol1 url official', P.DOCS.vol1.url.indexOf('https://www.wa.gov.au/')===0, true);
eq('lps7 official', P.DOCS.lps7.official, 'https://www.wa.gov.au/system/files/2026-01/port_hedland_7_scheme_text.pdf');
eq('lps7 schedule page office', P.refLink(nrr.refs[1], {}).pdfPage, 85);
eq('shop page', P.schedulePage('Shop').go, 86);
eq('abattoir page', P.schedulePage('Abattoir').go, 84);
eq('recreation page', P.schedulePage('Recreation - private').pages, '85-86');
eq('lps7 rounding page', P.refLink(nrr.refs[0], {}).pdfPage, 41);
eq('lps7 notes page', P.refLink(nrr.refs[2], {}).pdfPage, 86);
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
let w = P.calcResidential({devType:'multiple', code:'R40', n2:13, locA:false});
eq('C visitor 13 dw', w.visitor, 4);
w = P.calcResidential({devType:'multiple', code:'R40', n2:17, locA:false});
eq('C visitor 17 dw', w.visitor, 5);
w = P.calcResidential({devType:'grouped', code:'R20', n2:17, locA:false});
eq('B visitor 17 dw', w.visitor, 4);
