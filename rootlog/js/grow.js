// 내 루트 고치기의 계산: 날짜 세기, 장소 빼기·순서 바꾸기, 사진과 장소 더하기. 화면과 저장은 app.js가 한다
import { legBetween, routeKm } from './data.js?v=1228i';
import { dayKey, distM } from './engine/geo.js?v=1228i';

const DAY = 864e5, KEEP = 12; // 한 장소에 미리보기로 남기는 사진 수
const dateOf = (x) => Date.parse(dayKey(x));

/** 사진이 있는 날들(이른 날부터) */
export const daysOf = (stops) => [...new Set(stops.flatMap((s) => [s.arrive, s.depart].filter(Boolean).map(dateOf)))].sort((a, b) => a - b);
/** 여러 번의 여행 사진을 한꺼번에 고른 루트(한 달 넘게 벌어짐)인지. 이때는 'n박'이나 '517일차' 대신 사진이 있는 날만 센다 */
export const isApart = (t) => { if (t.src || t.noTime) return false; const d = daysOf(t.stops); return d.length > 1 && d[d.length - 1] - d[0] > 30 * DAY; };
export const countDays = (stops) => { const d = daysOf(stops); return !d.length ? 0 : isApart({ stops }) ? d.length : Math.round((d[d.length - 1] - d[0]) / DAY) + 1; };
/** 여행 첫날을 1로 센 날짜 번호. 시각을 모르는 곳은 바로 앞 장소와 같은 날로 본다 */
export function dayNums(t) {
  let now = 1;
  if (t.src || t.noTime || !t.stops.some((s) => s.arrive)) return t.stops.map((s) => (now = s.day || now));
  const all = daysOf(t.stops), far = isApart(t);
  return t.stops.map((s) => { if (s.arrive) { const d = dateOf(s.arrive); now = far ? all.indexOf(d) + 1 : Math.round((d - all[0]) / DAY) + 1; } return now; });
}

/** 장소 줄(items: {s 장소, i 원래 번호 | null 새 장소})로 이동·거리·일수를 다시 맞춘다. 붙어 있던 두 곳의 이동은 그대로 둔다 */
export function relink(t, items) {
  const stops = items.map((x) => x.s), car = t.legs.some((l) => l?.mode === 'car');
  const legs = items.slice(1).map((b, k) => {
    const a = items[k];
    if (a.i != null && b.i != null) {
      if (b.i === a.i + 1 && t.legs[a.i]) return t.legs[a.i];
      if (b.i === a.i - 1 && t.legs[b.i]) return t.legs[b.i];
    }
    return legBetween(a.s, b.s, '', car);
  });
  const all = items.length === t.stops.length && items.every((x) => x.i != null && x.s.arrive === t.stops[x.i].arrive);
  let days = t.days;
  if (t.days && !all) {
    if (t.src) {
      const was = dayNums(t);
      let now = 1;
      const left = items.map((x) => (now = x.i != null ? was[x.i] : x.s.day || now));
      days = Math.max(...left) - Math.min(...left) + 1;
    } else days = countDays(stops) || t.days;
  }
  return { stops, legs, days, km: routeKm(stops) };
}
/** 남길 장소(order: 지금 번호를 새 순서대로) */
export const rebuild = (t, order) => relink(t, order.map((i) => ({ s: t.stops[i], i })));

/** 한 장소에 사진을 더한다. times를 넘기지 않으면 도착·출발 시각은 그대로 둔다 */
function joined(s, f, moveTime = true) {
  const put = (k) => [...(s[k] || []), ...(f[k] || [])].slice(0, KEEP);
  const o = { ...s, count: (s.count || 0) + (f.count || 0), thumbs: put('thumbs'), times: put('times'), geos: put('geos') };
  if (moveTime && s.arrive && f.arrive) { o.arrive = Math.min(s.arrive, f.arrive); o.depart = Math.max(s.depart || s.arrive, f.depart || f.arrive); }
  return o;
}
const timed = (t) => !t.src && !t.noTime && t.stops.some((s) => s.arrive);
/** 찍은 시각에 맞는 자리. 시각을 모르면 맨 뒤 */
const slot = (items, at) => { if (!at) return items.length; const k = items.findIndex((x) => x.s.arrive && x.s.arrive > at); return k < 0 ? items.length : k; };

/** 나중에 고른 사진으로 찾은 장소(fresh)를 넣는다. 이미 있는 곳이면(150m 안, 같은 날) 그 장소에 사진만 더한다 → {patch, added, merged, end 맨 뒤에 넣은 수} */
export function addStops(t, fresh) {
  const items = t.stops.map((s, i) => ({ s, i })), clock = timed(t);
  let added = 0, merged = 0, end = 0;
  for (const f0 of fresh) {
    const f = clock ? f0 : { ...f0, arrive: null, depart: null };
    const same = items.map((x) => ({ x, m: distM(x.s, f) })).filter(({ x, m }) => m < 150 && (!x.s.arrive || !f.arrive || dayKey(x.s.arrive) === dayKey(f.arrive))).sort((a, b) => a.m - b.m)[0];
    if (same) { same.x.s = joined(same.x.s, f); merged += f.count; continue; }
    const k = slot(items, f.arrive);
    if (!f.arrive) end++;
    items.splice(k, 0, { s: f, i: null });
    added++;
  }
  return { patch: relink(t, items), added, merged, end };
}

/** 찍은 시각만 있는 사진: 그 시각에 있던 장소에 붙인다 (앞뒤 30분) → patch | null */
export function addByTime(t, photo) {
  if (!timed(t) || !photo.time) return null;
  const m = 30 * 60000, i = t.stops.findIndex((s) => s.arrive && photo.time >= s.arrive - m && photo.time <= (s.depart || s.arrive) + m);
  return i < 0 ? null : { stops: t.stops.map((s, k) => (k === i ? joined(s, shotOf(photo, false), false) : s)) };
}
const shotOf = (photo, geo) => ({ count: photo ? 1 : 0, thumbs: photo?.thumb ? [photo.thumb] : [], times: photo ? [photo.time || null] : [], geos: photo ? [geo] : [] });
/** 직접 고른 자리에 넣는다. where: {into 이미 있는 장소 번호} | {lat, lng, name} → {patch, at 들어간 번호, end 맨 뒤인지} */
export function addByHand(t, photo, where) {
  const shot = shotOf(photo, 'hand');
  if (where.into != null) return { patch: { stops: t.stops.map((s, k) => (k === where.into ? joined(s, shot, false) : s)) }, at: where.into, end: false };
  const time = timed(t) && photo?.time ? photo.time : null, items = t.stops.map((s, i) => ({ s, i })), at = slot(items, time);
  items.splice(at, 0, { s: { name: where.name || '', lat: where.lat, lng: where.lng, arrive: time, depart: time, ...shot }, i: null });
  return { patch: relink(t, items), at, end: !time };
}
