// 위치·시간 계산에 쓰는 순수 함수 모음 (DOM 의존 없음 → Node 테스트 가능)

const EARTH_R = 6371008.8;

/** 실제 도로는 직선보다 돌아가므로 직선거리에 곱하는 보정계수 */
export const DETOUR = 1.3;

/** 두 좌표 사이 직선거리(m) */
export function distM(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function centroid(points) {
  const n = points.length;
  return {
    lat: points.reduce((s, p) => s + p.lat, 0) / n,
    lng: points.reduce((s, p) => s + p.lng, 0) / n,
  };
}

const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 한국 시간 기준 날짜 키 (YYYY-MM-DD) */
export function dayKey(ms) {
  return dayFmt.format(new Date(ms));
}

/** 한국 시간 기준 월 (1~12) */
export function monthOf(ms) {
  return Number(dayKey(ms).slice(5, 7));
}

/** 재현 가능한 의사난수 (시드 고정) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 좌표를 m 단위로 흔들기 (같은 장소에서 찍은 사진의 GPS 오차 흉내) */
export function jitter(lat, lng, maxM, rng) {
  const r = maxM * Math.sqrt(rng());
  const th = rng() * Math.PI * 2;
  const dLat = (r * Math.cos(th)) / 111320;
  const dLng = (r * Math.sin(th)) / (111320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

/** 개인정보 보호용: 좌표를 약 1km 격자로 뭉개기 */
export function blurCoord(p) {
  return { lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 };
}

export const round1 = (x) => Math.round(x * 10) / 10;
