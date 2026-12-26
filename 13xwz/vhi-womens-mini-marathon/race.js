/* Vhi Women's Mini Marathon 2027 (Dublin, 10 km), concept sketch on engine 3 (23 Dec 2026), coloured "model" look: brick terraces in pastels, copper green, a violet course.
   Course: the organiser's published 2026 route map (vhiwomensminimarathon.ie), traced on the streets.
   Brand (their site, read 23 Dec 2026): violet #510D77, pale pink #F7ACBB, buttons from #6D2889 to #E64197; Poppins.
   Landmark shapes: OpenStreetMap building parts; colours, windows and bridge parapets by hand. */
const LAT = 53.321, LON = -6.233, P = (la, lo) => [(lo - LON) * 111320 * Math.cos(LAT * Math.PI / 180), -(la - LAT) * 110574];
export default {
  key: 'dwm', lat: LAT, lon: LON, exaggeration: 1.3, haze: .8, mist: { k: 0, h: 20, full: -9, gone: -5 },
  look: { kind: 'model', own: 1, windows: '#8a6a66', bg: '#ecdff3', wall: '#dd9a80', roof: '#8f8796', sun: { el: 44, az: 156, k: 2.8, sky: 1.45 }, haze: 2 },
  courses: { t: { name: { en: '10 km' } } },
  time: { zone: 'Europe/Dublin', start: Date.UTC(2027, 5, 6, 11, 30), run: 80 * 60, hero: Date.UTC(2027, 5, 6, 12, 0), explore: Date.UTC(2027, 5, 6, 13, 0) },
  course: { line: '#8420b4', edge: '#ffffff', ahead: '#ffffff', width: 7.5 }, arch: { color: '#6d2889', top: '#ffffff', start: 40, end: 14 },
  ground: { land: '#e0d8c6', yard: '#e2d6c6', road: '#f6f0ea', main: '#fcf7f2', lawn: '#acd08c', field: '#c0d796', wood: '#8dbb7c', water: '#82c3d6', town: '#d9cec0' }, beyond: '#b3d096',
  trees: ['#88b870', '#9dc77f', '#78a964', '#aed08b', '#92bf76'], profile: { dec: 0, pad: 6, min: 20, every: 1 }, labels: { km: 1 },
  follow: { dist: 520, el: 28, fov: 38, ahead: 50, side: 12 },
  hero: { at: [-930, -1520], az: 158, el: 18, dist: 720, fov: 41, dy: 8 }, overview: { sx: -.1, at: [150, -350], az: 180, el: 71, dist: 5300 },
  beats: [
    { km: 0, name: 'Fitzwilliam Place', short: { en: 'Start' }, crawl: 70, hold: 1.3, shot: { at: [-1163, -1592], az: 200, el: 27, dist: 235, dy: 4, sweep: 24, lock: true, fov: 42 },
      text: { en: 'The start is among the Georgian terraces of Fitzwilliam Place, a short walk from St Stephen’s Green.' }, fact: [{ en: 'Sunday 6 June 2027, 12:30' }, { en: '' }] },
    { near: P(53.3321, -6.2528), k: [.35, .7], name: 'The Grand Canal', short: 'Grand Canal', crawl: 100, hold: 1.2, shot: { at: [-1310, -1232], az: 172, el: 22, dist: 280, dy: 3, sweep: 30, fov: 42 },
      text: { en: 'Over the canal on Leeson Street Bridge and south towards Donnybrook.' } },
    { focus: 'sacred', near: [-300, -208], k: [1.8, 2.3], name: 'Donnybrook', crawl: 120, hold: 1.4, shot: { at: [-298, -198], az: 178, el: 19, dist: 135, dy: 5, sweep: 36, fov: 43 },
      text: { en: 'The Church of the Sacred Heart, just before the bridge over the Dodder.' } },
    { near: [527, 718], k: [3.1, 3.6], name: 'Stillorgan Road', crawl: 130, hold: 1.2, shot: { at: [500, 760], az: 196, el: 21, dist: 380, dy: 6, sweep: 34, fov: 43 },
      text: { en: 'Out along the wide Stillorgan Road, past the RTÉ television studios, to the turn by the UCD campus.' } },
    { near: [1130, 400], k: [6.4, 7], name: 'Merrion Road', crawl: 180, hold: 1.2, shot: { at: [1130, 380], az: 252, el: 19, dist: 460, dy: 6, sweep: 34, fov: 43 },
      text: { en: 'The turn for home, by St Vincent’s Hospital, with Dublin Bay behind the houses.' } },
    { focus: 'rds', near: [260, -720], k: [8.1, 8.6], name: 'RDS Ballsbridge', short: 'RDS', crawl: 130, hold: 1.4, shot: { at: [290, -700], az: 162, el: 22, dist: 260, dy: 4, sweep: 34, fov: 43 },
      text: { en: 'Past the granite front of the Royal Dublin Society and over Ball’s Bridge.' } },
    { focus: 'embassy', near: [-48, -1026], k: [8.7, 9.15], name: 'Pembroke Road', short: 'Ballsbridge', crawl: 120, hold: 1.6, shot: { at: [-44, -1026], az: 148, el: 24, dist: 120, dy: 6, sweep: 36, fov: 43 },
      text: { en: 'Past the round United States embassy, one of the best known modern buildings in the city.' }, fact: [{ en: '1964' }, { en: 'is when the circular embassy opened.' }] },
    { km: 10, name: 'Finish on Baggot Street', short: { en: 'Finish' }, pin: false, crawl: 150, hold: 1.7, shot: { at: [-905, -1570], az: 158, el: 21, dist: 320, dy: 6, sweep: 28, lock: true, fov: 42 },
      text: { en: 'The finish is on Baggot Street Lower, five minutes from where it began.' }, fact: [{ en: '10 kilometres' }, { en: 'to run, jog or walk.' }] },
  ],
  places: [{ name: 'St Stephen’s Green', at: P(53.3382, -6.2591), up: 12 }, { name: 'Aviva Stadium', at: [315, -1568], up: 52 }, { name: 'Herbert Park', at: P(53.3265, -6.2345), up: 10 }, { name: 'UCD Belfield', at: P(53.3085, -6.2235), up: 20 }, { name: 'Merrion Square', at: P(53.3397, -6.2491), up: 10 }, { name: 'Ranelagh', at: P(53.3260, -6.2540), up: 18 }],
  text: { en: { sketch: 'Concept sketch', film: 'Course', map: 'Map', stops: 'Stops', go: 'Run the course', start: 'Start', fail: 'The map could not load. Refresh the page.', play: 'Play', pause: 'Pause', speed: 'Speed', race: 'Distance', lang: 'Language', north: 'North up', zin: 'Zoom in', zout: 'Zoom out', profile: 'Elevation profile and timeline', title: 'Vhi Women’s Mini Marathon in 3D', mark: 'VHI WOMEN’S\nMINI MARATHON', h1: 'Vhi Women’s\nMini\nMarathon', sub: 'Ten kilometres through the south side of Dublin: Leeson Street, Donnybrook, the RDS and Baggot Street.', day: ["Sunday 6 June 2027 at 12:30"], facts: ['Sunday 6 June 2027, 12:30'], loading: 'Building Dublin', legal: 'Concept sketch by Ceven Labs. Not an official product of the Vhi Women’s Mini Marathon; not to be used or shared without agreement. The route follows the organiser’s published 2026 map and may change for 2027, see vhiwomensminimarathon.ie. Streets, buildings, water and trees: © OpenStreetMap contributors. Terrain: Tailte Éireann, via Mapterhorn.' } },
  async models(k, { THREE }) {
    const L = await k.json('landmarks.json'), D = L.bridges, c = (color, o) => k.mat({ color, ...o }), W = (w, h, gap, floor, sill, o) => ({ w, h, gap, floor, sill, ...o }), S = (id, wall, roof, win, o = {}) => k.land(L, id, { wall, roof, win: win && W(...win), ...o });
    k.decks(D, { color: '#d8cfc0', top: '#f6f0ea' });
    k.as('embassy'); { // the United States embassy (1964): a drum of precast concrete, a grid of deep twisted frames round four floors, set back at the foot
      const [x, z] = [-49, -1027], y = k.h(x, z), R = 17.4, con = c('#e9e2d4'), sh = c('#cfc7b8'), gl = c('#4a5660'); k.clear(x, z, 14, 'b'); k.add(k.cyl(R - 2.6, R - 2.6, 18, x, y - 1, z, 48), gl); k.add(k.cyl(R + .5, R + .5, 1.1, x, y + 17, z, 64), con); k.add(k.cyl(R - 3, R - 3, 1.6, x, y + 18, z, 48), sh); const B = [], H = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, tilt = (g, q) => g.rotateX(q).translate(0, 0, R - .6); for (let j = 0; j < 4; j++) for (const q of [-1, 1]) B.push(new THREE.BoxGeometry(.5, 3.9, 1.7).rotateZ(q * .13).translate(q * .62, 0, R - .8).rotateY(a).translate(x, y + 3.2 + j * 3.7, z)); H.push(new THREE.BoxGeometry(.7, 2.6, .9).translate(0, 0, R - 2.2).rotateY(a).translate(x, y + .3, z)); } for (let j = 0; j < 5; j++) B.push(new THREE.CylinderGeometry(R, R, .55, 64, 1, true).translate(x, y + 1.4 + j * 3.75, z), new THREE.RingGeometry(R - 2.7, R, 64).rotateX(-Math.PI / 2).translate(x, y + 1.68 + j * 3.75, z)); k.add(B, con); k.add(H, sh); } S('bart', '#c5b8a4', '#6fae98', [1.2, 3.4, 2.6, 9, 3], { cut: [17, '#c5b8a4', '#6fae98'] }); S('rds', '#e7dccb', '#a5b8b2', [1.7, 3.2, 2.2, 6, 3]); S('mercy', '#e7a58c', '#8f8796', [1.1, 2.4, 1.8, 4, 3, { fc: '#fff6ee' }]); S('rte', '#e9e6de', '#cfd2d2', [2.4, 2, .6, 3.8, 1.8, { fc: '#ffffff', gc: '#7294a5' }]);
    S('vincents', '#efe6da', '#d5d5d2', [2, 1.8, .8, 3.7, 2, { fc: '#ffffff', gc: '#7294a5' }]); { // Church of the Sacred Heart: long nave, lower aisles, transept, lancet windows
      k.as('sacred'); const m = (h) => k.mat({ color: h }), f = k.frame(-299, Math.max(k.h(-299, -197), k.h(-312, -212)) - .2, -197, Math.atan2(-.83, .55), { st: m('#c3b8a4'), tr: m('#e2d9c6'), ro: m('#5f6370'), gl: m('#4d5560') });
      f.box('st', 0, 0, 42, 11.6, -3, 11.5); f.gable('ro', -20.8, 20.8, -6.3, 6.3, 11.5, 7.6); for (const e of [-1, 1]) f.gable('tr', e * 21 - .35, e * 21 + .35, -6.6, 6.6, 11.6, 8.1);
      for (const q of [-1, 1]) { f.box('st', -1.5, q * 7.8, 36, 4.2, -3, 5.4); f.gable('ro', -19.6, 16.6, q * 7.8 - 2.5, q * 7.8 + 2.5, 5.4, 2.1); for (let i = 0; i < 9; i++) { const u = -17.4 + i * 4; f.box('gl', u, q * 9.95, 1.1, .2, 1.4, 4.2); f.box('gl', u, q * 5.85, 1.1, .2, 8.2, 10.6); f.box('st', u + 2, q * 10.2, .8, .8, -3, 4.6); } }
      f.box('st', 11, 0, 9, 24, -3, 10.5); f.gable('ro', 6.3, 15.7, -12, 12, 10.5, 5.6, true); for (const q of [-1, 1]) { f.gable('tr', 6.2, 15.8, q * 12 - .3, q * 12 + .3, 10.5, 6, true); for (const d of [-1.7, 0, 1.7]) f.box('gl', 11 + d, q * 12.1, .95, .2, 3, d ? 8 : 9.6); }
      for (const e of [-1, 1]) for (const d of [-2.2, 0, 2.2]) f.box('gl', e * 21.1, d, .2, 1.1, 4.4, d ? 10 : 12); f.box('tr', -21.3, 0, .5, 4, -1, 3.6); f.box('gl', -21.5, 0, .3, 2.6, -1, 3); f.done(); } S('boi', '#a77f63', '#8e7f78', [2.4, 2.4, .5, 3.7, 4, { fc: '#8a6248', gc: '#4f4a4a' }]); S('aviva', '#cfe6ec', '#eaf5f6', null);
  },
};
