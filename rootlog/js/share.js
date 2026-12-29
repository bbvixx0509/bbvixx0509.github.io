// 루트를 링크 하나에 담기. 서버 없이, 주소의 # 뒤에 장소 이름과 위치만 넣는다 (# 뒤는 서버로 전송되지 않는다).
// 사진·날짜·시각은 담지 않는다. 몇 일차인지와 이동수단만 함께 넣는다.
import { legBetween, routeKm } from './data.js?v=1228i';

const VER = 1, MAX = 60, NAME = 30, TITLE = 40;
// 순서를 바꾸면 이미 보낸 링크의 색과 이동수단이 달라진다. 새 값은 뒤에만 더하기
const PAINTS = ['azure', 'red', 'green', 'yellow', 'magenta', 'black', 'pink', 'violet', 'orange', 'sky', 'mint', 'taxi', 'blau', 'neon'];
const MODES = ['walk', 'transit', 'car', 'bike'];

// 보이지 않는 글자와 글 방향을 뒤집는 글자는 뺀다
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, n);
const sum = (b, end) => { let a = 1, c = 0; for (let i = 0; i < end; i++) { a = (a + b[i]) % 251; c = (c + a) % 251; } return [a, c]; };

/** @param r {title, days, paint 색 이름, stops:[{name, lat, lng, day}], legs:[{mode}]} → 주소에 넣을 글자 */
export function packRoute(r) {
  const b = [];
  const num = (v) => { while (v > 127) { b.push((v % 128) + 128); v = Math.floor(v / 128); } b.push(v); };
  const sig = (v) => num(v < 0 ? -v * 2 - 1 : v * 2);
  const str = (s) => { b.push(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); b.push(c & 255, c >> 8); } };
  b.push(VER, Math.max(0, PAINTS.indexOf(r.paint)), Math.min(99, r.days || 0), Math.min(MAX, r.stops.length));
  str(clean(r.title, TITLE));
  let la = 0, ln = 0;
  r.stops.slice(0, MAX).forEach((s, i) => {
    const y = Math.round(s.lat * 1e5), x = Math.round(s.lng * 1e5);
    sig(y - la); sig(x - ln); la = y; ln = x;
    b.push(Math.max(1, Math.min(99, s.day || 1)), Math.max(0, MODES.indexOf(r.legs?.[i]?.mode)));
    str(clean(s.name, NAME));
  });
  b.push(...sum(b, b.length));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const memo = new Map();
/** 링크의 글자 → 루트. 잘렸거나 이상하면 null. 남이 만든 값이라 하나하나 확인한다 */
export function openRoute(text) {
  if (memo.has(text)) return memo.get(text);
  let r = null;
  try { r = unpack(text); } catch { r = null; }
  memo.set(text, r);
  return r;
}
function unpack(text) {
  if (text.length > 8000 || !/^[\w-]+$/.test(text)) return null;
  const b = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const end = b.length - 2, [p, q] = sum(b, end);
  if (end < 5 || b[end] !== p || b[end + 1] !== q || b[0] !== VER) return null;
  let i = 1;
  const byte = () => { if (i >= end) throw new Error('short'); return b[i++]; };
  const num = () => { let v = 0, k = 1; for (;;) { const c = byte(); v += (c & 127) * k; if (c < 128) return v; k *= 128; if (k > 2 ** 35) throw new Error('long'); } };
  const sig = () => { const v = num(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const str = () => { let s = ''; for (let n = byte(); n > 0; n--) { const lo = byte(); s += String.fromCharCode(lo | (byte() << 8)); } return s; };
  const paint = PAINTS[byte()] || PAINTS[0], days = byte(), n = byte(), title = clean(str(), TITLE) || '여행 루트';
  if (n < 1 || n > MAX) return null;
  const stops = [], modes = [];
  let la = 0, ln = 0;
  for (let k = 0; k < n; k++) {
    la += sig(); ln += sig();
    const lat = la / 1e5, lng = ln / 1e5, day = Math.max(1, Math.min(99, byte()));
    modes.push(MODES[byte()] || 'walk');
    const name = clean(str(), NAME);
    if (Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
    stops.push({ name: name || `${k + 1}번째 장소`, named: Boolean(name), lat, lng, day });
  }
  if (i !== end) return null;
  return { id: `s-${text}`, shared: true, title, days, paint, stops, legs: stops.slice(1).map((s, k) => legBetween(stops[k], s, modes[k])), km: routeKm(stops) };
}
