// 길찾기·택시 앱으로 넘기는 링크. 한국은 카카오맵·카카오 T, 그 밖은 구글맵·우버.
// 앱 전용 주소(kakaomap:// 등) 대신 웹 주소를 쓴다: 휴대폰에서는 웹 주소가 설치된 앱으로 넘겨 준다.
import { isKorea } from './data.js?v=1228i';

const f6 = (n) => Number(n).toFixed(6);
export const cleanName = (name) => String(name ?? '').replace(/[,/\\]/g, ' ').replace(/\s+/g, ' ').trim() || '목적지';

const KAKAO_BY = { walk: 'walk', transit: 'traffic', bus: 'traffic', car: 'car', bike: 'bicycle' };
const GOOGLE_BY = { walk: 'walking', transit: 'transit', bus: 'transit', car: 'driving', bike: 'bicycling' };

/** from이 없으면 지금 위치에서 출발 */
export function navLink(from, to, mode = 'walk') {
  if (isKorea(to)) {
    const part = (p) => `${encodeURIComponent(cleanName(p.name))},${f6(p.lat)},${f6(p.lng)}`;
    if (!from) return { app: '카카오맵', url: `https://map.kakao.com/link/to/${part(to)}` };
    return { app: '카카오맵', url: `https://map.kakao.com/link/by/${KAKAO_BY[mode] || 'walk'}/${part(from)}/${part(to)}` };
  }
  const q = ['api=1'];
  if (from) q.push(`origin=${f6(from.lat)},${f6(from.lng)}`);
  q.push(`destination=${f6(to.lat)},${f6(to.lng)}`, `travelmode=${GOOGLE_BY[mode] || 'walking'}`);
  return { app: '구글맵', url: `https://www.google.com/maps/dir/?${q.join('&')}` };
}

export function platform() {
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

const KAKAO_T = {
  ios: 'https://apps.apple.com/kr/app/id981110422',
  android: 'https://play.google.com/store/apps/details?id=com.kakao.taxi',
  desktop: 'https://play.google.com/store/apps/details?id=com.kakao.taxi',
};

/** 카카오 T에 출발지를 넘기는 주소 이름: origin_name·origin_lat·origin_lng.
 *  아이폰에서 후보 10개를 하나씩 눌러 이것만 출발지가 바뀌는 걸 확인함 (나머지는 지금 위치로 열림). */
export const KT_ORIGIN_KEY = 'origin';

const placeName = (p, fallback) => cleanName(p.named === false ? fallback : p.name);

/** 카카오 T 택시 화면을 도착지가 찍힌 채로 연다. 공개 문서에는 없는 주소로, 아이폰에서 직접 눌러 확인함
 *  (kakaot://taxi?dest_name&dest_lat&dest_lng[&origin_name&origin_lat&origin_lng] → 택시 화면 + 출발·도착 표시). 안드로이드는 같은 주소를 앱 패키지와 함께 넘긴다(아직 기기 확인 전). */
export function kakaoTTaxi(to, from = null) {
  let q = `dest_name=${encodeURIComponent(placeName(to, '도착지'))}&dest_lat=${f6(to.lat)}&dest_lng=${f6(to.lng)}`;
  if (from && KT_ORIGIN_KEY) {
    const k = KT_ORIGIN_KEY;
    q += `&${k}_name=${encodeURIComponent(placeName(from, '출발지'))}&${k}_lat=${f6(from.lat)}&${k}_lng=${f6(from.lng)}`;
  }
  const pf = platform();
  if (pf === 'ios') return `kakaot://taxi?${q}`;
  if (pf === 'android') return `intent://taxi?${q}#Intent;scheme=kakaot;package=com.kakao.taxi;S.browser_fallback_url=${encodeURIComponent(KAKAO_T.android)};end`;
  return null;
}

/** from이 없으면 지금 위치에서 출발. 한국은 카카오 T 택시 화면을 도착지(와 출발지)를 넣어 연다(open).
 *  이름도 복사해 두어 도착지가 비어 있으면 붙여 넣을 수 있게 한다. fromOk: 출발지까지 넘어가는지 */
export function taxiLink(to, from = null) {
  if (isKorea(to)) {
    return { app: '카카오 T', url: KAKAO_T[platform()], copy: cleanName(to.name), open: kakaoTTaxi(to, from), fromOk: !from || Boolean(KT_ORIGIN_KEY) };
  }
  const pickup = from
    ? [`pickup[latitude]=${f6(from.lat)}`, `pickup[longitude]=${f6(from.lng)}`, `pickup[nickname]=${encodeURIComponent(placeName(from, 'Pickup'))}`]
    : ['pickup=my_location'];
  const q = ['action=setPickup', ...pickup, `dropoff[latitude]=${f6(to.lat)}`, `dropoff[longitude]=${f6(to.lng)}`,
    `dropoff[nickname]=${encodeURIComponent(cleanName(to.name))}`];
  return { app: '우버', url: `https://m.uber.com/ul/?${q.join('&')}`, copy: null, fromOk: true };
}

/** 고른 장소 여러 곳(출발 → 경유 → 도착)을 한 번에 길찾기. 대중교통은 경유지를 넣을 수 없다 */
export const MAX_PICK = 4;
export const modeAllowed = (mode, count) => count <= 2 || mode !== 'transit';
export function routeLink(points, mode) {
  const first = points[0];
  if (isKorea(first)) {
    const part = (p) => `${encodeURIComponent(cleanName(p.name))},${f6(p.lat)},${f6(p.lng)}`;
    return { app: '카카오맵', url: `https://map.kakao.com/link/by/${KAKAO_BY[mode] || 'car'}/${points.map(part).join('/')}` };
  }
  const last = points[points.length - 1];
  const q = ['api=1', `origin=${f6(first.lat)},${f6(first.lng)}`, `destination=${f6(last.lat)},${f6(last.lng)}`];
  // 두 곳이면 구글맵이 알맞은 이동수단을 고르게 두고, 여러 곳이면 경유가 되는 수단으로 정해 준다
  if (points.length > 2) q.push(`travelmode=${GOOGLE_BY[mode] || 'driving'}`);
  const mid = points.slice(1, -1);
  if (mid.length) q.push(`waypoints=${mid.map((p) => `${f6(p.lat)},${f6(p.lng)}`).join('%7C')}`);
  return { app: '구글맵', url: `https://www.google.com/maps/dir/?${q.join('&')}` };
}

/** 한 장소의 실제 위치를 지도 앱에서 보기 */
export function placeLink(p) {
  if (isKorea(p)) return { app: '카카오맵', url: `https://map.kakao.com/link/map/${encodeURIComponent(cleanName(p.name))},${f6(p.lat)},${f6(p.lng)}` };
  return { app: '구글맵', url: `https://www.google.com/maps/search/?api=1&query=${f6(p.lat)},${f6(p.lng)}` };
}

/** 같은 장소를 구글맵에서 보기 (한국 장소도 비교용으로) */
export const googlePlaceLink = (p) => `https://www.google.com/maps/search/?api=1&query=${f6(p.lat)},${f6(p.lng)}`;

/** 다른 페이지 안(클로드 미리보기 같은 액자 화면)에 들어 있으면 true. 이때는 휴대폰이 앱 열기를 막는다 */
export function inFrame() {
  try { return window.self !== window.top; } catch { return true; }
}

/** 카카오 T 앱 바로 열기. 아이폰은 kakaot:// (사파리에서 '카카오 T에서 열기'로 확인됨),
 *  안드로이드는 같은 주소를 앱 패키지와 함께 넘기고 앱이 없으면 플레이스토어로 가게 한다. */
export function kakaoTOpen() {
  const pf = platform();
  if (pf === 'ios') return { app: 'kakaot://', store: KAKAO_T.ios, storeName: '앱스토어' };
  if (pf === 'android') {
    return {
      app: `intent://#Intent;scheme=kakaot;package=com.kakao.taxi;S.browser_fallback_url=${encodeURIComponent(KAKAO_T.android)};end`,
      store: KAKAO_T.android,
      storeName: '플레이스토어',
    };
  }
  return { app: null, store: KAKAO_T.desktop, storeName: '스토어' };
}
