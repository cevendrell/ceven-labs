/* Edinburgh Half Marathon (Edinburgh Marathon Festival) 2027, concept sketch on engine 3 (23 Dec 2026, was the old engine), "real" look: honey and soot-dark sandstone, slate roofs, the Forth.
   Course: the organiser's published 2027 route map (edinburghmarathon.com, myrunning.uk). Brand (their site, read 20 Dec 2026): royal blue #002395, orange #F95329, white; Montserrat capitals. Miles, as the race measures.
   Landmark shapes: OpenStreetMap building parts. Colours, windows and the castle's flag by hand. */
const LAT = 55.955, LON = -3.101, P = (la, lo) => [(lo - LON) * 111320 * Math.cos(LAT * Math.PI / 180), -(la - LAT) * 110574];
const SCOTT = [-5749, 291], CASTLE = [-6179, 711], GILES = [-5601, 618], PARL = [-4603, 343], SEAT = P(55.9441, -3.1618), PORTO = P(55.9545, -3.1105);
export default {
  key: 'emf', lat: LAT, lon: LON, exaggeration: 1, haze: .9, exposure: 1.06, muteWater: .7, units: 'mi',
  courses: { h: { name: 'Half marathon' } },
  time: { zone: 'Europe/London', start: Date.UTC(2027, 4, 30, 7, 0), run: 120 * 60, hero: Date.UTC(2027, 4, 30, 8, 10), explore: Date.UTC(2027, 4, 30, 10, 30) },
  course: { line: '#f95329', edge: '#ffffff', ahead: '#ffffff', width: 7.5 }, arch: { color: '#002395', top: '#f95329', start: 12, end: 12 },
  ground: { land: '#9f9d86', yard: '#a09b8a', road: '#8c8a86', main: '#7d7b78', lawn: '#7d9f50', field: '#a3ae66', wood: '#587844', water: '#456a7d', town: '#99958a' }, beyond: '#7e8f5f',
  trees: ['#6e9246', '#80a150', '#5d823f', '#8cab58', '#769848'], facade: { frame: '#efe8d8' }, profile: { dec: 0, pad: 8 },
  follow: { dist: 560, el: 28, fov: 38, ahead: 60, side: 14 },
  hero: { at: [-6090, 610], az: 224, el: 13, dist: 600, fov: 41, dy: 12 }, overview: { sx: -.1, at: [-600, 0], az: 180, el: 70, dist: 9800 },
  beats: [
    { focus: 'mcewan', km: 0, name: 'McEwan Hall', short: 'Start', crawl: 70, hold: 1.3, shot: { at: [-5512, 1055], az: 62, el: 20, dist: 210, dy: 12, sweep: 28, fov: 43 },
      text: { en: 'The start is on Potterrow, beside the domed graduation hall of the university, 85 metres above the sea.' }, fact: [{ en: '8:00' }, { en: 'on Sunday 30 May 2027.' }] },
    { focus: ['giles', 'court'], near: [-5640, 700], k: [.4, .75], name: 'St Giles’ Cathedral', short: 'St Giles’', crawl: 130, hold: 1.4, shot: { at: GILES, az: 112, el: 27, dist: 210, dy: 20, sweep: 34, fov: 43 },
      text: { en: 'Across the Royal Mile within the first half mile, by the cathedral with the crown steeple.' }, fact: [{ en: 'About 1495' }, { en: 'is when the crown steeple was built.' }] },
    { focus: 'castle', near: [-5880, 560], k: [.75, 1.05], name: 'Edinburgh Castle', short: 'The Castle', crawl: 130, hold: 1.5, shot: { at: [-6165, 702], az: 62, el: 10, dist: 290, dy: 10, sweep: 32, fov: 42 },
      text: { en: 'Down the Mound, with the castle on its volcanic rock straight above the gardens.' } },
    { focus: ['scott', 'balmoral'], near: SCOTT, k: [1.05, 1.4], name: 'Scott Monument', crawl: 130, hold: 1.5, shot: { at: [-5745, 296], az: 128, el: 15, dist: 170, dy: 26, sweep: 40, fov: 44 },
      text: { en: 'Through Princes Street Gardens at the foot of the monument to Sir Walter Scott, then back up to the Royal Mile.' }, fact: [{ en: '61 metres' }, { en: 'high. It was completed in 1844.' }] },
    { focus: ['parliament', 'palace', 'dynamic'], near: PARL, k: [2.4, 3], name: 'Holyrood', crawl: 180, hold: 1.5, shot: { at: [-4425, 300], az: 158, el: 26, dist: 360, dy: 6, sweep: 36, fov: 43 },
      text: { en: 'Down the Canongate to the Scottish Parliament, with the Palace of Holyroodhouse across the road.' }, fact: [{ en: '2004' }, { en: 'is when the Parliament building opened.' }] },
    { near: P(55.9400, -3.1610), k: [3.5, 7], name: 'Arthur’s Seat', crawl: 420, hold: 1.4, shot: { at: SEAT, az: 122, el: 13, dist: 1650, dy: 60, sweep: 26, fov: 41 }, via: { dist: 900, el: 24 },
      text: { en: 'Round Holyrood Park under Salisbury Crags and the old volcano, on closed park roads.' }, fact: [{ en: '251 metres' }, { en: 'is the height of the summit.' }] },
    { near: PORTO, k: [7.5, 11], name: 'Portobello', crawl: 420, hold: 1.4, shot: { at: PORTO, az: 62, el: 12, dist: 560, dy: 4, sweep: 30, fov: 42 }, via: { dist: 760, el: 26 },
      text: { en: 'All the height is spent by here. From the promenade it is flat, with the Firth of Forth on the left all the way to Musselburgh.' } },
    { near: P(55.9440, -3.0390), k: [13, 15.5], name: 'Musselburgh Links', crawl: 380, hold: 1.3, shot: { at: P(55.9450, -3.0400), az: 28, el: 18, dist: 820, dy: 4, sweep: 28, fov: 42 }, via: { dist: 760, el: 26 },
      text: { en: 'Past the racecourse and the old golf links inside it, where golf is recorded from 1672.' } },
    { km: 21.0975, name: 'Finish at Pinkie', short: 'Finish', pin: false, crawl: 220, hold: 1.6, shot: { az: 140, el: 18, dist: 420, dy: 6, sweep: 26, lock: true, fov: 42 },
      text: { en: 'Out along the coast, a turn for home, and the finish in Musselburgh.' }, fact: [{ en: '13.1 miles' }, { en: 'from the Old Town to the sea.' }] },
  ],
  places: [{ name: 'Calton Hill', at: [-5084, 70], up: 34 }, { name: 'The Hub', at: [-5863, 687], up: 78 }, { name: 'Leith', at: P(55.9700, -3.1700), up: 18 }, { name: 'Joppa', at: P(55.9490, -3.0960), up: 14 }, { name: 'Musselburgh', at: P(55.9420, -3.0550), up: 14 }, { name: 'Firth of Forth', at: P(55.9640, -3.0800) }],
  text: { en: { sketch: 'Concept sketch', film: 'Course', map: 'Map', stops: 'Stops', go: 'Run the course', start: 'Start', fail: 'The map could not load. Refresh the page.', play: 'Play', pause: 'Pause', speed: 'Speed', race: 'Distance', lang: 'Language', north: 'North up', zin: 'Zoom in', zout: 'Zoom out', profile: 'Elevation profile and timeline', film: 'Route', go: 'Run the route', title: 'Edinburgh Half Marathon in 3D', mark: 'EDINBURGH\nHALF MARATHON', h1: 'Edinburgh\nHalf\nMarathon', sub: 'From the heart of the Old Town past the Castle, the Scott Monument and Holyrood, down to the sea at Portobello and along the coast to Musselburgh.', facts: ['Sunday 30 May 2027, 8:00', 'Part of the Edinburgh Marathon Festival'], loading: 'Building Edinburgh', legal: 'Concept sketch by Ceven Labs. Not an official product of the Edinburgh Marathon Festival; not to be used or shared without agreement. The route follows the organiser’s published 2027 route map and may change, see edinburghmarathon.com. Streets, buildings, water and trees: © OpenStreetMap contributors. Terrain: Scottish Government lidar, via Mapterhorn.' } },
  async models(k, { THREE }) {
    const L = await k.json('landmarks.json'), D = L.bridges, W = (w, h, gap, floor, sill, o) => ({ w, h, gap, floor, sill, ...o }), S = (id, wall, roof, win, o = {}) => k.land(L, id, { wall, roof, win: win && W(...win), ...o });
    k.decks(D, { color: '#a89f8c' });
    S('mcewan', '#cbb389', '#7f8d8a', [2, 6, 3, 12, 4], { cut: [27, '#c3ab82', '#8d9b97'] }); S('museum', '#c9b189', '#6b7177', [1.6, 3.4, 2.2, 6.4, 2]);
    { // St Giles: the tower is taken out of the measured parts and rebuilt with its crown, eight flying ribs that meet under one pinnacle
      const xz = (f) => { let a = 1e9, b = -1e9, p = 1e9, q = -1e9; for (let i = 0; i < f[1].length; i += 3) { a = Math.min(a, f[1][i]); b = Math.max(b, f[1][i]); p = Math.min(p, f[1][i + 2]); q = Math.max(q, f[1][i + 2]); } return a > -5609 && b < -5596.5 && p > 600 && q < 613; }, T = L.stgiles.filter(xz), wl = T.filter((f) => !f[0]).sort((a, b) => Math.min(...a[1].filter((_, i) => i % 3 === 1)) - Math.min(...b[1].filter((_, i) => i % 3 === 1))).slice(0, 4); L.stgiles = L.stgiles.filter((f) => !xz(f));
      const R = []; for (const f of wl) for (const q of [[f[1][0], f[1][2]], [f[1][3], f[1][5]]]) if (!R.some((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) < 1)) R.push(q); const cx = R.reduce((a, r) => a + r[0], 0) / R.length, cz = R.reduce((a, r) => a + r[1], 0) / R.length; R.sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx)); k.as('giles'); const m = k.mat({ color: '#9b9181' }), y = k.h(cx, cz) - 3, G = [k.prism(R, y, y + 37)], N = [], q = (u, h) => [cx + u[0], y + h, cz + u[1]];
      const E = R.flatMap((r, i) => { const n = R[(i + 1) % R.length]; return [[r[0] - cx, r[1] - cz, 1], [(r[0] + n[0]) / 2 - cx, (r[1] + n[1]) / 2 - cz, 0]]; }); for (const e of E) { const pt = (t) => q([e[0] * (1 - t) * .95, e[1] * (1 - t) * .95], 37 + 9.5 * Math.sin(t * Math.PI / 2) ** 1.1); for (let i = 0; i < 7; i++) G.push(k.beam(pt(i / 7), pt((i + 1) / 7), .95, 1.2)); N.push(k.cone(e[2] ? .9 : .65, e[2] ? 6 : 4.2, cx + e[0] * .95, y + 36.6, cz + e[1] * .95, 6)); const h = pt(.5); N.push(k.cone(.5, 2.6, h[0], h[1], h[2], 5)); }
      N.push(k.cyl(1.3, .9, 4, cx, y + 45.5, cz, 8), k.cone(1.1, 5.5, cx, y + 49.3, cz, 8)); k.add(G, m); k.add(N, m); }
    S('stgiles', '#a39885', '#5b6068', [2.4, 6, 3.6, 30, 3], { as: 'giles', cut: [22, '#978c7a', '#5b6068'] }); S('court', '#b9a786', '#5b6068', [1.4, 2.8, 2, 4.8, 2], { as: 'court', cut: [23, '#a99876', '#6f7a78'] });
    const cy = S('castle', '#918a7e', '#55575b', [1.1, 1.8, 3.4, 4.6, 4]); k.as('castle'); { const [x, z] = [-6190, 690], y = k.h(x, z) + 26; k.add([k.cyl(.18, .28, 14, x, y, z, 6)], k.mat({ color: '#d9d5ca' })); k.add([k.box(6.4, 3.8, .12, x + 3.3, y + 10, z)], k.mat({ color: '#1f4e9e' })); k.add([k.beam([x + .2, y + 10.1, z], [x + 6.4, y + 13.7, z], .3, .75), k.beam([x + .2, y + 13.7, z], [x + 6.4, y + 10.1, z], .3, .75)], k.mat({ color: '#ffffff' })); }
    S('scott', '#7d7260', '#6a604f', null); S('balmoral', '#c2ab83', '#5f656c', [1.6, 3, 1.9, 4.6, 2], { cut: [44, '#b9a27b', '#5f656c'] });
    S('nationalgallery', '#c9b793', '#7b8386'); S('rsa', '#c4b18b', '#7b8386'); S('hub', '#877b68', '#565b62', [1.6, 5, 3, 14, 3], { cut: [30, '#776c5a', '#6a604f'] }); S('newcollege', '#8f836d', '#565b62', [1.4, 3, 2.4, 5, 2]); S('library', '#a99a7d', '#5b6068', [1.4, 2.6, 2, 4.6, 2]);
    S('parliament', '#ddd2bd', '#8c9396', [2.2, 2.6, 1.6, 4.2, 1, { fc: '#a98a62' }], { as: 'parliament' }); S('palace', '#c3ad86', '#5b626a', [1.5, 2.8, 2.6, 5, 2]); S('dynamic', '#e6e4dc', '#efeee8');
    S('register', '#c9b792', '#6d7478', [1.6, 3, 2, 5, 2]); S('nelson', '#b3a488', '#8a8070'); S('observatory', '#bfae8a', '#75807c'); S('tron', '#9c8e74', '#565b62'); S('greyfriars', '#ab9b7d', '#565b62'); S('canongate', '#c4b189', '#5b6068');
  },
};
