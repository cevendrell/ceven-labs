/* Engine 3: ear clipping for one outline without holes, so the building workers need not load the whole of three.js.
   tri([[x, y], ...]) -> [[a, b, c], ...], the same winding as the outline made counter-clockwise. */
const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y), eq = (a, b) => a.x === b.x && a.y === b.y;
const inTri = (ax, ay, bx, by, cx, cy, px, py) => (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);
const cut = (p) => { p.next.prev = p.prev; p.prev.next = p.next; };
function clean(s, end) { if (!s) return s; if (!end) end = s; let p = s, again; do { again = false; if (eq(p, p.next) || area(p.prev, p, p.next) === 0) { cut(p); p = end = p.prev; if (p === p.next) break; again = true; } else p = p.next; } while (again || p !== end); return end; }
function ear(e) { const a = e.prev, b = e, c = e.next; if (area(a, b, c) >= 0) return false; const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y); let p = c.next; while (p !== a) { if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && inTri(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false; p = p.next; } return true; }
export function tri(R) {
  const T = [], n = R.length; if (n < 3) return T; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += (R[j][0] - R[i][0]) * (R[i][1] + R[j][1]);
  let last = null; const put = (i) => { const p = { i, x: R[i][0], y: R[i][1], prev: null, next: null }; if (!last) { p.prev = p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; } last = p; }; if (A > 0) for (let i = 0; i < n; i++) put(i); else for (let i = n - 1; i >= 0; i--) put(i); if (last && eq(last, last.next)) { cut(last); last = last.next; }
  let e = clean(last), stop = e, pass = 0; if (!e) return T;
  while (e.prev !== e.next) { const a = e.prev, c = e.next; if (ear(e)) { T.push([a.i, e.i, c.i]); cut(e); e = c.next; stop = c.next; continue; } e = c; if (e === stop) { if (pass === 0) { e = stop = clean(e); pass = 1; } else { const p = e; if (area(p.prev, p, p.next) < 0) T.push([p.prev.i, p.i, p.next.i]); cut(p); e = stop = p.next; pass = 0; } if (!e || e.prev === e.next) break; } }   // a crossing outline: take the corner anyway and go on
  return T;
}
