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
  course: { line: '#8420b4', edge: '#ffffff', ahead: '#ffffff', width: 7.5 }, arch: { color: '#6d2889', top: '#ffffff', start: 18, end: 18 },
  ground: { land: '#e0d8c6', yard: '#e2d6c6', road: '#f6f0ea', main: '#fcf7f2', lawn: '#acd08c', field: '#c0d796', wood: '#8dbb7c', water: '#82c3d6', town: '#d9cec0' }, beyond: '#b3d096',
  trees: ['#88b870', '#9dc77f', '#78a964', '#aed08b', '#92bf76'], profile: { dec: 0, pad: 6, min: 20, every: 1 }, labels: { km: 1 },
  follow: { dist: 520, el: 28, fov: 38, ahead: 50, side: 12 },
  hero: { at: [-930, -1520], az: 158, el: 18, dist: 720, fov: 41, dy: 8 }, overview: { sx: -.1, at: [150, -350], az: 180, el: 71, dist: 5300 },
  beats: [
    { km: 0, name: 'Leeson Street Lower', short: { en: 'Start' }, crawl: 70, hold: 1.3, shot: { az: 128, el: 24, dist: 270, dy: 6, sweep: 28, lock: true, fov: 42 },
      text: { en: 'The start is among the Georgian terraces of Leeson Street, a short walk from St Stephen’s Green.' }, fact: [{ en: 'Sunday 6 June 2027, 12:30' }, { en: '' }] },
    { near: P(53.3321, -6.2528), k: [.35, .7], name: 'The Grand Canal', short: 'Grand Canal', crawl: 100, hold: 1.2, shot: { at: [-1310, -1232], az: 172, el: 22, dist: 280, dy: 3, sweep: 30, fov: 42 },
      text: { en: 'Over the canal on Leeson Street Bridge and south towards Donnybrook.' } },
    { focus: 'sacred', near: [-300, -208], k: [1.8, 2.3], name: 'Donnybrook', crawl: 120, hold: 1.4, shot: { at: [-290, -200], az: 200, el: 21, dist: 210, dy: 6, sweep: 36, fov: 43 },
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
  text: { en: { sketch: 'Concept sketch', film: 'Course', map: 'Map', stops: 'Stops', go: 'Run the course', start: 'Start', fail: 'The map could not load. Refresh the page.', play: 'Play', pause: 'Pause', speed: 'Speed', race: 'Distance', lang: 'Language', north: 'North up', zin: 'Zoom in', zout: 'Zoom out', profile: 'Elevation profile and timeline', title: 'Vhi Women’s Mini Marathon in 3D', mark: 'VHI WOMEN’S\nMINI MARATHON', h1: 'Vhi Women’s\nMini\nMarathon', sub: 'Ten kilometres through the south side of Dublin: Leeson Street, Donnybrook, the RDS and Baggot Street.', facts: ['Sunday 6 June 2027, 12:30'], loading: 'Building Dublin', legal: 'Concept sketch by Ceven Labs. Not an official product of the Vhi Women’s Mini Marathon; not to be used or shared without agreement. The route follows the organiser’s published 2026 map and may change for 2027, see vhiwomensminimarathon.ie. Streets, buildings, water and trees: © OpenStreetMap contributors. Terrain: Tailte Éireann, via Mapterhorn.' } },
  async models(k, { THREE }) {
    const L = await k.json('landmarks.json'), D = L.bridges, c = (color, o) => k.mat({ color, ...o }), W = (w, h, gap, floor, sill, o) => ({ w, h, gap, floor, sill, ...o }), S = (id, wall, roof, win, o = {}) => k.land(L, id, { wall, roof, win: win && W(...win), ...o });
    k.decks(D, { color: '#d8cfc0', top: '#f6f0ea' });
    S('embassy', '#f1ece2', '#d9d3c8', [1.7, 3.4, .7, 4.4, 5, { fc: '#ffffff', gc: '#7e8d97' }]); S('bart', '#c5b8a4', '#6fae98', [1.2, 3.4, 2.6, 9, 3], { cut: [17, '#c5b8a4', '#6fae98'] }); S('rds', '#e7dccb', '#a5b8b2', [1.7, 3.2, 2.2, 6, 3]); S('mercy', '#e7a58c', '#8f8796', [1.1, 2.4, 1.8, 4, 3, { fc: '#fff6ee' }]); S('rte', '#e9e6de', '#cfd2d2', [2.4, 2, .6, 3.8, 1.8, { fc: '#ffffff', gc: '#7294a5' }]);
    S('vincents', '#efe6da', '#d5d5d2', [2, 1.8, .8, 3.7, 2, { fc: '#ffffff', gc: '#7294a5' }]); S('sacred', '#d8cdba', '#8d8a96', [1.3, 4.6, 3, 12, 3]); S('boi', '#a77f63', '#8e7f78', [2.4, 2.4, .5, 3.7, 4, { fc: '#8a6248', gc: '#4f4a4a' }]); S('aviva', '#cfe6ec', '#eaf5f6', null);
  },
};
