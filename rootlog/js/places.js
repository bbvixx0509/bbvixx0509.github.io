// 사진 찍은 자리 근처의 가게·명소 이름 찾기.
// 지도를 그릴 때 받는 것과 같은 지도 조각(OpenStreetMap 데이터, 한 조각이 가로 2km쯤)을 받아서 이 기기 안에서 이름을 고른다.
// 사진의 정확한 위치는 어디에도 보내지 않는다.
import { isKorea } from './data.js?v=1228i';

const INFO = 'https://tiles.openfreemap.org/planet';
const Z = 14, N = 2 ** Z;

// ─────────────── 지도 조각(벡터 타일) 읽기: 필요한 층의 점과 이름만
const text = new TextDecoder();
/** 조각 안의 필드를 하나씩 fn(번호, 값)으로. 값은 숫자이거나 [시작, 끝] */
function fields(b, from, to, fn) {
  let p = from;
  const num = () => { let v = 0, m = 1, c; do { if (p >= to) throw new RangeError('tile'); c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
  while (p < to) {
    const k = num(), f = Math.floor(k / 8), w = k & 7;
    if (w === 0) fn(f, num());
    else if (w === 2) { const n = num(); if (p + n > to) throw new RangeError('tile'); fn(f, [p, p + n]); p += n; }
    else if (w === 5) p += 4;
    else if (w === 1) p += 8;
    else throw new RangeError('tile');
  }
}
function packed(b, [from, to], max = Infinity) {
  const out = [];
  let p = from;
  while (p < to && out.length < max) { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127 && p < to); out.push(v); }
  return out;
}
const zig = (v) => (v % 2 ? -(v + 1) / 2 : v / 2);
const NAMES = ['name:ko', 'name_en', 'name:en', 'name:latin', 'name', 'class', 'subclass', 'rank'];
/** → [{layer, x, y (조각 안에서 0~1), name, class, subclass, rank}] */
export function readTile(b, layers = ['poi', 'park', 'place', 'mountain_peak', 'aerodrome_label']) {
  const out = [];
  fields(b, 0, b.length, (f, at) => {
    if (f !== 3) return;
    let layer = '', extent = 4096;
    const feats = [], keys = [], vals = [];
    fields(b, at[0], at[1], (g, v) => {
      if (g === 1) layer = text.decode(b.subarray(v[0], v[1]));
      else if (g === 2) feats.push(v);
      else if (g === 3) keys.push(text.decode(b.subarray(v[0], v[1])));
      else if (g === 4) vals.push(v);
      else if (g === 5) extent = v;
    });
    if (!layers.includes(layer)) return;
    const value = (v) => { let r = null; fields(b, v[0], v[1], (h, x) => { r = h === 1 ? text.decode(b.subarray(x[0], x[1])) : h === 6 ? zig(x) : typeof x === 'number' ? x : r; }); return r; };
    for (const ft of feats) {
      let type = 0, tags = [], geo = null;
      fields(b, ft[0], ft[1], (g, v) => { if (g === 2) tags = packed(b, v); else if (g === 3) type = v; else if (g === 4) geo = v; });
      if (type !== 1 || !geo) continue; // 점만 (이름표 자리)
      const [, dx, dy] = packed(b, geo, 3), o = { layer, x: zig(dx) / extent, y: zig(dy) / extent };
      for (let i = 0; i + 1 < tags.length; i += 2) { const k = keys[tags[i]]; if (NAMES.includes(k) && vals[tags[i + 1]]) o[k] = value(vals[tags[i + 1]]); }
      if (o.name || o['name:ko']) out.push(o);
    }
  });
  return out;
}

// ─────────────── 이름 고르기
/** 여행지로 적을 만한 곳일수록 앞으로 (거리에 곱하는 값, 찾는 범위 m) */
const SIGHT = [0.4, 320], TOWN = [0.6, 200], FOOD = [0.8, 130], PLAIN = [1.3, 110], DULL = [2.6, 90];
const KIND = {};
for (const [w, list] of [
  [SIGHT, 'attraction museum castle stadium zoo aquarium theme_park gallery arts_centre theatre viewpoint garden harbor golf ruins archaeological_site park national_park nature_reserve protected_area'],
  [TOWN, 'mall department_store marketplace place_of_worship christian buddhist shinto railway station subway halt ferry_terminal'],
  [FOOD, 'monument cafe restaurant fast_food bar beer pub bakery ice_cream food_court library books confectionery deli'],
  [PLAIN, 'shop grocery clothing_store alcohol_shop lodging cinema campsite swimming cemetery art_gallery artwork music'],
  [DULL, 'school university college hospital town_hall townhall community_centre bank post office government police convenience supermarket'],
]) for (const k of list.split(' ')) KIND[k] = w;
// 여행 사진의 장소로 적을 일이 거의 없는 것들
const SKIP = new Set('bus entrance atm parking bicycle_parking bicycle_rental motorcycle_parking motorcycle toilets waste_basket recycling bench shelter drinking_water telephone fuel car car_repair taxi gate lift_gate bollard toll_booth picnic_site playground pitch fire_station courthouse subway_entrance train_station_entrance bus_stop bus_station tram_stop information hairdresser beauty massage estate_agent company kindergarten dentist doctors clinic pharmacy chemist optician laundry dry_cleaning hardware electronics mobile_phone stationery tobacco veterinary post_office ticket travel_agency furniture diplomatic association research educational_institution'.split(' '));
const LABEL = { cafe: '카페', restaurant: '식당', fast_food: '식당', bar: '바', beer: '펍', pub: '펍', bakery: '빵집', ice_cream: '아이스크림', museum: '박물관', art_gallery: '미술관', attraction: '명소', castle: '성·궁', park: '공원', garden: '정원', place_of_worship: '성당·절', christian: '성당·교회', buddhist: '절', shinto: '신사', halt: '역', station: '역', lodging: '숙소', railway: '역', ferry_terminal: '선착장', shop: '가게', mall: '쇼핑', artwork: '작품', gallery: '미술관', town_hall: '관공서', school: '학교', grocery: '가게', clothing_store: '가게', theatre: '공연장', stadium: '경기장', monument: '기념물', marketplace: '시장', library: '도서관', books: '서점', zoo: '동물원', harbor: '항구', viewpoint: '전망대', aquarium: '수족관', theme_park: '놀이공원', railway_station: '역', arts_centre: '공연장' };

const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40);
/** 한국어 이름 → 영어 이름 → 그 나라 이름 */
const nameOf = (o) => clean(o['name:ko'] || (/[가-힣]/.test(o.name || '') ? o.name : '') || o.name_en || o['name:en'] || o['name:latin'] || o.name);

const spot = (lat, lng) => { const r = (lat * Math.PI) / 180; return [((lng + 180) / 360) * N, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N]; };
const sizeAt = (lat) => (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N; // 조각 한 칸의 가로 길이(m)

const back = (x, y) => ({ lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI, lng: (x / N) * 360 - 180 });

/** 조각들에서 후보를 고른다 → [{name, label, m(거리), lat, lng}] (앞에 있을수록 그럴듯한 곳) */
export function pickNames(tiles, lat, lng, max = 4) {
  const [px, py] = spot(lat, lng), size = sizeAt(lat), best = new Map();
  const abroad = !isKorea({ lat, lng });
  let area = null;
  for (const { x, y, items } of tiles) {
    for (const o of items) {
      const m = Math.hypot(x + o.x - px, y + o.y - py) * size, name = nameOf(o);
      if (!name) continue;
      if (o.layer === 'place') {
        const lim = { neighbourhood: 900, quarter: 1300, suburb: 1800, village: 1500, hamlet: 900, island: 1500 }[o.class];
        if (lim && m < lim && (!area || m < area.m)) area = { name, ...back(x + o.x, y + o.y), label: '동네', m };
        continue;
      }
      if (SKIP.has(o.subclass) || SKIP.has(o.class)) continue;
      const kind = o.layer === 'park' ? 'park' : o.layer === 'mountain_peak' ? 'viewpoint' : KIND[o.subclass] ? o.subclass : o.class;
      let [w, reach] = KIND[kind] || PLAIN;
      // 해외인데 한국어 이름까지 있는 곳은 널리 알려진 곳이다 (센소지, 움베르토 1세 갤러리아)
      if (abroad && o['name:ko'] && w !== DULL) { w = Math.min(w, 0.3); reach = 320; }
      if (m > reach) continue;
      if (!/[A-Za-z가-힣]/.test(name)) w *= 1.6; // 읽기 어려운 글자뿐인 이름은 조금 뒤로
      const s = (m + 12) * w, old = best.get(name);
      if (!old || s < old.s) best.set(name, { name, ...back(x + o.x, y + o.y), label: LABEL[o.subclass] || LABEL[o.class] || LABEL[kind] || '', m, s });
    }
  }
  const out = [...best.values()].sort((a, b) => a.s - b.s).slice(0, max);
  if (area && out.length < 3 && !best.has(area.name)) out.push(area);
  return out.map(({ name, label, m, lat: a, lng: b }) => ({ name, label, m: Math.round(m), lat: a, lng: b }));
}

// ─────────────── 받아 오기 (같은 조각은 한 번만)
let info = null;
const got = new Map();
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const template = () => (info ||= limit(fetch(INFO), 8000).then((r) => r.json()).then((j) => j.tiles[0]).catch((e) => { info = null; throw e; }));
function tileAt(x, y) {
  const k = `${x}/${y}`;
  if (!got.has(k)) {
    got.set(k, template()
      .then((t) => limit(fetch(t.replace('{z}', Z).replace('{x}', x).replace('{y}', y)), 9000))
      .then(async (r) => { if (!r.ok) throw new Error('tile'); return { x, y, items: r.status === 204 ? [] : readTile(new Uint8Array(await r.arrayBuffer())) }; })
      .catch((e) => { got.delete(k); throw e; }));
    if (got.size > 40) got.delete(got.keys().next().value);
  }
  return got.get(k);
}
/** 이 자리 근처의 이름 후보. 인터넷이 없거나 못 받으면 빈 목록 */
export async function namesNear(lat, lng, max = 4) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85) return [];
  const [px, py] = spot(lat, lng), d = 130 / sizeAt(lat), need = new Map();
  for (const ax of [-d, d]) for (const ay of [-d, d]) { const x = Math.floor(px + ax), y = Math.floor(py + ay); need.set(`${x}/${y}`, [((x % N) + N) % N, y]); }
  const res = await Promise.allSettled([...need.values()].map(([x, y]) => tileAt(x, y)));
  const ok = res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  return ok.length ? pickNames(ok, lat, lng, max) : [];
}
