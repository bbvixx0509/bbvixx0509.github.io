// 카카오맵 지도. config.js에 JavaScript 키가 있고 루트가 한국 안일 때만 켠다.
// 키가 없거나, 등록 안 된 주소에서 열었거나, 불러오기에 실패하면 화면에 이미 그려 둔 그림 지도가 그대로 남는다.
import { KAKAO_JS_KEY } from './config.js?v=1228i';
import { paintOf } from './metro.js?v=1228i';
import { isKorea } from './data.js?v=1228i';

let state = KAKAO_JS_KEY ? 'idle' : 'off'; // off | idle | loading | ready | fail
let loading = null;

function loadKakao() {
  if (state === 'ready') return Promise.resolve();
  if (state === 'off' || state === 'fail') return Promise.reject(new Error(state));
  if (!loading) {
    state = 'loading';
    loading = new Promise((res, rej) => {
      const fail = () => { state = 'fail'; rej(new Error('kakao')); };
      const timer = setTimeout(fail, 9000);
      const sc = document.createElement('script');
      sc.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_JS_KEY)}&autoload=false`;
      sc.onload = () => {
        if (!window.kakao?.maps?.load) { clearTimeout(timer); fail(); return; }
        window.kakao.maps.load(() => { clearTimeout(timer); state = 'ready'; res(); });
      };
      sc.onerror = () => { clearTimeout(timer); fail(); };
      document.head.appendChild(sc);
    });
  }
  return loading;
}

// 화면을 다시 그려도 지도 위치·확대 상태가 유지되게, 만든 지도는 보관했다가 새 자리로 옮겨 붙인다
const cache = new Map();
const sigOf = (route) => route.stops.map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`).join('|');

const FIT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg>';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fitAll(entry) {
  const K = window.kakao.maps;
  const { map, route } = entry;
  if (route.stops.length === 1) {
    const s = route.stops[0];
    map.setLevel(4);
    map.setCenter(new K.LatLng(s.lat, s.lng));
    return;
  }
  const b = new K.LatLngBounds();
  for (const s of route.stops) b.extend(new K.LatLng(s.lat, s.lng));
  // 이름표가 핀 오른쪽에 붙고 오른쪽 위에 '전체 보기' 버튼이 있어서 그쪽 여백을 넉넉히 둔다
  map.setBounds(b, 68, 104, 44, 40);
}

/** 그림 지도와 같은 모양으로 살짝 휜 이동선 좌표 (거리에 비례해 휘고, 구간마다 휘는 방향을 바꾼다) */
function bentPath(a, b, k) {
  const K = window.kakao.maps;
  const c0 = Math.cos((a.lat * Math.PI) / 180);
  const x1 = a.lng * c0, y1 = a.lat, x2 = b.lng * c0, y2 = b.lat;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (!len) return [new K.LatLng(a.lat, a.lng), new K.LatLng(b.lat, b.lng)];
  const bend = len * 0.14 * (k % 2 ? -1 : 1);
  const cx = (x1 + x2) / 2 - (dy / len) * bend;
  const cy = (y1 + y2) / 2 + (dx / len) * bend;
  const out = [];
  for (let n = 0; n <= 16; n++) {
    const t = n / 16, u = 1 - t;
    out.push(new K.LatLng(u * u * y1 + 2 * u * t * cy + t * t * y2, (u * u * x1 + 2 * u * t * cx + t * t * x2) / c0));
  }
  return out;
}

/** 지금 확대 수준에서 너무 붙은 핀은 살짝 비켜 놓고, 겹치는 이름표는 숨긴다 (고른 핀·지금 갈 곳이 먼저) */
const OFFS = [[0, 0]];
for (const r of [36, 60]) for (let t = 0; t < 8; t++) { const a = (Math.PI / 4) * t - Math.PI / 4; OFFS.push([Math.cos(a) * r, Math.sin(a) * r]); }
function declutter(entry) {
  const K = window.kakao.maps;
  const pr = entry.map.getProjection?.();
  if (!pr || !entry.pins.length) return;
  const order = entry.pins.slice().sort((a, b) => b.pri - a.pri || a.i - b.i);
  const dots = [], rects = [];
  const hitsRect = (x, y, rad, q) => x + rad > q[0] && x - rad < q[2] && y + rad > q[1] && y - rad < q[3];
  const free = (x, y) => !dots.some((d) => Math.hypot(d[0] - x, d[1] - y) < 34) && !rects.some((q) => hitsRect(x, y, 16, q));
  for (const p of order) {
    const s = entry.route.stops[p.i];
    const pt = pr.containerPointFromCoords(new K.LatLng(s.lat, s.lng));
    const [dx, dy] = OFFS.find(([ox, oy]) => free(pt.x + ox, pt.y + oy)) || [0, 0];
    const x = pt.x + dx, y = pt.y + dy;
    p.el.style.transform = dx || dy ? `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)` : '';
    dots.push([x, y]);
    if (p.el.querySelector('.ktag')) rects.push([x - 24, y - 46, x + 24, y - 18]);
    const w = p.el.querySelector('.klab')?.offsetWidth || 0;
    const box = [x + 20, y - 13, x + 22 + w, y + 13];
    const ok = !dots.some(([qx, qy]) => !(qx === x && qy === y) && hitsRect(qx, qy, 17, box))
      && !rects.some((q) => q[0] < box[2] && q[2] > box[0] && q[1] < box[3] && q[3] > box[1]);
    p.el.classList.toggle('klab-off', !ok);
    if (ok) rects.push(box);
  }
}

function draw(entry, opt) {
  const K = window.kakao.maps;
  const { map, route } = entry;
  entry.items.forEach((o) => o.setMap(null));
  entry.items = [];
  entry.pins = [];
  route.stops.forEach((s, i) => {
    if (i === 0) return;
    const path = bentPath(route.stops[i - 1], s, i);
    const mode = route.legs?.[i - 1]?.mode || 'walk';
    entry.items.push(new K.Polyline({ map, path, strokeWeight: 9, strokeColor: '#ffffff', strokeOpacity: 0.95, strokeStyle: 'solid', zIndex: 1 }));
    entry.items.push(new K.Polyline({ map, path, strokeWeight: 5, strokeColor: paintOf(route).on, strokeOpacity: 1, strokeStyle: mode === 'walk' ? 'shortdash' : 'solid', zIndex: 2 }));
  });
  const picked = opt.picked;
  route.stops.forEach((s, i) => {
    const pk = picked.indexOf(i);
    const cls = pk >= 0 ? 'picked' : i === opt.active && !picked.length ? 'active' : i < opt.done ? 'done' : '';
    const tag = pk < 0 ? '' : picked.length === 1 ? '도착' : pk === 0 ? '출발' : pk === picked.length - 1 ? '도착' : '경유';
    const name = s.name || `${i + 1}번째 장소`;
    const el = document.createElement('div');
    el.className = 'kpin-wrap';
    el.innerHTML = `<button type="button" class="kpin ${cls}" aria-label="${i + 1}번 ${esc(name)}">${i + 1}</button><span class="klab">${esc(name)}</span>${tag ? `<span class="ktag">${tag}</span>` : ''}`;
    const go = (e) => { e.preventDefault(); e.stopPropagation(); opt.onPin(i); };
    el.querySelector('.kpin').addEventListener('click', go);
    el.querySelector('.klab').addEventListener('click', go);
    entry.items.push(new K.CustomOverlay({ map, position: new K.LatLng(s.lat, s.lng), content: el, xAnchor: 0.5, yAnchor: 0.5, clickable: true, zIndex: pk >= 0 ? 10 : cls === 'active' ? 8 : 5 }));
    entry.pins.push({ i, el, pri: pk >= 0 ? 2 : cls === 'active' ? 1 : 0 });
  });
  declutter(entry);
}

/**
 * 화면에 있는 [data-kmap] 지도 자리에 카카오맵을 붙인다.
 * @param root 화면 루트
 * @param opt {routeOf(rid) → 루트, onPin(i) → 핀을 눌렀을 때}
 */
export function mountKmaps(root, opt) {
  const spots = [...root.querySelectorAll('[data-kmap]')];
  if (!spots.length || state === 'off' || state === 'fail') return;
  const korean = spots.filter((sp) => {
    const r = opt.routeOf(sp.dataset.rid);
    return r && r.stops.length && r.stops.every(isKorea);
  });
  if (!korean.length) return;
  if (state !== 'ready') {
    loadKakao().then(() => mountKmaps(root, opt)).catch(() => opt.onFail?.());
    return;
  }
  const K = window.kakao.maps;
  for (const sp of korean) {
    const route = opt.routeOf(sp.dataset.rid);
    const key = `${sp.dataset.kmap}:${sp.dataset.rid}:${sigOf(route)}`;
    let entry = cache.get(key);
    const fresh = !entry;
    if (fresh) {
      const el = document.createElement('div');
      el.className = 'kmap-canvas';
      sp.appendChild(el);
      const s0 = route.stops[0];
      const map = new K.Map(el, { center: new K.LatLng(s0.lat, s0.lng), level: 5, scrollwheel: sp.dataset.kmap === 'f' });
      entry = { el, map, route, items: [], pins: [], active: -1 };
      cache.set(key, entry);
      // 확대·이동이 끝날 때마다 겹침을 다시 정리한다
      K.event?.addListener(map, 'idle', () => declutter(entry));
      // 오래된 지도는 버린다 (화면 종류별로 몇 개만)
      if (cache.size > 6) { const [k0, e0] = cache.entries().next().value; e0.items.forEach((o) => o.setMap(null)); e0.el.remove(); cache.delete(k0); }
    } else {
      sp.appendChild(entry.el);
      entry.map.relayout();
    }
    entry.route = route; // 이름이 바뀌었을 수 있다
    sp.classList.add('kmap-on');
    if (!sp.querySelector('.mapfit')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mapfit';
      b.setAttribute('aria-label', '루트 전체 보기');
      b.innerHTML = FIT;
      b.addEventListener('click', (e) => { e.stopPropagation(); fitAll(entry); });
      sp.appendChild(b);
    }
    const picked = (sp.dataset.picked || '').split(',').filter(Boolean).map(Number);
    const done = Number(sp.dataset.done ?? -1);
    const active = Number(sp.dataset.active ?? -1);
    draw(entry, { picked, done, active, onPin: opt.onPin });
    if (fresh) { fitAll(entry); declutter(entry); }
    else if (active >= 0 && active !== entry.active && route.stops[active]) {
      const s = route.stops[active];
      entry.map.panTo(new K.LatLng(s.lat, s.lng));
    }
    entry.active = active;
  }
}

/** 이 루트를 카카오맵이 맡는지 (키가 있고, 실패하지 않았고, 한국 루트) */
export const kakaoTakes = (route) => state !== 'off' && state !== 'fail' && route.stops.every(isKorea);
