// 장소 데이터베이스 (MVP: 삼척 중심 + 비교용 동해·강릉)
// 좌표는 OpenStreetMap(Nominatim) 검색 결과 기준. 맛집·카페는 상호가 아닌 예시용 일반 명칭.
import { distM } from './geo.js?v=1228i';

/** 카테고리별 표시 이모지와 "사진이 1장뿐일 때" 쓰는 평균 체류시간(분) */
export const CATEGORIES = {
  해변: { emoji: '🏖️', dwell: 50, theme: '바다' },
  항구: { emoji: '⚓', dwell: 40, theme: '바다' },
  동굴: { emoji: '🔦', dwell: 70, theme: '동굴' },
  문화유산: { emoji: '🏯', dwell: 35, theme: '역사' },
  공원: { emoji: '🌳', dwell: 30, theme: '자연' },
  전망: { emoji: '🌅', dwell: 20, theme: '자연' },
  자연: { emoji: '🌲', dwell: 60, theme: '자연' },
  체험: { emoji: '🚠', dwell: 50, theme: '액티비티' },
  시장: { emoji: '🛍️', dwell: 45, theme: '맛집' },
  맛집: { emoji: '🍽️', dwell: 55, theme: '맛집' },
  카페: { emoji: '☕', dwell: 40, theme: '카페' },
  숙박: { emoji: '🏨', dwell: 600, theme: null },
  기타: { emoji: '📍', dwell: 30, theme: null },
};

export const CATEGORY_NAMES = Object.keys(CATEGORIES);

/** r = 이 반경(m) 안에서 찍은 사진은 이 장소로 인식 */
export const POIS = [
  // ── 삼척 시내·북부
  { id: 'samcheok-beach', name: '삼척해변', cat: '해변', region: '삼척', lat: 37.46812, lng: 129.16924, r: 450 },
  { id: 'isabu', name: '이사부사자공원', cat: '공원', region: '삼척', lat: 37.47524, lng: 129.15976, r: 250 },
  { id: 'solbeach', name: '쏠비치 삼척', cat: '숙박', region: '삼척', lat: 37.4714, lng: 129.1639, r: 220 },
  { id: 'cafe-beach', name: '삼척해변 오션뷰 카페', cat: '카페', region: '삼척', lat: 37.4645, lng: 129.1712, r: 150 },
  { id: 'somang', name: '새천년도로 소망의탑', cat: '전망', region: '삼척', lat: 37.45023, lng: 129.18908, r: 300 },
  { id: 'uni', name: '강원대 삼척캠퍼스', cat: '기타', region: '삼척', lat: 37.45281, lng: 129.16219, r: 350 },
  { id: 'jukseoru', name: '죽서루', cat: '문화유산', region: '삼척', lat: 37.44119, lng: 129.1609, r: 220 },
  { id: 'market', name: '삼척중앙시장', cat: '시장', region: '삼척', lat: 37.44214, lng: 129.16521, r: 200 },
  { id: 'rose', name: '삼척장미공원', cat: '공원', region: '삼척', lat: 37.43588, lng: 129.17284, r: 300 },
  { id: 'jeongra-food', name: '정라진 물회 거리', cat: '맛집', region: '삼척', lat: 37.4398, lng: 129.1868, r: 200 },
  { id: 'port', name: '삼척항', cat: '항구', region: '삼척', lat: 37.43588, lng: 129.19174, r: 300 },
  // ── 근덕 (맹방·덕산·궁촌·초곡·용화·장호)
  { id: 'maengbang', name: '맹방해변', cat: '해변', region: '삼척', lat: 37.39055, lng: 129.23149, r: 500 },
  { id: 'cafe-maengbang', name: '맹방 바다 카페', cat: '카페', region: '삼척', lat: 37.3955, lng: 129.227, r: 150 },
  { id: 'deokbong', name: '덕봉산 해안생태탐방로', cat: '자연', region: '삼척', lat: 37.3883, lng: 129.23854, r: 300 },
  { id: 'gungchon', name: '해양레일바이크 궁촌역', cat: '체험', region: '삼척', lat: 37.32321, lng: 129.26653, r: 300 },
  { id: 'chogok', name: '초곡항 용굴촛대바위길', cat: '전망', region: '삼척', lat: 37.3109, lng: 129.29326, r: 350 },
  { id: 'yonghwa', name: '용화해변', cat: '해변', region: '삼척', lat: 37.29116, lng: 129.30217, r: 400 },
  { id: 'jangho', name: '장호항', cat: '항구', region: '삼척', lat: 37.28844, lng: 129.31603, r: 200 },
  { id: 'cablecar', name: '삼척해상케이블카', cat: '체험', region: '삼척', lat: 37.28858, lng: 129.31355, r: 150 },
  // ── 원덕 (갈남·신남·임원)
  { id: 'galnam', name: '갈남항', cat: '항구', region: '삼척', lat: 37.28089, lng: 129.3266, r: 300 },
  { id: 'haesindang', name: '해신당공원', cat: '공원', region: '삼척', lat: 37.26958, lng: 129.32594, r: 350 },
  { id: 'suro', name: '수로부인헌화공원', cat: '전망', region: '삼척', lat: 37.23459, lng: 129.3496, r: 300 },
  { id: 'imwon', name: '임원항', cat: '항구', region: '삼척', lat: 37.22998, lng: 129.34233, r: 300 },
  // ── 신기 (대이리 동굴지대)
  { id: 'hwanseon', name: '환선굴', cat: '동굴', region: '삼척', lat: 37.32368, lng: 129.00834, r: 400 },
  { id: 'daegeum', name: '대금굴', cat: '동굴', region: '삼척', lat: 37.31955, lng: 129.01744, r: 400 },
  // ── 동해 (비교용)
  { id: 'chuam', name: '추암 촛대바위', cat: '전망', region: '동해', lat: 37.4791, lng: 129.15996, r: 250 },
  { id: 'mukho', name: '묵호등대', cat: '전망', region: '동해', lat: 37.55447, lng: 129.11856, r: 150 },
  { id: 'nongol', name: '논골담길', cat: '문화유산', region: '동해', lat: 37.55375, lng: 129.11629, r: 150 },
  { id: 'mureung', name: '무릉계곡', cat: '자연', region: '동해', lat: 37.46203, lng: 129.01294, r: 600 },
  // ── 강릉 (비교용)
  { id: 'ojukheon', name: '오죽헌', cat: '문화유산', region: '강릉', lat: 37.77856, lng: 128.87778, r: 300 },
  { id: 'gyeongpo', name: '경포대', cat: '문화유산', region: '강릉', lat: 37.79475, lng: 128.89636, r: 400 },
  { id: 'anmok', name: '안목해변 커피거리', cat: '카페', region: '강릉', lat: 37.77357, lng: 128.94539, r: 500 },
];

export const REGIONS = ['삼척', '동해', '강릉'];

const byId = new Map(POIS.map((p) => [p.id, p]));
export const poiById = (id) => byId.get(id) || null;

/**
 * 사진 한 장의 좌표로 장소 인식: 반경 안에 들어오는 장소 중 가장 가까운 곳.
 * @returns {{poi, d} | null}
 */
export function matchPoi(lat, lng) {
  let best = null;
  for (const poi of POIS) {
    const d = distM({ lat, lng }, poi);
    if (d <= poi.r && (!best || d < best.d)) best = { poi, d };
  }
  return best;
}

/** 등록된 장소가 아닐 때 가장 가까운 장소의 지역으로 추정 (20km 이내) */
export function regionOf(lat, lng) {
  let best = null;
  for (const poi of POIS) {
    const d = distM({ lat, lng }, poi);
    if (!best || d < best.d) best = { poi, d };
  }
  return best && best.d <= 20000 ? best.poi.region : '기타';
}
