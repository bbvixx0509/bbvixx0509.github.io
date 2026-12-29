// 루트 목록. real: 직접 다녀온 루트 / sample: 예시 루트(장소 위치는 실제, 순서·일정은 시안용)
import { distM, DETOUR } from './engine/geo.js?v=1228i';
import { SAMPLES } from './samples.js?v=1228i';

// mode: walk(도보) · transit(대중교통) · car(차량)
/** 직접 찍은 사진: img/이름.jpg(네모)와 img/이름-w.jpg(가로) */
const shot = (n) => ({ thumbs: [`img/${n}.jpg`], photo: `img/${n}-w.jpg` });

const RAW = [
  {
    // 직접 다녀온 루트: 사진 원본에 남은 위치와 시각으로 만들었다. 이동수단과 걸린 시간은 거리로 어림한 값
    id: 'napoli',
    real: true,
    city: '나폴리',
    country: 'IT',
    title: '나폴리 2박 3일 골목 루트',
    style: '직접 다녀온 루트',
    author: '웨이백홈',
    days: 3,
    stops: [
      { name: '푸가 광장 카페', lat: 40.84253, lng: 14.23334, day: 1, date: '1월 30일', at: '오후 12:28', thumbs: ['img/napoli-1.jpg'], photo: 'img/napoli-1-w.jpg', tip: '스폴리아텔라랑 도넛에 커피 한 잔' },
      { name: '화덕 피자집', lat: 40.83999, lng: 14.25493, day: 2, date: '1월 31일', at: '오후 5:44', thumbs: ['img/napoli-2.jpg'], photo: 'img/napoli-2-w.jpg', tip: '토마토와 모차렐라가 듬뿍 올라간 피자' },
      { name: '돈날비나 골목', lat: 40.84443, lng: 14.25273, day: 3, date: '2월 1일', at: '오전 11:07', thumbs: ['img/napoli-3.jpg'], photo: 'img/napoli-3-w.jpg', tip: '노란 벽에 파란 문이 이어지는 골목' },
      { name: '움베르토 1세 갤러리', lat: 40.83852, lng: 14.24897, day: 3, date: '2월 1일', at: '오후 1:48', thumbs: ['img/napoli-4.jpg'], photo: 'img/napoli-4-w.jpg', tip: '유리 천장을 꼭 올려다보세요' },
    ],
    legs: [
      { mode: 'transit', min: 25 },
      { mode: 'walk', min: 9 },
      { mode: 'walk', min: 13 },
    ],
  },
  // ── 유럽 여행 사진(2025년 1월 29일~2월 17일)으로 만든 루트. 위치와 시각은 사진에 남은 값, 장소 이름은 그 자리의 지도 이름
  {
    id: 'napoli-hill',
    real: true,
    paint: 'red',
    city: '나폴리',
    country: 'IT',
    title: '나폴리 언덕까지 걸은 하루',
    style: '직접 다녀온 루트',
    days: 1,
    stops: [
      { name: '파스콸레 스쿠라 골목', lat: 40.84646, lng: 14.24938, day: 1, date: '1월 30일', at: '오전 9:54', ...shot('napoli-5'), tip: '골목 끝 언덕 위로 산텔모성이 보여요' },
      { name: '임브리아니 길', lat: 40.84004, lng: 14.24874, day: 1, date: '1월 30일', at: '오전 10:11', ...shot('napoli-6'), tip: '길 끝에 바다와 베수비오산이 걸려요' },
      { name: '푸가 광장 카페', lat: 40.84253, lng: 14.23334, day: 1, date: '1월 30일', at: '오후 12:28', ...shot('napoli-1'), tip: '스폴리아텔라랑 도넛에 커피 한 잔' },
      { name: '미케티 계단길', lat: 40.84243, lng: 14.23646, day: 1, date: '1월 30일', at: '오후 1:00', ...shot('napoli-7'), tip: '지붕 너머로 바다가 내려다보이는 계단' },
    ],
  },
  {
    id: 'napoli-alley',
    real: true,
    paint: 'violet',
    city: '나폴리',
    country: 'IT',
    title: '나폴리 골목과 갤러리 한나절',
    style: '직접 다녀온 루트',
    days: 1,
    stops: [
      { name: '돈날비나 골목', lat: 40.84443, lng: 14.25273, day: 1, date: '2월 1일', at: '오전 11:07', ...shot('napoli-3'), tip: '노란 벽에 파란 문이 이어지는 골목' },
      { name: '움베르토 1세 갤러리', lat: 40.83852, lng: 14.24897, day: 1, date: '2월 1일', at: '오후 1:48', ...shot('napoli-4'), tip: '유리 천장을 꼭 올려다보세요' },
      { name: '트리부날리 거리', lat: 40.85056, lng: 14.25606, day: 1, date: '2월 1일', at: '오후 3:13', ...shot('napoli-8'), tip: '골목 위로 나폴리 우승 깃발이 걸려 있어요' },
    ],
  },
  {
    id: 'roma-trip',
    real: true,
    paint: 'green',
    city: '로마',
    country: 'IT',
    title: '로마 도착부터 바티칸까지',
    style: '직접 다녀온 루트',
    days: 3,
    apart: true, // 며칠 띄어서 다녀온 날들: 'n박 n일' 대신 날짜로만 적는다
    stops: [
      { name: '테르미니역', lat: 41.90181, lng: 12.50309, day: 1, date: '1월 29일', at: '오후 6:53', ...shot('roma-1'), tip: '역 옆 ATM에서 유로 찾기' },
      { name: '그로테 골목 식당', lat: 41.89423, lng: 12.4724, day: 2, date: '2월 3일', at: '오후 6:57', ...shot('roma-2'), tip: '샛노란 리소토와 파스타로 저녁' },
      { name: '성 베드로 광장', lat: 41.90139, lng: 12.45757, day: 3, date: '2월 5일', at: '오후 1:46', ...shot('roma-3'), tip: '낮에는 분수에 햇빛이 들어요' },
    ],
  },
  {
    id: 'bcn-football',
    real: true,
    paint: 'blau',
    city: '바르셀로나',
    country: 'ES',
    title: '바르셀로나 4박 5일 축구 루트',
    style: '직접 다녀온 루트',
    days: 5,
    stops: [
      { name: '카 레스테베트', lat: 41.38329, lng: 2.16489, day: 1, date: '2월 13일', at: '오후 9:15', ...shot('bcn-1'), tip: '새우가 올라간 파에야로 늦은 저녁' },
      { name: '캄 노우 바르사 스토어', lat: 41.38032, lng: 2.12073, day: 3, date: '2월 15일', at: '오전 11:47', ...shot('bcn-2'), tip: '유니폼이 벽을 가득 채운 매장' },
      { name: '마이욜 구장', lat: 41.3822, lng: 2.1194, day: 3, date: '2월 15일', at: '오후 2:40', ...shot('bcn-3'), tip: '캄 노우 바로 옆에서 본 축구 경기' },
      { name: '소모로스트로 해변', lat: 41.38438, lng: 2.19574, day: 4, date: '2월 16일', at: '오후 3:56', ...shot('bcn-4'), tip: '2월에도 모래밭에 앉아 쉬는 바다' },
      { name: '몬주익 올림픽 경기장', lat: 41.36526, lng: 2.15529, day: 5, date: '2월 17일', at: '오후 7:51', ...shot('bcn-5'), tip: '조명이 켜진 경기장에서 축구 보기' },
    ],
  },
  {
    id: 'seoul-hanok',
    city: '서울',
    country: 'KR',
    title: '서울 한옥 하루 루트',
    style: '천천히 걷는 여행',
    sample: true,
    days: 1,
    water: [[37.5693, 126.978], [37.5697, 126.986], [37.57, 126.994], [37.5706, 127.004]],
    stops: [
      { name: '경복궁', pic: 'gung', lat: 37.5796, lng: 126.977, day: 1, kind: '궁궐', tip: '궁 안이 넓어서 편한 신발로 가는 게 좋아요' },
      { name: '삼청동 카페거리', pic: 'cafe', lat: 37.585, lng: 126.9818, day: 1, kind: '카페 거리', tip: '큰길보다 골목 안쪽 카페가 덜 붐볐어요' },
      { name: '북촌한옥마을', pic: 'hanok', lat: 37.5826, lng: 126.9837, day: 1, kind: '한옥 거리', tip: '사람이 사는 동네라 조용히 둘러봐요' },
      { name: '익선동 한옥거리', pic: 'alley', lat: 37.5741, lng: 126.9893, day: 1, kind: '골목', tip: '골목이 좁아서 천천히 걸으며 보기 좋아요' },
      { name: '광장시장', pic: 'market', lat: 37.5701, lng: 126.9996, day: 1, kind: '시장', tip: '마지막 코스로 저녁 먹기 좋아요' },
    ],
    legs: [
      { mode: 'walk', min: 10 },
      { mode: 'walk', min: 8 },
      { mode: 'transit', min: 15 },
      { mode: 'walk', min: 18 },
    ],
  },
  {
    id: 'paris-museum',
    city: '파리',
    country: 'FR',
    title: '파리 2박 3일 미술관 루트',
    style: '미술관 좋아하는 사람',
    sample: true,
    days: 3,
    water: [[48.844, 2.264], [48.853, 2.28], [48.861, 2.295], [48.863, 2.308], [48.8605, 2.326], [48.8575, 2.34], [48.853, 2.352], [48.847, 2.364], [48.841, 2.376]],
    stops: [
      { name: '에펠탑', pic: 'eiffel', lat: 48.8584, lng: 2.2945, day: 1, kind: '랜드마크', tip: '해 질 무렵에 맞춰 가면 사진이 예뻐요' },
      { name: '개선문', pic: 'arc', lat: 48.8738, lng: 2.295, day: 1, kind: '전망대', tip: '전망대까지 계단이 많아요' },
      { name: '몽마르트르 언덕', pic: 'sacre', lat: 48.8867, lng: 2.3431, day: 2, kind: '전망 좋은 언덕', tip: '언덕길이라 편한 신발은 필수예요' },
      { name: '루브르 박물관', pic: 'louvre', lat: 48.8606, lng: 2.3376, day: 2, kind: '박물관', tip: '보고 싶은 작품을 미리 정해 가면 덜 헤매요' },
      { name: '오르세 미술관', pic: 'orsay', lat: 48.86, lng: 2.3266, day: 3, kind: '미술관', tip: '인상파 그림을 좋아하면 꼭 가 보세요' },
      { name: '노트르담 대성당', pic: 'notre', lat: 48.853, lng: 2.3499, day: 3, kind: '성당', tip: '센강을 따라 걸어가기 좋아요' },
    ],
    legs: [
      { mode: 'transit', min: 20 },
      { mode: 'transit', min: 25 },
      { mode: 'transit', min: 25 },
      { mode: 'walk', min: 12 },
      { mode: 'walk', min: 25 },
    ],
  },
];

export function routeKm(stops) {
  let m = 0;
  for (let i = 1; i < stops.length; i++) m += distM(stops[i - 1], stops[i]) * DETOUR;
  return m / 1000;
}

/** 이동수단과 시간이 없는 루트는 두 곳 사이 거리로 어림한다: 가까우면 도보, 멀면 대중교통(렌터카 여행은 차) */
/** 두 장소 사이의 이동: 거리로 어림한다. mode를 안 주면 가까우면 걷고 멀면 car에 따라 차나 대중교통 */
export function legBetween(a, b, mode, car = false) {
  const km = (distM(a, b) * DETOUR) / 1000;
  mode ||= km < 1.9 ? 'walk' : car ? 'car' : 'transit';
  const min = mode === 'walk' ? (km / 4.4) * 60 : mode === 'bike' ? (km / 14) * 60 : mode === 'car' ? 5 + (km / 38) * 60 : 10 + (km / 22) * 60;
  return { mode, min: Math.max(3, min < 30 ? Math.round(min) : Math.round(min / 5) * 5) };
}
const guessLegs = (r) => r.stops.slice(1).map((b, i) => legBetween(r.stops[i], b, '', r.car));
export const ROUTES = [...RAW, ...SAMPLES].map((r) => ({ ...r, legs: r.legs || guessLegs(r), km: routeKm(r.stops) }));
export const routeById = (id) => ROUTES.find((r) => r.id === id) || null;

// 한국인지: 네모로만 자르면 후쿠오카·쓰시마까지 들어와서, 동쪽 끝을 나눠서 본다 (울릉도·독도는 따로)
export const isKorea = (p) => p.lat > 33 && p.lat < 39 && p.lng > 124
  && ((p.lng < 129.65 && !(p.lat < 34.75 && p.lng > 128.95)) || (p.lat > 36.9 && p.lng < 132));

// ─────────────── 폴더: 홈에서 나라·지역별로 묶어 보여 준다. 여기에 나라 코드를 더하면 폴더가 늘어난다
export const COUNTRY = { KR: '한국', JP: '일본', IT: '이탈리아', FR: '프랑스', ES: '스페인', GB: '영국', CZ: '체코', TH: '태국', VN: '베트남', SG: '싱가포르', TW: '대만', HK: '홍콩', US: '미국' };
export const FOLDERS = [
  { id: 'kr', name: '한국', of: ['KR'] },
  { id: 'jp', name: '일본', of: ['JP'] },
  { id: 'eu', name: '유럽', of: ['IT', 'FR', 'ES', 'GB', 'CZ'] },
  { id: 'sea', name: '동남아', of: ['TH', 'VN', 'SG'] },
  { id: 'twhk', name: '대만·홍콩', of: ['TW', 'HK'] },
  { id: 'us', name: '미국', of: ['US'] },
].map((f) => ({ ...f, routes: ROUTES.filter((r) => f.of.includes(r.country)) }));
export const folderById = (id) => FOLDERS.find((f) => f.id === id) || null;

// ─────────────── 도시: 같은 도시를 다녀온 사람이 여럿이면 하나로 묶는다. 주소에는 그 도시 첫 루트의 id를 쓴다
const CITIES = [];
for (const r of ROUTES) {
  const c = CITIES.find((x) => x.name === r.city && x.country === r.country);
  if (c) c.routes.push(r); else CITIES.push({ id: r.id, name: r.city, country: r.country, routes: [r] });
}
export const cityById = (id) => CITIES.find((c) => c.id === id && c.routes.length > 1) || null;
export const cityOfRoute = (r) => CITIES.find((c) => c.routes.includes(r));
export const citiesIn = (list) => [...new Set(list.map(cityOfRoute))];

/** 도시·나라·장소·분위기 이름으로 찾기 (띄어쓰기는 무시) */
export function findRoutes(q) {
  const key = (t) => String(t).toLowerCase().replace(/\s+/g, '');
  const k = key(q);
  if (!k) return [];
  return ROUTES.filter((r) => [r.city, r.title, r.style, COUNTRY[r.country], ...r.stops.map((s) => s.name)].some((t) => key(t).includes(k)));
}
