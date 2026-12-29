// 진짜 도로·강·공원이 나오는 지도. OpenStreetMap 데이터(OpenFreeMap 타일)를 우리 색으로 직접 그린다. 키가 필요 없고 해외도 된다.
// 인터넷이 막혔거나 타일을 못 받으면 화면에 먼저 그려 둔 그림 지도가 그대로 남는다.
import { projector } from './mapsvg.js?v=1228i';
import { paintOf, softOf } from './metro.js?v=1228i';
import { inFrame } from './links.js?v=1228i';
import { faceOf } from './spots.js?v=1228i';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const LIB = 'lib/maplibre-gl'; // 4.7.1
const TILES = 'https://tiles.openfreemap.org';

// ─────────────── 색
/** 루트 색을 연하게 푼 지도 (theme: metro.js의 softOf): 땅은 아주 연하게, 길은 흰색, 물과 공원은 같은 색을 조금 더 진하게 */
function tintOf(theme) {
  const mix = (t) => `#${[1, 3, 5].map((i) => { const v = parseInt(theme.base.slice(i, i + 2), 16); return Math.round(v + (255 - v) * t).toString(16).padStart(2, '0'); }).join('')}`;
  const L = [1, 3, 5].reduce((a, i, k) => a + parseInt(theme.base.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) / 255; // 원래 색이 밝을수록 덜 풀어야 구분이 된다
  const at = (dark, light) => mix(dark + (light - dark) * Math.min(1, L * 1.25));
  const land = theme.bg, edge = at(0.76, 0.5);
  // 지명은 우리 장소 이름표보다 뒤로 물러나 보이게 조금 연하게
  const name = `#${[1, 3, 5].map((i) => { const v = parseInt(theme.on.slice(i, i + 2), 16); return Math.round(v + (255 - v) * 0.32).toString(16).padStart(2, '0'); }).join('')}`;
  return { land, urban: land, park: at(0.83, 0.65), wood: at(0.82, 0.63), sand: land, water: at(0.76, 0.56), bld: at(0.875, 0.735), minor: '#ffffff', major: '#ffffff', high: '#ffffff', case: at(0.83, 0.66), highCase: edge, rail: edge, text: name, road: name, halo: '#ffffff', wtext: name };
}

function styleOf(theme, labels = true, pois = false) {
  const c = tintOf(theme);
  const z = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
  const cls = (...v) => ['in', ['get', 'class'], ['literal', v]];
  const V = (id, type, layer, paint, more = {}) => ({ id, type, source: 'o', 'source-layer': layer, paint, ...more });
  const line = { 'line-cap': 'round', 'line-join': 'round' };
  const road = (id, filter, w, color, caseColor, minzoom = 0) => [
    V(`${id}-c`, 'line', 'transportation', { 'line-color': caseColor, 'line-width': z(...w.map((v, i) => (i % 2 ? v + 1.6 : v))) }, { filter, minzoom, layout: line }),
    V(id, 'line', 'transportation', { 'line-color': color, 'line-width': z(...w) }, { filter, minzoom, layout: line }),
  ];
  const minor = road('minor', cls('minor', 'service'), [12, 0.4, 14, 1.8, 16, 7, 18, 16], c.minor, c.case, 12);
  const second = road('second', cls('secondary', 'tertiary'), [9, 0.5, 12, 1.4, 14, 3.4, 16, 10, 18, 22], c.major, c.case, 9);
  const high = road('high', cls('motorway', 'trunk', 'primary'), [6, 0.6, 10, 1.4, 12, 2.4, 14, 4.6, 16, 13, 18, 28], c.high, c.highCase);
  const txt = (color, size, font = 'Noto Sans Regular') => ({ layout: { 'text-field': ['coalesce', ['get', 'name'], ''], 'text-font': [font], 'text-size': size, 'text-max-width': 7, 'text-padding': 8 }, paint: { 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } });
  const place = txt(c.text, ['interpolate', ['linear'], ['zoom'], 10, 10.5, 14, 12.5, 16, 14], 'Noto Sans Bold');
  const rname = txt(c.road, 10.5), wname = txt(c.wtext, 11.5);
  return {
    version: 8,
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: { o: { type: 'vector', url: `${TILES}/planet` } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': c.land } },
      V('urban', 'fill', 'landuse', { 'fill-color': c.urban }, { filter: cls('residential', 'commercial', 'retail', 'industrial', 'school', 'university', 'hospital') }),
      V('wood', 'fill', 'landcover', { 'fill-color': c.wood }, { filter: cls('wood') }),
      V('grass', 'fill', 'landcover', { 'fill-color': c.park }, { filter: cls('grass') }),
      V('sand', 'fill', 'landcover', { 'fill-color': c.sand }, { filter: cls('sand') }),
      V('green', 'fill', 'landuse', { 'fill-color': c.park }, { filter: cls('cemetery', 'pitch', 'stadium', 'zoo') }),
      V('park', 'fill', 'park', { 'fill-color': c.park, 'fill-opacity': 0.75 }, { filter: ['==', ['geometry-type'], 'Polygon'] }),
      V('river', 'line', 'waterway', { 'line-color': c.water, 'line-width': z(9, 0.8, 13, 2, 16, 6) }, { filter: ['!=', ['get', 'brunnel'], 'tunnel'], layout: line }),
      V('water', 'fill', 'water', { 'fill-color': c.water }, { filter: ['!=', ['get', 'brunnel'], 'tunnel'] }),
      V('bld', 'fill', 'building', { 'fill-color': c.bld, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.5, 15, 1] }, { minzoom: 13 }),
      V('path', 'line', 'transportation', { 'line-color': c.major, 'line-width': z(14, 0.7, 18, 3), 'line-dasharray': [2, 1.6] }, { filter: cls('path', 'track'), minzoom: 15 }),
      minor[0], second[0], high[0], minor[1], second[1], high[1],
      V('rail', 'line', 'transportation', { 'line-color': c.rail, 'line-width': z(10, 0.6, 14, 1.4, 17, 2.4) }, { filter: ['all', cls('rail'), ['!=', ['get', 'brunnel'], 'tunnel']] }),
      ...(labels ? [
        V('rname', 'symbol', 'transportation_name', rname.paint, { minzoom: 14.2, filter: cls('primary', 'secondary', 'tertiary', 'trunk'), layout: { ...rname.layout, 'symbol-placement': 'line', 'text-max-angle': 28, 'symbol-spacing': 320 } }),
        V('wname', 'symbol', 'waterway', wname.paint, { minzoom: 11, filter: cls('river', 'canal'), layout: { ...wname.layout, 'symbol-placement': 'line', 'symbol-spacing': 360 } }),
        V('wname2', 'symbol', 'water_name', wname.paint, { layout: wname.layout }),
        ...(pois ? [V('poi', 'symbol', 'poi', rname.paint, { minzoom: 14.6, filter: ['!', ['any', cls('bus', 'entrance', 'atm', 'parking', 'toilets', 'information', 'office', 'dentist', 'doctors', 'hairdresser', 'bicycle_parking', 'bicycle_rental', 'fuel', 'gate', 'bollard', 'waste_basket', 'recycling', 'shelter'), ['!', ['has', 'name']]]], layout: { ...rname.layout, 'text-field': ['coalesce', ['get', 'name:ko'], ['get', 'name'], ''], 'text-size': 11.5, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 999] } })] : []),
        V('place', 'symbol', 'place', place.paint, { filter: ['all', ['!', ['in', 'Arrondissement', ['coalesce', ['get', 'name'], '']]], ['any', cls('suburb', 'quarter', 'neighbourhood', 'island', 'village'), ['all', cls('city', 'town'), ['<', ['zoom'], 11.5]]]], layout: { ...place.layout, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] } }),
      ] : []),
    ],
  };
}

// ─────────────── 불러오기 (지도가 보이는 화면에서만)
let libP = null, broken = false;
function loadLib() {
  if (window.maplibregl) return Promise.resolve();
  if (!libP) {
    libP = new Promise((res, rej) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = `${LIB}.css`;
      const sc = document.createElement('script');
      sc.src = `${LIB}.js`;
      sc.onload = () => (window.maplibregl ? res() : rej(new Error('map')));
      sc.onerror = () => { libP = null; rej(new Error('map')); };
      document.head.append(css, sc);
    });
  }
  return libP;
}
const usable = () => !broken && !inFrame();

/** 그림 지도와 똑같은 자리·크기로 보이게 하는 지도 중심과 확대 수준 */
export function cameraOf(stops, w, h, pad) {
  const P = projector(stops, w, h, pad);
  return { center: P.center, zoom: P.zoom };
}

// ─────────────── 한 장 찍기 (루트 페이지와 포스터의 색 입힌 배경 지도)
const shots = new Map();
/** 가운데 위치·확대 수준으로 지도 사진 한 장. theme에 softOf(루트 색)을 넘기면 그 색을 연하게 풀어 칠한다. 못 받으면 null */
export function shotAt({ center, zoom, w, h, ratio = 2, theme, labels = false }) {
  if (!usable()) return Promise.resolve(null);
  const key = [theme.bg, labels, w, h, ratio, zoom.toFixed(3), ...center.map((v) => v.toFixed(5))].join('|');
  if (!shots.has(key)) {
    shots.set(key, loadLib().then(() => new Promise((res) => {
      const el = document.createElement('div');
      el.style.cssText = `position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px`;
      document.body.appendChild(el);
      let map = null;
      const end = (url) => { clearTimeout(timer); map?.remove(); el.remove(); if (!url) shots.delete(key); res(url); };
      const timer = setTimeout(() => end(null), 9000);
      let bad = false;
      try {
        map = new window.maplibregl.Map({ container: el, style: styleOf(theme, labels), center, zoom, interactive: false, attributionControl: false, preserveDrawingBuffer: true, pixelRatio: ratio, fadeDuration: 0, localIdeographFontFamily: "'Pretendard',sans-serif" });
        map.on('error', () => { bad = true; });
        map.once('idle', () => { let u = null; try { u = bad ? null : map.getCanvas().toDataURL('image/jpeg', 0.9); } catch { /* 못 찍으면 미리 찍어 둔 사진 */ } end(u); });
      } catch { end(null); }
    })).catch(() => { shots.delete(key); return null; }));
    if (shots.size > 6) shots.delete(shots.keys().next().value);
  }
  return shots.get(key);
}
// ─────────────── 움직이는 지도 (루트·따라가기·내 루트)
const cache = new Map();
const FIT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg>';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 살짝 휜 이동선 좌표 (구간마다 휘는 방향을 바꾼다) */
function bent(a, b, k) {
  const c0 = Math.cos((a.lat * Math.PI) / 180);
  const x1 = a.lng * c0, y1 = a.lat, x2 = b.lng * c0, y2 = b.lat;
  const dx = x2 - x1, dy = y2 - y1;
  const side = k % 2 ? -1 : 1;
  const cx = (x1 + x2) / 2 + dy * 0.14 * side, cy = (y1 + y2) / 2 - dx * 0.14 * side;
  return Array.from({ length: 21 }, (_, n) => { const t = n / 20, u = 1 - t; return [(u * u * x1 + 2 * u * t * cx + t * t * x2) / c0, u * u * y1 + 2 * u * t * cy + t * t * y2]; });
}
/** 이동선. upto: 몇 구간까지 그릴지(소수면 그 구간을 그리는 중), gone: 이미 지나온 구간 수(흐리게) */
const legsOf = (route, upto = Infinity, gone = 0) => ({ type: 'FeatureCollection', features: route.stops.slice(1).flatMap((s, i) => {
  if (i >= upto) return [];
  const mode = route.legs?.[i]?.mode || 'walk';
  const all = bent(route.stops[i], s, i + 1);
  const n = upto - i < 1 ? Math.max(2, Math.ceil(all.length * (upto - i))) : all.length;
  return [{ type: 'Feature', properties: { walk: mode === 'walk', gone: i < gone, color: paintOf(route).on }, geometry: { type: 'LineString', coordinates: all.slice(0, n) } }];
}) });

/** 고른 곳을 순서대로 잇는 노란 선. 이웃한 곳이면 원래 이동선 위에 그대로 겹친다 */
function pickCoords(route, picked) {
  const out = [];
  for (let k = 1; k < picked.length; k++) {
    const a = picked[k - 1], b = picked[k], lo = Math.min(a, b), hi = Math.max(a, b);
    const seg = bent(route.stops[lo], route.stops[hi], hi - lo === 1 ? hi : lo + 1);
    out.push(a < b ? seg : seg.reverse());
  }
  return out;
}
const lineOf = (segs) => ({ type: 'FeatureCollection', features: segs.filter((c) => c.length > 1).map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } })) });

const ease = (t) => 1 - (1 - t) ** 3;
/** ms 동안 0→1로 step을 부른다. 같은 지도에서 새로 시작하면 앞의 것은 멈춘다 */
function run(entry, key, ms, step, end) {
  cancelAnimationFrame(entry[key]);
  if (calm() || document.hidden) { step(1); end?.(); return; }
  const t0 = performance.now();
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - t0) / ms));
    step(t);
    if (t < 1) entry[key] = requestAnimationFrame(tick); else end?.();
  };
  entry[key] = requestAnimationFrame(tick);
}

function drawLines(entry, opt) {
  if (!entry.ready) return;
  const { map, route } = entry;
  const { picked, done, fx } = opt;
  const legs = map.getSource('legs'), line = map.getSource('pick');
  const dim = picked.length > 1 ? 0.25 : 1;
  map.setPaintProperty('legs', 'line-opacity', ['case', ['get', 'gone'], 0.35 * dim, dim]);
  map.setPaintProperty('legs-w', 'line-opacity', ['case', ['get', 'gone'], 0.35 * dim, dim]);
  map.setPaintProperty('legs-c', 'line-opacity', picked.length > 1 ? 0.25 : 0.92);
  if (fx.reveal || fx.finish) {
    const n = route.stops.length;
    const gap = Math.min(0.32, 2.4 / n) * 1000;
    legs.setData(legsOf(route, 0));
    run(entry, 'rafL', gap * (n - 1) + 500, (t) => legs.setData(legsOf(route, t >= 1 ? Infinity : (t * (gap * (n - 1) + 500) - 260) / gap)));
  } else {
    cancelAnimationFrame(entry.rafL);
    legs.setData(legsOf(route, Infinity, Math.max(0, done - 1)));
  }
  const segs = pickCoords(route, picked);
  if (segs.length && fx.line) {
    // 새로 이어진 구간(순서를 바꾸면 전체)을 출발에서 도착 쪽으로 그린다
    const from = fx.line === 'all' ? 0 : segs.length - 1;
    const keep = segs.slice(0, from), grow = segs.slice(from).flat();
    run(entry, 'rafP', 260 + 200 * (segs.length - from), (t) => line.setData(lineOf([...keep, grow.slice(0, Math.max(2, Math.ceil(grow.length * ease(t))))])));
  } else { cancelAnimationFrame(entry.rafP); line.setData(lineOf(segs)); }
}

const OFFS = [[0, 0]];
for (const r of [24, 45, 66]) for (let t = 0; t < 8; t++) { const a = (Math.PI / 4) * t - Math.PI / 4; OFFS.push([Math.cos(a) * r, Math.sin(a) * r]); }
/** 붙은 핀은 살짝 비켜 놓고, 이름표는 오른쪽 → 왼쪽 → 아래 → 위 순서로 빈자리에 놓는다 (없으면 숨김) */
function declutter(entry) {
  const W = entry.el.clientWidth, H = entry.el.clientHeight - (entry.kind === 'f' ? 18 : 0); // 따라가기는 아래 칸이 지도를 살짝 덮는다
  const order = entry.pins.slice().sort((a, b) => b.pri - a.pri || a.i - b.i);
  const dots = [], rects = [entry.btn || [W - 60, 0, W, 60]];
  const near = (x, y, rad, q) => x + rad > q[0] && x - rad < q[2] && y + rad > q[1] && y - rad < q[3];
  for (const p of order) {
    const s = entry.route.stops[p.i];
    const pt = entry.map.project([s.lng, s.lat]);
    const free = (x, y) => !dots.some((d) => Math.hypot(d[0] - x, d[1] - y) < 44);
    // 비켜 놓을 때 지도 밖으로 잘리지 않는 쪽을 먼저 고른다 (이미 밖에 있는 핀은 그대로)
    const inside = (x, y) => x > 30 && y > 34 && x < W - 34 && y < H - 26;
    const was = inside(pt.x, pt.y);
    const [dx, dy] = OFFS.find(([ox, oy]) => free(pt.x + ox, pt.y + oy) && (!was || inside(pt.x + ox, pt.y + oy))) || OFFS.find(([ox, oy]) => free(pt.x + ox, pt.y + oy)) || [0, 0];
    p.x = pt.x + dx; p.y = pt.y + dy;
    p.el.style.transform = dx || dy ? `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)` : '';
    dots.push([p.x, p.y]);
  }
  for (const p of order) {
    const tag = p.el.querySelector('.ktag');
    if (!tag) continue;
    const up = [p.x - 24, p.y - 54, p.x + 24, p.y - 26];
    const down = p.y < 58 || dots.some(([x, y]) => !(x === p.x && y === p.y) && near(x, y, 15, up));
    tag.classList.toggle('down', down);
    rects.push(down ? [p.x - 24, p.y + 26, p.x + 24, p.y + 54] : up);
  }
  for (const p of order) {
    const lab = p.el.querySelector('.klab');
    p.el.classList.remove('klab-off');
    const w = lab.offsetWidth, h = 26;
    const cand = { r: [p.x + 27, p.y - h / 2], l: [p.x - 27 - w, p.y - h / 2], b: [p.x - w / 2, p.y + 26], t: [p.x - w / 2, p.y - 26 - h] };
    let at = null;
    for (const [k, [x, y]] of Object.entries(cand)) {
      const b = [x, y, x + w, y + h];
      if (b[0] < 4 || b[1] < 4 || b[2] > W - 4 || b[3] > H - 4) continue;
      if (dots.some(([qx, qy]) => !(qx === p.x && qy === p.y) && near(qx, qy, 21, b))) continue;
      if (rects.some((q) => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) continue;
      at = k; rects.push(b); break;
    }
    lab.dataset.at = at || 'r';
    p.el.classList.toggle('klab-off', !at);
  }
}

function drawPins(entry, opt) {
  entry.markers.forEach((m) => m.remove());
  entry.markers = []; entry.pins = [];
  const { picked, active, done, fx } = opt;
  const n = entry.route.stops.length;
  const gap = Math.min(0.32, 2.4 / n);
  entry.route.stops.forEach((s, i) => {
    const pk = picked.indexOf(i);
    const cls = pk >= 0 ? 'picked' : i === active && !picked.length ? 'active' : i < done ? (done >= n ? 'fin' : 'done') : active >= 0 ? 'todo' : '';
    const tag = pk < 0 ? '' : picked.length === 1 ? '도착' : pk === 0 ? '출발' : pk === picked.length - 1 ? '도착' : '경유';
    const name = esc(s.name || `${i + 1}번째 장소`);
    const face = faceOf(s);
    const box = document.createElement('div');
    box.style.zIndex = pk >= 0 ? 10 : cls === 'active' ? 8 : 5;
    // 이번에 바뀐 핀만 움직인다: 새로 고른 핀, 방금 도착한 핀, 다음에 갈 핀, 완성 장면
    const mv = fx.reveal || fx.finish ? ' rv' : pk >= 0 && (fx.pick === i || fx.line === 'all') ? ' pop' : fx.step && i === active ? ' pop' : '';
    const delay = mv === ' rv' ? ` style="--d:${(0.08 + i * gap).toFixed(2)}s"` : '';
    box.innerHTML = `<div class="kpin-wrap${face ? ' face' : ''}${mv}"${delay}><button type="button" class="kpin ${cls}" aria-label="${i + 1}번 ${name}">${face ? `<img src="${face}" alt="" draggable="false">` : cls === 'done' || cls === 'fin' ? '✓' : i + 1}</button>${face ? `<i class="kno ${cls}">${cls === 'done' || cls === 'fin' ? '✓' : i + 1}</i>` : ''}<span class="klab">${name}</span>${tag ? `<span class="ktag${fx.pick != null || fx.line ? ' in' : ''}">${tag}</span>` : ''}</div>`;
    const el = box.firstChild;
    const go = (e) => { e.preventDefault(); e.stopPropagation(); entry.onPin(i); };
    el.querySelector('.kpin').addEventListener('click', go);
    el.querySelector('.klab').addEventListener('click', go);
    entry.markers.push(new window.maplibregl.Marker({ element: box, anchor: 'center' }).setLngLat([s.lng, s.lat]).addTo(entry.map));
    entry.pins.push({ i, el, pri: pk >= 0 ? 2 : cls === 'active' ? 1 : 0 });
  });
  declutter(entry);
}

const PAD = { r: 50, m: 64 };
/** 따라가기 지도의 가장자리 여백 (가로 400 기준 높이 H). 낮은 창에서는 줄여서 핀이 너무 모이지 않게 */
export const followPad = (H) => (H < 290 ? 44 : 60);
/** '전체 보기' 단추 자리: 핀을 가리지 않는 모서리 (오른쪽 위 → 왼쪽 위 → 오른쪽 아래 순) */
function fitSpot(entry) {
  const W = entry.el.clientWidth || 390, H = entry.el.clientHeight || 300, low = entry.kind === 'f';
  const P = projector(entry.route.stops, W, H, ((PAD[entry.kind] || followPad(Math.round((400 * H) / W))) * W) / 400);
  const at = entry.route.stops.map((t) => P(t.lat, t.lng));
  const tl = low ? 30 : 12, br = low ? 30 : 12;
  const spot = [['', W - 56, 12], ['tl', 12, tl], ['br', W - 56, H - 44 - br]]
    .find(([, x, y]) => !at.some(([px, py]) => px > x - 26 && px < x + 70 && py > y - 26 && py < y + 70)) || ['', W - 56, 12];
  entry.btn = [spot[1] - 4, spot[2] - 4, spot[1] + 48, spot[2] + 48];
  return spot[0];
}
const fitCam = (entry) => { const w = entry.el.clientWidth || 390, h = entry.el.clientHeight || 300; return cameraOf(entry.route.stops, w, h, ((PAD[entry.kind] || followPad(Math.round((400 * h) / w))) * w) / 400); };

function create(sp, route, key) {
  const el = document.createElement('div');
  el.className = 'vmap-canvas';
  sp.appendChild(el);
  const kind = sp.dataset.kmap;
  const entry = { el, route, kind, markers: [], pins: [], active: -1, ready: false, onPin: () => {} };
  const map = new window.maplibregl.Map({
    container: el, style: styleOf(softOf(paintOf(route))), ...fitCam(entry),
    attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 18, fadeDuration: 150,
    localIdeographFontFamily: "'Pretendard',sans-serif",
    // 루트 페이지는 아래로 내려 읽는 화면이라, 한 손가락은 스크롤 두 손가락은 지도
    cooperativeGestures: kind !== 'f',
    locale: { 'CooperativeGesturesHandler.MobileHelpText': '두 손가락으로 지도를 움직여요', 'CooperativeGesturesHandler.MacHelpText': '⌘를 누른 채 스크롤하면 확대돼요', 'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl을 누른 채 스크롤하면 확대돼요' },
  });
  map.touchZoomRotate.disableRotation();
  entry.map = map;
  map.on('error', () => {}); // 타일 몇 장 실패는 넘어간다. 아예 못 받으면 load가 안 와서 그림 지도가 남는다
  map.on('move', () => declutter(entry));
  map.once('load', () => {
    if (!map.isSourceLoaded('o')) return;
    map.addSource('legs', { type: 'geojson', data: legsOf(entry.route) });
    map.addSource('pick', { type: 'geojson', data: lineOf([]) });
    const lay = { 'line-cap': 'round', 'line-join': 'round' };
    map.addLayer({ id: 'legs-c', type: 'line', source: 'legs', layout: lay, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.92 } });
    map.addLayer({ id: 'legs', type: 'line', source: 'legs', filter: ['!', ['get', 'walk']], layout: lay, paint: { 'line-color': ['get', 'color'], 'line-width': 5 } });
    map.addLayer({ id: 'legs-w', type: 'line', source: 'legs', filter: ['get', 'walk'], layout: lay, paint: { 'line-color': ['get', 'color'], 'line-width': 5.5, 'line-dasharray': [0.05, 1.75] } });
    map.addLayer({ id: 'pick-c', type: 'line', source: 'pick', layout: lay, paint: { 'line-color': '#ffffff', 'line-width': 11 } });
    map.addLayer({ id: 'pick', type: 'line', source: 'pick', layout: lay, paint: { 'line-color': '#101114', 'line-width': 6 } });
    entry.ready = true;
    el.classList.add('on');
    const box = el.parentElement;
    box?.classList.add('kmap-on');
    // 완성 장면은 진짜 지도가 뜬 다음에 시작한다
    if (box?.classList.contains('wait')) { box.classList.remove('wait'); drawPins(entry, entry.last); }
    drawLines(entry, entry.last);
  });
  // 지도 데이터 출처 표시 (OpenStreetMap 사용 조건)
  const cr = document.createElement('small');
  cr.className = 'mcredit'; cr.textContent = '© OpenStreetMap';
  el.appendChild(cr);
  cache.set(key, entry);
  if (cache.size > 4) { const [k0, e0] = cache.entries().next().value; cache.delete(k0); e0.map.remove(); e0.el.remove(); }
  return entry;
}

/** 화면의 [data-kmap] 자리에 움직이는 지도를, [data-shot] 자리에 지도 사진을 붙인다 */
export function mountVmaps(root, opt) {
  if (!usable()) return;
  const spots = [...root.querySelectorAll('[data-kmap]')].filter((sp) => { const r = opt.routeOf(sp.dataset.rid); return r?.stops.length && !opt.skip(r); });
  if (!spots.length) return;
  if (!window.maplibregl) { loadLib().then(() => { if (spots.every((s) => s.isConnected)) mountVmaps(root, opt); }).catch(() => {}); return; }
  for (const sp of spots) {
    const route = opt.routeOf(sp.dataset.rid);
    const key = [sp.dataset.kmap, sp.dataset.rid, ...route.stops.map((s, i) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)},${route.legs?.[i]?.mode}`)].join('|');
    let entry = cache.get(key);
    const fresh = !entry;
    if (fresh) {
      try { entry = create(sp, route, key); } catch { broken = true; sp.querySelector('.vmap-canvas')?.remove(); return; } // WebGL이 없는 기기
    } else { sp.appendChild(entry.el); entry.map.resize(); }
    entry.route = route;
    entry.onPin = opt.onPin;
    if (entry.ready) sp.classList.add('kmap-on');
    const fit = document.createElement('button');
    fit.type = 'button'; fit.className = `mapfit ${fitSpot(entry)}`; fit.setAttribute('aria-label', '루트 전체 보기'); fit.innerHTML = FIT;
    fit.addEventListener('click', (e) => { e.stopPropagation(); entry.map.easeTo({ ...fitCam(entry), duration: 500 }); });
    sp.appendChild(fit);
    const num = (v) => Number(v ?? -1);
    const active = num(sp.dataset.active);
    const fx = opt.fx || {};
    const o = { picked: (sp.dataset.picked || '').split(',').filter(Boolean).map(Number), done: num(sp.dataset.done), active, fx };
    entry.last = o;
    drawPins(entry, o);
    if (entry.ready && sp.classList.contains('wait')) sp.classList.remove('wait');
    drawLines(entry, o);
    entry.last = { ...o, fx: entry.ready ? {} : fx };
    if (!fresh && fx.finish) entry.map.easeTo({ ...fitCam(entry), duration: 700 });
    else if (!fresh && active >= 0 && active !== entry.active) entry.map.easeTo({ center: [route.stops[active].lng, route.stops[active].lat], duration: 700 });
    entry.active = active;
  }
}

// ─────────────── 지도에서 자리 찍기 (장소 더 넣기): 핀은 화면 가운데 그대로 있고 지도를 움직인다
/** stops: 이미 있는 장소(번호 점으로 보여 준다). onMove(자리, 확대 수준): 지도가 멈출 때마다. 지도를 못 열면 오류 */
export async function pickMap(el, { center, zoom, theme, stops = [], onMove, onStop }) {
  if (!usable()) throw new Error('map');
  await loadLib();
  if (!el.isConnected) return null;
  const box = document.createElement('div');
  box.className = 'vmap-canvas';
  el.prepend(box);
  let map;
  try {
    map = new window.maplibregl.Map({ container: box, style: styleOf(theme, true, true), center, zoom, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, minZoom: 1.5, maxZoom: 19, localIdeographFontFamily: "'Pretendard',sans-serif" });
  } catch (e) { box.remove(); throw e; }
  map.touchZoomRotate.disableRotation();
  const at = () => { const c = map.getCenter().wrap(); return { lat: c.lat, lng: c.lng }; };
  const tell = () => onMove(at(), map.getZoom());
  map.on('moveend', tell);
  let ok = false;
  await new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('map')), 12000);
    // 지도 정보 자체를 못 받았으면 오래 기다리지 않는다 (조각 몇 장 실패는 넘어간다)
    map.on('error', (e) => { if (!ok && (!navigator.onLine || (e.sourceId === 'o' && !e.tile))) { clearTimeout(timer); rej(new Error('offline')); } });
    map.once('load', () => { clearTimeout(timer); ok = map.isSourceLoaded('o') || navigator.onLine; if (ok) res(); else rej(new Error('map')); });
  }).catch((e) => { map.remove(); box.remove(); throw e; });
  box.classList.add('on');
  stops.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pmdot'; b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}번 ${s.name || ''}`);
    b.addEventListener('click', (e) => { e.stopPropagation(); onStop(i); });
    new window.maplibregl.Marker({ element: b }).setLngLat([s.lng, s.lat]).addTo(map);
  });
  const cr = document.createElement('small');
  cr.className = 'mcredit'; cr.textContent = '© OpenStreetMap';
  box.appendChild(cr);
  tell();
  return { zoom: (d) => map.easeTo({ zoom: Math.round((map.getZoom() + d * 1.5) * 2) / 2, duration: calm() ? 0 : 260 }), end: () => { map.remove(); box.remove(); } };
}
