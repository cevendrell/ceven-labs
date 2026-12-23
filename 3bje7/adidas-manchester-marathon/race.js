/* adidas Manchester Marathon 2027, concept sketch on engine 3 (23 Dec 2026), "tint" look: the city printed in navy with the landmarks in colour, like the organiser's campaign.
   Course: the organiser's published 2026 course map (manchestermarathon.co.uk), traced on the streets against its mile marks.
   Brand (their site, read 23 Dec 2026): navy #001E62, coral red #F04060, white; geometric sans, Montserrat here.
   Landmark shapes: OpenStreetMap building parts; Old Trafford's stands, Beetham Tower and Hulme Arch by hand. */
const LAT = 53.429, LON = -2.29, P = (la, lo) => [(lo - LON) * 111320 * Math.cos(LAT * Math.PI / 180), -(la - LAT) * 110574];
const OT = [-92, -3774], ALT = [-4056, 4304], HUL = [2937, -4316], UNI = [3810, -3985], BEE = P(53.47547, -2.25092);
export default {
  key: 'man', lat: LAT, lon: LON, exaggeration: 1.4, haze: 1.1, units: 'mi',
  look: { kind: 'tint', tint: { k: 0, dark: '#061a4e', mid: '#5c78b8', light: '#f3f5fb' } }, courses: { m: { name: { en: 'Marathon' } } },
  time: { zone: 'Europe/London', start: Date.UTC(2027, 3, 18, 8, 0), run: 4 * 3600, hero: Date.UTC(2027, 3, 18, 9, 30), explore: Date.UTC(2027, 3, 18, 11, 0) },
  course: { line: '#f23a5e', edge: '#ffffff', ahead: '#ffffff', width: 9 }, arch: { color: '#f23a5e', top: '#ffffff', start: 22, end: 22 },
  ground: { land: '#a8a597', yard: '#a9a596', road: '#8d8d8c', main: '#7c7c7d', lawn: '#7fa35c', field: '#9aad68', wood: '#64824c', water: '#456a7c', town: '#a09d92' }, beyond: '#8ba067',
  trees: ['#759a52', '#88aa5e', '#668a4a', '#94b066', '#709350'], profile: { dec: 0, pad: 10, min: 26 },
  follow: { dist: 680, el: 28, fov: 38, ahead: 60, side: 14 },
  hero: { at: [260, -3820], az: 196, el: 15, dist: 1050, fov: 41, dy: 20 }, overview: { sx: -.1, at: [200, 100], az: 180, el: 71, dist: 15500 },
  beats: [
    { km: 0, name: 'Trafford', short: { en: 'Start' }, crawl: 120, hold: 1.3, shot: { az: 206, el: 21, dist: 340, dy: 6, sweep: 28, lock: true, fov: 42 },
      text: { en: 'The start is in Trafford, a few hundred metres from Old Trafford stadium.' }, fact: [{ en: 'Sunday 18 April 2027' }, { en: '' }] },
    { focus: 'hilton', near: [2400, -4950], k: [1.5, 2.2], name: 'Beetham Tower', short: 'City centre', crawl: 260, hold: 1.4, shot: { at: BEE, az: 216, el: 9, dist: 480, dy: 62, sweep: 30, fov: 44 },
      text: { en: 'The first miles head for the edge of the city centre, towards the slim tower with the overhang.' }, fact: [{ en: '169 metres' }, { en: 'is its height.' }] },
    { focus: 'utd', near: OT, k: [6.8, 7.7], name: 'Old Trafford', crawl: 280, hold: 1.7, shot: { at: OT, az: 158, el: 20, dist: 480, dy: 14, sweep: 34, fov: 43 },
      text: { en: 'Back past the start and the home of Manchester United, then south out of the city.' }, fact: [{ en: '1910' }, { en: 'is when Old Trafford opened.' }] },
    { near: P(53.4245, -2.3200), k: [12, 14], name: 'Sale', crawl: 460, hold: 1.2, shot: { az: 158, el: 21, dist: 700, dy: 4, sweep: 28, fov: 42 }, via: { dist: 760, el: 27 },
      text: { en: 'Over the Mersey and into Sale, one of the towns that turn out to cheer.' } },
    { focus: 'george', near: ALT, k: [19, 20], name: 'Altrincham', crawl: 300, hold: 1.5, shot: { at: [-4040, 4290], az: 172, el: 21, dist: 320, dy: 8, sweep: 34, fov: 43 },
      text: { en: 'The southern end of the course. The turn in the market town comes just before halfway.' } },
    { near: [-1906, 2194], k: [25, 25.7], name: 'Brooklands and Sale Moor', short: 'Sale Moor', crawl: 320, hold: 1.2, shot: { az: 168, el: 20, dist: 560, dy: 4, sweep: 28, fov: 42 }, via: { dist: 720, el: 27 },
      text: { en: 'Long, straight suburban roads on the way back north.' } },
    { focus: 'hulme', near: HUL, k: [38.8, 39.8], name: 'Hulme Arch Bridge', short: 'Hulme Arch', crawl: 240, hold: 1.6, shot: { at: HUL, az: 184, el: 17, dist: 170, dy: 10, sweep: 34, fov: 43 }, via: { dist: 560, el: 25 },
      text: { en: 'The steel arch over Princess Road, with less than two miles to go.' }, fact: [{ en: '1997' }, { en: 'is when the bridge opened.' }] },
    { focus: ['whitworthhall', 'museum', 'holyname'], km: 42.195, name: 'Finish on Oxford Road', short: { en: 'Finish' }, pin: false, crawl: 240, hold: 1.8, shot: { at: [3800, -3985], az: 150, el: 24, dist: 300, dy: 10, sweep: 30, lock: true, fov: 43 },
      text: { en: 'The last stretch is lined by the university, with Whitworth Hall and the Holy Name church on either side.' }, fact: [{ en: '26.2 miles' }, { en: 'from Trafford to Altrincham and back.' }] },
  ],
  places: [{ name: 'Emirates Old Trafford', at: [201, -3031], up: 28 }, { name: 'Stretford', at: P(53.4460, -2.3080), up: 20 }, { name: 'Timperley', at: P(53.3960, -2.3230), up: 20 }, { name: 'Chorlton', at: P(53.4420, -2.2780), up: 20 }, { name: 'Salford Quays', at: P(53.4710, -2.2950), up: 30 }, { name: 'City centre', at: P(53.4790, -2.2440), up: 50 }, { name: 'River Mersey', at: P(53.4350, -2.3130), up: 8 }],
  text: { en: { sketch: 'Concept sketch', film: 'Course', map: 'Map', stops: 'Stops', go: 'Run the course', start: 'Start', fail: 'The map could not load. Refresh the page.', play: 'Play', pause: 'Pause', speed: 'Speed', race: 'Distance', lang: 'Language', north: 'North up', zin: 'Zoom in', zout: 'Zoom out', profile: 'Elevation profile and timeline', title: 'adidas Manchester Marathon in 3D', mark: 'ADIDAS\nMANCHESTER MARATHON', h1: 'adidas\nManchester\nMarathon', sub: 'From Old Trafford through Stretford, Sale and Timperley to Altrincham, and back to a finish among the university buildings.', facts: ['Sunday 18 April 2027'], loading: 'Building Manchester', legal: 'Concept sketch by Ceven Labs. Not an official product of the adidas Manchester Marathon; not to be used or shared without agreement. The course follows the organiser’s published 2026 map and may change for 2027, see manchestermarathon.co.uk. Streets, buildings, water and trees: © OpenStreetMap contributors. Terrain: Environment Agency, via Mapterhorn.' } },
  async models(k, { THREE }) {
    const L = await k.json('landmarks.json'), D = L.bridges, c = (color, o) => k.mat({ color, ...o }), W = (w, h, gap, floor, sill, o) => ({ w, h, gap, floor, sill, ...o }), S = (id, wall, roof, win, o = {}) => k.land(L, id, { wall, roof, win: win && W(...win), ...o });
    k.decks(D, { color: '#b5b0a4' });
    S('utd', '#a8adb1', '#dfe3e4', [3, 2.6, .8, 5, 3, { fc: '#c5cacc', gc: '#56616a' }]); { k.as('utd'); const [x, z] = OT, a = .34, y = k.h(x, z), C = Math.cos(a), Z = Math.sin(a), q = (u, v) => [x + u * C - v * Z, z + u * Z + v * C]; k.add([k.prism([q(-53, -34), q(53, -34), q(53, 34), q(-53, 34)], y, y + 2.2)], c('#5f9c48')); }
    S('hilton', '#7d8f9c', '#8e979c', null); { k.as('hilton'); const [x, z] = BEE, y = k.h(x, z), a = .52, G = [], B = [], bx = (u, w, h0, h1, d) => k.box(w, h1 - h0, d, x + u * Math.cos(a), y + h0, z + u * Math.sin(a), -a); k.clear(x, z, 20, 'b'); G.push(bx(0, 40, 0, 84, 15), bx(-1, 44, 84, 158, 17), bx(-19, 6, 158, 169, 15)); k.add(G, c('#6f8595', { rough: .28 })); for (let h = 4; h < 158; h += 3.4) B.push(h < 84 ? bx(0, 40.5, h, h + .8, 15.5) : bx(-1, 44.5, h, h + .8, 17.5)); k.add(B, c('#c2ccd2')); }
    { k.as('hulme'); const d = Object.values(D).find((b) => b.km > 38 && b.km < 40), ln = [[2914, -4308], [2961, -4324]], y = Math.max(k.h(...ln[0]), k.h(...ln[1])) + .4, m = c('#c9ced1', { rough: .35, metal: .4 }), b = k.deck(ln, y, y, 9, 1.4, c('#a9abaa'), { top: '#6f7071' }), P1 = [], N = 26; // the arch stands diagonally over the deck, with cables to both edges
      const A = (t) => { const u = b.L * t, q = -9.5 + 19 * t, p = k.put(b, u, q, 0), h = 25 * 4 * t * (1 - t); return [p[0], y + h, p[2]]; }; for (let i = 0; i < N; i++) { const s = .6 + .8 * Math.sin(Math.PI * (i + .5) / N); P1.push(k.beam(A(i / N), A((i + 1) / N), 1.7 * s + .7, 1.5)); } k.add(P1, m); const H = []; for (let i = 1; i < 12; i++) { const t = i / 12, p = A(t); H.push(k.beam(p, k.put(b, b.L * (i <= 6 ? .1 + t * .8 : t * .9), i % 2 ? 9 : 9, 0), .14, .14), k.beam(p, k.put(b, b.L * t, -9, 0), .14, .14)); } k.add(H, c('#dfe3e5')); }
    S('whitworthhall', '#a79f94', '#6b625c', [1.8, 6, 2.6, 14, 4]); S('museum', '#a0988c', '#6b625c', [1.4, 2.8, 1.8, 4.8, 3]); S('holyname', '#b3a48f', '#646a70', [1.3, 6, 3.4, 14, 4], { cut: [31, '#bda27c', '#a8906d'] }); S('library', '#a4654c', '#6d6a68', [1.6, 2.4, 1.8, 4.4, 2]); S('union', '#a0573f', '#77706a', [1.6, 2.2, 1.6, 4, 2]); S('gallery', '#a14c38', '#6e6a66', [1.8, 4, 2.6, 8, 2]);
    S('cricket', '#c94b46', '#e2e2de', null); S('cinema', '#c9bfa9', '#8f8b84', null); S('matthew', '#a89373', '#6b6a68', [1.2, 4, 3, 9, 3]); S('ascension', '#a5563f', '#6d6a68', [1.2, 4, 3, 9, 3]); S('george', '#8f6353', '#6b6660', [1.2, 4.6, 2.8, 9, 3, { fc: '#d8c7a5' }]); { k.as('george'); const [x, z] = [-4072, 4306], y = k.h(x, z); k.add([k.box(7.5, 27, 7.5, x, y, z, .1)], c('#8f6353')); k.add([k.cone(5.4, 24, x, y + 27, z, 8)], c('#6b6660')); } S('john', '#a89373', '#6b6a68', null);
  },
};
