// 아이폰 앱(ios 폴더) 안에서만 되는 일: 사진첩에 저장, 공유 창, 진동. 웹에서는 아무것도 하지 않는다.
// 앱 쪽 코드는 ios/Rootlog/WebViewController.swift의 '웹이 부탁한 일'
const port = () => window.webkit?.messageHandlers?.rootlog;
export const isApp = () => Boolean(port());

const ask = (kind, data = {}) => port().postMessage({ kind, ...data });
const base64Of = (blob) => new Promise((res, rej) => {
  const f = new FileReader();
  f.onload = () => res(String(f.result).split(',')[1] || '');
  f.onerror = () => rej(f.error);
  f.readAsDataURL(blob);
});

/** 톡 하는 느낌. 브라우저의 진동은 아이폰에서 안 돼서 앱에서는 아이폰 방식으로 */
export function tapFeel(ms) {
  if (isApp()) ask('haptic', { strong: ms > 10 }).catch(() => {});
  else { try { navigator.vibrate?.(ms); } catch { /* 진동 없는 기기 */ } }
}
/** 사진첩에서 원본 사진 고르기. 사진은 앱 안의 임시 폴더에 두고, 읽을 때 하나씩 꺼낸다(open) */
export const appPick = async () => (await ask('pick') || []).map((p) => ({
  open: async () => {
    const b = await (await fetch(p.path)).blob();
    return new File([b], p.name, { type: b.type, lastModified: p.time || Date.now() });
  },
}));
/** 공유 창 → 보냈으면 true, 그냥 닫았으면 false */
export const appShare = async ({ title = '', url = '', image = null }) => (await ask('share', { title, url, image: image ? await base64Of(image) : '' })) === true;
/** 사진첩에 저장 → 'ok' | 'denied'(권한 거절) | 'fail' */
export const appSave = async (image) => ask('save', { image: await base64Of(image) });

/** 글 파일(백업)을 공유 창으로 내보낸다 → 저장하거나 보냈으면 true */
export const appFile = async (name, text) => (await ask('file', { name, text })) === true;

/** 홈 화면에 꺼내 둔 앱으로 연 건지 */
export const standalone = () => isApp() || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ─────────────── 웹에서 '앱처럼 쓰기'
let promptEvent = null; // 안드로이드·컴퓨터 크롬이 주는 설치 창
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; });
window.addEventListener('appinstalled', () => { promptEvent = null; });
export const installAsk = async () => {
  if (!promptEvent) return false;
  const e = promptEvent;
  promptEvent = null;
  e.prompt();
  await e.userChoice.catch(() => {});
  return true;
};
/** 인스타·카카오톡처럼 다른 앱 안에서 연 브라우저면 그 앱 이름. 여기서는 홈 화면에 둘 수 없다 */
export function inAppName() {
  const ua = navigator.userAgent || '';
  return /Instagram/i.test(ua) ? '인스타그램' : /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER\(inapp/i.test(ua) ? '네이버' : /FBAN|FBAV/i.test(ua) ? '페이스북' : '';
}
/** 인터넷 없이도 열리게 앱 파일을 폰에 담아 둔다. 진짜 인터넷 주소(https)에서만 켠다 */
export function keepOffline(framed) {
  const test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('sw');
  if (isApp() || framed || !('serviceWorker' in navigator) || !(location.protocol === 'https:' || test)) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
