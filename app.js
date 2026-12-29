{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 860px)');

// Mineral pigments. Powers that are neighbours or successors get different ones.
const PIG = ['#8c2155', '#2b4fb0', '#d8412f', '#1f8a5b', '#cf8f12', '#6d3fa8', '#0b6f80', '#d4508c', '#71801a', '#a9522a', '#3a2f86', '#ea7420'];
const RGB = PIG.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const TYPES = { 'military': 'Military', 'trade and money': 'Trade', 'control over others': 'Control', 'lasting influence': 'Influence' };
const STATUS = { confirmed: 'Checked against a second source outside Wikipedia.', disputed: 'A second source outside Wikipedia disagrees on some details.', 'single-source': 'Single source: only Wikipedia pages back this entry.', 'second source listed': 'A second source is listed but was not checked line by line.' };
const AREA = r => /Mesopotamia|Iran|Persia|East$|Arabia|Anatolia/.test(r) ? 'Middle East' : /Africa|Nile/.test(r) ? 'Africa' : /East Asia|Steppe|Central Asia|Inner Asia|Tibet/.test(r) && !/Southeast/.test(r) ? 'East and Central Asia' : /South/.test(r) && /Asia/.test(r) ? 'South and Southeast Asia' : /Andes|America|Meso|Maya|Mexico/.test(r) ? 'Americas' : /Pacific|Oceania|Polynesia/.test(r) ? 'Pacific' : 'Europe';

// ---------- time ----------
// The last centuries get more room, because more is known and more happens.
const T0 = -3400, T1 = 2024;
const MARK = [[-3400, 0], [-1000, .16], [1, .33], [1000, .55], [1500, .72], [1800, .86], [2024, 1]];
function lerpMark(v, a, b) { let i = 1; while (i < MARK.length - 1 && v > MARK[i][a]) i++; const p = MARK[i - 1], q = MARK[i]; return p[b] + (v - p[a]) / (q[a] - p[a]) * (q[b] - p[b]); }
const posOf = y => lerpMark(y, 0, 1), yearOf = p => { const y = Math.round(lerpMark(clamp(p, 0, 1), 1, 0)); return y === 0 ? 1 : y; };
const say = y => y < 0 ? -y + ' BC' : y < 1000 ? y + ' AD' : String(y);
const span = (a, b) => a < 0 && b < 0 ? `${-a}–${-b} BC` : b >= T1 ? `${say(a)} to today` : a < 0 ? `${say(a)} – ${say(b)}` : `${a}–${b}${b < 1000 ? ' AD' : ''}`;
const step = (y, d) => { let z = clamp(y + d, T0, T1); if ((y < 0) !== (z < 0) && d) z += d < 0 ? -1 : 1; return z === 0 ? (d < 0 ? -1 : 1) : clamp(z, T0, T1); };

let extra = { ends: {}, links: [], events: [], tours: [] };
let shapes, spans, names, powers = [], byN = {}, landRings;
let year = 117, pos = posOf(117), playing = false, started = false, sel = null, active = [], news = [];
const level = {}, born = {}, lab = {}, filt = { type: '', region: '' };
const passes = (p, ever) => (!filt.type || p.tests.includes(filt.type)) && (!filt.region || (mine() ? inside(p, ever) : AREA(p.region) === filt.region));

// ---------- projection: Equal Earth, so sizes can be compared fairly ----------
const A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796, MM = Math.sqrt(3) / 2;
function proj(lon, lat) {
  const t = Math.asin(MM * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 * t2 * t2;
  return [lon * Math.PI / 180 * Math.cos(t) / (MM * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), -t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
}
const Q = 40, paths = [], rough = [];
// skip = drop points closer than this many 1/40ths of a degree, for quick drawing of the whole world
function decode(str, skip = 0) {
  const p = new Path2D(); let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
  for (const ring of str.split(' ')) {
    let i = 0, x = 0, y = 0, first = true, lx = 0, ly = 0;
    const num = () => { let b, s = 0, r = 0; do { b = ring.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < ring.length) {
      x += num(); y += num(); if (skip && !first && ring.length > 60 && Math.abs(x - lx) + Math.abs(y - ly) < skip) continue; lx = x; ly = y; const [u, v] = proj(x / Q, y / Q);
      first ? p.moveTo(u, v) : p.lineTo(u, v); first = false;
      if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
    }
    p.closePath();
  }
  return { p, x0, y0, x1, y1 };
}
const path = i => paths[i] || (paths[i] = decode(shapes[i]));
const quick = i => rough[i] || (rough[i] = decode(shapes[i], 13));

// ---------- canvas ----------
const map = $('map'), g = map.getContext('2d'), over = document.createElement('canvas'), o = over.getContext('2d');
// the coastline is costly to draw, so sea, land and lakes are kept as pictures until the view changes
const mask = document.createElement('canvas'), mc = mask.getContext('2d'), base = document.createElement('canvas'), bc = base.getContext('2d'); let baseKey = '';
const lanes = $('lanes'), l = lanes.getContext('2d');
const pts = new Map(); let W = 0, H = 0, D = 1, view = { k: 100, x: 0, y: 0 }, homeK = 100, land, lakes, grid, css = {}, dirty = true, moved = false;
const probe = el('i', { hidden: true }); document.body.append(probe);
function colours() {
  probe.hidden = false;
  for (const n of ['sea', 'grid', 'land', 'state', 'edge', 'ink', 'red']) { probe.style.color = `var(--${n})`; const c = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number); css[n] = c.slice(0, 3).map(v => /^color/.test(getComputedStyle(probe).color) ? v * 255 : v); }
  probe.hidden = true; mixes.clear(); baseKey = ''; dirty = true;
}
const rgb = c => `rgb(${c.map(Math.round)})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mixes = new Map();
function tint(c, t) { const k = c * 100 + Math.round(t * 40); if (!mixes.has(k)) mixes.set(k, rgb(mix(css.state, RGB[c], Math.round(t * 40) / 40))); return mixes.get(k); }

function home(animate) {
  const narrow = W < 560, k = narrow ? H / 2.35 : Math.min(W / 5.3, H / 2.36), [x, y] = proj(narrow ? 48 : 10, narrow ? 24 : 17);
  homeK = k; go(x, y, k, animate);
}
let fly = null;
function go(x, y, k, animate) {
  const to = { k, x: W / 2 - x * k, y: H / 2 - y * k };
  if (!animate || still.matches) { view = to; fly = null; bound(); } else fly = { from: { ...view }, to, t: 0 };
  dirty = true;
}
function bound() { const m = 60; view.x = clamp(view.x, m - 2.72 * view.k, W - m + 2.72 * view.k); view.y = clamp(view.y, m - 1.32 * view.k, H - m + 1.32 * view.k); }
function size() {
  const a = map.getBoundingClientRect(), b = lanes.getBoundingClientRect(), was = W;
  D = Math.min(devicePixelRatio || 1, 2); const cx = (W / 2 - view.x) / view.k, cy = (H / 2 - view.y) / view.k, atHome = Math.abs(view.k - homeK) < .01;
  W = a.width; H = a.height; for (const c of [map, base]) { c.width = Math.round(W * D); c.height = Math.round(H * D); } baseKey = ''; barsKey = '';
  lanes.width = b.width * D; lanes.height = b.height * D;
  if (tour) { const k = view.k; home(); go(cx, cy, k); aim(); }
  else if (!was || atHome) home(); else go(cx, cy, view.k);
  dirty = true;
}
function zoomAt(f, x = W / 2, y = H / 2) { const k = clamp(view.k * f, homeK * .8, homeK * 26); f = k / view.k; view = { k, x: x - (x - view.x) * f, y: y - (y - view.y) * f }; fly = null; bound(); dirty = true; }

function peakNow(p) { return p.peak.some(([a, b]) => a <= year && year <= b); }
function setYear(y, soft) {
  year = y; active = [];
  for (const s of spans) if (s[1] <= y && y <= s[2]) active.push(s);
  if (!soft) pos = posOf(y);
  $('year').textContent = say(y); if (document.activeElement !== $('jump')) $('jump').value = say(y);
  lanes.setAttribute('aria-valuenow', y); lanes.setAttribute('aria-valuetext', say(y));
  dirty = true; panel();
}
const target = p => p.a <= year && year <= p.b && passes(p) ? (peakNow(p) ? 1 : .55) : 0;

function trackAt(p) { let t = p.at[0]; for (const q of p.at) { if (q[0] <= year) t = q; else break; } return t; }
const SHORT = { 62: 'Uyghurs', 152: 'Avars', 91: 'Golden Horde', 65: 'Bulgaria', 74: 'Ghaznavids', 36: 'Roman Empire', 32: 'Roman Republic', 106: 'Ottomans', 88: 'Delhi Sultanate', 86: 'Mongols', 47: 'Byzantium', 61: 'Abbasids', 117: 'Mughals', 116: 'Habsburgs', 109: 'Swiss', 77: 'Seljuks', 103: 'Timurids', 21: 'Persia', 39: 'Sasanian Persia', 12: 'Hittites', 18: 'Assyria', 143: 'Assyria', 26: 'Mauryas', 27: 'Seleucids', 43: 'Guptas', 73: 'Cholas', 71: 'Fatimids', 101: 'Hansa', 97: 'Teutonic Order', 165: 'Durranis', 134: 'Sikhs', 76: 'Khmer', 142: 'Kassites', 7: 'Assur', 9: 'Babylon', 25: 'Macedon', 35: 'Nabataeans', 53: 'Sui and Tang', 56: 'Caliphate', 78: 'The papacy', 84: 'Tonga', 1: 'Sumerian cities', 141: 'China', 166: 'Egypt', 34: 'Han', 42: 'Western Jin', 69: 'Song', 92: 'Yuan', 102: 'Ming', 124: 'Qing', 13: 'Shang', 122: 'Haudenosaunee', 2: 'Egypt', 6: 'Egypt', 11: 'Egypt', 28: 'Ptolemaic Egypt', 75: "Cnut's empire", 108: 'Aztecs', 33: 'Parthia', 133: 'East India Company', 129: "Nader Shah's Iran" };
const short = p => SHORT[p.n] || p.name.replace(/ \(.*/, '').replace(/ (Empire|Caliphate|Khaganate|Sultanate|Confederacy|Kingdom)$/, '');

function backdrop(tr, F) {
  const key = [view.k, view.x, view.y, css.sea, F].join(); if (key === baseKey) return; baseKey = key; const k = view.k;
  mask.width = over.width; mask.height = over.height; tr(mc, F); mc.fill(land, 'evenodd'); mc.globalCompositeOperation = 'destination-out'; mc.fill(lakes, 'evenodd'); mc.globalCompositeOperation = 'source-over';
  bc.setTransform(1, 0, 0, 1, 0, 0); bc.fillStyle = rgb(css.sea); bc.fillRect(0, 0, base.width, base.height);
  tr(bc); bc.strokeStyle = rgb(css.grid); bc.lineWidth = 1 / k; bc.stroke(grid);
  bc.fillStyle = rgb(css.land); bc.fill(land, 'evenodd'); bc.fillStyle = rgb(css.sea); bc.fill(lakes, 'evenodd');
}
// on slower machines the borders are drawn at single resolution while things move, and sharpen when they stop
let cost = 0, coarse = matchMedia('(pointer: coarse)').matches;
function draw() {
  const t0 = performance.now(), { k, x, y } = view, tr = (c, F = D) => c.setTransform(F * k, 0, 0, F * k, F * x, F * y), fast = playing || pts.size || fly || (tour && tour.k < 1), get = fast && k * D < 900 ? quick : path;
  const F = fast && coarse ? 1 : D, fw = Math.round(W * F), fh = Math.round(H * F);
  if (over.width !== fw || over.height !== fh) { over.width = fw; over.height = fh; }
  backdrop(tr, F);
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, over.width, over.height); tr(o, F); o.lineJoin = 'round';
  const vx0 = -x / k, vx1 = (W - x) / k, vy0 = -y / k, vy1 = (H - y) / k, outline = [];
  for (const s of active) {
    if (s[6] < 0) continue;
    const q = get(s[3]); if (q.x1 < vx0 || q.x0 > vx1 || q.y1 < vy0 || q.y0 > vy1) continue;
    const p = byN[s[4]]; let t = 0;
    if (p) { t = s[5] === 0 ? (level[p.n] || 0) : s[5] === 1 ? .55 * (level[p.n] || 0) : passes(p) ? .2 : 0; if (s[5] === 0 && year >= p.a && passes(p)) t = Math.max(t, .3); }
    o.fillStyle = t > .01 ? tint(p.col, t) : rgb(mix(css.state, css.land, (s[0] % 4) * .16)); o.fill(q.p, 'evenodd');
    // dashed edges are approximate, dotted ones only a region of influence
    const e = p && s[5] === 0 && t > .3 ? p.est : 1;
    o.setLineDash(e === 2 ? [1.5 / k, 3.5 / k] : e === 3 || year < 1500 || (year < 1800 && s[6] !== 1 && s[6] !== 2 && s[6] !== 3) ? [4 / k, 2.6 / k] : []);
    o.strokeStyle = rgb(css.edge); o.globalAlpha = t > .3 ? .9 : .7; o.lineWidth = (t > .3 ? 1.1 : .7) / k; o.stroke(q.p); o.globalAlpha = 1;
    if (sel && (sel.p ? s[4] === sel.p.n && s[5] === 0 : sel.name != null && s[0] === sel.name)) outline.push(q.p);
  }
  o.setLineDash([]); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'destination-in'; o.drawImage(mask, 0, 0); o.globalCompositeOperation = 'source-over';
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); if (F === D) g.drawImage(over, 0, 0); else g.drawImage(over, 0, 0, map.width, map.height);
  tr(g); g.strokeStyle = rgb(css.ink); g.lineWidth = 2.2 / k; g.lineJoin = 'round'; if (outline.length === 1) g.stroke(outline[0]);
  else if (outline.length) { // several pieces: stroke them all, then cut out the inside so that no seams show
    o.clearRect(0, 0, over.width, over.height); tr(o, F); o.strokeStyle = rgb(css.ink); o.lineWidth = 5 / k; for (const p of outline) o.stroke(p);
    o.globalCompositeOperation = 'destination-out'; o.lineWidth = 1.2 / k; for (const p of outline) { o.fill(p, 'evenodd'); o.stroke(p); }
    o.globalCompositeOperation = 'source-over'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(over, 0, 0, map.width, map.height); tr(g);
  }
  shadeRegion();
  g.setTransform(D, 0, 0, D, 0, 0); marks();
  if (fast) { cost += (performance.now() - t0 - cost) * .1; if (cost > 14) coarse = true; }
}

let dots = [];
const PEOPLE = 'Avenir,"Avenir Next","Nunito Sans","Alegreya Sans",sans-serif'; // peoples without borders; Avenir is on Apple devices, Nunito Sans stands in elsewhere
function halo(text, x, y, font, colour, w) { g.font = font; g.lineJoin = 'round'; g.lineWidth = w || 3.5; g.strokeStyle = 'rgba(12,28,32,.78)'; g.strokeText(text, x, y); g.fillStyle = colour; g.fillText(text, x, y); }
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
function marks() {
  const now = performance.now(), L = [], c0 = map.getBoundingClientRect(), used = ['when', 'zoom', 'tour', 'draw'].filter(i => $(i).offsetWidth).map(i => { const r = $(i).getBoundingClientRect(); return [r.left - c0.left, r.top - c0.top, r.right - c0.left, r.bottom - c0.top]; }); dots = [];
  g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const p of powers) {
    const v = level[p.n]; if (!v || v < .04) continue;
    const t = trackAt(p), [u, w] = proj(t[1], t[2]), q = lab[p.n] || (lab[p.n] = { u, w });
    const f = playing && !still.matches ? .12 : 1; q.u += (u - q.u) * f; q.w += (w - q.w) * f;
    const x = q.u * view.k + view.x, y = q.w * view.k + view.y, r = t[3] * Math.PI / 180 * view.k * .9;
    L.push({ p, v, x, y, r, dot: p.small || r < 7 });
    if (t.length > 4) { const [u2, w2] = proj(t[4], t[5]), x2 = u2 * view.k + view.x, y2 = w2 * view.k + view.y; if (x2 > 0 && x2 < W && y2 > 0 && y2 < H) L.push({ p, v, x: x2, y: y2, r: t[6] * Math.PI / 180 * view.k * .75, dot: false, extra: true }); }
  }
  for (const m of L) if (m.dot && m.x > -20 && m.x < W + 20 && m.y > -20 && m.y < H + 20) {
    const c = RGB[m.p.col], peak = peakNow(m.p), R = (peak ? 20 : 13);
    const gr = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, R); gr.addColorStop(0, `rgba(${c},${.75 * m.v})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, R, 0, 7); g.fill();
    g.fillStyle = peak ? '#fff' : '#ffffffb8'; g.strokeStyle = PIG[m.p.col]; g.lineWidth = 2.6; g.beginPath(); g.arc(m.x, m.y, peak ? 5 : 3.8, 0, 7); g.fill(); g.stroke();
    used.push([m.x - 6, m.y - 6, m.x + 6, m.y + 6]); dots.push(m);
  }
  for (const n in born) { // a ring spreads from a power as it is founded
    const a = (now - born[n]) / 1400, m = L.find(q => q.p.n == n && !q.extra); if (a > 1) { delete born[n]; continue; } if (!m) continue;
    g.strokeStyle = `rgba(${RGB[m.p.col]},${1 - a})`; g.lineWidth = 3; g.beginPath(); g.arc(m.x, m.y, 6 + 44 * a, 0, 7); g.stroke();
  }
  L.sort((a, b) => (sel && sel.p === b.p) - (sel && sel.p === a.p) || b.r - a.r);
  for (const m of L) {
    const s = short(m.p), px = clamp(m.r * .52, 13, 27) * (m.dot ? .95 : 1), font = `700 ${px}px "Alegreya Sans",sans-serif`; g.font = font;
    const w = g.measureText(s).width / 2, h = px * .6;
    const tries = m.dot ? [[w + 10, 0], [-w - 10, 0], [0, -15], [0, 16]] : [[0, 0], [0, h * 1.3], [0, -h * 1.3]];
    for (const [dx, dy] of tries) {
      const b = [m.x + dx - w - 2, m.y + dy - h, m.x + dx + w + 2, m.y + dy + h];
      if (used.some(q => hit(q, b)) || b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H) continue;
      used.push(b); g.globalAlpha = clamp(m.v * 1.6, 0, 1); halo(s, m.x + dx, m.y + dy, font, '#fff'); g.globalAlpha = 1; break;
    }
  }
  if (sel && sel.at && !sel.p) { const [u, w] = proj(...sel.at); g.strokeStyle = rgb(css.red); g.lineWidth = 3; g.beginPath(); g.arc(u * view.k + view.x, w * view.k + view.y, 8, 0, 7); g.stroke(); }
  if (tour && tour.k >= 1) for (const [name, lon, lat] of stops()[tour.i].m) { // places the story names that have no highlight of their own
    const [u, w] = proj(lon, lat), x = u * view.k + view.x, y = w * view.k + view.y, font = '700 17px "Alegreya Sans",sans-serif'; g.font = font; const t = g.measureText(name).width;
    g.fillStyle = '#fff'; g.strokeStyle = rgb(css.red); g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
    const side = x + t + 14 < W - (y < 175 ? 64 : 0) ? 1 : -1; halo(name, x + side * (t / 2 + 11), y, font, '#fff'); used.push([x - 7, y - 11, x + side * (t + 14), y + 11].map((v, i, a) => i % 2 ? v : i ? Math.max(a[0], a[2]) : Math.min(a[0], a[2])));
  }
  people(used);
}
// Peoples are written across the land in spaced italics with no line round them: they are not borders.
let clear = new Map(), clearAt = 0, clearYear = null;
function people(used) {
  if (!$('ppl').checked) return;
  const now = performance.now(); if (clearYear !== year && (!playing || now - clearAt > 400)) { clear = new Map(); clearAt = now; clearYear = year; }
  const seen = new Set(), px = W < 560 ? 13 : 14; g.font = `italic 500 ${px}px ${PEOPLE}`;
  const L = active.filter(s => s[6] < 0 && !/^Uninhabited/.test(names[s[0]][0])).sort((a, b) => b[9] - a[9]);
  for (const s of L) {
    const n = names[s[0]][0]; if (seen.has(n)) continue;
    const [u, v] = proj(s[7], s[8]), x = u * view.k + view.x, y = v * view.k + view.y, r = s[9] * Math.PI / 180 * view.k;
    if (x < 0 || x > W || y < 0 || y > H || r < 9) continue;
    let t = n.length > 24 ? n.split(/, | and | \(/)[0] : n; if (t.length < 7 && n.length > 24) t = n.split(' ').slice(0, 3).join(' ').replace(/,$/, ''); if (/ (and|or|of)$/.test(t)) t = t.replace(/ \w+$/, ''); if (seen.has(t)) continue; const w = g.measureText(t).width / 2, b = [x - w - 6, y - 10, x + w + 6, y + 10];
    if (w > r * 2.6 + 14 || b[0] < 0 || b[2] > W || used.some(z => hit(z, b))) continue;
    const id = s[3]; if (!clear.has(id)) { const top = under(x, y); clear.set(id, !top || top[6] < 0); } if (!clear.get(id)) continue;
    seen.add(n); seen.add(t); used.push(b); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = rgb(css.land); g.strokeText(t, x, y); g.fillStyle = rgb(mix(css.land, css.ink, .68)); g.fillText(t, x, y);
  }
}

// ---------- what is under a point ----------
const hitc = document.createElement('canvas').getContext('2d');
function under(px, py) {
  const u = (px - view.x) / view.k, w = (py - view.y) / view.k; if (!hitc.isPointInPath(land, u, w, 'evenodd')) return null;
  for (let i = active.length; i--;) { const q = path(active[i][3]); if (u >= q.x0 && u <= q.x1 && w >= q.y0 && w <= q.y1 && hitc.isPointInPath(q.p, u, w, 'evenodd')) return active[i]; }
  return null;
}
function pick(px, py) {
  const d = dots.map(m => [Math.hypot(m.x - px, m.y - py), m.p]).sort((a, b) => a[0] - b[0])[0]; if (d && d[0] < 15) return { p: d[1] };
  const s = under(px, py); if (!s) return null;
  const p = s[5] === 0 && s[4] && byN[s[4]]; if (p && p.a <= year && year <= p.b) return { p, name: s[0] };
  return { name: s[0], s };
}

// ---------- timeline ----------
let rowsN = 1, bars = [];
function layout() {
  const free = []; bars = [];
  for (const p of [...powers].sort((a, b) => a.a - b.a)) { let r = free.findIndex(e => e < posOf(p.a) - .002); if (r < 0) r = free.length; free[r] = posOf(p.b); bars.push({ p, r, x0: posOf(p.a), x1: posOf(p.b) }); }
  rowsN = free.length;
}
const still2 = document.createElement('canvas'); let barsKey = '';
function drawLanes() {
  const key = [lanes.width, lanes.height, filt.type, filt.region, sel && sel.p ? sel.p.n : 0, sel && sel.e ? sel.e.t : '', extra.events.length, mine() ? mine().ever.size + mine().code : '', document.fonts ? document.fonts.status : ''].join();
  if (key !== barsKey) { barsKey = key; drawBars(); still2.width = lanes.width; still2.height = lanes.height; still2.getContext('2d').drawImage(lanes, 0, 0); }
  else { l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, lanes.width, lanes.height); l.drawImage(still2, 0, 0); }
  l.setTransform(D, 0, 0, D, 0, 0); const w = lanes.width / D, base = lanes.height / D - 20;
  const x = clamp(pos * w, 1, w - 1); l.globalAlpha = 1; l.fillStyle = '#ff5a3c'; l.fillRect(x - 1, 0, 2.5, base + 2); l.beginPath(); l.arc(x, base + 3, 6, 0, 7); l.fill();
}
function drawBars() {
  const w = lanes.width / D, h = lanes.height / D, base = h - 20, rh = (base - 2 - strip()) / rowsN; l.setTransform(D, 0, 0, D, 0, 0); l.clearRect(0, 0, w, h);
  l.font = '500 13px "Alegreya Sans",sans-serif'; l.textBaseline = 'alphabetic'; let edge = -99;
  for (const y of [-3000, -2000, -1000, 1, 500, 1000, 1500, 1800, 1900, 2000]) { const x = posOf(y) * w; l.fillStyle = '#ffffff1c'; l.fillRect(x, 0, 1, base); const t = say(y), m = l.measureText(t).width; const tx = clamp(x - m / 2, 0, w - m); if (tx > edge + 8) { l.fillStyle = '#9cc6c1'; l.fillText(t, tx, h - 4); edge = tx + m; } }
  for (const b of bars) {
    const on = passes(b.p, true), y = 1 + strip() + b.r * rh, bh = Math.max(rh - 1, 1.5), s = sel && sel.p === b.p;
    l.globalAlpha = on ? .5 : .1; l.fillStyle = PIG[b.p.col]; l.fillRect(b.x0 * w, y, Math.max((b.x1 - b.x0) * w, 2), bh);
    l.globalAlpha = on ? 1 : .15; l.fillStyle = rgb(mix(RGB[b.p.col], [255, 255, 255], .22));
    for (const [a, z] of b.p.peak) { const x0 = posOf(a) * w; l.fillRect(x0, y, Math.max(posOf(z) * w - x0, 2), bh); }
    for (const [end, alt] of b.p.dis) { // dashed: the years sources disagree about
      const p = posOf(end ? b.p.b : b.p.a) * w, q = posOf(alt) * w; l.globalAlpha = on ? 1 : .2; l.setLineDash([3, 3]); l.lineWidth = Math.max(1.5, bh * .6);
      l.strokeStyle = (q < p) !== !!end ? rgb(mix(RGB[b.p.col], [255, 255, 255], .35)) : '#0f3b40'; l.beginPath(); l.moveTo(p, y + bh / 2); l.lineTo(q, y + bh / 2); l.stroke(); l.setLineDash([]);
    }
    if (s) { l.globalAlpha = 1; l.strokeStyle = '#fff'; l.lineWidth = 2; l.strokeRect(b.x0 * w - 1, y - 1, Math.max((b.x1 - b.x0) * w, 2) + 2, bh + 2); }
  }
  l.globalAlpha = 1;
  for (const e of marked()) { const x = clamp(posOf(e.y) * w, 5, w - 5), on = sel && sel.e === e, r = on ? 5.5 : e.m ? 2.6 : 4; l.fillStyle = on ? '#fff' : '#ffc857'; l.beginPath(); l.moveTo(x, 6 - r); l.lineTo(x + r, 6); l.lineTo(x, 6 + r); l.lineTo(x - r, 6); l.fill(); }
}
// lesser events have small marks, and none on a narrow screen unless chosen
const here = e => !mine() || (e.at && inRing(mine(), ...proj(...e.at)));
const marked = () => extra.events.filter(e => here(e) && (!e.m || wide.matches || (sel && sel.e === e))).sort((x, y) => (y.m - x.m) + 9 * ((sel && sel.e === x) - (sel && sel.e === y)));
const strip = () => extra.events.length ? 14 : 0;

// ---------- side panel ----------
const areaNow = p => p.area[Math.round((year - p.a) / Math.max(p.b - p.a, 1) * (p.area.length - 1))] || 0;
const big = v => v >= 1000 ? (v / 1000).toFixed(1).replace('.0', '') + ' million km²' : v >= 10 ? Math.round(v / 10) * 10 + ',000 km²' : 'a city or small islands';
const site = u => { const s = u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]; return s.includes('wikipedia') ? 'Wikipedia: ' + decodeURIComponent(u.split('/').pop().split('#')[0]).replace(/_/g, ' ') : s.includes('escholarship') ? 'Taagepera (University of California)' : s.includes('joshuagoldstein') ? "Levy's great-power table" : s.includes('metmuseum') ? 'Metropolitan Museum of Art' : s.includes('worldhistory.org') ? 'World History Encyclopedia' : s.includes('iranica') ? 'Encyclopaedia Iranica' : s; };
let listKey = '', listAt = 0;
function panel(force) {
  const now = performance.now(); if (!powers.length || (!force && playing && now - listAt < 300)) return; listAt = now;
  const on = powers.filter(p => p.a <= year && year <= p.b), show = on.filter(p => passes(p)).sort((a, b) => areaNow(b) - areaNow(a) || a.a - b.a);
  $('count').textContent = `${show.length} great power${show.length === 1 ? '' : 's'} in ${say(year)}${mine() ? ' in ' + mine().name : ''}`;
  const max = Math.max(1, ...show.map(areaNow));
  const key = show.map(p => p.n + (peakNow(p) ? '*' : '') + Math.round(areaNow(p) / max * 50)).join() + (sel && sel.p ? sel.p.n : '');
  if (key !== listKey) {
    listKey = key;
    const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.n : null;
    $('list').replaceChildren(...show.map(p => { const b = el('button', { className: sel && sel.p === p ? 'on' : '' }, el('span', { textContent: p.name.replace(/ \(.*/, '') + (p.small ? ' ◆' : '') }), el('small', { textContent: peakNow(p) ? 'at its peak' : p.dis.length ? 'dates disputed' : '' }), el('i')); b.dataset.n = p.n; b.onclick = () => choose({ p }, true); const i = b.lastChild; i.style.background = PIG[p.col]; i.style.width = `calc(${Math.sqrt(areaNow(p) / max)} * (100% - 16px))`; return el('li', {}, b); }));
    if (f) { const b = $('list').querySelector(`[data-n="${f}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  const ev = powers.filter(p => passes(p, true)).flatMap(p => [[p.a, p, 1], [p.b + 1, p, 0]]).filter(e => e[0] <= year && posOf(e[0]) > pos - .02 && e[0] <= T1).sort((a, b) => b[0] - a[0]).slice(0, 2);
  const tp = extra.events.filter(e => here(e) && e.y <= year && (posOf(e.y) > pos - .012 || (e.z && year <= e.z))).pop();
  $('news').textContent = tp ? `${when(tp)}: ${tp.t}` : ev.map(([y, p, up]) => `${up ? 'Rising' : 'Fading'}: ${short(p)}, ${say(up ? y : p.b)}`).join(' · ');
  sync(); const mk = $('card').querySelector('.now'); if (mk && sel && sel.p) placeNow(mk, sel.p);
}
function placeNow(m, p) { const f = (year - p.a) / Math.max(p.b - p.a, 1); m.setAttribute('x1', f * 100); m.setAttribute('x2', f * 100); m.style.display = f >= 0 && f <= 1 ? '' : 'none'; }
function spark(p) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), top = Math.max(...p.area, 1), n = p.area.length - 1 || 1;
  s.setAttribute('viewBox', '0 0 100 40'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Land held over time, largest about ${big(p.max[1])} in ${say(p.max[0])}`);
  const add = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); s.append(e); return e; };
  for (const [a, b] of p.peak) add('rect', { x: (a - p.a) / Math.max(p.b - p.a, 1) * 100, y: 0, width: Math.max((b - a) / Math.max(p.b - p.a, 1) * 100, 1), height: 40, fill: PIG[p.col], opacity: .2 });
  add('path', { d: 'M0 40' + p.area.map((v, i) => `L${i / n * 100} ${40 - v / top * 37}`).join('') + 'L100 40Z', fill: PIG[p.col] });
  placeNow(add('line', { class: 'now', y1: -2, y2: 40, stroke: 'var(--ink)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }), p); return s;
}
const when = e => e.z ? span(e.y, e.z) : say(e.y);
// a button that leads to another power, in a year when it stood
function kin(n, name, note, y) {
  const q = byN[n], i = q ? -1 : names.findIndex(v => v[0] === name), small = note ? el('small', { textContent: note }) : null; if (!q && i < 0) return el('p', { className: 'plain' }, el('b', { textContent: name }), small);
  const b = el('button', {}, el('i'), el('span', {}, el('b', { textContent: q ? q.name.replace(/ \(.*/, '') : name }), small)); b.firstChild.style.background = q ? PIG[q.col] : 'var(--soft)';
  b.onclick = () => { stop(); started = true; if (q) { setYear(clamp(y, q.a, q.b)); choose({ p: q }); focusOn(q); } else { setYear(y); openState(i, y); } if (!wide.matches) $('stage').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); }; return b;
}
// what a link says: seen from the earlier power, then from the later one
const TIE = { 'conquered by': ['conquered it', 'was conquered by it'], 'succeeded by': ['succeeded it', 'came before it'], 'broke from': ['broke away', 'it broke away'], 'split into': ['split off from it', 'it split off'], 'took over from': ['took its place', 'gave way to it'], 'merged into': ['absorbed it', 'became part of it'], 'defeated by': ['defeated it', 'was defeated by it'] };
function story(p) {
  const end = extra.ends[p.n], out = [], lost = r => r[3] === 'defeated by';
  if (end) { const s = el('p', {}, el('b', { textContent: p.b >= T1 ? 'Today: ' : 'How it ended: ' }), end.t + ' '); end.src.slice(0, 1).forEach(u => s.append(el('a', { className: 'cite', href: u, textContent: 'Source', title: site(u), target: '_blank', rel: 'noopener' }))); out.push(s); }
  const list = (h, me, f) => { const L = extra.links.filter(r => r[me] === p.n && f(r)); if (L.length) out.push(el('h4', { textContent: h }), el('div', { className: 'kin' }, ...L.map(r => kin(r[1 - me], r[7 - me], `${say(r[2])}: ${(TIE[r[3]] || [r[3], r[3]])[me]}. ${r[4]}`, r[2])))); };
  list('Before it', 1, r => !lost(r)); list('After it', 0, r => !lost(r)); list('Defeated', 1, lost); list('Defeated by', 0, lost); return out;
}
function openEvent(e) {
  started = true; setYear(e.y); choose({ e, at: e.at }); if (e.at) { const [x, y] = proj(...e.at); go(x, y, homeK * 2.4, true); } else home(true);
}
const isPeople = i => spans.some(s => s[0] === i && s[6] < 0);
const read = w => w && el('p', { className: 'read' }, el('a', { href: 'https://en.wikipedia.org/wiki/' + w[0], textContent: w[1] ? 'Closest page on Wikipedia' : 'Read about it on Wikipedia', target: '_blank', rel: 'noopener' }));
function choose(c, fromList) {
  if (tour && c !== sel) endTourQuietly();
  sel = c; const k = $('card'); dirty = true;
  if (!c) { k.hidden = true; k.replaceChildren(); panel(true); return; }
  const x = el('button', { className: 'x', textContent: '×', onclick: () => choose(null) }); x.setAttribute('aria-label', 'Close'); let kids;
  if (c.p) {
    const p = c.p; k.style.setProperty('--c', PIG[p.col]); const pk = p.peak.map(q => span(...q)).join(' and ');
    const jump = (t, y) => el('button', { textContent: t, title: say(y), onclick: () => { stop(); started = true; setYear(y); if (!wide.matches) $('stage').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); } });
    const link = u => el('a', { href: u, textContent: site(u), target: '_blank', rel: 'noopener' });
    const src = el('p', { className: 'src' }, 'Sources: '); [...p.src, ...p.src2].forEach((u, i) => { if (i) src.append(', '); src.append(link(u)); });
    kids = [el('h3', { textContent: p.name }), el('p', { className: 'd', textContent: `${span(p.a, p.b)}. ${p.region}${p.small ? '. Small but powerful ◆' : ''}` }), read(extra.web && extra.web[p.n]),
      el('p', {}, el('b', { textContent: 'Peak: ' }), pk), el('p', {}, el('b', { textContent: 'Why it counts: ' }), p.tests.map(t => TYPES[t] || t).join(', ')), el('p', { textContent: p.why }), ...story(p),
      p.note ? el('p', { className: 'warn', textContent: p.note }) : null, spark(p),
      el('p', { className: 'cap' }, el('span', { textContent: say(p.a) }), el('span', { textContent: `Largest: about ${big(p.max[1])}` }), el('span', { textContent: say(p.b) })),
      el('div', { className: 'go2' }, jump('Founding', p.a), jump('Peak, ' + say(p.max[2]), p.max[2]), jump('Last year', p.b)),
      el('p', { className: 'src', textContent: 'Borders: ' + ['documented.', 'approximate.', 'loose. This was a region of influence more than a state with fixed edges.', 'an estimate drawn by hand, because no published border data covers most of its span.'][p.est] + (p.bnote ? ' ' + p.bnote : '') }), src, el('p', { className: 'src', textContent: STATUS[p.status] || '' })];
  } else if (c.e) {
    const e = c.e, i = extra.events.indexOf(e), src = el('p', { className: 'src' }, 'Source: '); k.style.setProperty('--c', '#ffc857');
    e.src.forEach((u, j) => { if (j) src.append(', '); src.append(el('a', { href: u, textContent: site(u), target: '_blank', rel: 'noopener' })); });
    const nav = (t, v) => { const b = el('button', { textContent: t, onclick: () => openEvent(v) }); b.disabled = !v; if (v) b.title = v.t; return b; };
    kids = [el('h3', { textContent: e.t }), el('p', { className: 'd', textContent: 'Turning point, ' + when(e) }), el('p', { textContent: e.x }), e.p.length ? el('div', { className: 'kin' }, ...e.p.map(n => kin(n, '', '', year))) : null, e.src.length ? src : null, el('div', { className: 'go2 two' }, nav('Earlier', extra.events[i - 1]), nav('Later', extra.events[i + 1]))];
  } else {
    k.style.removeProperty('--c'); const [n, wiki, near] = names[c.name], R = spans.filter(s => s[0] === c.name), a = Math.min(...R.map(s => s[1])), b = Math.max(...R.map(s => s[2])), s = c.s, q = s && s[4] && byN[s[4]];
    const ppl = isPeople(c.name);
    kids = [el('h3', { textContent: n }), el('p', { className: 'd', textContent: ppl ? `A people or way of life, not a state. Shown ${span(a, b)}.` : `On this map ${span(a, b)}` })];
    if (ppl) kids.push(el('p', { textContent: `No state is mapped here in ${say(year)}.` }));
    else if (year < 1500) kids.push(el('p', { textContent: 'Approximate borders.' }));
    if (q && s[5] !== 2) kids.push(el('p', {}, `Under ${q.name.replace(/ \(.*/, '')} at this time.`)); else if (q) kids.push(el('p', {}, `Highlighted ${span(q.a, q.b)}, when it was a great power.`));
    if (q) kids.push(el('p', {}, el('button', { textContent: 'About ' + q.name.replace(/ \(.*/, ''), onclick: () => choose({ p: q }) })));
    if (wiki) kids.splice(2, 0, read([wiki, near]));
  }
  k.replaceChildren(x, ...kids.filter(Boolean)); k.hidden = false; panel(true);
  if (wide.matches) k.parentElement.scrollTop = 0; else k.scrollIntoView({ block: fromList ? 'center' : 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}

// ---------- playing ----------
function stop() { playing = false; $('play').textContent = 'Play'; dirty = true; panel(true); }
function play() { if (!started) { started = true; if (year === 117) setYear(T0); } if (year >= T1) setYear(T0); playing = true; $('play').textContent = 'Pause'; }
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (playing) { pos = Math.min(1, pos + dt / 210 * +$('speed').value); const y = yearOf(pos); if (y !== year) setYear(y, true); dirty = true; if (pos >= 1) stop(); }
  let busy = false; if (tour) tourTick(dt);
  for (const p of powers) { const t = target(p), v = level[p.n] || 0; if (v !== t) { if (!v && t && playing && !still.matches) born[p.n] = now; const n = still.matches || Math.abs(t - v) < .02 ? t : v + (t - v) * Math.min(1, dt * 7); level[p.n] = n; busy = true; if (!n) delete lab[p.n]; } }
  if (Object.keys(born).length) busy = true;
  if (fly) { fly.t = Math.min(1, fly.t + dt / (fly.d || .7)); const e = 1 - (1 - fly.t) ** 3, a = fly.from, b = fly.to, k = a.k * (b.k / a.k) ** e, c = (n, d) => { const u = (d / 2 - a[n]) / a.k, v = (d / 2 - b[n]) / b.k; return d / 2 - (u + (v - u) * e) * k; }; view = { k, x: c('x', W), y: c('y', H) }; if (fly.t >= 1) fly = null; busy = true; }
  if (dirty || busy) { dirty = busy; draw(); drawLanes(); }
  requestAnimationFrame(frame);
}

// ---------- input ----------
let pinch = 0, down = null;
const at = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
map.addEventListener('pointerdown', e => { if (lasso) { trace(e); return; } map.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); down = at(e); moved = pts.size > 1; pinch = 0; $('tip').hidden = true; });
map.addEventListener('pointermove', e => {
  if (lasso) { trace(e); return; } const q = at(e), was = pts.get(e.pointerId);
  if (!was) { hover(q, e); return; }
  pts.set(e.pointerId, q); if (Math.hypot(q[0] - down[0], q[1] - down[1]) > 6) { moved = true; map.classList.add('drag'); }
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; view.x += (q[0] - was[0]) / 2; view.y += (q[1] - was[1]) / 2; }
  else if (moved) { view.x += q[0] - was[0]; view.y += q[1] - was[1]; }
  fly = null; bound(); dirty = true;
});
const up = e => { if (lasso) { trace(e); return; } pts.delete(e.pointerId); pinch = 0; map.classList.remove('drag'); dirty = true; if (e.type === 'pointerup' && !moved && !pts.size) { const q = at(e), c = pick(...q); if (c && !c.p) { const u = (q[0] - view.x) / view.k, w = (q[1] - view.y) / view.k; c.at = null; c.xy = [u, w]; } choose(c); } };
map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up); map.addEventListener('pointerleave', () => { $('tip').hidden = true; });
let hov = 0;
function hover(q, e) { if (e.pointerType === 'touch' || performance.now() - hov < 50 || !spans) return; hov = performance.now(); const c = pick(...q), t = $('tip'); if (!c) { t.hidden = true; return; } t.textContent = c.p ? c.p.name : names[c.name][0]; t.hidden = false; t.style.left = clamp(q[0] + 14, 0, W - Math.min(260, t.offsetWidth + 6)) + 'px'; t.style.top = clamp(q[1] + 16, 0, H - 40) + 'px'; }
map.addEventListener('wheel', e => { if (!wide.matches && !e.ctrlKey) return; e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...at(e)); }, { passive: false });
$('zin').onclick = () => zoomAt(1.6); $('zout').onclick = () => zoomAt(1 / 1.6); $('home').onclick = () => home(true);

let drag = false, press = 0;
const seek = e => { const r = lanes.getBoundingClientRect(); pos = clamp((e.clientX - r.left) / r.width, 0, 1); started = true; setYear(yearOf(pos), true); };
const barAt = e => { const r = lanes.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top - 1 - strip()) / ((r.height - 22 - strip()) / rowsN); return bars.find(b => b.r === Math.floor(y) && x >= b.x0 - .002 && x <= b.x1 + .002); };
const eventAt = e => { const r = lanes.getBoundingClientRect(); if (e.clientY - r.top > strip() + (coarse ? 6 : 1)) return null; const d = marked().map(v => [Math.abs(posOf(v.y) * r.width - (e.clientX - r.left)), v]).sort((a, b) => a[0] - b[0])[0]; return d && d[0] < 13 ? d[1] : null; };
lanes.addEventListener('pointerdown', e => { const v = eventAt(e); if (v) { stop(); openEvent(v); return; } drag = true; press = e.clientX; lanes.setPointerCapture(e.pointerId); stop(); seek(e); });
lanes.addEventListener('pointermove', e => { if (drag) seek(e); else { const v = eventAt(e), b = barAt(e); lanes.style.cursor = v ? 'pointer' : ''; lanes.title = v ? `${when(v)}: ${v.t}` : b ? `${b.p.name}, ${span(b.p.a, b.p.b)}` : ''; } });
lanes.addEventListener('pointerup', e => { if (!drag) return; if (drag && Math.abs(e.clientX - press) < 5) { const b = barAt(e); if (b && passes(b.p, true)) choose({ p: b.p }); } drag = false; panel(true); });
lanes.addEventListener('pointercancel', () => { drag = false; });
const nudge = d => { stop(); started = true; setYear(step(year, d)); };
lanes.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 100, PageDown: -100 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); nudge(e.shiftKey ? d * 10 : d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); stop(); setYear(e.key === 'Home' ? T0 : T1); } });
$('play').onclick = () => playing ? stop() : play();
$('first').onclick = () => { started = true; setYear(T0); };
$('back').onclick = () => nudge(-10); $('fwd').onclick = () => nudge(10);
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON|A/.test(e.target.tagName) || !spans) return; if (e.key === ' ') { e.preventDefault(); $('play').click(); } else if (e.key === 'Escape') { if (tour) endTour(); else choose(null); } });
const readYear = s => { const m = s.trim().match(/^(-?)\s*(\d{1,4})\s*(b)?/i); if (!m) return null; const y = +m[2] * (m[1] || m[3] ? -1 : 1); return y === 0 ? 1 : clamp(y, T0, T1); };
$('jump').addEventListener('change', e => { const y = readYear(e.target.value); if (y != null) { stop(); started = true; setYear(y); } e.target.value = say(year); });
$('jump').addEventListener('focus', e => e.target.select());
$('jumpf').addEventListener('submit', e => { e.preventDefault(); $('jump').blur(); });
for (const k of ['type', 'region']) $(k).addEventListener('change', e => { if (k === 'region') { pickRegion(e.target.value); return; } filt[k] = e.target.value; listKey = ''; dirty = true; panel(true); });
$('ppl').addEventListener('change', () => { dirty = true; });

// ---------- search ----------
let found = [], cur = -1; const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[ʻʼ’']/g, '');
function search() {
  const q = fold($('q').value.trim()), U = $('hits'); cur = -1; found = [];
  if (q.length > 1 && spans) {
    const rank = s => { const f = fold(s), i = f.indexOf(q); return i < 0 ? 9 : i === 0 ? 0 : f[i - 1] === ' ' || f[i - 1] === '(' ? 1 : 2; };
    found = powers.map(p => ({ p, t: p.name, d: span(p.a, p.b), r: Math.min(rank(p.name), rank(p.border || '') + .5) - .6 }));
    names.forEach(([n], i) => { const r = rank(n); if (r < 9) { const R = spans.filter(s => s[0] === i); found.push({ name: i, t: n, d: span(Math.min(...R.map(s => s[1])), Math.max(...R.map(s => s[2]))), r, a: R }); } });
    found = found.filter(f => f.r < 8).sort((a, b) => a.r - b.r || a.t.length - b.t.length).slice(0, 12);
  }
  U.replaceChildren(...found.map((f, i) => { const n = el('li', { id: 'h' + i, onclick: () => take(i) }, el('b', { textContent: f.t + (f.p && f.p.small ? ' ◆' : '') }), el('span', { textContent: f.d })); n.setAttribute('role', 'option'); return n; }));
  if (q.length > 1 && !found.length) U.replaceChildren(el('li', { textContent: 'Nothing by that name. Try a shorter spelling.' }));
  U.hidden = q.length < 2; $('q').setAttribute('aria-expanded', String(!U.hidden));
}
function take(i) {
  const f = found[i]; if (!f) return; stop(); started = true; $('hits').hidden = true; $('q').value = ''; $('q').blur();
  if (f.p) { if (!passes(f.p)) { filt.type = $('type').value = ''; setRegion(''); } setYear(f.p.max[2]); choose({ p: f.p }); focusOn(f.p); }
  else { const s = f.a.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0]; setYear(s[1]); const q = path(s[3]); choose({ name: f.name, s }); go((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, clamp(Math.min(W / (q.x1 - q.x0), H / (q.y1 - q.y0)) * .45, homeK, homeK * 8), true); }
}
$('q').addEventListener('input', search); $('q').addEventListener('focus', search);
$('q').addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, found.length - 1); [...$('hits').children].forEach((n, i) => { n.setAttribute('aria-selected', i === cur); if (i === cur) { n.scrollIntoView({ block: 'nearest' }); $('q').setAttribute('aria-activedescendant', n.id); } }); } else if (e.key === 'Enter') take(Math.max(cur, 0)); else if (e.key === 'Escape') { $('hits').hidden = true; $('q').blur(); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.find')) $('hits').hidden = true; });

// ---------- links to a moment: #1300/mali, #323-bc, #1500/state/hungary ----------
const SITE = 'https://jdhaggan7-source.github.io/empires/';
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const regionTail = () => !filt.region ? '' : mine() ? `/in/${encodeURIComponent(mine().name)}/${mine().code}` : '/in/' + slug(filt.region);
const hashOf = () => tour ? tourHash() : '#' + (year < 0 ? -year + '-bc' : year) + (sel ? '/' + (sel.e ? 'event/' + slug(sel.e.t) : sel.p ? slug(sel.p.name) : 'state/' + slug(names[sel.name][0])) : '') + regionTail();
let hashT = 0, linked = false;
function sync() { if (!linked || playing || (tour && location.hash === hashOf()) || !(started || sel)) return; clearTimeout(hashT); hashT = setTimeout(() => { if (!playing && hashOf() !== location.hash) try { history.replaceState(null, '', hashOf()); } catch (e) { } }, 350); }
function focusOn(p, fast) { const t = trackAt(p), [x, y] = proj(t[1], t[2]); go(x, y, clamp(H * .2 / Math.max(t[3] * Math.PI / 180, .02), homeK, homeK * 5), !fast); }
// a state without a highlight, in the year asked or the nearest one when it is drawn
function openState(i, y, fast) {
  const R = i < 0 ? [] : spans.filter(s => s[0] === i && s[6] >= 0), off = s => Math.max(s[1] - y, y - s[2], 0), s = R.sort((a, b) => off(a) - off(b) || b[1] - a[1])[0]; if (!s) return;
  if (off(s)) setYear(clamp(y, s[1], s[2])); choose({ name: i, s }); const q = path(s[3]); go((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, clamp(Math.min(W / (q.x1 - q.x0), H / (q.y1 - q.y0)) * .45, homeK, homeK * 8), !fast);
}
function openLink(h) {
  const cut = h.split('/in/'); h = cut[0]; let bits; try { bits = decodeURIComponent(h.replace(/^#/, '')).toLowerCase().split('/'); } catch (e) { return false; }
  if (bits[0] === 'tour') { const t = extra.tours.find(t => t.id === bits[1]); if (t) startTour(t, bits[2] === 'detailed'); return !!t; }
  const m = /^(\d{1,4})(-?bce?)?$/.exec(bits[0]); if (!m || !+m[1]) return false;
  stop(); started = true; setYear(clamp(m[2] ? -m[1] : +m[1], T0, T1)); if (sel) choose(null);
  if (cut[1]) { // a region: a ready-made one by name, or someone's own with its outline
    const [n, c] = cut[1].split('/'); let name = '', r; try { name = decodeURIComponent(n); } catch (e) { }
    if (c) { r = regions.find(r => r.code === c && r.name === name) || makeRegion(name, c); if (r) { if (!regions.includes(r)) { regions.push(r); keep(); } setRegion('m:' + regions.indexOf(r)); fitRegion(r, !linked); } }
    else { const v = [...$('region').options].find(q => q.value && slug(q.value) === n); if (v) setRegion(v.value); }
  } else if (filt.region) setRegion('');
  if (bits[1] === 'state') openState(names.findIndex(n => slug(n[0]) === bits[2]), year, !linked);
  else if (bits[1] === 'event') { const e = extra.events.find(e => slug(e.t) === bits[2]); if (e) openEvent(e); }
  else if (bits[1]) { const p = powers.find(p => slug(p.name) === bits[1]) || powers.find(p => slug(p.name).startsWith(bits[1])); if (p) { choose({ p }); focusOn(p, !linked); } }
  if (!wide.matches) scrollTo(0, 0);
  return true;
}
addEventListener('hashchange', () => { if (spans && location.hash !== hashOf()) openLink(location.hash); });
$('share').onclick = async () => {
  stop(); const here = /^http/.test(location.protocol) && !/claude|anthropic/.test(location.host) && window.top === window, u = (here ? location.origin + location.pathname : SITE) + hashOf(), b = $('share'), done = t => { b.textContent = t; clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = 'Copy link'; }, 2200); };
  try { await navigator.clipboard.writeText(u); done('Link copied'); $('linkbox').hidden = true; }
  catch (e) { const i = $('linkbox'); i.hidden = false; i.value = u; i.focus(); i.select(); done(document.execCommand && document.execCommand('copy') ? 'Link copied' : 'Copy it here'); }
};

// ---------- guided tours ----------
let tour = null; // { t: the tour, deep: detailed level, i: stop, from, to, k: 0..1 on the way there, left: seconds to read, on: moving by itself }
const stops = () => tour.deep ? tour.t.d : tour.t.s, tourHash = () => '#tour/' + tour.t.id + (tour.deep ? '/detailed' : '');
function startTour(t, deep) {
  stop(); hush(); started = true; if (sel) choose(null); filt.type = $('type').value = ''; setRegion(''); tour = { t, deep: !!(deep && t.d), i: 0, on: !still.matches };
  if (linked) try { history.replaceState(null, '', tourHash()); } catch (e) { }
  $('stage').classList.add('touring'); $('tour').hidden = false; listStops(false); stopAt(0); if (!wide.matches) scrollTo({ top: 0 });
}
function stopAt(i) {
  const S = stops(), s = S[i], last = i === S.length - 1, next = extra.tours[extra.tours.indexOf(tour.t) + 1]; if (!s) return;
  tour.i = i; tour.from = pos; tour.to = posOf(s.y); tour.k = still.matches ? 1 : 0; tour.left = 2.5 + (s.h.length + s.x.length) * .055;
  $('tn').textContent = `${tour.t.t}, ${i + 1} of ${S.length}`; $('th').textContent = s.h; $('tx').textContent = s.x + ' '; $('ttext').scrollTop = 0;
  s.src.slice(0, 1).forEach(u => $('tx').append(el('a', { className: 'cite', href: u, textContent: 'Source', title: site(u), target: '_blank', rel: 'noopener' })));
  $('tback').disabled = !i; $('tnext').textContent = last ? 'Finish' : 'Next'; $('tplay').textContent = tour.on ? 'Pause' : 'Play';
  $('tdeep').hidden = !tour.t.d; $('tdeep').textContent = tour.deep ? 'Quick version' : 'Go deeper';
  $('tmore').hidden = !(last && next); if (last && next) { $('tmore').textContent = 'Next tour: ' + next.t; $('tmore').onclick = () => startTour(next, tour.deep); }
  if (!$('tlist').hidden) listStops(true);
  sel = s.p && byN[s.p] ? { p: byN[s.p] } : null; $('card').hidden = true; barsKey = '';
  aim(); if (still.matches) setYear(s.y);
  if (voice.on) speak();
}
function aim() { const s = stops()[tour.i], [x, y] = proj(...s.at), k = clamp(homeK * s.z * (wide.matches ? 1 : .68), homeK, homeK * 12); go(x, y + $('tour').offsetHeight * .5 / k, k, true); if (fly) fly.d = 1.8; }
function tourTick(dt) {
  if (tour.k < 1) { tour.k = Math.min(1, tour.k + dt / 2.2); const e = tour.k * tour.k * (3 - 2 * tour.k); pos = tour.from + (tour.to - tour.from) * e; const y = tour.k >= 1 ? stops()[tour.i].y : yearOf(pos); if (y !== year) setYear(y, true); if (tour.k >= 1) { pos = tour.to; panel(true); } dirty = true; }
  else if (tour.on && !voice.busy && $('tlist').hidden && (tour.left -= dt) <= 0) { if (tour.i < stops().length - 1) stopAt(tour.i + 1); else { tour.on = false; $('tplay').textContent = 'Play'; } }
}
function endTourQuietly() { hush(); tour = null; $('tour').hidden = true; $('stage').classList.remove('touring'); }
function endTour() { if (!tour) return; const s = stops()[tour.i]; if (tour.k < 1) setYear(s.y); endTourQuietly(); if (sel) { const c = sel; choose(c); } dirty = true; panel(true); }
function hold() { if (tour && tour.on) { tour.on = false; $('tplay').textContent = 'Play'; } }
// the list of stops takes the place of the text
function listStops(on) {
  $('tlist').hidden = !on; $('ttext').hidden = on; $('tstops').setAttribute('aria-expanded', on); $('tstops').textContent = on ? 'Hide stops' : 'All stops'; if (!on) return $('tlist').replaceChildren();
  $('tlist').replaceChildren(...stops().map((s, i) => { const b = el('button', { onclick: () => { hold(); listStops(false); stopAt(i); $('tstops').focus(); } }, el('span', { textContent: say(s.y) }), el('b', { textContent: s.h })); if (i === tour.i) b.setAttribute('aria-current', 'step'); return el('li', {}, b); }));
  const c = $('tlist').querySelector('[aria-current]'); if (c) $('tlist').scrollTop = c.offsetTop - 60;
}
// read aloud by the browser, one sentence at a time because some browsers cut long ones short
const talk = window.speechSynthesis && window.SpeechSynthesisUtterance ? speechSynthesis : null, voice = { on: false, busy: false, id: 0 };
function hush() { voice.id++; voice.busy = false; clearTimeout(voice.t); if (talk) talk.cancel(); }
function speak() {
  hush(); if (!talk || !tour) return; const id = voice.id, s = stops()[tour.i], V = talk.getVoices().filter(v => /^en/i.test(v.lang)), v = V.find(v => v.default) || V.find(v => /en.US/i.test(v.lang)) || V[0];
  const parts = (s.h + '. ' + s.x).replace(/\b(?!War|Part)([A-Z]\p{L}+) (I{1,3}|IV|VI{0,3}|IX|X)\b/gu, (m, n, r) => n + ' the ' + { I: 'First', II: 'Second', III: 'Third', IV: 'Fourth', V: 'Fifth', VI: 'Sixth', VII: 'Seventh', VIII: 'Eighth', IX: 'Ninth', X: 'Tenth' }[r]).replace(/\bBC\b/g, 'B.C.').replace(/\bAD\b/g, 'A.D.').replace(/(\d),(\d{3})/g, '$1$2').split(/(?<=[a-z0-9)”"'’][.?!])\s+(?=[A-Z“"0-9])/);
  const done = () => { if (id === voice.id) { voice.busy = false; clearTimeout(voice.t); if (tour) tour.left = 1.2; } };
  const watch = ms => { clearTimeout(voice.t); voice.t = setTimeout(() => { if (id !== voice.id) return; if (!voice.heard) { voice.on = false; hush(); voiceLabel('No voice here'); } else done(); }, ms); };
  voice.busy = true; voice.heard = false; watch(6000);
  voice.keep = parts.map((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = v ? v.lang : 'en-US'; if (v) u.voice = v; u.onstart = () => { if (id === voice.id) { voice.heard = true; watch(6000 + t.length * 150); } }; if (i === parts.length - 1) u.onend = done; talk.speak(u); return u; });
}
function voiceLabel(t) { $('tvoice').textContent = t || (voice.on ? 'Stop reading' : 'Read aloud'); $('tvoice').setAttribute('aria-pressed', voice.on); $('ttext').setAttribute('aria-live', voice.on ? 'off' : 'polite'); }
$('tvoice').hidden = !talk; if (talk) talk.getVoices();
$('tvoice').onclick = () => { voice.on = !voice.on; voiceLabel(); if (voice.on) speak(); else hush(); };
addEventListener('pagehide', hush);
$('tstops').onclick = () => listStops($('tlist').hidden);
// the other level, at the same point in the story
$('tdeep').onclick = () => {
  const d = tour.t.d, i = tour.i; let to; if (tour.deep) to = d[i].q; else { to = d.findIndex(s => s.q === i && s.y === tour.t.s[i].y); if (to < 0) to = d.findIndex(s => s.q === i); if (to < 0) to = Math.max(0, d.findLastIndex(s => s.q <= i)); }
  tour.deep = !tour.deep; stopAt(to); if (linked) try { history.replaceState(null, '', tourHash()); } catch (e) { }
};
$('tback').onclick = () => { hold(); stopAt(tour.i - 1); };
$('tnext').onclick = () => { if (tour.i === stops().length - 1) endTour(); else stopAt(tour.i + 1); };
$('tplay').onclick = () => { if (tour.on) { hold(); hush(); return; } tour.on = true; $('tplay').textContent = 'Pause'; if (tour.i === stops().length - 1 && tour.left <= 0) stopAt(0); else if (voice.on) speak(); };
$('tend').onclick = endTour;
map.addEventListener('pointerdown', hold); map.addEventListener('wheel', hold, { passive: true }); $('zoom').addEventListener('click', hold);
$('time').addEventListener('pointerdown', e => { if (!e.target.closest('#share')) endTour(); }, true); $('time').addEventListener('keydown', e => { if (!e.target.closest('#share') && e.key !== 'Tab') endTour(); }, true); $('q').addEventListener('focus', endTour);
function offer() {
  $('tours').hidden = !extra.tours.length && !extra.events.length;
  $('tours').replaceChildren(...(extra.tours.length ? [el('h2', { textContent: 'Guided tours' })] : []), ...extra.tours.map(t => el('button', { onclick: () => startTour(t) }, el('b', { textContent: t.t }), el('small', { textContent: t.b + (t.d ? ` ${t.s.length} stops, or ${t.d.length} in detail.` : '') }))), ...(extra.events.length ? [el('button', { className: 'tp', onclick: () => { const e = extra.events.find(e => e.y >= (started ? year : T0)) || extra.events[0]; stop(); endTour(); openEvent(e); } }, el('b', { textContent: 'Turning points' }), el('small', { textContent: `${extra.events.length} events that changed the map` }))] : []));
}

// ---------- your own regions ----------
// a region is a ring of [longitude, latitude] corners with a name; it is kept in this browser and travels in links
const regions = []; let lasso = null, gone = null, everT = 0;
const mine = () => filt.region[1] === ':' ? regions[+filt.region.slice(2)] : null;
function unproj(u, w) { let a = -89.9, b = 89.9; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (proj(0, m)[1] > w) a = m; else b = m; } return [clamp(u / proj(1, a)[0], -180, 180), clamp(a, -89, 89)]; }
const b36 = v => Math.round(v * 100).toString(36).padStart(3, '0');
const codeOf = R => R.map(([x, y]) => b36(x + 180) + b36(y + 90)).join('');
const ringOf = c => /^([0-9a-z]{6}){3,60}$/.test(c) ? c.match(/.{6}/g).map(s => [parseInt(s.slice(0, 3), 36) / 100 - 180, parseInt(s.slice(3), 36) / 100 - 90]).map(([x, y]) => [clamp(x, -180, 180), clamp(y, -89, 89)]) : null;
function makeRegion(name, code) {
  const ring = ringOf(code); if (!ring) return null;
  const R = ring.map(q => proj(...q)), path = new Path2D(); R.forEach((q, i) => i ? path.lineTo(...q) : path.moveTo(...q)); path.closePath();
  const xs = R.map(q => q[0]), ys = R.map(q => q[1]), r = { name: name.trim().slice(0, 40) || 'My region', code, path, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), hits: new Map(), ever: new Set(), done: 0, year: null, now: null };
  r.dots = [...R]; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const q = [r.x0 + (i + .5) / 14 * (r.x1 - r.x0), r.y0 + (j + .5) / 14 * (r.y1 - r.y0)]; if (inRing(r, ...q)) r.dots.push(q); }
  return r;
}
const inRing = (r, u, w) => u >= r.x0 && u <= r.x1 && w >= r.y0 && w <= r.y1 && hitc.isPointInPath(r.path, u, w);
function touches(r, id) { // does this shape reach into the region?
  let h = r.hits.get(id); if (h !== undefined) return h;
  const q = quick(id); h = q.x0 <= r.x1 && q.x1 >= r.x0 && q.y0 <= r.y1 && q.y1 >= r.y0;
  if (h) h = (q.x0 >= r.x0 && q.x1 <= r.x1 && q.y0 >= r.y0 && q.y1 <= r.y1 && inRing(r, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)) || r.dots.some(([u, w]) => u >= q.x0 && u <= q.x1 && w >= q.y0 && w <= q.y1 && hitc.isPointInPath(q.p, u, w, 'evenodd'));
  r.hits.set(id, h); return h;
}
function inside(p, ever) {
  const r = mine(); if (ever) return r.ever.has(p.n);
  if (r.year !== year) { r.year = year; r.now = new Set(); for (const s of active) if (s[4] && s[5] === 0 && !r.now.has(s[4]) && touches(r, s[3])) r.now.add(s[4]); for (const q of powers) if (q.a <= year && year <= q.b && !r.now.has(q.n)) { const t = trackAt(q); if (inRing(r, ...proj(t[1], t[2]))) r.now.add(q.n); } }
  return r.now.has(p.n);
}
// which powers ever held land there, for the timeline: worked out in small steps so that nothing freezes
function scan(r) {
  clearTimeout(everT); if (!r || r.done >= spans.length || r !== mine()) return; const t0 = performance.now();
  if (!r.done) for (const p of powers) if (p.at.some(t => inRing(r, ...proj(t[1], t[2])))) r.ever.add(p.n);
  while (r.done < spans.length && performance.now() - t0 < 10) { const s = spans[r.done++], p = byN[s[4]]; if (p && s[5] === 0 && !r.ever.has(p.n) && s[1] <= p.b && s[2] >= p.a && touches(r, s[3])) r.ever.add(p.n); }
  dirty = true; if (r.done < spans.length) everT = setTimeout(() => scan(r), 12);
}
function shadeRegion() {
  const r = lasso ? null : mine(), k = view.k; if (r) { const out = new Path2D(); out.rect(-4, -3, 8, 6); out.addPath(r.path); g.fillStyle = 'rgba(16,44,48,.34)'; g.fill(out, 'evenodd'); g.strokeStyle = '#fff'; g.lineWidth = 4 / k; g.stroke(r.path); g.strokeStyle = rgb(css.red); g.lineWidth = 2 / k; g.stroke(r.path); }
  if (lasso && lasso.pts.length > 1) { g.beginPath(); lasso.pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (!lasso.on) g.closePath(); g.fillStyle = 'rgba(216,55,31,.2)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5 / k; g.stroke(); g.strokeStyle = rgb(css.red); g.lineWidth = 2.6 / k; g.stroke(); }
}
function trace(e) {
  const [x, y] = at(e), q = [(x - view.x) / view.k, (y - view.y) / view.k];
  if (e.type === 'pointerdown') { map.setPointerCapture(e.pointerId); $('tip').hidden = true; if (lasso.on) return; lasso.old = lasso.pts; lasso.pts = [q]; lasso.on = e.pointerId; }
  else if (lasso.on !== e.pointerId) return;
  else if (e.type === 'pointermove') { const p = lasso.pts[lasso.pts.length - 1]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) * view.k > 3) lasso.pts.push(q); }
  else { lasso.on = null; const xs = lasso.pts.map(q => q[0] * view.k), ys = lasso.pts.map(q => q[1] * view.k); if (lasso.pts.length < 6 || Math.max(...xs) - Math.min(...xs) < 12 || Math.max(...ys) - Math.min(...ys) < 12) lasso.pts = lasso.old; ready(); }
  dirty = true;
}
function ready() { const ok = lasso.pts.length > 2; $('dsave').disabled = !ok; $('dh').textContent = ok ? 'Name your region' : 'Draw around an area'; $('dt').textContent = ok ? 'Draw again on the map if you want a different shape.' : 'Drag on the map to circle the area you want. You can zoom with the buttons first.'; }
function startDraw(edit) {
  stop(); endTour(); if (sel) choose(null); lasso = { pts: [], on: null, edit: edit || null }; if (edit) { lasso.pts = ringOf(edit.code).map(q => proj(...q)); fitRegion(edit); }
  $('draw').hidden = false; $('stage').classList.add('drawing'); $('dname').value = edit ? edit.name : ''; $('region').value = filt.region; ready(); dirty = true; if (!wide.matches) scrollTo({ top: 0 });
}
function endDraw() { lasso = null; $('draw').hidden = true; $('stage').classList.remove('drawing'); $('region').value = filt.region; dirty = true; }
function saveDraw() {
  let P = lasso.pts, len = [0]; if (P.length < 3) return; const edit = lasso.edit, same = edit && P.length === ringOf(edit.code).length && !lasso.old; let code = same ? edit.code : '';
  if (!same) { // keep up to 36 evenly spaced corners
    const C = [...P, P[0]]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); const n = Math.min(36, Math.max(P.length, 12)), R = [];
    for (let j = 0, i = 1; j < n; j++) { const d = len[len.length - 1] * j / n; while (len[i] < d) i++; const f = (d - len[i - 1]) / (len[i] - len[i - 1] || 1); R.push(unproj(C[i - 1][0] + (C[i][0] - C[i - 1][0]) * f, C[i - 1][1] + (C[i][1] - C[i - 1][1]) * f)); }
    code = codeOf(R);
  }
  const names = regions.filter(r => r !== edit).map(r => r.name); let name = $('dname').value.trim() || 'My region'; if (names.includes(name)) { let i = 2; while (names.includes(name + ' ' + i)) i++; name += ' ' + i; }
  const r = makeRegion(name, code); if (!r) return; if (edit) regions[regions.indexOf(edit)] = r; else regions.push(r); keep(); endDraw(); pickRegion('m:' + regions.indexOf(r));
}
const keep = () => { try { localStorage.setItem('empires-regions', JSON.stringify(regions.map(r => [r.name, r.code]))); } catch (e) { } };
function setRegion(v) { filt.region = v; if (mine()) scan(mine()); regionMenu(); listKey = ''; dirty = true; }
function regionMenu() {
  const g = $('mine'); g.replaceChildren(...regions.map((r, i) => el('option', { value: 'm:' + i, textContent: r.name }))); g.hidden = !regions.length; $('region').value = filt.region;
  const r = mine(), b = (t, f) => el('button', { textContent: t, onclick: f });
  $('regs').replaceChildren(b('Draw your own region', () => startDraw()), ...(r ? [b('Change', () => startDraw(r)), b('Delete', () => { gone = r; regions.splice(regions.indexOf(r), 1); keep(); setRegion(''); panel(true); })] : gone ? [b(`Bring back ${gone.name}`, () => { regions.push(gone); gone = null; keep(); pickRegion('m:' + (regions.length - 1)); })] : []));
}
function fitRegion(r, fast) { const w = r.x1 - r.x0, h = r.y1 - r.y0; go((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, clamp(Math.min(W / w, H / h) * .82, homeK, homeK * 20), !fast); }
function pickRegion(v) { endTour(); started = true; gone = null; setRegion(v); if (mine()) fitRegion(mine()); panel(true); }
addEventListener('keydown', e => { if (lasso && e.key === 'Escape') { e.stopImmediatePropagation(); endDraw(); } }, true);
$('dsave').onclick = saveDraw; $('dcancel').onclick = endDraw; $('dform').addEventListener('submit', e => { e.preventDefault(); saveDraw(); });
$('dview').onclick = () => { const P = [], n = 5; const c = [[0, 0], [W, 0], [W, H], [0, H]]; c.forEach((a, i) => { const b = c[(i + 1) % 4]; for (let j = 0; j < n; j++) { const q = unproj((a[0] + (b[0] - a[0]) * j / n - view.x) / view.k, (a[1] + (b[1] - a[1]) * j / n - view.y) / view.k); P.push(proj(...q)); } }); lasso.old = lasso.pts; lasso.pts = P; ready(); dirty = true; };
try { for (const [n, c] of JSON.parse(localStorage.getItem('empires-regions') || '[]')) { const r = typeof n === 'string' && makeRegion(n, String(c)); if (r) regions.push(r); } } catch (e) { }

// ---------- load ----------
// the public page asks for files by version, so that an update never mixes old and new ones
const V = document.currentScript && document.currentScript.src.includes('?') ? '?' + document.currentScript.src.split('?')[1] : '';
async function get(f, on) {
  const r = await fetch(f + V); if (!r.ok) throw Error(f); if (!on || !r.body) return r.json();
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(n); }
  return JSON.parse(await new Blob(parts).text());
}
async function boot(saved) {
  try {
    const more = get('extras.json').catch(() => null), [a, b, c, d, e] = await Promise.all([get('powers.json'), get('names.json'), get('spans.json'), get('land.json'), get('shapes.json', n => { $('bar').value = Math.min(99, n / 72300); })]);
    powers = a; names = b; spans = c; landRings = d; shapes = e; extra = await more || extra;
  } catch (err) { $('load').replaceChildren(el('p', { textContent: 'The border data did not load. Check your connection and reload the page.' })); return; }
  for (const p of powers) byN[p.n] = p;
  land = decode(landRings[0]).p; lakes = decode(landRings[1]).p; grid = new Path2D();
  for (let x = -180; x <= 180; x += 30) for (let y = -90; y <= 90; y += 5) grid[y === -90 ? 'moveTo' : 'lineTo'](...proj(x, y));
  for (let y = -60; y <= 60; y += 30) { grid.moveTo(...proj(-180, y)); grid.lineTo(...proj(180, y)); }
  const regs = [...new Set(powers.map(p => AREA(p.region)))].sort(); $('mine').before(...regs.map(r => el('option', { value: r, textContent: r })));
  $('type').append(...Object.entries(TYPES).map(([v, t]) => el('option', { value: v, textContent: t })));
  regionMenu(); layout(); offer(); colours(); size(); if (saved && saved.y) { started = true; $('play').textContent = 'Play'; setYear(saved.y); if (saved.n && byN[saved.n]) choose({ p: byN[saved.n] }, true); } else setYear(117);
  for (const p of powers) level[p.n] = target(p);
  $('load').hidden = true; if (location.hash) openLink(location.hash); for (const p of powers) level[p.n] = target(p); linked = true; panel(true); const ro = new ResizeObserver(size); ro.observe($('stage')); ro.observe(lanes);
  new MutationObserver(colours).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colours);
  if (document.fonts) document.fonts.ready.then(() => { dirty = true; });
  if (document.fonts) document.fonts.load('italic 500 14px "Nunito Sans"').then(() => { dirty = true; }, () => { }); // only the canvas uses it, so nothing else asks for it
  requestAnimationFrame(frame);
  // for checks from the console
  window.atlas = { at: (lon, lat) => { const [u, w] = proj(lon, lat); return [u * view.k + view.x, w * view.k + view.y]; }, zoom: () => view.k, lit: n => target(byN[n]) > 0, where: n => trackAt(byN[n]), get extra() { return extra; }, get region() { const r = mine(); return r && { name: r.name, ever: [...r.ever], done: r.done >= spans.length, code: r.code }; }, get tour() { return tour && { id: tour.t.id, deep: tour.deep, i: tour.i, on: tour.on, k: tour.k }; }, openEvent, startTour, eventX: posOf, held: n => active.filter(s => s[4] === n && s[5] === 0).length, setYear, choose, go, proj, level, powers, get year() { return year; }, topAt: (lon, lat) => { const [u, w] = proj(lon, lat), s = under(u * view.k + view.x, w * view.k + view.y); return s && [names[s[0]][0], s[4], s[5]]; } };
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ y: started ? year : 0, n: sel && sel.p ? sel.p.n : 0 }));
if (hot && hot.ready) hot.ready(d => boot(d)); else boot(hot && hot.data);
}
