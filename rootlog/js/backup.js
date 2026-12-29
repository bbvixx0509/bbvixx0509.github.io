// 내 루트 백업 파일. 사진 미리보기까지 한 파일(JSON)에 담는다. 파일은 사용자가 가진 곳에만 저장된다.
// 불러올 때는 파일을 믿지 않고 하나씩 확인해서 아는 값만 옮긴다
import { PAINT } from './metro.js?v=1228i';

const FORMAT = 'rootlog-backup';
const MODES = ['walk', 'transit', 'car', 'bike'];

export const backupText = (trips) => JSON.stringify({ format: FORMAT, v: 1, made: new Date().toISOString(), trips });

const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const time = (v) => num(v, -2e12, 4.2e12) || null;
const int = (v, hi) => Math.round(num(v, 0, hi) ?? 0);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const image = (v) => (typeof v === 'string' && v.length < 600000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null);

function stopOf(s) {
  const lat = num(s?.lat, -90, 90), lng = num(s?.lng, -180, 180);
  if (lat == null || lng == null) return null;
  const o = { name: str(s.name, 80), lat, lng, arrive: time(s.arrive), depart: time(s.depart) || time(s.arrive), count: int(s.count, 9999), thumbs: list(s.thumbs, 12).map(image).filter(Boolean), times: list(s.times, 12).map(time), geos: list(s.geos, 12).map((g) => (g === 'hand' ? 'hand' : g !== false)) };
  if (s.day) o.day = Math.max(1, int(s.day, 999));
  return o;
}
function tripOf(t) {
  const stops = list(t?.stops, 300).map(stopOf);
  if (!stops.length || stops.includes(null) || !/^[a-z0-9]{4,24}$/.test(t.id || '')) return null;
  const legs = stops.slice(1).map((_, i) => { const l = t.legs?.[i]; return { mode: MODES.includes(l?.mode) ? l.mode : 'walk', min: int(l?.min, 6000) }; });
  const o = { id: t.id, made: num(t.made, 0, 4.2e12) || 1, title: str(t.title, 60) || '나의 여행 루트', stops, legs, km: num(t.km, 0, 50000) || 0, days: int(t.days, 999), total: int(t.total, 9999), located: int(t.located, 9999), dropped: int(t.dropped, 9999) };
  if (Object.hasOwn(PAINT, t.paint)) o.paint = t.paint;
  if (t.noTime === true) o.noTime = true;
  if (t.edited === true) o.edited = true;
  if (typeof t.src === 'string' && /^[\w-]{1,6000}$/.test(t.src)) o.src = t.src;
  const left = list(t.left, 12).map((p) => ({ thumb: image(p?.thumb), time: time(p?.time), lat: num(p?.lat, -90, 90), lng: num(p?.lng, -180, 180) }));
  if (left.length) o.left = left;
  return o;
}
/** 백업 파일의 글 → {trips, bad 읽지 못한 루트 수} | null(백업 파일이 아님) */
export function readBackup(text) {
  let o = null;
  try { o = JSON.parse(text); } catch { return null; }
  if (o?.format !== FORMAT || !Array.isArray(o.trips)) return null;
  const all = o.trips.slice(0, 500).map((t) => { try { return tripOf(t); } catch { return null; } });
  return { trips: all.filter(Boolean), bad: all.filter((t) => !t).length };
}
