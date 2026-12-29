// 내 루트 저장 (여러 개). 사진 미리보기까지 담으면 localStorage(약 5MB)로는 금방 모자라서 IndexedDB에 둔다.
// 화면은 메모리에 있는 목록을 바로 쓰고, 저장은 뒤에서 한다. 저장이 막힌 브라우저에서도 창이 열려 있는 동안은 그대로 쓸 수 있다.
const LS_OLD = 'rl1.mine', LS_ALL = 'rl1.trips'; // 예전에 하나만 두던 자리 / IndexedDB를 못 쓸 때 두는 자리
let list = [];
let db = null;

const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const table = (mode) => db.transaction('trips', mode).objectStore('trips');
const readLs = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const dropLs = (k) => { try { localStorage.removeItem(k); } catch { /* 저장 막힘 */ } };
const lighter = (t, n) => ({ ...t, stops: t.stops.map((s) => ({ ...s, thumbs: (s.thumbs || []).slice(0, n) })) });
const order = () => list.sort((a, b) => b.made - a.made);

function openDb() {
  const r = indexedDB.open('rootlog', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('trips', { keyPath: 'id' });
  return done(r);
}

async function write(t) {
  if (db) { try { await done(table('readwrite').put(t)); return true; } catch { /* 아래로 */ } }
  for (const n of [12, 2, 1, 0]) {
    try { localStorage.setItem(LS_ALL, JSON.stringify(list.map((x) => lighter(x, n)))); return true; } catch { /* 사진을 줄여서 다시 */ }
  }
  return false;
}

/** 앱을 열 때 한 번. 예전 방식으로 저장된 루트도 옮겨 온다 (옮긴 게 확인된 뒤에만 옛 자리를 비운다) */
export async function loadTrips() {
  let rows = [];
  try { db = await within(openDb(), 1200); rows = await within(done(table('readonly').getAll()), 1500); } catch { db = null; }
  const have = new Set([...rows, ...list].map((t) => t.id));
  const side = (Array.isArray(readLs(LS_ALL)) ? readLs(LS_ALL) : []).filter((t) => t?.id && t.stops?.length && !have.has(t.id));
  const old = readLs(LS_OLD);
  if (old?.stops?.length) side.push({ ...old, id: newId(), made: old.stops[0]?.arrive ? Math.min(old.stops[0].arrive, Date.now()) : 1 });
  list = [...list, ...rows.filter((t) => t?.stops?.length), ...side];
  order();
  if (side.length) {
    let ok = true;
    for (const t of side) ok = (await write(t)) && ok;
    if (ok) { dropLs(LS_OLD); if (db) dropLs(LS_ALL); }
  }
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const trips = () => list;
export const tripById = (id) => list.find((t) => t.id === id) || null;

const wait = new Map(); // 이름을 적는 동안에는 글자마다 쓰지 않고 잠깐 모았다가 쓴다
function flush(id) {
  clearTimeout(wait.get(id));
  wait.delete(id);
  const t = tripById(id);
  return t ? write(t) : Promise.resolve(true);
}
/** 새 루트를 더하거나 고친다. slow면 조금 모았다가 저장 → 저장됐는지 */
export function putTrip(t, slow = false) {
  const i = list.findIndex((x) => x.id === t.id);
  if (i >= 0) list[i] = t; else { list.push(t); order(); }
  if (!slow) return flush(t.id);
  clearTimeout(wait.get(t.id));
  wait.set(t.id, setTimeout(() => flush(t.id), 300));
  return Promise.resolve(true);
}
export async function removeTrip(id) {
  clearTimeout(wait.get(id));
  wait.delete(id);
  list = list.filter((t) => t.id !== id);
  if (db) { try { await done(table('readwrite').delete(id)); return; } catch { /* 아래로 */ } }
  try { localStorage.setItem(LS_ALL, JSON.stringify(list.map((x) => lighter(x, 1)))); } catch { /* 저장 막힘 */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') for (const id of [...wait.keys()]) flush(id); });
