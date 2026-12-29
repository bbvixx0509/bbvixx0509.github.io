// 여행 분석 엔진: 사진(위치·시간) → 방문 장소 · 체류시간 · 이동 경로 · 이동수단
// DOM 의존 없음 → tests/analyze.test.mjs 에서 Node로 검증
import { distM, centroid, dayKey, DETOUR, round1 } from './geo.js?v=1228i';
import { matchPoi, poiById, regionOf, CATEGORIES } from './pois.js?v=1228i';
import { fmtDur, fmtKm, daysLabel } from './format.js?v=1228i';

/** 등록 장소가 아닌 곳에서 "같은 장소"로 묶는 반경(m) */
export const CLUSTER_RADIUS_M = 250;
/** 장소 반경을 살짝 벗어난 사진(GPS 오차)도 같은 장소로 붙이는 배율 */
const SNAP_FACTOR = 1.8;
/** 위치 없는 사진을 촬영 시각으로 붙일 때 허용 범위(분) */
const TIME_ATTACH_MARGIN_MIN = 30;
const TIME_ATTACH_MAX_MIN = 180;

// 색은 데이터 시각화 기본 팔레트의 1~4번 슬롯 순서(색약 대비 검증된 순서)
export const MODES = {
  car: { label: '자가용·택시', short: '차량', emoji: '🚗', color: '#2a78d6' },
  bus: { label: '버스', short: '버스', emoji: '🚌', color: '#eb6834' },
  walk: { label: '도보', short: '도보', emoji: '🚶', color: '#1baf7a', dash: '1 7' },
  bike: { label: '레일바이크·자전거', short: '자전거', emoji: '🚲', color: '#eda100' },
};
export const MODE_KEYS = Object.keys(MODES);

/** 알려진 특수 구간 (지역 지식) */
const CORRIDORS = [
  {
    a: 'gungchon',
    b: 'yonghwa',
    mode: 'bike',
    reason: '궁촌–용화 해양레일바이크 구간이라 레일바이크로 인식했어요',
  },
];

const hasGeo = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng);
const hasTime = (p) => Number.isFinite(p.time);

/**
 * 사진 목록을 분석해 여행 루트를 만든다.
 * @param {Array<{id:string, lat?:number, lng?:number, time?:number}>} photos
 */
export function analyzePhotos(photos) {
  const located = [];
  const timeOnly = [];
  const geoOnly = [];
  const unplaced = [];
  for (const p of photos) {
    if (hasGeo(p) && hasTime(p)) located.push(p);
    else if (hasTime(p)) timeOnly.push(p);
    else if (hasGeo(p)) geoOnly.push(p);
    else unplaced.push(p.id);
  }
  located.sort((a, b) => a.time - b.time);

  // 1) 시간 순으로 훑으며 같은 장소에서 찍은 사진끼리 묶기
  const clusters = [];
  for (const p of located) {
    const m = matchPoi(p.lat, p.lng);
    const last = clusters[clusters.length - 1];
    if (last && belongs(last, p, m)) last.photos.push(p);
    else clusters.push({ poi: m ? m.poi : null, photos: [p] });
  }
  const stops = clusters.map((c, i) => makeStop(c, i));

  // 2) 위치 없는 사진 → 촬영 시각으로 장소 찾기
  const assignedByTime = [];
  for (const p of timeOnly) {
    const s = stopByTime(stops, p.time);
    if (s) {
      s.photoIds.push(p.id);
      assignedByTime.push(p.id);
    } else unplaced.push(p.id);
  }
  // 3) 시간 없는 사진 → 가까운 장소에 붙이기 (1km 이내)
  for (const p of geoOnly) {
    let best = null;
    for (const s of stops) {
      const d = distM(s, p);
      if (d <= 1000 && (!best || d < best.d)) best = { s, d };
    }
    if (best) best.s.photoIds.push(p.id);
    else unplaced.push(p.id);
  }
  const timeOf = new Map(photos.map((p) => [p.id, hasTime(p) ? p.time : Infinity]));
  for (const s of stops) s.photoIds.sort((a, b) => timeOf.get(a) - timeOf.get(b));

  let unnamed = 1;
  for (const s of stops) if (!s.poiId) s.name = `이름 없는 장소 ${unnamed++}`;

  return finalize({ stops, unplaced, assignedByTime, photoCount: photos.length });
}

/** 정지 지점·구간이 바뀌었을 때(사용자 수정) 통계와 요약을 다시 계산 */
export function finalize({ stops, overrides = {}, unplaced = [], assignedByTime = [], photoCount }) {
  const segments = buildSegments(stops, overrides);
  const stats = computeStats(stops, segments);
  const region = majorityRegion(stops);
  return {
    stops,
    segments,
    stats,
    region,
    unplaced,
    assignedByTime,
    photoCount: photoCount ?? stops.reduce((n, s) => n + s.photoIds.length, 0),
    title: suggestTitle(region, stops, stats),
    summary: summarize(stops, stats),
  };
}

function belongs(cluster, p, m) {
  if (cluster.poi) {
    if (m) return m.poi.id === cluster.poi.id;
    return distM(cluster.poi, p) <= cluster.poi.r * SNAP_FACTOR;
  }
  if (m) return false;
  return distM(centroid(cluster.photos), p) <= CLUSTER_RADIUS_M;
}

function makeStop(c, i) {
  const times = c.photos.map((p) => p.time);
  const arrive = Math.min(...times);
  const depart = Math.max(...times);
  const center = c.poi ? { lat: c.poi.lat, lng: c.poi.lng } : centroid(c.photos);
  const category = c.poi ? c.poi.cat : '기타';
  const spanMin = (depart - arrive) / 60000;
  const dwellEstimated = c.photos.length < 2 || spanMin < 5;
  return {
    id: `s${i + 1}`,
    poiId: c.poi ? c.poi.id : null,
    name: c.poi ? c.poi.name : '',
    category,
    region: c.poi ? c.poi.region : regionOf(center.lat, center.lng),
    lat: center.lat,
    lng: center.lng,
    arrive,
    depart,
    dwellMin: dwellEstimated ? CATEGORIES[category].dwell : Math.round(spanMin),
    dwellEstimated,
    photoIds: c.photos.map((p) => p.id),
  };
}

function stopByTime(stops, t) {
  const margin = TIME_ATTACH_MARGIN_MIN * 60000;
  const inside = stops.find((s) => t >= s.arrive - margin && t <= s.depart + margin);
  if (inside) return inside;
  let best = null;
  for (const s of stops) {
    const gap = Math.min(Math.abs(t - s.arrive), Math.abs(t - s.depart));
    if (!best || gap < best.gap) best = { s, gap };
  }
  return best && best.gap <= TIME_ATTACH_MAX_MIN * 60000 ? best.s : null;
}

/**
 * 두 장소 사이 이동수단 추정.
 * 사진 간 시간 간격에는 "마지막 사진 이후 머문 시간 + 도착 후 첫 사진까지"가 섞여 있으므로
 * 간격의 30%(최대 15분)를 빼서 실제 이동시간으로 본다.
 */
export function inferMode({ routeKm, gapMin, fromPoi, toPoi }) {
  const corridor = CORRIDORS.find(
    (c) => (c.a === fromPoi && c.b === toPoi) || (c.a === toPoi && c.b === fromPoi),
  );
  if (corridor) return { mode: corridor.mode, confidence: 'high', reason: corridor.reason, speedKmh: null };

  if (routeKm < 0.8) {
    return { mode: 'walk', confidence: 'high', reason: `${fmtKm(routeKm)} 근거리라 도보로 판단했어요`, speedKmh: null };
  }
  if (!(gapMin > 0)) {
    return {
      mode: routeKm < 2 ? 'walk' : 'car',
      confidence: 'low',
      reason: '촬영 시각이 겹쳐 속도를 계산할 수 없어요',
      speedKmh: null,
    };
  }
  if (gapMin > 360) {
    return {
      mode: routeKm < 2 ? 'walk' : 'car',
      confidence: 'low',
      reason: '이동 사이 공백이 길어(숙박·휴식 등) 속도로 판단하기 어려워요',
      speedKmh: null,
    };
  }
  const travelMin = Math.max(1, gapMin - Math.min(gapMin * 0.3, 15));
  const speed = routeKm / (travelMin / 60);
  const v = Math.round(speed);
  if (speed <= 6) {
    if (routeKm <= 3) {
      return { mode: 'walk', confidence: speed <= 5 ? 'high' : 'medium', reason: `평균 ${v}km/h · 걷는 속도예요`, speedKmh: speed };
    }
    return {
      mode: 'bus',
      confidence: 'low',
      reason: `평균 ${v}km/h로 느리지만 거리가 ${fmtKm(routeKm)}라 대기 시간을 포함한 대중교통으로 추정했어요`,
      speedKmh: speed,
    };
  }
  if (speed <= 20) {
    return {
      mode: 'bus',
      confidence: speed > 17 ? 'low' : 'medium',
      reason: `평균 ${v}km/h · 정차와 대기를 포함한 버스 속도대예요`,
      speedKmh: speed,
    };
  }
  return { mode: 'car', confidence: speed > 28 ? 'high' : 'medium', reason: `평균 ${v}km/h · 차량 이동 속도예요`, speedKmh: speed };
}

/**
 * 연속된 장소 사이 구간 생성.
 * 보정 규칙: 같은 날 확실한 차량 이동이 먼저 나왔다면, 그 뒤의 애매한 "버스" 구간은 차량으로 본다.
 * @param overrides 사용자가 직접 고른 이동수단 { "s1>s2": "walk" }
 */
export function buildSegments(stops, overrides = {}) {
  const segs = [];
  const carDays = new Set();
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    const straightKm = distM(a, b) / 1000;
    const routeKm = round1(Math.max(straightKm * DETOUR, 0.05));
    const gapMin = (b.arrive - a.depart) / 60000;
    let inf = inferMode({ routeKm, gapMin, fromPoi: a.poiId, toPoi: b.poiId });
    const day = dayKey(b.arrive);
    const key = `${a.id}>${b.id}`;
    const userMode = overrides[key];
    let corrected = false;
    if (inf.mode === 'bus' && inf.confidence !== 'high' && carDays.has(day)) {
      inf = { ...inf, mode: 'car', reason: `${inf.reason} → 같은 날 앞선 차량 이동을 반영해 차량으로 보정했어요` };
      corrected = true;
    }
    // 확실한 차량 이동(자동 판정 또는 사용자가 직접 고른 차량)은 그날 이후 구간 보정의 근거가 된다
    const finalMode = userMode || inf.mode;
    if (finalMode === 'car' && (userMode || inf.confidence !== 'low')) carDays.add(day);
    segs.push({
      key,
      from: a.id,
      to: b.id,
      routeKm,
      gapMin: Math.round(gapMin),
      autoMode: inf.mode,
      mode: userMode || inf.mode,
      userSet: Boolean(userMode),
      confidence: inf.confidence,
      reason: inf.reason,
      corrected,
    });
  }
  return segs;
}

export function computeStats(stops, segments) {
  const modeKm = Object.fromEntries(MODE_KEYS.map((k) => [k, 0]));
  let routeKm = 0;
  for (const s of segments) {
    routeKm += s.routeKm;
    modeKm[s.mode] = round1(modeKm[s.mode] + s.routeKm);
  }
  const days = new Set();
  for (const s of stops) {
    days.add(dayKey(s.arrive));
    days.add(dayKey(s.depart));
  }
  const durationMin = stops.length ? (stops[stops.length - 1].depart - stops[0].arrive) / 60000 : 0;
  return {
    stopCount: stops.length,
    routeKm: round1(routeKm),
    durationMin: Math.round(durationMin),
    days: days.size,
    nights: Math.max(0, days.size - 1),
    modeKm,
  };
}

function majorityRegion(stops) {
  const count = {};
  for (const s of stops) count[s.region] = (count[s.region] || 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || '기타';
}

export function themesOf(stops) {
  const count = {};
  for (const s of stops) {
    const t = CATEGORIES[s.category]?.theme;
    if (t) count[t] = (count[t] || 0) + 1;
  }
  return Object.entries(count)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([t]) => t);
}

export function suggestTitle(region, stops, stats) {
  if (!stops.length) return '새 여행 기록';
  const themes = themesOf(stops);
  return `${region} ${daysLabel(stats)} ${themes.length ? `${themes.join('·')} ` : ''}여행`;
}

export function summarize(stops, stats) {
  if (!stops.length) return '';
  const first = stops[0].name;
  const last = stops[stops.length - 1].name;
  const visits = stops.filter((s) => s.category !== '숙박');
  const longest = visits.slice().sort((a, b) => b.dwellMin - a.dwellMin)[0];
  const opening =
    stops.length === 1
      ? `${first}에 다녀온 ${daysLabel(stats)} 여행이에요.`
      : `${first}에서 출발해 ${last}까지 ${stops.length}곳을 둘러본 ${daysLabel(stats)} 여행이에요.`;
  const longestText = longest ? `가장 오래 머문 곳은 ${longest.name}(${fmtDur(longest.dwellMin)})이에요.` : '';
  let detail = longestText;
  if (stats.routeKm > 0) {
    detail = longest
      ? `총 ${fmtKm(stats.routeKm)}를 이동했고, ${longestText}`
      : `총 ${fmtKm(stats.routeKm)}를 이동했어요.`;
  }
  return [opening, detail].filter(Boolean).join(' ');
}

export { poiById };
