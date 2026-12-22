/* ASML Marathon Eindhoven 2027, concept sketch (Dec 2026), "model" look. Course: the organiser's published 2026 GPX.
   Brand (asmlmarathoneindhoven.nl, read 22 Dec 2026): white, blue #1E88C8, teal and green in the course map, upper-case headings, square corners.
   Their mark carries the sponsor, so the name is set as text. */
const LAT = 51.445, LON = 5.449, P = (la, lo) => [(lo - LON) * 111320 * Math.cos(LAT * Math.PI / 180), -(la - LAT) * 110574];
const START = P(51.4517, 5.4780), EVO = P(51.4435, 5.44686), HTC = P(51.4106, 5.4560), VEST = P(51.4376, 5.48241), PSV = P(51.4417, 5.4674), KANAAL = P(51.4600, 5.4030), LOOP = P(51.4712, 5.4470), DOMMEL = P(51.4302, 5.4790);
export default {
  key: 'ein', lat: LAT, lon: LON, exaggeration: 1, haze: .8, mist: { k: 0, h: 20, full: -9, gone: -5 },
  look: { kind: 'model', bg: '#e6f0f8', wall: '#ffffff', roof: '#f3f8fc', roofs: ['#e2946f', '#d17c5b', '#a9b4bf', '#d9e2e6', '#b9cad3', '#a8d3c4'], sun: { el: 42, az: 222, k: 2.7, sky: 1.75 }, haze: 3.2 },
  courses: { m: { name: 'Marathon' } },
  time: { zone: 'Europe/Amsterdam', start: Date.UTC(2027, 9, 10, 8, 0), run: 4 * 3600, hero: Date.UTC(2027, 9, 10, 9, 0), explore: Date.UTC(2027, 9, 10, 10, 0) },
  course: { line: '#1277bd', edge: '#ffffff', ahead: '#1477b8', width: 6.4 },
  arch: { color: '#1477b8', top: '#ffffff', sEnd: .9 },
  ground: { land: '#dfeaf3', yard: '#e3edf5', road: '#f7fafd', main: '#ffffff', lawn: '#c4e3dc', field: '#d0e7e2', wood: '#a9d5cb', water: '#8cc4e8', town: '#dde8f1' }, beyond: '#d8e6f0',
  trees: ['#9ccfc4', '#a9d6cb', '#92c8bd', '#b3dcd2', '#a2d2c8'],
  profile: { dec: 0, pad: 4, min: 14 },
  follow: { dist: 820, el: 30, fov: 36, ahead: 70, side: 14 },
  hero: { at: P(51.4400, 5.4700), az: 196, el: 24, dist: 3300, fov: 32 }, overview: { at: P(51.4450, 5.4520), az: 180, el: 74, dist: 15500 },
  beats: [
    { km: 0, name: 'Montgomerylaan', crawl: 60, hold: 1.2, shot: { at: START, az: 196, el: 21, dist: 400, dy: 0, sweep: 26, lock: true },
      text: { nl: 'Start op de brede laan ten noorden van het centrum. Van hier gaat het eerst Woensel in.', en: 'The start is on the wide avenue north of the centre. From here the course first heads into Woensel.' }, fact: [{ nl: 'Zondag 10 oktober', en: 'Sunday 10 October' }, { nl: 'is de dag van de hele marathon.', en: 'is the day of the full marathon.' }] },
    { near: LOOP, k: [11.5, 13.5], name: 'Marathonloop', crawl: 260, shot: { az: 214, el: 26, dist: 640, sweep: 28 },
      text: { nl: 'Na twaalf kilometer loopt de marathon langs de atletiekbaan, over een straat die echt Marathonloop heet.', en: 'After twelve kilometres the marathon passes the athletics track, along a street that really is called Marathonloop.' } },
    { near: KANAAL, k: [17.6, 20], name: 'Beatrixkanaal', crawl: 420, hold: 1.2, shot: { az: 118, el: 20, dist: 1050, sweep: 24 }, via: { dist: 1000, el: 24 },
      text: { nl: 'De stad valt even weg: bijna twee kilometer recht langs het water, met bos aan de ene kant en de luchthaven dichtbij.', en: 'The city drops away for a while: almost two straight kilometres beside the water, with woods on one side and the airport close by.' } },
    { focus: 'evoluon', near: EVO, k: [23.5, 25.2], name: 'Evoluon', pinFilm: false, crawl: 170, hold: 1.4, shot: { at: EVO, az: 148, el: 13, dist: 300, dy: 10, sweep: 40 },
      text: { nl: 'De schotel van Philips, hét herkenningspunt van de stad. De route komt er op ruim honderd meter langs.', en: 'The Philips saucer, the landmark everyone knows. The course passes a little over a hundred metres away.' }, fact: [{ nl: '77 meter', en: '77 metres' }, { nl: 'is de schotel breed. Hij ging open in 1966.', en: 'is the width of the saucer. It opened in 1966.' }] },
    { focus: 'htc', near: HTC, k: [31.8, 35], name: 'High Tech Campus', crawl: 320, hold: 1.3, shot: { at: HTC, az: 152, el: 22, dist: 760, dy: 8, sweep: 34 }, via: { dist: 780, el: 27 },
      text: { nl: 'Een rondje over de campus, langs de labs en de vijver. Hier horen de naam op het startnummer en de route bij elkaar.', en: 'A lap of the campus, past the labs and the pond. This is where the name on the bib and the course meet.' }, fact: [{ nl: 'Ruim 3 kilometer', en: 'Over 3 kilometres' }, { nl: 'van de marathon ligt op of naast de campus.', en: 'of the marathon are on or beside the campus.' }] },
    { near: DOMMEL, k: [38.4, 41], name: { nl: 'Langs de Dommel', en: 'Along the Dommel' }, short: 'Dommel', crawl: 260, shot: { az: 128, el: 24, dist: 640, sweep: -28 },
      text: { nl: 'Groen tot vlak bij de binnenstad: Genneper Parken, de Tongelreep en het Dommelplantsoen.', en: 'Green almost to the centre: Genneper Parken, the Tongelreep and the Dommelplantsoen.' } },
    { focus: 'vesteda', km: 42.195, name: { nl: 'Finish op de Vestdijk', en: 'Finish on Vestdijk' }, short: 'Finish', pin: false, crawl: 280, hold: 1.4, shot: { at: VEST, az: 196, el: 17, dist: 520, dy: 34, sweep: 38, lock: true },
      text: { nl: 'De laatste meters gaan langs de voet van de Vestedatoren, het hart van de stad in.', en: 'The last metres pass the foot of the Vesteda tower, into the heart of the city.' }, fact: ['2:04:52', { nl: 'is het parcoursrecord bij de mannen, 2:22:47 bij de vrouwen.', en: 'is the men’s course record, 2:22:47 the women’s.' }] },
  ],
  places: [{ name: 'Philips Stadion', at: PSV, up: 40 }, { name: { nl: 'Centraal Station', en: 'Central Station' }, at: P(51.4433, 5.4793) }, { name: 'Strijp-S', at: P(51.4478, 5.4570), up: 40 }, { name: 'Woensel', at: P(51.4660, 5.4720) }, { name: 'TU/e', at: P(51.4479, 5.4890), up: 30 }, { name: 'Genneper Parken', at: P(51.4197, 5.4707) }, { name: 'Eindhoven Airport', at: P(51.4570, 5.3930) }],
  text: {
    nl: { title: 'ASML Marathon Eindhoven in 3D', mark: 'ASML MARATHON\nEINDHOVEN 2027', sketch: 'Conceptschets', film: 'Route', map: 'Kaart', h1: 'ASML\nMarathon\nEindhoven', sub: 'Een hele marathon door de stad van licht en techniek: Woensel, het kanaal, het Evoluon, de High Tech Campus en de Vestdijk.', facts: ['9 en 10 oktober 2027', 'Start Montgomerylaan, finish Vestdijk'], go: 'Loop de route', start: 'Start', loading: 'Eindhoven wordt opgebouwd', fail: 'De kaart kon niet laden. Vernieuw de pagina.', play: 'Afspelen', pause: 'Pauze', speed: 'Snelheid', race: 'Afstand', lang: 'Taal', north: 'Noorden boven', zin: 'Inzoomen', zout: 'Uitzoomen', profile: 'Hoogteprofiel en tijdlijn', legal: 'Conceptschets van Ceven Labs. Geen officieel product van de ASML Marathon Eindhoven; niet gebruiken of delen zonder afspraak. De route van 2027 kan afwijken, zie asmlmarathoneindhoven.nl. Gebouwen: 3DBAG, tudelft3d en 3DGI (CC BY 4.0). Hoogte: AHN. Straten, water en bomen: © OpenStreetMap-bijdragers.' },
    en: { title: 'ASML Marathon Eindhoven in 3D', mark: 'ASML MARATHON\nEINDHOVEN 2027', sketch: 'Concept sketch', film: 'Course', map: 'Map', h1: 'ASML\nMarathon\nEindhoven', sub: 'A full marathon through the city of light and technology: Woensel, the canal, the Evoluon, the High Tech Campus and Vestdijk.', facts: ['9 and 10 October 2027', 'Start Montgomerylaan, finish Vestdijk'], go: 'Run the route', start: 'Start', loading: 'Building Eindhoven', fail: 'The map could not load. Refresh the page.', play: 'Play', pause: 'Pause', speed: 'Speed', race: 'Distance', lang: 'Language', north: 'North up', zin: 'Zoom in', zout: 'Zoom out', profile: 'Height profile and timeline', legal: 'Concept sketch by Ceven Labs. Not an official product of the ASML Marathon Eindhoven; not to be used or shared without agreement. The 2027 course may differ, see asmlmarathoneindhoven.nl. Buildings: 3DBAG by tudelft3d and 3DGI (CC BY 4.0). Heights: AHN. Streets, water and trees: © OpenStreetMap contributors.' },
  },
  async models(k, { THREE }) {
    const L = await k.json('landmarks.json'), S = (n, o) => L[n]?.length && k.as(n).solid(L[n], { dy: 0, ...o }), blue = { wall: '#0f7fd0', roof: '#ffb21a', style: 3 };
    S('vesteda', blue); S('htc', blue); S('psv', { wall: '#e0252b', roof: '#ffffff', style: 2 }); S('torens', { wall: '#4fa6dc', roof: '#1f7fbf', style: 3 }); S('klok', { wall: '#4fa6dc', roof: '#1f7fbf', style: 2 });
    k.as('evoluon'); { // Evoluon (1966): two shallow concrete shells, 77 m across, on twelve V-shaped columns
      const [x, z] = EVO, y = k.h(x, z), R = 38.5, c = k.mat({ color: '#0f86d6' }), w = k.mat({ color: '#ffffff' }), d = k.mat({ color: '#ffb21a' }), v = (r, h) => new THREE.Vector2(r, h), rim = 15.5;
      k.add(new THREE.LatheGeometry([v(R, rim + .9), v(33, rim + 4), v(26, rim + 7.4), v(18, rim + 10.2), v(9, rim + 12), v(4, rim + 12.6), v(0, rim + 12.7)], 72).translate(x, y, z), c); k.add(new THREE.LatheGeometry([v(9, 6), v(15, 7.6), v(24, 10.4), v(32, 13), v(R, rim)], 72).translate(x, y, z), c); k.add(new THREE.CylinderGeometry(R + .15, R + .15, 1, 72, 1, true).translate(x, y + rim + .45, z), d);
      k.add([k.cyl(8.6, 8.6, 7, x, y, z, 32), k.cyl(3.4, 3, 2.4, x, y + rim + 12.4, z, 20)], w); const G = []; for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * Math.PI, f = (r, a, h) => [x + r * Math.cos(a), y + h, z + r * Math.sin(a)]; for (const s of [-.1, .1]) G.push(k.rod(f(21.5, t, 0), f(25.5, t + s, 10.6), .5)); } k.add(G, w); k.add(k.flat(k.oval(x, z, 52, 52, 52), y + .3), k.mat({ color: '#f7fafd' }), { cast: false }); k.clear(x, z, 56, 't'); }
  },
};
