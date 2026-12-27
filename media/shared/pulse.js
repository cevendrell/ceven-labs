/* Counts visits to this page for Ceven Labs. No cookies, nothing stored in the browser, no names, no IP addresses kept.
   One random number lives in memory while the page is open, so its reports add up to one visit; it is gone when the page closes.
   Off for: browsers that ask not to be tracked, automated browsers, and Carlos's own browsers (set by opening /pulse/). */
(() => {
  const D = document, N = navigator, H = D.documentElement, test = /[?&]pulse=test/.test(location.search) && location.hostname === 'localhost';
  if (window.top !== window || (location.hostname !== 'cevenlabs.com' && !test)) return;

  /* the line in the footer, in the language of the page */
  const T = {
    en: ['We count visits to this page, without cookies.', 'Privacy policy'], da: ['Vi tæller besøg på siden, uden cookies.', 'Privatlivspolitik'], sv: ['Vi räknar besök på sidan, utan kakor.', 'Integritetspolicy'],
    no: ['Vi teller besøk på siden, uten informasjonskapsler.', 'Personvern'], nn: ['Vi tel besøk på sida, utan informasjonskapslar.', 'Personvern'], de: ['Wir zählen die Besuche dieser Seite, ohne Cookies.', 'Datenschutz'],
    nl: ['We tellen bezoeken aan deze pagina, zonder cookies.', 'Privacybeleid'], fr: ['Nous comptons les visites de cette page, sans cookies.', 'Confidentialité'], es: ['Contamos las visitas a esta página, sin cookies.', 'Privacidad'],
    ca: ['Comptem les visites a aquesta pàgina, sense galetes.', 'Privacitat'], pt: ['Contamos as visitas a esta página, sem cookies.', 'Privacidade'], it: ['Contiamo le visite a questa pagina, senza cookie.', 'Privacy'],
    fi: ['Laskemme sivun käynnit ilman evästeitä.', 'Tietosuoja'], hu: ['Sütik nélkül számoljuk az oldal látogatásait.', 'Adatvédelem'], cs: ['Počítáme návštěvy této stránky, bez cookies.', 'Ochrana soukromí'],
    lt: ['Skaičiuojame šio puslapio apsilankymus, be slapukų.', 'Privatumas'], lv: ['Mēs skaitām šīs lapas apmeklējumus, bez sīkdatnēm.', 'Privātums'], et: ['Loendame selle lehe külastusi, ilma küpsisteta.', 'Privaatsus'],
    el: ['Μετράμε τις επισκέψεις σε αυτή τη σελίδα, χωρίς cookies.', 'Απόρρητο'], is: ['Við teljum heimsóknir á síðuna, án vafrakaka.', 'Persónuvernd'],
  };
  const foot = D.querySelector('footer');
  if (foot && !foot.querySelector('a[href*="privacy"]')) {
    const p = D.createElement('p'), s = D.createElement('span'), a = D.createElement('a'); p.className = 'pulse'; p.style.margin = '6px 0 0'; a.href = '/pages/legal/privacy-policy.html'; a.style.color = 'inherit'; p.append(s, ' ', a); foot.append(p);
    const say = () => { const t = T[(H.lang || 'en').slice(0, 2).replace('nb', 'no')] || T.en; s.textContent = t[0]; a.textContent = t[1]; }; say(); new MutationObserver(say).observe(H, { attributes: true, attributeFilter: ['lang'] });
  }

  let mine = false; try { mine = localStorage.getItem('cl-me') === '1'; } catch { /* storage blocked: count as a visitor */ }
  if (!test && (mine || N.webdriver || N.globalPrivacyControl || N.doNotTrack === '1')) return;

  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''), t0 = performance.now(), bins = new Set(), home = location.pathname === '/';
  let src = ''; try { const r = new URL(D.referrer); src = r.hostname === location.hostname ? r.pathname : r.hostname; } catch { /* no referrer: a link in a mail program */ }
  const v = { active: 0, map: 0, played: 0, input: 0, contact: 0, ready: 0 }; const part = new Array(20).fill(0), zone = [0, 0, 0], stops = new Map(); let shown = 0, touched = -1e9, atMap = 0, sent = '', lastSend = 0;
  const playing = () => D.body.classList.contains('playing') || D.querySelector('#playBtn')?.getAttribute('aria-pressed') === 'true';
  const place = () => { const m = D.scrollingElement.scrollHeight - innerHeight; return m > 50 ? Math.min(1, Math.max(0, scrollY / m)) : 0; };
  const loaded = () => { const l = D.querySelector('#loading'); return home || !l || l.classList.contains('done') || l.hidden || getComputedStyle(l).opacity === '0' || getComputedStyle(l).display === 'none' || getComputedStyle(l).visibility === 'hidden'; };
  const kind = matchMedia('(pointer: coarse)').matches ? (Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet') : 'computer';
  /* the stop list on the page: name, kilometre, seconds spent there */
  const item = (li) => { const b = li.querySelector('b'), n = b || li.querySelector('span'), k = b ? li.querySelector('span') : li.querySelector('em'); return n && k ? [n.textContent.trim().slice(0, 60), k.textContent.replace(',', '.').replace(/[^0-9.]/g, '').slice(0, 7)] : null; };
  const list = () => { const out = new Map(); for (const li of D.querySelectorAll('#stops > li')) { const q = item(li); if (q) { let key = q[1]; while (out.has(key)) key += '+'; out.set(key, [q[0], q[1], stops.get(key)?.[2] || 0, li]); } } return out; };
  const told = () => { for (const [k, q] of list()) if (q[3].matches('.now, .on')) return [k, q]; return null; };
  function send(last) {
    if (!shown) return; const body = JSON.stringify({ id, path: location.pathname, src, lang: (H.lang || '').slice(0, 2), device: kind, seen: bins.size * 5, ...v, active: Math.round(v.active), part: part.map(Math.round), zone: zone.map(Math.round), stops: [...new Map([...stops, ...list()]).values()].slice(0, 40).map((q) => [q[0], q[1], Math.round(q[2])]) });
    if (body === sent) return; sent = body; lastSend = performance.now();
    if (!(last && N.sendBeacon?.('/pulse/e', body))) fetch('/pulse/e', { method: 'POST', body, keepalive: true }).catch(() => {});
  }
  for (const e of ['pointerdown', 'wheel', 'touchmove', 'keydown']) addEventListener(e, (x) => { if (!x.isTrusted) return; touched = performance.now(); if (!v.input) { v.input = 1; shown = 1; send(); } }, { passive: true, capture: true });
  addEventListener('click', (e) => { if (e.isTrusted && e.target.closest?.('a[href^="mailto:"], a[href^="tel:"]')) { v.contact = 1; send(true); } }, true);
  let was = performance.now();
  setInterval(() => {
    const now = performance.now(), dt = Math.min(2, (now - was) / 1000); was = now; if (D.hidden) return; const p = playing(), on = p || now - touched < 30000;
    if (!v.ready && loaded()) v.ready = Math.max(1, Math.round((now - t0) / 1000)); if (p && v.input) v.played = 1; if (on) v.active += dt;
    if (v.input && on) { const q = place(), far = D.body.classList.contains('explore') || (!home && q > .985), z = far ? 2 : scrollY < innerHeight * .6 ? 0 : 1; zone[z] += dt; if (!far) part[Math.min(19, Math.floor(q * 20))] += dt;
      if (z === 1) { const s = told(); if (s) stops.set(s[0], [s[1][0], s[1][1], s[1][2] + dt]); }
      bins.add(Math.min(19, Math.floor(q * 20))); if (far) { if ((atMap += dt) > 2) v.map = 1; } }
    if (!shown && now - t0 > 5000) { shown = 1; send(); } else if (now - lastSend > 20000) send();
  }, 500);
  D.addEventListener('visibilitychange', () => { if (D.hidden) send(true); }); addEventListener('pagehide', () => send(true));
})();
