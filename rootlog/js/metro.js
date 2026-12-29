// 노선도: 다닌 곳의 실제 위치를 지하철 노선처럼 가로·세로·45도 선으로 단순하게 바꾼다.
// 사진이 없어도 루트마다 모양과 색이 달라서, 이 그림 하나가 루트의 표지가 된다.
import { faceOf, spotUri } from './spots.js?v=1228i';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ─────────────── 색: bg 바탕 / line 노선 / ink 글자 / on 흰 바탕이나 지도 위에서 쓰는 진한 색
const C = (bg, line, ink = '#ffffff', on = bg, night = false) => ({ bg, line, ink, on, night }); // night: 아주 어두운 바탕(지도를 밝은 선으로 깐다)
export const PAINT = {
  azure: C('#0078c2', '#ffd93b'),
  red: C('#d92b14', '#ffd9cc'),
  green: C('#00704f', '#ffb3c7'),
  yellow: C('#ffc21a', '#7a2bd1', '#2c1052', '#7a2bd1'),
  magenta: C('#b80f70', '#7cf3e0'),
  black: C('#16171b', '#ff6a2b', '#ffffff', '#16171b', true),
  pink: C('#ffb7cf', '#c21807', '#5a0a1c', '#c21807'),
  violet: C('#4b2bd6', '#9ff0c0'),
  orange: C('#ff8a1f', '#0a5638', '#2b1200', '#0a5638'),
  sky: C('#8fd3ff', '#d42a17', '#06283f', '#0b5f97'),
  mint: C('#7be0b4', '#0a4fe0', '#04352a', '#0a4fe0'),
  taxi: C('#ffd21f', '#16171b', '#16171b', '#16171b'),
  blau: C('#1c3f94', '#ff9db5'),
  neon: C('#101233', '#ff4d8d', '#ffffff', '#101233', true),
};
const CITY = {
  napoli: 'azure', roma: 'orange', 'paris-museum': 'pink', barcelona: 'magenta', london: 'red', praha: 'violet',
  'seoul-hanok': 'green', busan: 'sky', jeju: 'orange', gyeongju: 'violet', jeonju: 'pink',
  tokyo: 'neon', osaka: 'yellow', kyoto: 'red', fukuoka: 'mint', sapporo: 'azure',
  bangkok: 'yellow', danang: 'mint', singapore: 'red', taipei: 'magenta', hongkong: 'neon', newyork: 'taxi', sanfrancisco: 'orange',
};
/** 나라별 화면의 색. 바탕은 아주 연하게, 진한 색은 노선에만.
 *  shape 노선 모양(190×104 칸의 역 자리), legs 구간 색(차례로 되풀이, half면 앞 절반·뒤 절반), dot 역 안쪽, ring 역 테두리, pic 끝 역에 넣는 그 나라 그림 */
const NATION = {
  kr: { bg: '#eef3fc', shape: [[14, 32], [62, 32], [104, 74], [164, 74]], legs: ['#cd2e3a', '#0047a0'], half: true, dot: '#ffffff', ring: '#16171b', pic: 'gung' }, // 태극 빨강·파랑, 괘의 검정
  jp: { bg: '#fdf0f0', shape: [[14, 82], [62, 34], [100, 34], [164, 70]], legs: ['#bc002d'], dot: '#bc002d', ring: '#ffffff', pic: 'torii' }, // 흰 바탕에 빨간 동그라미
  eu: { bg: '#edf1fd', shape: [[14, 30], [58, 30], [58, 78], [112, 78], [164, 42]], legs: ['#003399'], dot: '#ffcc00', ring: '#003399', pic: 'eiffel' }, // 유럽기의 파랑과 노란 별
  sea: { bg: '#fff6dc', shape: [[14, 82], [56, 82], [98, 40], [164, 40]], legs: ['#e3a008'], dot: '#c4262e', ring: '#ffffff', pic: 'thai' }, // 금빛 사원과 붉은 지붕
  twhk: { bg: '#fdeef5', shape: [[14, 38], [50, 74], [88, 36], [126, 74], [164, 40]], legs: ['#d81b72'], dot: '#ffffff', ring: '#d81b72', pic: 'lantern' }, // 대만 매화와 홍콩 자형화의 분홍
  us: { bg: '#f0f2f7', shape: [[14, 80], [48, 80], [48, 34], [102, 34], [102, 70], [164, 70]], legs: ['#b31942', '#0a3161'], dot: '#ffffff', ring: '#0a3161', pic: 'bridge' }, // 성조기의 빨강과 남색
};
export const nationOf = (id) => ({ ink: '#101114', line: NATION[id].legs[0], on: NATION[id].legs.at(-1), ...NATION[id] });
export const MINE_PAINTS = ['azure', 'red', 'green', 'yellow', 'pink', 'violet', 'mint', 'black'];
/** 루트(또는 폴더)의 색. 내 루트는 고른 색, 없으면 첫 장소의 위치로 정해서 볼 때마다 바뀌지 않게 */
/** 직접 만든 루트에 처음 붙는 색: 첫 장소의 위치로 정하고, 바로 앞에 만든 루트(skip)와는 다르게 */
export function minePaint(stops, skip = '') {
  const s = stops?.[0], n = MINE_PAINTS.length, k = s ? Math.abs(Math.round(s.lat * 1000) + Math.round(s.lng * 1000)) % n : 0;
  return MINE_PAINTS[k] === skip ? MINE_PAINTS[(k + 1) % n] : MINE_PAINTS[k];
}
export function paintOf(r) {
  if (PAINT[r?.paint]) return PAINT[r.paint];
  if (CITY[r?.id]) return PAINT[CITY[r.id]];
  return PAINT[minePaint(r?.stops)];
}
const mixW = (hex, t) => `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * t).toString(16).padStart(2, '0'); }).join('')}`;
/** 지도 위에 얹을 때 쓰는 편안한 색: 바탕은 같은 색을 아주 연하게, 진한 색은 노선에만 */
export function softOf(p) {
  return { base: p.bg, bg: mixW(p.bg, p.ink === '#ffffff' ? 0.88 : 0.76), line: p.on, ink: '#101114', on: p.on, soft: true };
}
export const paintVars = (p) => `--pb:${p.bg};--pl:${p.line};--pi:${p.ink};--po:${p.on};--ps:${p.soft || p.legs ? p.bg : softOf(p).bg}`;

let uid = 0;
// ─────────────── 위치 → 노선
const cache = new Map();
/**
 * @param opt {pad, gap, pack: 칸을 역으로 얼마나 빽빽하게 채울지, frame: 칸에 다 들어와야 하는 곳들(없으면 stops), geo: 지도 위에 얹을 때. 비틀지 않고 실제 자리에 놓는다(겹치는 역만 살짝 비킨다)}
 * @returns {p:[[x,y]] 역 자리, legs:[[[x,y]…]] 구간마다 꺾이는 점, home:[[x,y]] 실제 자리, zoom·at(x,y)→[경도,위도] 같은 자리의 지도}
 */
export function metroOf(stops, W, H, { pad = 40, gap = 80, geo = false, pack = 0.86, frame = stops } = {}) {
  const [pt, pr, pb, pl] = Array.isArray(pad) ? pad : [pad, pad, pad, pad];
  const key = [W, H, pt, pr, pb, pl, gap, geo, pack, ...(frame === stops ? [] : frame.map((q) => `f${q.lat.toFixed(5)},${q.lng.toFixed(5)}`)), ...stops.map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`)].join('|');
  if (cache.has(key)) return cache.get(key);
  const n = stops.length;
  const la = frame.map((s) => s.lat), ln = frame.map((s) => s.lng);
  const k = Math.cos(((Math.min(...la) + Math.max(...la)) / 2) * (Math.PI / 180));
  const x0 = Math.min(...ln) * k, x1 = Math.max(...ln) * k, y0 = Math.min(...la), y1 = Math.max(...la);
  const iw = W - pl - pr, ih = H - pt - pb, cx = pl + iw / 2, cy = pt + ih / 2;
  // 가로·세로를 따로 늘려 칸을 채우되, 너무 비틀리지는 않게
  const MIN = geo ? 0.004 : 0.0008; // 지도 위에서는 너무 가까운 곳만 있을 때 지나치게 확대하지 않는다
  let sx = iw / Math.max(x1 - x0, MIN), sy = ih / Math.max(y1 - y0, MIN);
  const m = Math.min(sx, sy);
  sx = Math.min(sx, geo ? m : m * 2.2); sy = Math.min(sy, geo ? m : m * 2.2);
  const home = stops.map((s) => [cx + (s.lng * k - (x0 + x1) / 2) * sx, cy - (s.lat - (y0 + y1) / 2) * sy]);
  const g = Math.min(gap, Math.sqrt((iw * ih) / Math.max(1, n)) * pack);
  const lim = (p) => { p[0] = Math.min(W - pr, Math.max(pl, p[0])); p[1] = Math.min(H - pb, Math.max(pt, p[1])); };
  /** 시작 자리(shift만큼 비켜서)에서 출발해, 붙은 역은 서로 밀어내고 제자리로 조금씩 당긴다 */
  const settle = (shift) => {
    const P = home.map(([x, y], i) => { const [a, b] = shift(i); return [x + a, y + b]; });
    for (let t = 0; t < 320; t++) {
      const pull = t < 220 ? 0.03 : 0;
      for (let i = 0; i < n; i++) {
        P[i][0] += (home[i][0] - P[i][0]) * pull; P[i][1] += (home[i][1] - P[i][1]) * pull;
        for (let j = 0; j < i; j++) {
          const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d = Math.hypot(dx, dy) || 0.01;
          if (d < g) { const q = (g - d) / 2 / d; P[i][0] += dx * q; P[i][1] += dy * q; P[j][0] -= dx * q; P[j][1] -= dy * q; }
        }
      }
      P.forEach(lim);
    }
    // 줄 맞추기: 거의 같은 높이나 같은 줄이면 똑바로 놓는다 (붙지 않을 때만)
    const ok = () => P.every((a, i) => P.every((b, j) => j >= i || Math.hypot(a[0] - b[0], a[1] - b[1]) > g * 0.86));
    if (!geo) for (let i = 1; i < n; i++) for (const ax of [0, 1]) {
      const d = P[i][ax] - P[i - 1][ax];
      if (d && Math.abs(d) < g * 0.3) { const o = P[i][ax]; P[i][ax] = P[i - 1][ax]; if (!ok()) P[i][ax] = o; }
    }
    return P.map(([x, y]) => [Math.round(x), Math.round(y)]);
  };
  let p = settle((i) => [Math.cos(i * 2.4) * 0.6, Math.sin(i * 2.4) * 0.6]);
  let legs = pickBends(p, g);
  // 포스터 카드(지도 없이)에서는 순서를 읽을 수 있어야 한다: 선이 엇갈리거나 다른 역을 지나가면, 몰린 역들의 자리를 바꿔 가며 덜 꼬인 모양을 찾는다
  if (!geo && n > 3 && n < 10) {
    const cost = (q, w) => tangle(q, w, g) * 10 + q.reduce((t, [x, y], i) => t + Math.hypot(x - home[i][0], y - home[i][1]), 0) / n / g;
    let best = tangle(p, legs, g) ? cost(p, legs) : 0;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    for (let k = 0; k < 80 && best >= 10; k++) {
      const amp = g * (0.8 + (k % 6) * 0.45), off = home.map(() => [rnd() * amp * 2, rnd() * amp * 2]);
      const q = settle((i) => off[i]);
      const w = pickBends(q, g), c = cost(q, w);
      if (c < best) { best = c; p = q; legs = w; }
    }
  }
  const out = { p, legs, home, zoom: Math.log2((sx * k * 360) / 512), at: (x, y) => [((x - cx) / sx + (x0 + x1) / 2) / k, (y0 + y1) / 2 - (y - cy) / sy] };
  cache.set(key, out);
  if (cache.size > 120) cache.delete(cache.keys().next().value);
  return out;
}

/** 두 역을 잇는 방법: 비스듬히 먼저 / 똑바로 먼저 / (둘 다 살짝) 똑바로-비스듬히-똑바로 */
function ways(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], ax = Math.abs(dx), ay = Math.abs(dy), t = Math.min(ax, ay), gx = Math.sign(dx), gy = Math.sign(dy);
  if (t < 3 || Math.abs(ax - ay) < 3) return [[a, b]];
  const rest = (Math.max(ax, ay) - t) / 2;
  const mid = ax > ay ? [[a[0] + gx * rest, a[1]], [b[0] - gx * rest, b[1]]] : [[a[0], a[1] + gy * rest], [b[0], b[1] - gy * rest]];
  return [[a, [a[0] + gx * t, a[1] + gy * t], b], [a, [b[0] - gx * t, b[1] - gy * t], b], [a, ...mid, b]];
}
const distSeg = (q, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l));
  return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t);
};
const segsOf = (w) => w.slice(1).map((b, i) => [w[i], b]);
/** 겹쳐서 한 줄처럼 보이는 길이 */
function overlap([a, b], [c, d]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], l = Math.hypot(ux, uy) || 1, vx = d[0] - c[0], vy = d[1] - c[1], l2 = Math.hypot(vx, vy) || 1;
  if (Math.abs((ux * vy - uy * vx) / (l * l2)) > 0.05) return 0;
  if (Math.abs(((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / l) > 13) return 0;
  const at = (q) => ((q[0] - a[0]) * ux + (q[1] - a[1]) * uy) / l;
  return Math.max(0, Math.min(l, Math.max(at(c), at(d))) - Math.max(0, Math.min(at(c), at(d))));
}
/** 선이 서로 엇갈린 곳 + 다른 역에 바짝 붙어 지나가는 곳의 수 */
function tangle(p, legs, g) {
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let c = 0;
  legs.forEach((w, i) => {
    for (const [a, b] of segsOf(w)) {
      p.forEach((q, j) => { if (j !== i && j !== i + 1 && distSeg(q, a, b) < g * 0.42) c++; });
      for (let j = i + 1; j < legs.length; j++) for (const [d, e] of segsOf(legs[j])) {
        if (overlap([a, b], [d, e]) > g * 0.3) c++;
        else if (j > i + 1 && side(a, b, d) !== side(a, b, e) && side(d, e, a) !== side(d, e, b)) c++;
      }
    }
  });
  return c;
}
function pickBends(p, g, others = []) {
  const opt = p.slice(1).map((b, i) => ways(p[i], b));
  const own = (w, i) => {
    let c = (w.length - 2) * 7;
    for (const [a, b] of segsOf(w)) p.forEach((q, j) => { if (j !== i && j !== i + 1) { const d = distSeg(q, a, b); if (d < g * 0.5) c += (g * 0.5 - d) * 6; } });
    for (const [a, b] of segsOf(w)) for (const q of others) { const d = distSeg(q, a, b); if (d < g * 0.6) c += (g * 0.6 - d) * 6; }
    return c;
  };
  const cross = (w, v, next) => {
    let c = 0;
    for (const s of segsOf(w)) for (const u of segsOf(v)) c += overlap(s, u) * 5;
    if (next) { // 역에서 되돌아 나가는 뾰족한 꺾임은 피한다
      const a = w[w.length - 2], b = w[w.length - 1], d = v[1];
      const cos = ((b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1])) / ((Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * (Math.hypot(d[0] - b[0], d[1] - b[1]) || 1));
      if (cos < -0.5) c += 60; else if (cos < 0.5) c += 12;
    }
    return c;
  };
  // 앞에서부터 가장 나은 몇 갈래만 남기며 고른다
  let beam = [{ c: 0, w: [] }];
  opt.forEach((ws, i) => {
    beam = beam.flatMap((b) => ws.map((w) => ({ c: b.c + own(w, i) + b.w.reduce((s, v, j) => s + cross(v, w, j === i - 1), 0), w: [...b.w, w] }))).sort((x, y) => x.c - y.c).slice(0, 24);
  });
  return beam[0].w;
}

/** 꺾이는 점을 둥글게 이은 선 */
export function legPath(w, r = 22) {
  let d = `M${w[0][0]} ${w[0][1]}`;
  for (let i = 1; i < w.length - 1; i++) {
    const [a, b] = w[i - 1], [c, e] = w[i], [f, h] = w[i + 1];
    const l1 = Math.hypot(c - a, e - b) || 1, l2 = Math.hypot(f - c, h - e) || 1, q = Math.min(r, l1 / 2, l2 / 2);
    d += `L${(c - ((c - a) / l1) * q).toFixed(1)} ${(e - ((e - b) / l1) * q).toFixed(1)}Q${c} ${e} ${(c + ((f - c) / l2) * q).toFixed(1)} ${(e + ((h - e) / l2) * q).toFixed(1)}`;
  }
  return `${d}L${w[w.length - 1][0]} ${w[w.length - 1][1]}`;
}

/** 나라별 화면의 노선: 그 나라 색으로 그리고, 끝 역에 그 나라 그림을 넣는다 */
export function nationSvg(na) {
  const p = na.shape, legs = pickBends(p, 44), n = legs.length, id = `n${++uid}`, R = 25, [ex, ey] = p[n];
  const tone = (i) => na.legs[na.half ? (i < n / 2 ? 0 : 1) : i % na.legs.length];
  // 가운데 구간에서 색이 바뀌는 나라(한국)는 비스듬한 길 한가운데서 두 색이 만난다
  const [a, b] = na.half ? [p[n >> 1], p[(n >> 1) + 1]] : [];
  const line = na.half
    ? `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"><stop offset=".5" stop-color="${na.legs[0]}"/><stop offset=".5" stop-color="${na.legs[1]}"/></linearGradient>${legs.map((g, i) => `<path d="${legPath(g, 24)}" stroke="${i === n >> 1 ? `url(#${id}g)` : tone(i)}"/>`).join('')}`
    : legs.map((g, i) => `<path d="${legPath(g, 24)}" stroke="${tone(i)}"/>`).join('');
  return `<svg class="metro" viewBox="0 0 192 104" aria-hidden="true"><g fill="none" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">${line}</g>${
    p.slice(0, -1).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${na.dot}" stroke="${na.ring}" stroke-width="${na.ring === '#ffffff' ? 3.5 : 5}"/>`).join('')
  }<circle cx="${ex}" cy="${ey}" r="${R + 3}" fill="#fff"/><clipPath id="${id}"><circle cx="${ex}" cy="${ey}" r="${R}"/></clipPath><image href="${spotUri(na.pic)}" x="${ex - R}" y="${ey - R}" width="${R * 2}" height="${R * 2}" clip-path="url(#${id})"/></svg>`;
}

// ─────────────── 도시 노선도: 고른 루트 하나만 색과 사진으로 진하게, 나머지는 얇은 회색 선으로
/** 한 도시의 루트들이 들른 곳. 90m 안이면 같은 곳으로 본다 → [{name, lat, lng, s 장소, by:[몇 번 루트]}] */
export function citySpots(routes) {
  const out = [];
  routes.forEach((r, i) => r.stops.forEach((s) => {
    const k0 = Math.cos((s.lat * Math.PI) / 180);
    let q = out.find((o) => Math.hypot(o.lat - s.lat, (o.lng - s.lng) * k0) * 111000 < 90);
    if (!q) out.push(q = { name: s.name, lat: s.lat, lng: s.lng, s, by: [] });
    if (!q.by.includes(i)) q.by.push(i);
  }));
  return out;
}
/** 같은 틀(box: {w,h,pad})에 놓기 때문에 고른 루트를 바꿔도 지도와 다른 선은 그대로다 */
export function citySvg(routes, sel, { w, h, pad, spots }, draw = false) {
  const thin = routes.map((r, i) => {
    if (i === sel) return '';
    const m = metroOf(r.stops, w, h, { pad, gap: 8, geo: true, frame: spots }), d = m.legs.map((g) => legPath(g, 18)).join('');
    return `<g data-act="cpick" data-i="${i}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="transparent" stroke-width="26"/><path d="${d}" stroke="#fff" stroke-width="7"/><path d="${d}" stroke="#b9bfcb" stroke-width="3.5"/>${m.p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#b9bfcb" stroke-width="2.5"/>`).join('')}</g>`;
  }).join('');
  const r = routes[sel], R = r.stops.length <= 6 ? 21 : 17;
  return `<svg class="metro thin" viewBox="0 0 ${w} ${h}" aria-hidden="true">${thin}</svg>${
    metroSvg(r, { w, h, r: R, lw: 11, geo: true, num: true, draw, m: metroOf(r.stops, w, h, { pad, gap: R * 2 + 7, geo: true, frame: spots }) })}`;
}

/** 역 사진 크기: 역이 많으면 작게, 아주 많으면 동그라미만 */
export const stationR = (n) => (n <= 4 ? 34 : n === 5 ? 31 : n === 6 ? 28 : n <= 9 ? 23 : 15);

/**
 * 노선도 그림
 * @param opt {w,h,pad,gap,r 역 반지름,lw 선 굵기, face 사진 넣기, num 번호, picked 고른 역, click 역을 누를 수 있게, draw 선이 그려지는 움직임, label 설명}
 */
export function metroSvg(route, opt = {}) {
  const { w = 316, h = 320, face = true, num = false, picked = [], click = false, draw = false, geo = false } = opt;
  const st = route.stops, n = st.length, c = paintOf(route);
  if (!n) return '';
  const r = opt.r || stationR(n), lw = opt.lw || 15, small = !face || r < 18;
  const m = opt.m || metroOf(st, w, h, { pad: opt.pad ?? r + 10, gap: opt.gap || r * 2 + 18 });
  const id = `t${++uid}`, dim = picked.length > 1;
  const T = Math.min(0.42, 2.6 / n); // 한 구간을 그리는 시간
  const o = [`<svg class="metro${draw ? ' draw' : ''}" viewBox="0 0 ${w} ${h}" ${opt.label ? `role="${click ? 'group' : 'img'}" aria-label="${esc(opt.label)}"` : click ? '' : 'aria-hidden="true"'}>`];
  if (geo) {
    // 지도 위: 노선 아래에 바탕색 테두리를 깔아 길과 섞이지 않게, 비켜 놓은 역은 실제 자리에 점을 찍어 잇는다
    o.push(`<g fill="none" stroke="#fff" stroke-width="${lw + 7}" stroke-linecap="round"${dim ? ' opacity=".5"' : ''}>`);
    m.legs.forEach((g, i) => o.push(`<path class="ml" pathLength="1" d="${legPath(g, lw * 1.7)}" style="--d:${(0.25 + i * T).toFixed(2)}s;--t:${T.toFixed(2)}s"/>`));
    o.push('</g>');
    m.p.forEach(([x, y], i) => { const [a, b] = m.home[i]; if (!m.p.some(([c, d]) => Math.hypot(a - c, b - d) <= r + 9)) o.push(`<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${x} ${y}" stroke="var(--pi)" stroke-width="2.5"/><circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4.5" fill="var(--pi)"/>`); });
  }
  o.push(`<g fill="none" stroke="var(--pl)" stroke-width="${lw}" stroke-linecap="round"${dim ? ' opacity=".28"' : ''}>`);
  m.legs.forEach((g, i) => o.push(`<path class="ml" pathLength="1" d="${legPath(g, lw * 1.7)}" style="--d:${(0.25 + i * T).toFixed(2)}s;--t:${T.toFixed(2)}s"/>`));
  o.push('</g>');
  if (dim) {
    // 고른 순서대로 이은 길
    for (let k = 1; k < picked.length; k++) {
      const [g] = pickBends([m.p[picked[k - 1]], m.p[picked[k]]], r * 2, m.p.filter((_, i) => i !== picked[k - 1] && i !== picked[k]));
      o.push(`<path class="${opt.lineIn && (opt.lineIn === 'all' || k === picked.length - 1) ? 'pl-in' : ''}" pathLength="1" d="${legPath(g, lw * 1.7)}" fill="none" stroke="var(--pi)" stroke-width="${(lw * 0.72).toFixed(1)}" stroke-linecap="round"/>`);
    }
  }
  const order = st.map((_, i) => i).sort((a, b) => (picked.includes(a) ? 1 : 0) - (picked.includes(b) ? 1 : 0));
  for (const i of order) {
    const [x, y] = m.p[i], pk = picked.indexOf(i), on = pk >= 0, R = on ? r * 1.12 : r;
    o.push(`<g class="ms${on ? ' on' : ''}"${dim && !on ? ' opacity=".55"' : ''} style="--d:${(0.1 + i * T).toFixed(2)}s;transform-origin:${x}px ${y}px"${click ? ` data-act="pin" data-i="${i}" role="button" tabindex="0" aria-label="${i + 1}번 ${esc(st[i].name)}"` : ''}>`);
    if (click) o.push(`<circle cx="${x}" cy="${y}" r="${R + 8}" fill="transparent"/>`);
    if (small) {
      o.push(`<circle cx="${x}" cy="${y}" r="${R}" fill="${on ? 'var(--pi)' : 'var(--pb)'}" stroke="${opt.ring || 'var(--pl)'}" stroke-width="${(R * 0.72).toFixed(1)}"/>`);
      if (num && r >= 14) o.push(`<circle cx="${x}" cy="${y}" r="${R}" fill="#fff"/><text x="${x}" y="${y + R * 0.38}" text-anchor="middle" font-size="${(R * 1.05).toFixed(1)}" font-weight="800" fill="#101114">${i + 1}</text>`);
    } else if (!faceOf(st[i])) {
      // 사진을 미리 볼 수 없는 형식(컴퓨터 크롬의 HEIC 등): 빈 동그라미 대신 번호를 크게
      o.push(`<circle cx="${x}" cy="${y}" r="${R}" fill="#fff"${geo ? ' stroke="var(--pl)" stroke-width="3.5"' : ''}/><text x="${x}" y="${(y + R * 0.35).toFixed(1)}" text-anchor="middle" font-size="${R.toFixed(1)}" font-weight="800" fill="#101114">${i + 1}</text>`);
    } else {
      o.push(`<circle cx="${x}" cy="${y}" r="${R}" fill="#fff"${geo ? ' stroke="var(--pl)" stroke-width="3.5"' : ''}/><clipPath id="${id}${i}"><circle cx="${x}" cy="${y}" r="${(R - R * 0.14).toFixed(1)}"/></clipPath><image href="${faceOf(st[i])}" x="${x - R}" y="${y - R}" width="${R * 2}" height="${R * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}${i})"/>`);
      if (num) {
        const b = Math.max(9.5, r * 0.36), bx = x + R * 0.76, by = y - R * 0.76;
        o.push(`<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${b.toFixed(1)}" fill="#101114"/><text x="${bx.toFixed(1)}" y="${(by + b * 0.38).toFixed(1)}" text-anchor="middle" font-size="${(b * 1.15).toFixed(1)}" font-weight="800" fill="#fff">${i + 1}</text>`);
      }
    }
    if (on) {
      const tag = picked.length === 1 ? '도착' : pk === 0 ? '출발' : pk === picked.length - 1 ? '도착' : '경유';
      // 위 → 아래 → 오른쪽 → 왼쪽 순서로 다른 역에 안 겹치는 자리
      const spots = [[x - 21, y - R - 27], [x - 21, y + R + 5], [x + R + 6, y - 11], [x - R - 48, y - 11]];
      const clear = ([a, b]) => a >= 2 && a <= w - 44 && b >= 2 && m.p.every(([px, py], k) => k === i || Math.hypot(px - Math.max(a, Math.min(a + 42, px)), py - Math.max(b, Math.min(b + 22, py))) > r + 10);
      const [tx, ty] = spots.find(clear) || spots.find(([a, b]) => a >= 2 && a <= w - 44 && b >= 2) || spots[1];
      o.push(`<g class="mt${opt.pick === i ? ' in' : ''}"><rect x="${tx}" y="${ty}" width="42" height="22" rx="11" fill="#101114"/><text x="${tx + 21}" y="${ty + 15.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">${tag}</text></g>`);
    }
    o.push('</g>');
  }
  o.push('</svg>');
  return o.join('');
}
