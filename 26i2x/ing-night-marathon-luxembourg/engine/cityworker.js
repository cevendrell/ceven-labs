import { tileGeo } from './citygeo.js?v=c106df07';
let D; onmessage = (e) => { const m = e.data; if (m.buf) { D = m; D.u = new Uint16Array(m.buf); D.i = new Int16Array(m.buf); return; } const g = tileGeo(D.u, D.i, m.t, D.pal, D.EX, D.zones); postMessage({ g }, g ? [g.P.buffer, g.N.buffer, g.F.buffer, g.S.buffer, g.C.buffer, g.I.buffer] : []); };
