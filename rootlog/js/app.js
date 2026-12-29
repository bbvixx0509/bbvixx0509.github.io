// 루트로그: 홈(포스터) → 나라별 → 도시(루트가 여럿일 때) → 루트 페이지(노선도) → 따라가기(지도), 만들기 → 내 루트(여러 개) → 포스터 이미지·링크
// 화면 규칙: 바탕은 흰색, 색은 루트가 가진 색(paint) 하나만 크게. 주 버튼은 검정
import { ROUTES, routeById, isKorea, FOLDERS, folderById, findRoutes, COUNTRY, cityById, cityOfRoute, citiesIn, legBetween, routeKm } from './data.js?v=1228i';
import { routeSvg, MODE_LABEL } from './mapsvg.js?v=1228i';
import { metroSvg, metroOf, nationSvg, nationOf, citySpots, citySvg, softOf, paintOf, paintVars, minePaint, PAINT, MINE_PAINTS } from './metro.js?v=1228i';
import { navLink, taxiLink, platform, routeLink, MAX_PICK, modeAllowed, placeLink, googlePlaceLink, kakaoTOpen, inFrame } from './links.js?v=1228i';
import { faceOf } from './spots.js?v=1228i';
import { makePoster } from './poster.js?v=1228i';
import { SITE_URL, CONTACT } from './config.js?v=1228i';
import { isApp, tapFeel, appPick, appShare, appSave, appFile, standalone, installAsk, inAppName, keepOffline } from './native.js?v=1228i';
import { mountKmaps, kakaoTakes } from './kmap.js?v=1228i';
import { mountVmaps, followPad, shotAt, pickMap, cameraOf } from './vmap.js?v=1228i';
import { readPhotoFile } from './engine/photos.js?v=1228i';
import { analyzePhotos } from './engine/analyze.js?v=1228i';
import { fmtDur, fmtKm, fmtTime, withEulReul } from './engine/format.js?v=1228i';
import { dayKey, distM } from './engine/geo.js?v=1228i';
import { loadTrips, trips, tripById, putTrip, removeTrip, newId } from './trips.js?v=1228i';
import { packRoute, openRoute } from './share.js?v=1228i';
import { isApart, countDays, dayNums, rebuild, addStops, addByTime, addByHand } from './grow.js?v=1228i';
import { namesNear } from './places.js?v=1228i';
import { backupText, readBackup } from './backup.js?v=1228i';

const app = document.getElementById('app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 저장: 화면이 열려 있는 동안은 메모리에 두고, 가능하면 브라우저에도 남긴다 (저장이 막힌 브라우저에서도 진행이 이어지게)
const mem = new Map();
const store = {
  get(k, d) {
    if (mem.has(k)) return mem.get(k);
    try { const v = localStorage.getItem('rl1.' + k); if (v) { const o = JSON.parse(v); mem.set(k, o); return o; } } catch { /* 저장 막힘 */ }
    return d;
  },
  set(k, v) { mem.set(k, v); try { localStorage.setItem('rl1.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem('rl1.' + k); } catch { /* 저장 막힘 */ } },
};
const kmPart = (km) => (km > 0 ? ` · ${fmtKm(km)}` : '');
const lenOf = (r) => (r.apart ? `${r.days}일` : daysLabel(r.days)); // 띄엄띄엄 다녀온 루트는 'n박'을 붙이지 않는다
const daysLabel = (d) => (!d ? '날짜 정보 없음' : d <= 1 ? '당일치기' : `${d - 1}박 ${d}일`);

// 사진 읽기 도구는 사진을 고를 때만 필요해서 그때 불러온다 (인스타에서 들어온 첫 화면을 가볍게)
const EXIFR_URL = 'lib/exifr.js'; // 7.1.3
let exifrP = null;
function loadExifr() {
  if (typeof exifr !== 'undefined') return Promise.resolve();
  if (!exifrP) {
    exifrP = new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = EXIFR_URL;
      sc.onload = () => res();
      sc.onerror = () => { exifrP = null; rej(new Error('사진 읽기 도구를 불러오지 못했어요')); };
      document.head.appendChild(sc);
    });
  }
  return exifrP;
}

const sv = (d, w = 22, sw = 2.2) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  check: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="okp" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  photo: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 8"/></svg>',
  close: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  swap: sv('<path d="M8 4v15M8 4L4.5 7.5M8 4l3.5 3.5M16 20V5M16 20l-3.5-3.5M16 20l3.5-3.5"/>'),
  more: sv('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  pen: sv('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>', 18, 2),
  chev: sv('<path d="M9 5l7 7-7 7"/>', 16, 2.4),
  go: sv('<path d="M12 3l7 17-7-4-7 4z"/>', 15, 2.4),
  car: sv('<path d="M5 11l1.6-4.4A2 2 0 0 1 8.5 5.2h7a2 2 0 0 1 1.9 1.4L19 11M4 17v-4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4zM6 17v2M18 17v2M7.5 14h.01M16.5 14h.01"/>', 19, 2.2),
  tick: '<svg class="tick" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  link: sv('<path d="M9.5 14.5l5-5M8 11l-2.6 2.6a3.9 3.9 0 0 0 5.5 5.5L13.5 16M16 13l2.6-2.6a3.9 3.9 0 0 0-5.5-5.5L10.5 8"/>', 19, 2.3),
  list: sv('<path d="M4 7h10M4 12h16M4 17h10M17 15l3 2-3 2"/>', 19, 2.3),
  grip: sv('<path d="M5 9.5h14M5 14.5h14"/>', 24, 2.6),
  plus: sv('<path d="M12 5v14M5 12h14"/>', 19, 2.6),
  save: sv('<path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 19.5h14"/>', 19, 2.3),
  open: sv('<path d="M12 15.5V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>', 19, 2.3),
  minus: sv('<path d="M5 12h14"/>', 19, 2.6),
  find: sv('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 24, 2.6),
};

// 이번 그리기에서 무엇이 바뀌었는지. render()가 한 번 쓰고 비운다 → 바뀐 곳만 움직이고, 그냥 다시 그릴 때는 가만히 있는다
//   pick 새로 고른 핀 / line 출발→도착 선('add' 한 구간, 'all' 전부) / swap 순서 바꿈 / step 따라가기 앞(1)·뒤(-1)
//   finish 마지막 장소 도착 / reveal 내 루트 완성 / swapin 아래 카드 내용이 바뀜
let fx = {};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((res) => setTimeout(res, calm() ? 0 : ms));
const buzz = tapFeel;

let toastT = 0;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

// back: 주소면 뒤로 버튼, ''이면 로고
const top = (back, inner = '', right = '', cls = '') => `<header class="top${cls ? ` ${cls}` : ''}">${back ? `<a class="back" href="${back}" aria-label="뒤로">${I.back}</a>` : ''}${inner}${right ? `<span class="top-r">${right}</span>` : ''}</header>`;

const CREDIT = '<small class="mcredit">© OpenStreetMap</small>';

// ─────────────── 루트 꺼내기: 앱에 있는 루트(r-) / 내가 만든 루트(m-) / 링크로 받은 루트(s-)
const tripRoute = (t) => (t?.stops?.length
  ? { id: `m-${t.id}`, own: true, apart: isApart(t), title: t.title, days: t.days, km: t.km, paint: t.paint, stops: t.stops.map((s, i) => ({ ...s, name: s.name || `${i + 1}번째 장소`, named: Boolean(s.name) })), legs: t.legs }
  : null);
const anyRoute = (id) => (id.startsWith('m-') ? tripRoute(tripById(id.slice(2))) : id.startsWith('s-') ? openRoute(id.slice(2)) : routeById(id));
const paintKey = (r) => Object.keys(PAINT).find((k) => PAINT[k] === paintOf(r)); // 색 이름
const hrefOf = (r) => (r.own || r.shared ? `#${r.id}` : `#r-${r.id}`);

// ─────────────── 포스터 (루트의 표지). 어디서나 같은 그림을 크기만 바꿔 쓴다
const SHOW = ['kyoto', 'newyork', 'jeju', 'paris-museum', 'hongkong', 'danang', 'london']; // 홈에서 직접 다녀온 루트 다음에 넘겨 볼 예시
/** 글자 수에 맞춰 이름을 폭에 꽉 채운다 (--n: 글자 수) */
const bigName = (t) => { const s = String(t).trim(), n = [...s].length; return `<b class="pname${n > 6 ? ' two' : ''}" style="--n:${Math.max(3, n)}">${esc(s)}</b>`; };
function poster(r, { href, cls = '', draw = false, name = r.city, left = r.real ? '직접 다녀온 루트' : r.style, right = `${lenOf(r)}, ${r.stops.length}곳` } = {}) {
  return `<a class="poster${cls ? ` ${cls}` : ''}" href="${href}" style="${paintVars(paintOf(r))}" aria-label="${esc(r.title || name)}, ${r.stops.length}곳">
    ${metroSvg(r, { draw })}${bigName(name)}
    <span class="pmeta"><span>${esc(left)}</span><span>${esc(right)}</span></span></a>`;
}

let entering = true; // 이 화면에 막 들어왔는지 (들어올 때만 노선이 그려진다)
let first = true; // 앱을 막 열었는지

// ─────────────── 홈
function homeView() {
  const mr = tripRoute(trips()[0]); // 가장 최근에 만든 루트
  const list = [...citiesIn(ROUTES.filter((r) => r.real)).map((c) => c.routes.find((r) => r.real)), ...SHOW.map(routeById).filter(Boolean)]; // 직접 다녀온 곳은 도시마다 하나씩
  return `${top('', '<b class="wordmark">루트로그</b>', `<a class="iconbtn" href="#go" data-act="gofind" aria-label="루트 찾기">${I.find}</a>`)}
  <main class="home">
    <h1 class="big">사진을 올리면<br>루트 포스터가 돼요</h1>
    <div class="rail" tabindex="-1">
      ${mr ? poster(mr, { href: hrefOf(mr), name: mr.title, left: '내가 만든 루트', right: `${mr.stops.length}곳` }) : ''}
      ${list.map((r, i) => poster(r, { href: `#r-${r.id}`, draw: first && i === 0 && !mr })).join('')}
    </div>
    <a class="allrow" href="#go"><span>나라별로 보기</span><small>${ROUTES.length}개${I.chev}</small></a>
    <p class="sample">‘직접 다녀온 루트’는 실제 여행 사진으로 만들었어요. 나머지는 예시라 장소 위치만 실제와 같아요.<br>지도 <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a><span class="foot">${canInstall() ? '<button class="link" data-act="install">앱처럼 쓰기</button>' : ''}<a href="#privacy">개인정보 안내</a></span></p>
  </main>
  <div class="dock"><div class="din"><a class="btn" href="#make">내 사진으로 만들기</a><a class="btn ghost minebtn" href="#mine">내 루트</a></div></div>`;
}

/** 웹으로 볼 때만: 홈 화면에 꺼내 두면 주소창 없이 앱처럼 열린다 */
const canInstall = () => !standalone() && !inFrame() && platform() !== 'desktop';
async function openInstall() {
  if (await installAsk()) return;
  const li = (rows) => `<ol class="steps">${rows.map((t, i) => `<li><i>${i + 1}</i><span>${t}</span></li>`).join('')}</ol>`;
  const app0 = inAppName(), ios = platform() === 'ios', web = ios ? '사파리' : '크롬';
  openModal('앱처럼 쓰기', app0 ? `<b class="ts-title">${web}에서 열어 주세요</b>
    <p class="ts-msg">지금은 ${app0} 안에서 보고 있어서 홈 화면에 둘 수 없어요.</p>
    ${li([`화면 구석의 메뉴(···)를 눌러요`, `<b>다른 브라우저로 열기</b>나 <b>외부 브라우저에서 열기</b>를 눌러요`, `${web}에서 다시 <b>앱처럼 쓰기</b>를 눌러요`])}
    <button class="btn" data-ms="close">알겠어요</button>` : `<b class="ts-title">홈 화면에 두면 앱처럼 열려요</b>
    ${li(ios ? ['사파리의 <b>공유 버튼</b>을 눌러요<small>안 보이면 ··· 안에 있어요</small>', '<b>홈 화면에 추가</b>를 눌러요', '홈 화면의 루트로그를 열어요']
    : ['크롬 오른쪽 위 메뉴(⋮)를 눌러요', '<b>홈 화면에 추가</b>나 <b>앱 설치</b>를 눌러요', '홈 화면의 루트로그를 열어요'])}
    ${ios && trips().length ? '<p class="ts-msg">지금까지 만든 루트는 홈 화면 앱으로 저절로 옮겨지지 않아요. 먼저 백업 파일로 저장하고, 홈 화면 앱의 ‘내 루트’에서 불러오세요.</p><button class="btn ghost" data-ms="backup">백업 파일 저장하기</button>' : ''}
    <button class="btn" data-ms="close">알겠어요</button>`);
}

/** 개인정보 안내: 실제로 하는 일만 적는다. 바뀌면 여기도 고친다 */
const privacyView = () => `${top('#home')}<main class="wrap mk doc"><h1 class="big">개인정보 안내</h1>
  <p class="lead">루트로그는 회원가입이 없고, 사진과 루트를 모으는 서버도 없어요.</p>
  <h2>사진과 위치</h2><p>고른 사진은 이 기기 안에서만 읽어요. 사진에 남은 위치와 찍은 시각으로 루트를 만들고, 사진을 어디에도 올리지 않아요.</p>
  <h2>만든 루트</h2><p>${isApp() ? '이 앱' : '이 브라우저'} 안에 저장돼요. 내 루트의 ··· 메뉴에서 지울 수 있고, ${isApp() ? '앱을 지우면' : '브라우저의 사이트 데이터를 지우면'} 함께 사라져요.</p>
  <h2>지도를 볼 때</h2><p>지도 그림은 OpenFreeMap에서 받아요. 이때 접속 주소(IP)와 보고 있는 지역이 그쪽에 전달돼요. 사진이나 루트 이름은 보내지 않아요.</p>
  <h2>장소 이름 추천</h2><p>사진을 찍은 동네의 지도 조각(가로 2km쯤)을 OpenFreeMap에서 받아서, 가까운 가게와 명소 이름을 이 기기 안에서 찾아요. 어느 동네인지는 전달되지만 사진의 정확한 위치는 보내지 않아요.</p>
  <h2>백업 파일</h2><p>백업 파일에는 루트의 장소 이름, 위치, 시각, 작은 사진이 들어 있어요. 저장한 곳에만 있고 저희에게 오지 않아요. 다른 사람에게 보내면 그 사람이 다 볼 수 있으니 조심해 주세요.</p>
  <h2>길찾기와 택시</h2><p>버튼을 누르면 카카오맵, 구글맵, 카카오 T, 우버가 열리면서 고른 장소의 이름과 위치가 그 앱에 전달돼요. 누르기 전에는 보내지 않아요.</p>
  <h2>링크로 보내기</h2><p>루트 이름, 장소 이름과 위치, 며칠째인지가 링크 안에 들어가요. 링크를 받은 사람은 누구나 볼 수 있고 보낸 뒤에는 되돌릴 수 없어요. 사진과 날짜는 들어가지 않아요.</p>
  ${isApp() ? '' : '<h2>접속 기록</h2><p>이 사이트를 보여 주는 호스팅 회사가 접속 주소(IP) 같은 기본 기록을 남길 수 있어요.</p>'}
  ${CONTACT ? `<h2>문의</h2><p>${esc(CONTACT)}</p>` : ''}</main>`;

// ─────────────── 나라별로 보기
let findQ = ''; // 찾던 말 (루트를 보고 돌아와도 남아 있게)
let findOpen = false; // 찾기 칸을 펼쳤는지
let nation = {}; // 폴더마다 고른 나라

function band(f) {
  const cs = [...new Set(f.routes.map((r) => r.city))];
  const all = cs.join(', '), names = all.length > 16 ? `${cs.slice(0, 3).join(', ')} 외 ${cs.length - 3}곳` : all;
  const na = nationOf(f.id);
  return `<a class="band" href="#c-${f.id}" style="${paintVars(na)}" aria-label="${esc(f.name)} 루트 ${f.routes.length}개">
    ${nationSvg(na)}
    <b>${esc(f.name)}</b><span>${esc(names)}</span></a>`;
}

/** 작은 포스터 (목록) */
const mini = (r) => poster(r, { href: `#r-${r.id}`, cls: 'mini', right: `${lenOf(r)}, ${r.stops.length}곳${r.real ? '' : ' · 예시'}` });

/** 도시 카드: 루트가 여럿이면 뒤에 다른 루트의 색이 겹쳐 보이고, 누르면 도시 화면으로 */
function cityCard(c) {
  const n = c.routes.length;
  if (n < 2) return mini(c.routes[0]);
  const [, a, b] = c.routes.map((r) => paintOf(r).bg);
  return `<div class="stack${n > 2 ? '' : ' two'}" style="--s1:${a};--s2:${b || a}">${poster(c.routes[0], { href: `#t-${c.id}`, cls: 'mini', left: `루트 ${n}개`, right: '모아 보기' })}</div>`;
}

/** 찾는 말이 없으면 나라 띠, 있으면 결과 */
function foundView() {
  if (!findQ.trim()) return `<div class="bands">${FOLDERS.map(band).join('')}</div>`;
  const hit = findRoutes(findQ);
  return hit.length
    ? `<div class="wrap grid">${hit.map(mini).join('')}</div>`
    : `<div class="wrap fnone"><b class="big">아직 없는 루트예요</b><p>다녀온 사진이 있다면 첫 번째로 만들어 보세요.</p><a class="btn" href="#make">내 사진으로 만들기</a></div>`;
}

function goListView() {
  const open = findOpen || findQ;
  return `${top('#home')}
  <main class="golist">
    <div class="ghead"><h1 class="big">어디로 갈까요?</h1><button class="roundbtn" data-act="findtoggle" aria-label="${open ? '찾기 닫기' : '도시나 장소 이름으로 찾기'}" aria-expanded="${open ? 'true' : 'false'}">${open ? I.close : I.find}</button></div>
    ${open ? `<label class="find">${I.find}<input type="search" data-find value="${esc(findQ)}" placeholder="도시나 장소 이름" aria-label="도시나 장소 이름으로 루트 찾기" autocomplete="off" enterkeyhint="search"></label>` : ''}
    <div id="found">${foundView()}</div>
  </main>`;
}

function folderView(f) {
  const cs = f.of.filter((c) => f.routes.some((r) => r.country === c));
  const on = cs.includes(nation[f.id]) ? nation[f.id] : '';
  const list = on ? f.routes.filter((r) => r.country === on) : f.routes;
  const chip = (c, label, n) => `<button class="nchip${c === on ? ' on' : ''}" data-act="nation" data-c="${c}"${c === on ? ' aria-pressed="true"' : ''}>${label}<small>${n}</small></button>`;
  return `<div class="cover nat" style="${paintVars(nationOf(f.id))}">${top('#go', '', '', 'on')}<div class="cin"><h1 class="huge${[...f.name].length > 4 ? ' long' : ''}">${esc(f.name)}</h1><p>루트 ${f.routes.length}개</p>${nationSvg(nationOf(f.id))}</div></div>
    ${cs.length > 1 ? `<div class="nchips">${chip('', '전체', f.routes.length)}${cs.map((c) => chip(c, COUNTRY[c], f.routes.filter((r) => r.country === c).length)).join('')}</div>` : ''}
    <main class="wrap grid flist">${citiesIn(list).map(cityCard).join('')}</main>`;
}

// ─────────────── 루트 페이지
let listHash = '#home'; // 루트 페이지에서 뒤로 가면 돌아갈 목록
/** 위쪽 노선도의 크기와 역 자리. 뒤에 지도를 깔기 때문에 실제 위치 그대로 놓는다 */
export function lineBox(r) {
  const n = r.stops.length, w = 390, h = n > 9 ? 390 : 330;
  const R = n <= 4 ? 29 : n === 5 ? 27 : n === 6 ? 25 : n <= 9 ? 21 : 14;
  return { w, h, r: R, m: metroOf(r.stops, w, h, { pad: [R + 14, R + 16, R + 26, R + 16], gap: R * 2 + 9, geo: true }) };
}
/** 루트 색으로 미리 찍어 둔 지도(img/…-tint.webp)를 역 자리에 맞춰 깐다. 노선도 한가운데를 중심으로 COVER 크기만큼 찍어 두었다 */
const COVER_CREDIT = '<small class="ccredit">© OpenStreetMap</small>';
const COVER = { w: 960, h: 520 };
const bakedMap = (src, b, c = COVER) => `<i class="cmap baked" style="left:${(((b.w - c.w) / 2 / b.w) * 100).toFixed(2)}%;top:${(((b.h - c.h) / 2 / b.h) * 100).toFixed(2)}%;width:${((c.w / b.w) * 100).toFixed(2)}%;height:${((c.h / b.h) * 100).toFixed(2)}%;background-image:url(img/${src}.webp)"></i>`;
const coverShots = new Map(); // 화면 크기에 맞춰 새로 찍은 지도 (다시 그릴 때 깜빡이지 않게)
const coverKey = (r) => `${r.id}|${paintOf(r).bg}|${window.innerWidth}|${r.stops.map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`).join()}`;
/** 지도 타일을 받을 수 있으면 칸 전체를 채우는 선명한 지도로 바꾼다 */
async function mountCover(b, theme) {
  const cover = app.querySelector('.cover.line'), box = app.querySelector('.lbox');
  if (!cover || !box) return;
  const key = cover.dataset.key;
  if (coverShots.has(key)) return;
  const c = cover.getBoundingClientRect(), v = box.getBoundingClientRect(), k = v.width / b.w;
  const w = Math.round(c.width), h = Math.round(c.height);
  const url = await shotAt({ center: b.m.at((w / 2 - (v.left - c.left)) / k, (h / 2 - (v.top - c.top)) / k), zoom: b.m.zoom + Math.log2(k), w, h, theme, ratio: Math.min(3, Math.max(1.5, window.devicePixelRatio || 1)) });
  if (!url) return;
  coverShots.set(key, url);
  if (coverShots.size > 6) coverShots.delete(coverShots.keys().next().value);
  const now = app.querySelector('.cover.line');
  if (now?.dataset.key === key && !now.querySelector('.cmap.live')) {
    now.insertAdjacentHTML('afterbegin', `<i class="cmap live in" style="background-image:url(${url})"></i>`);
    now.querySelector('.cmap.baked')?.classList.add('gone');
    if (!now.querySelector('.ccredit')) now.insertAdjacentHTML('beforeend', COVER_CREDIT);
  }
}

/** 위쪽 노선도: 역을 누르면 가는 길이 나온다 */
function lineTop(r, picked, right = '', back = listHash) {
  const b = lineBox(r), p = softOf(paintOf(r)), key = coverKey(r), live = coverShots.get(key);
  return `<div class="cover line" data-key="${esc(key)}" style="${paintVars(p)}">${live ? `<i class="cmap live" style="background-image:url(${live})"></i>` : ''}${top(back, '', right, 'on')}
    <div class="lbox">${live || r.own || r.shared ? '' : bakedMap(`${r.id}-tint`, b)}${metroSvg(r, { ...b, geo: true, lw: 12, num: true, click: true, picked, pick: fx.pick, lineIn: fx.line, draw: entering || fx.reveal, label: `${r.stops.length}곳을 이은 노선도` })}</div>
    <p class="maphint"${picked.length ? ' style="visibility:hidden"' : ''}><span>${r.stops.some((x) => faceOf(x)) ? '사진을' : '번호를'} 누르면 가는 길이 나와요</span></p>${live || !(r.own || r.shared) ? COVER_CREDIT : ''}</div>`;
}

// ─────────────── 도시 화면: 같은 도시를 다녀온 루트를 한 장씩 넘겨 본다. 앞에 있는 카드의 노선만 지도에 진하게 나온다
const CITY = { w: 390, h: 380, pad: [26, 32, 62, 32], shot: { w: 960, h: 580 } };
const CITY_THEME = { base: '#8a93a3', bg: '#f0f1f4', on: '#101114' }; // 어느 색 노선이든 잘 보이게 지도는 회색
const cityBox = (c) => { const spots = citySpots(c.routes); return { ...CITY, spots, m: metroOf(spots, CITY.w, CITY.h, { pad: CITY.pad, geo: true }) }; };
const cityAt = {}; // 도시마다 보고 있던 루트 (루트를 보고 돌아와도 그대로)
const cityNow = (c) => Math.min(cityAt[c.id] || 0, c.routes.length - 1);
function cityView(c) {
  const b = cityBox(c), i = cityNow(c), key = `t-${c.id}|${window.innerWidth}`, live = coverShots.get(key), n = c.routes.length;
  const fold = FOLDERS.find((f) => f.of.includes(c.country));
  const many = b.spots.filter((s) => s.by.length > 1).sort((x, y) => y.by.length - x.by.length).slice(0, 5);
  const card = (r, k) => {
    const pics = r.stops.slice(0, 5), more = r.stops.length - pics.length;
    return `<a class="ccard${k === i ? ' on' : ''}" href="#r-${r.id}" data-act="ccard" data-i="${k}" style="${paintVars(paintOf(r))}">
      <strong>${esc(r.title.startsWith(`${c.name} `) ? r.title.slice(c.name.length + 1) : r.title)}</strong>
      <small>${r.real ? '<i class="tag real">직접 다녀옴</i>' : '<i class="tag">예시</i>'}${lenOf(r)}, ${r.stops.length}곳</small>
      <span class="cpics">${pics.map((s) => `<img src="${faceOf(s)}" alt="">`).join('')}${more > 0 ? `<b>+${more}</b>` : ''}</span></a>`;
  };
  return `<div class="cover line" data-key="${esc(key)}" style="--pb:${CITY_THEME.bg};--pi:${CITY_THEME.on}">${live ? `<i class="cmap live" style="background-image:url(${live})"></i>` : ''}${top(`#c-${fold.id}`, '', '', 'on')}
    <div class="lbox">${live ? '' : bakedMap(`${c.id}-city`, b, CITY.shot)}<div class="clines" style="${paintVars(softOf(paintOf(c.routes[i])))}">${citySvg(c.routes, i, b, entering)}</div></div>${COVER_CREDIT}</div>
  <main class="rsheet csheet"><div class="wrap">
    <div class="rhead"><h1 class="huge" style="--n:${Math.max(3, [...c.name].length)}">${esc(c.name)}</h1><p>루트 ${n}개</p></div></div>
    <div class="crail" tabindex="-1">${c.routes.map(card).join('')}</div>
    <div class="wrap cmore">${many.length ? `<h2>여러 루트가 들른 곳</h2><ul>${many.map((s) => `<li><img src="${faceOf(s.s)}" alt=""><span>${esc(s.name)}</span><small>루트 ${s.by.length}개</small></li>`).join('')}</ul>` : ''}
    <p class="sample">${c.routes.some((r) => !r.real) ? '‘예시’ 루트는 장소 위치만 실제와 같아요.' : '모두 직접 찍은 여행 사진으로 만든 루트예요.'}</p></div></main>
  <div class="dock"><div class="din"><a class="btn" data-cgo href="#r-${c.routes[i].id}">이 루트 보기</a></div></div>`;
}
/** 앞에 온 카드에 맞춰 지도의 노선과 버튼만 바꾼다 */
function cityPick(c, i) {
  if (cityNow(c) === i) return;
  cityAt[c.id] = i;
  const r = c.routes[i], box = app.querySelector('.clines');
  box.setAttribute('style', paintVars(softOf(paintOf(r))));
  box.innerHTML = citySvg(c.routes, i, cityBox(c), true);
  app.querySelectorAll('.ccard').forEach((el, k) => el.classList.toggle('on', k === i));
  app.querySelector('[data-cgo]').setAttribute('href', `#r-${r.id}`);
}
/** 옆으로 넘기는 줄에서 맨 앞(왼쪽)에 온 카드 */
function frontOf(rail, sel) {
  const x0 = rail.getBoundingClientRect().left + parseFloat(getComputedStyle(rail).paddingLeft);
  let best = null, d = Infinity;
  for (const el of rail.querySelectorAll(sel)) { const q = Math.abs(el.getBoundingClientRect().left - x0); if (q < d) { d = q; best = el; } }
  return best;
}
const slideTo = (el, smooth = true) => { const rail = el.parentElement; rail.scrollTo({ left: el.offsetLeft - rail.offsetLeft - parseFloat(getComputedStyle(rail).paddingLeft), behavior: smooth && !calm() ? 'smooth' : 'auto' }); };

function routeView(r) {
  const multi = r.days > 1;
  const picked = pickedOf(r.id);
  const city = r.shared ? null : cityOfRoute(r), others = city ? city.routes.length - 1 : 0;
  const saved = r.shared ? trips().find((t) => t.src === r.id.slice(2)) : null;
  const dayTag = (s) => `<li class="dayl">${multi && !r.apart ? `${s.day}일차${s.date ? `<small>${s.date}</small>` : ''}` : s.date || `${s.day}일차`}</li>`;
  let items = multi || r.stops[0].date ? dayTag(r.stops[0]) : '';
  r.stops.forEach((s, i) => {
    items += `<li class="st tap${s.photo ? ' bigp' : ''}${picked.includes(i) ? ' sel' : ''}" data-act="goto" data-i="${i}">
      ${s.photo || faceOf(s) ? `<img class="sph" src="${s.photo || faceOf(s)}" alt="${s.photo ? `${esc(s.name)} 사진` : ''}"${i > 1 ? ' loading="lazy"' : ''}>` : `<span class="sph ph-num">${i + 1}</span>`}
      <div class="sbody"><h3>${esc(s.name)}</h3>${s.at || s.kind ? `<p class="meta">${s.at ? `${s.at}에 찍은 사진` : esc(s.kind)}</p>` : ''}${s.tip ? `<p class="tip">${esc(s.tip)}</p>` : ''}</div>
      <button class="gobtn" data-act="goto" data-i="${i}" aria-label="${esc(s.name)} 가는 길">${I.go}</button></li>`;
    const leg = r.legs[i], nxt = r.stops[i + 1];
    if (leg && nxt) items += nxt.day === s.day ? `<li class="leg">${MODE_LABEL[leg.mode]} 약 ${fmtDur(leg.min)}</li>` : dayTag(nxt);
  });
  if (r.shared) {
    return `${lineTop(r, picked, '', '#home')}
  <main class="rsheet" style="${paintVars(paintOf(r))}"><div class="wrap">
    <p class="rsub first"><i class="tag real">받은 루트</i>${r.days ? `${daysLabel(r.days)}, ` : ''}${r.stops.length}곳${kmPart(r.km)}</p>
    <h1 class="big">${esc(r.title)}</h1>
    <ol class="ln">${items}</ol>
    <p class="sample">링크로 받은 루트예요. 보낸 사람이 적은 이름과 위치이고, 이동 시간은 거리로 어림했어요.</p>
  </div></main>
  ${picked.length ? goSheet(r, picked) : `<div class="dock"><div class="din"><a class="btn" href="#f-${r.id}">이 루트 따라가기</a>${saved ? `<a class="btn ghost keep" href="#m-${saved.id}">담았어요</a>` : '<button class="btn ghost keep" data-act="keep">담기</button>'}</div></div>`}`;
  }
  return `${lineTop(r, picked, `<button class="iconbtn" data-act="sendroute" aria-label="링크로 보내기">${I.link}</button>`)}
  <main class="rsheet" style="${paintVars(paintOf(r))}"><div class="wrap">
    <div class="rhead"><h1 class="huge" style="--n:${Math.max(3, [...r.city].length)}">${esc(r.city)}</h1><p>${lenOf(r)}, ${r.stops.length}곳<br>${fmtKm(r.km)}</p></div>
    <p class="rsub">${r.real ? '<i class="tag real">직접 다녀옴</i>' : '<i class="tag">예시</i>'}${esc(r.title)}</p>
    <ol class="ln">${items}</ol>
    ${others ? `<a class="allrow more" href="#t-${city.id}"><span>${esc(r.city)} 다른 루트</span><small>${others}개${I.chev}</small></a>` : ''}
    <p class="sample">${r.real ? '직접 찍은 사진과 그 사진에 남은 위치로 만든 루트예요. 이동 시간은 거리로 어림했어요.' : '예시 루트예요. 장소 위치는 실제와 같고, 사진 자리는 그림으로 채웠어요. 이동 시간은 거리로 어림했어요.'}</p>
  </div></main>
  ${picked.length ? goSheet(r, picked) : `<div class="dock"><div class="din"><a class="btn" href="#f-${r.id}">이 루트 따라가기</a></div></div>`}`;
}

// ─────────────── 따라가기
/** 따라가기에 먼저 깔아 두는 지도: 루트 페이지에서 쓰는 것과 같은 사진을 핀 자리에 맞춰 깐다 */
const bakedAt = (r) => { const b = lineBox(r); return { href: `img/${r.id}-tint.webp`, ...COVER, center: b.m.at(b.w / 2, b.h / 2), zoom: b.m.zoom }; };
let went = ''; // 길찾기나 택시를 열어 본 장소 ('루트|순서'). 그 뒤로는 '도착했어요'가 주 버튼이 된다
/** 몇 번째 역까지 왔는지 보여 주는 작은 노선 */
const rideBar = (n, step) => `<div class="ride" role="img" aria-label="${n}곳 중 ${step}곳 도착">${Array.from({ length: n }, (_, i) => `${i ? `<i class="${i <= step ? `on${i === step && fx.step > 0 ? ' new' : ''}` : ''}"></i>` : ''}<b class="${i < step ? 'on' : i === step ? 'now' : ''}"></b>`).join('')}</div>`;
function followView(r) {
  const n = r.stops.length;
  const step = Math.min(n, Math.max(0, store.get('f.' + r.id, 0)));
  // 지도 칸의 실제 가로세로 비율에 맞춰 그려야 가장자리 핀이 잘리지 않는다
  const vw = Math.min(window.innerWidth || 390, 520);
  const vh = Math.min((window.innerHeight || 800) * 0.44, 360);
  const picked = pickedOf(r.id);
  const map = `<div class="mapbox fmap" style="${paintVars(paintOf(r))};--map-bg:var(--ps)" data-kmap="f" data-rid="${r.id}" data-picked="${picked.join(',')}" data-done="${step}" data-active="${step < n ? step : -1}">${routeSvg(r, { w: 400, h: Math.round((400 * vh) / vw), pinR: 15, pad: followPad(Math.round((400 * vh) / vw)), under: 19, done: step, active: step < n ? step : -1, picked, clickable: true, labels: true, faces: r.stops.map(faceOf), lineIn: fx.line, bare: true, paint: paintOf(r), photo: r.own || r.shared ? null : bakedAt(r) })}${CREDIT}</div>`;
  let body;
  if (picked.length) {
    body = goPanel(r, picked);
  } else if (step < n) {
    const to = r.stops[step];
    const from = step > 0 ? r.stops[step - 1] : null;
    const leg = step > 0 ? r.legs[step - 1] : null;
    const nav = navLink(from, to, leg?.mode || 'walk');
    const legText = from ? `${esc(from.name)}에서 · ${MODE_LABEL[leg.mode]}${leg.min ? ` 약 ${fmtDur(leg.min)}` : ''}` : '지금 있는 곳에서 출발해요';
    body = `
      ${rideBar(n, step)}
      <p class="lab">${step === 0 ? '첫 장소' : '다음 장소'}</p>
      <h2 class="next"><span class="big">${esc(to.name)}</span>${faceOf(to) ? `<img class="nface" src="${faceOf(to)}" alt="">` : ''}</h2>
      <p class="legline">${legText}</p>
      ${to.tip ? `<p class="tip">${esc(to.tip)}</p>` : ''}
      <div class="go-acts${r.noTaxi ? ' one' : ''}">
        ${navButton(nav)}
        ${r.noTaxi ? '' : taxiButton(taxiLink(to))}
      </div>
      <button class="btn arrive" data-act="arrive">도착했어요</button>
      ${step > 0 ? '<div class="minor"><button class="link" data-act="prev">이전 장소로</button></div>' : ''}`;
  } else {
    body = `<div class="done${fx.finish ? ' go' : ''}"><div class="okc">${I.check}${fx.finish ? Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg;--l:${k % 2 ? 58 : 74}px"></i>`).join('') : ''}</div>
      <h2 class="big">${n}곳을 모두<br>다녀왔어요</h2><p>오늘 찍은 사진을 올리면 내 루트로 남아요.</p>
      <a class="btn" href="#make">오늘 찍은 사진으로 내 루트 만들기</a>
      <button class="link" data-act="restart">처음부터 다시 따라가기</button></div>`;
  }
  return `${top(hrefOf(r), `<div class="t"><small>따라가는 중</small><b>${esc(r.title)}</b></div>`, '', 'line')}${map}<section class="sheet" style="${paintVars(paintOf(r))}"><div class="fbody${went === `${r.id}|${step}` ? ' went' : ''}${fx.step ? (fx.step > 0 ? ' next-in' : ' prev-in') : fx.swapin ? ' fade-in' : ''}">${body}</div></section>`;
}

// 한 화면에 검은 버튼은 하나: 따라가기에서는 길찾기가 먼저, 길찾기를 열어 본 뒤에는 '도착했어요' (.went)
const navButton = (nav, cls = '') => `<a class="btn ${nav.app === '카카오맵' ? 'k' : 'out'}${cls}" href="${esc(nav.url)}" target="_blank" rel="noopener">${I.go}${nav.app} 길찾기</a>`;

// ─────────────── 택시
// 한국(카카오 T): 휴대폰에서는 버튼 하나로 카카오 T 택시 화면을 도착지가 찍힌 채로 바로 연다.
//   누르는 순간 이름도 복사해 두고, 몇 초 뒤에도 화면이 그대로면(앱이 없거나 안 열림) 안내 창을 띄운다.
//   미리보기(액자 화면)·컴퓨터에서는 앱을 열 수 없어서 안내 창으로 연다.
// 해외(우버): 도착지를 링크로 넘길 수 있어서 바로 연다.
function taxiButton(taxi) {
  const label = `${I.car}${taxi.app} 택시`;
  if (!taxi.copy) return `<a class="btn ghost taxi-btn" href="${esc(taxi.url)}" target="_blank" rel="noopener">${label}</a>`;
  if (taxi.open && !inFrame()) {
    return `<a class="btn ghost taxi-btn" href="${esc(taxi.open)}" data-act="taxigo" data-name="${esc(taxi.copy)}">${label}</a>`;
  }
  return `<button class="btn ghost taxi-btn" data-act="taxisheet" data-name="${esc(taxi.copy)}" data-url="${esc(taxi.url)}" data-open="${esc(taxi.open || '')}">${label}</button>`;
}

// 클릭하는 그 순간에 바로 복사 (iOS 사파리 포함). 성공 여부를 돌려준다.
function copySync(text) {
  const span = document.createElement('span');
  span.textContent = text;
  span.style.cssText = 'position:fixed;top:0;left:0;white-space:pre;user-select:text;-webkit-user-select:text;opacity:0;pointer-events:none';
  document.body.appendChild(span);
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(span);
  sel.removeAllRanges();
  sel.addRange(range);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  sel.removeAllRanges();
  span.remove();
  return ok;
}

async function copyText(text) {
  const syncOk = copySync(text);
  let asyncOk = false;
  try {
    if (navigator.clipboard?.writeText) {
      await Promise.race([navigator.clipboard.writeText(text).then(() => { asyncOk = true; }), new Promise((r) => setTimeout(r, 700))]);
    }
  } catch { asyncOk = false; }
  return syncOk || asyncOk;
}

/** 아래 창을 내려보내며 닫는다. now면 바로 지운다 */
function dropSheet(id, now) {
  const el = document.getElementById(id);
  if (!el) return;
  if (now || calm()) { el.remove(); return; }
  el.removeAttribute('id');
  el.classList.add('ov', 'out');
  setTimeout(() => el.remove(), 200);
}
function closeTaxiSheet(now = false) { dropSheet('tsheet', now); }

async function openTaxiSheet(name, open, retry = false) {
  closeTaxiSheet(true);
  const kt = kakaoTOpen();
  const framed = inFrame();
  const appUrl = open || kt.app;
  // 액자 화면(클로드 미리보기) 안에서는 휴대폰이 앱 열기를 막으므로 버튼 대신 처음부터 안내한다.
  let action, steps;
  if (!kt.app) {
    action = `<a class="btn k" href="${esc(kt.store)}" target="_blank" rel="noopener">카카오 T 받기</a>
      <p class="ts-alt">카카오 T는 휴대폰에서 열 수 있어요 · <button class="link" data-ts="copy">이름 다시 복사</button></p>`;
    steps = '<li>휴대폰에서 이 화면을 열어요</li><li><b>카카오 T로 택시 부르기</b>를 누르면 도착지가 찍힌 채로 택시 화면이 열려요</li>';
  } else if (framed) {
    action = `<p class="ts-hint">지금 화면(미리보기) 안에서는 휴대폰이 앱 열기를 막아요. 이름은 복사해 뒀으니 카카오 T를 직접 열고 붙여 넣어 주세요. 배포된 주소로 열면 이 버튼이 도착지까지 넣은 채로 카카오 T를 열어요.</p>
      <p class="ts-alt"><a href="${esc(kt.store)}" target="_blank" rel="noopener">${kt.storeName}에서 카카오 T 열기</a> · <button class="link" data-ts="copy">이름 다시 복사</button></p>`;
    steps = '<li>카카오 T를 열어요</li><li><b>택시</b>를 누르고 도착지 칸에 <b>붙여넣기</b> 해요</li>';
  } else {
    action = `<a class="btn k" href="${esc(appUrl)}">카카오 T 택시 열기</a>
      <p class="ts-alt">앱이 없으면 <a href="${esc(kt.store)}" target="_blank" rel="noopener">${kt.storeName}에서 받기</a> · <button class="link" data-ts="copy">이름 다시 복사</button></p>`;
    steps = '<li>버튼을 누르면 택시 화면이 도착지가 찍힌 채로 열려요</li><li>도착지가 비어 있으면 도착지 칸에 <b>붙여넣기</b> 해요</li>';
  }
  const el = document.createElement('div');
  el.id = 'tsheet';
  el.innerHTML = `<div class="ts-back" data-ts="close"></div>
    <div class="ts-card" role="dialog" aria-modal="true" aria-label="카카오 T로 택시 부르기">
      <div class="grab" data-grab></div>
      <b class="ts-title">${retry ? '카카오 T가 안 열렸나요?' : '카카오 T로 택시 부르기'}</b>
      <p class="ts-msg" id="tsMsg">도착지 이름을 복사하는 중…</p>
      <div class="ts-name" id="tsName">${esc(name)}</div>
      <ol class="ts-steps">${steps}</ol>
      ${action}
    </div>`;
  document.body.appendChild(el);
  const ok = await copyText(name);
  const msg = document.getElementById('tsMsg');
  if (!msg) return;
  msg.className = 'ts-msg ' + (ok ? 'ok' : 'no');
  msg.textContent = ok ? `‘${name}’${withEulReul(name).slice(name.length)} 복사했어요` : '이 화면에서는 자동 복사가 막혀 있어요. 아래 이름을 길게 눌러 복사해 주세요';
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-ts]');
  if (!t) return;
  if (t.dataset.ts === 'close') closeTaxiSheet();
  if (t.dataset.ts === 'copy') {
    const name = document.getElementById('tsName')?.textContent || '';
    const ok = await copyText(name);
    const msg = document.getElementById('tsMsg');
    if (msg) { msg.className = 'ts-msg ' + (ok ? 'ok' : 'no'); msg.textContent = ok ? '다시 복사했어요' : '자동 복사가 막혀 있어요. 이름을 길게 눌러 복사해 주세요'; }
  }
});

// ─────────────── 아래에서 올라오는 창 (장소 사진·메뉴). 택시 안내 창과 같은 모양을 쓴다
function closeModal(now = false) { dropSheet('msheet', now); }
function openModal(label, inner) {
  const again = Boolean(document.getElementById('msheet'));
  closeModal(true);
  const el = document.createElement('div');
  el.id = 'msheet';
  if (again) el.className = 'still'; // 창 안에서 내용만 바뀔 때는 다시 올라오지 않는다
  el.innerHTML = `<div class="ts-back" data-ms="close"></div>
    <div class="ts-card ms-card" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab" data-grab></div>${inner}</div>`;
  document.body.appendChild(el);
}

/** 내 루트의 한 장소: 묶인 사진과 위치 확인 */
function openPlaceSheet(i) {
  const s = parse().t?.stops?.[i];
  if (!s) return;
  const name = s.name || `${i + 1}번째 장소`;
  const where = placeLink({ ...s, name });
  const shots = Array.from({ length: Math.min(s.count, 12) }, (_, k) => {
    const t = s.thumbs?.[k];
    const tm = s.times?.[k];
    const byTime = s.geos && s.geos[k] === false, byHand = s.geos && s.geos[k] === 'hand';
    return `<figure>${t ? `<img src="${t}" alt="">` : `<span class="ph-num">${k + 1}</span>`}<figcaption>${tm ? fmtTime(tm) : '시각 없음'}${byTime ? '<em>위치 없음·시각으로 넣음</em>' : byHand ? '<em>자리를 직접 찍음</em>' : ''}</figcaption></figure>`;
  }).join('');
  openModal(`${name} 사진`, `
    <div class="ms-head"><span class="num">${i + 1}</span><b>${esc(name)}</b><button class="iconbtn" data-ms="close" aria-label="닫기">${I.close}</button></div>
    ${s.count ? `<p class="meta">${s.arrive ? `${fmtTime(s.arrive)} 도착 · ` : ''}사진 ${s.count}장</p>
    <div class="mphotos">${shots}</div>` : ''}
    ${s.count > 12 ? `<p class="pnote">사진 ${s.count}장 중 12장만 보여요</p>` : ''}
    ${s.count && !s.thumbs?.length ? '<p class="pnote">이 기기 브라우저가 이 사진 형식(HEIC)을 미리보기로 못 보여줘서 번호로 표시했어요. 아이폰 사파리에서는 사진이 보여요.</p>' : ''}
    <p class="ms-lab">위치가 맞는지 지도에서 확인해 보세요</p>
    <div class="go-acts">
      <a class="btn ghost" href="${esc(where.url)}" target="_blank" rel="noopener">${where.app} 열기</a>
      ${where.app === '카카오맵' ? `<a class="btn ghost" href="${esc(googlePlaceLink(s))}" target="_blank" rel="noopener">구글맵 열기</a>` : ''}
    </div>`);
}

function openMineMenu(ask = false) {
  const { t } = parse();
  if (!t) return;
  openModal('루트 메뉴', ask ? `
    <b class="ts-title">이 루트를 지울까요?</b>
    <p class="ts-msg">‘${esc(t.title)}’만 지워요. 되돌릴 수는 없고, 사진첩의 사진은 그대로 남아요.</p>
    <button class="btn danger" data-ms="reset-yes">지우기</button>
    <button class="btn ghost" data-ms="close">취소</button>` : `
    <button class="menurow" data-ms="send">링크로 보내기${I.chev}</button>
    <button class="menurow" data-ms="add">장소 더 넣기${I.chev}</button>
    <button class="menurow" data-ms="edit">장소 빼기·순서 바꾸기${I.chev}</button>
    ${t.src ? `<button class="menurow" data-ms="poster">포스터 만들기${I.chev}</button>` : `<a class="menurow" href="#f-m-${t.id}">이 루트 따라가기${I.chev}</a>`}
    <button class="menurow danger" data-ms="reset-ask">이 루트 지우기${I.chev}</button>
    <button class="btn ghost" data-ms="close">닫기</button>`);
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-ms]');
  if (!t) return;
  const k = t.dataset.ms;
  if (k === 'close') closeModal();
  if (k === 'reset-ask') openMineMenu(true);
  if (k === 'send') openSendSheet();
  if (k === 'edit') { closeModal(); startEdit(); }
  if (k === 'add') openAddSheet();
  if (k === 'addmap') { closeModal(); startPick('map'); }
  if (k === 'backup') { closeModal(); saveBackup(); }
  if (k === 'poster') { closeModal(); showPoster(app.querySelector('.dock .btn')); }
  if (k === 'reset-yes') {
    const cur = parse().t;
    closeModal();
    if (cur) await removeTrip(cur.id);
    history.replaceState(null, '', '#mine');
    onMove();
    toast('루트를 지웠어요');
  }
  if (k === 'pickone') {
    const i = Number(t.dataset.i);
    if (send.on.has(i)) send.on.delete(i); else send.on.add(i);
    t.setAttribute('aria-checked', send.on.has(i));
    buzz(8);
    sendState();
  }
  if (k === 'send-go' || k === 'send-copy') {
    const url = sendUrl(), title = parse().t?.title || '여행 루트';
    if (!url) return;
    if (await sendLink(url, title, k === 'send-copy')) closeModal();
  }
});

// ─────────────── 링크로 보내기. 장소 이름과 위치만 주소의 # 뒤에 담는다 (js/share.js). 서버로 가는 것은 없다
const siteBase = () => (SITE_URL ? `https://${SITE_URL}/` : isApp() ? 'rootlog://open/' : location.origin + location.pathname);
/** 다른 사람이 못 여는 주소일 때의 안내 (공개 주소를 만들기 전 시험용) */
function linkNote() {
  if (SITE_URL) return '';
  if (isApp()) return '아직 인터넷 주소가 없어서 루트로그 앱이 깔린 폰에서만 열려요.';
  if (inFrame()) return '지금은 미리보기 화면이라 여기서 보낸 링크는 열리지 않아요.';
  if (/^(localhost|127\.)/.test(location.hostname)) return '지금은 시험 주소라 이 컴퓨터에서만 열려요.';
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) return '지금은 시험 주소라 같은 와이파이에서만 열려요.';
  return '';
}
const canSend = () => isApp() || (Boolean(navigator.share) && platform() !== 'desktop');
/** 공유 창을 열거나 복사한다 → 보냈으면 true */
async function sendLink(url, title, copyOnly = false) {
  if (!copyOnly && canSend()) {
    if (isApp()) { try { return await appShare({ title, url }); } catch { return false; } }
    try { await navigator.share({ title, url }); return true; } catch (err) { if (err?.name === 'AbortError') return false; }
  }
  if (await copyText(url)) { toast('링크를 복사했어요. 채팅창에 붙여 넣어 보내세요'); return true; }
  openModal('링크', `<b class="ts-title">링크를 길게 눌러 복사해 주세요</b><p class="ts-msg no">이 화면에서는 자동 복사가 막혀 있어요</p><div class="ts-name long">${esc(url)}</div><button class="btn ghost" data-ms="close">닫기</button>`);
  return false;
}

let send = { on: new Set() }; // 링크에 담을 장소
function openSendSheet() {
  syncInputs();
  const { t } = parse();
  if (!t) return;
  send = { on: new Set(t.stops.keys()) };
  const note = linkNote();
  openModal('링크로 보내기', `
    <b class="ts-title">링크로 보내기</b>
    <p class="ts-msg">받은 사람은 지도와 길찾기를 바로 쓸 수 있어요. 장소 이름과 위치만 담기고, 사진과 날짜는 담기지 않아요.</p>
    <div class="picks">${t.stops.map((s, i) => `<button class="pickrow" role="checkbox" aria-checked="true" data-ms="pickone" data-i="${i}"><i class="ck">${I.tick}</i>${s.thumbs?.[0] ? `<img src="${s.thumbs[0]}" alt="">` : `<span class="ph-num">${i + 1}</span>`}<b${s.name ? '' : ' class="none"'}>${esc(s.name || `${i + 1}번째 장소`)}</b></button>`).join('')}</div>
    <p class="pnote" id="sendNote"></p>
    <button class="btn" data-ms="${canSend() ? 'send-go' : 'send-copy'}" id="sendGo">${canSend() ? '링크 보내기' : '링크 복사하기'}</button>
    ${canSend() ? '<button class="link" data-ms="send-copy">링크만 복사하기</button>' : ''}
    ${note ? `<p class="pnote test">${note}</p>` : ''}`);
  sendState();
}
function sendState() {
  const { t } = parse();
  const go = document.getElementById('sendGo'), n = document.getElementById('sendNote');
  if (!t || !go) return;
  go.disabled = !send.on.size;
  const noName = [...send.on].filter((i) => !t.stops[i].name).length;
  n.textContent = !send.on.size ? '한 곳 이상 골라 주세요.'
    : `집이나 숙소처럼 알리기 싫은 곳은 체크를 꺼 주세요. 보낸 뒤에는 되돌릴 수 없어요.${noName ? ` 이름 없는 곳이 ${noName}곳 있어요.` : ''}`;
}
function sendUrl() {
  const { t, r } = parse();
  if (!t || !send.on.size) return '';
  const day = dayNums(t), keep = [...send.on].sort((a, b) => a - b);
  const e = rebuild(t, keep);
  return `${siteBase()}#s-${packRoute({ title: t.title, days: isApart(t) ? 0 : e.days, paint: paintKey(r), stops: keep.map((i) => ({ ...t.stops[i], day: day[i] })), legs: e.legs })}`;
}

// ─────────────── 장소 빼기·순서 바꾸기
let ed = null; // 고치는 중인 순서 {id, rows:[{i 지금 번호, on 남길지}]}
function startEdit() {
  syncInputs();
  const { t } = parse();
  if (!t) return;
  ed = { id: t.id, rows: t.stops.map((_, i) => ({ i, on: true })) };
  resetPick();
  render();
}
const editRows = (t) => { const day = dayNums(t), many = Math.max(...day) > 1; return ed.rows.map((w, k) => {
  const s = t.stops[w.i], name = s.name || `${w.i + 1}번째 장소`;
  const at = [many ? `${day[w.i]}일차` : '', s.arrive ? fmtTime(s.arrive) : ''].filter(Boolean).join(' ');
  return `<li class="edr${w.on ? '' : ' off'}" data-k="${k}">
    <button class="edpick" role="checkbox" aria-checked="${w.on}" data-act="edpick" data-k="${k}" aria-label="${esc(name)} 남기기"><i class="ck">${I.tick}</i>${s.thumbs?.[0] ? `<img src="${s.thumbs[0]}" alt="">` : `<span class="ph-num">${w.i + 1}</span>`}<span><b>${esc(name)}</b>${at ? `<small>${at}</small>` : ''}</span></button>
    <button class="edh" data-drag aria-label="${esc(name)} 순서 바꾸기. 위아래 화살표로 옮길 수 있어요">${I.grip}</button></li>`;
}).join(''); };
function editView(t) {
  const n = ed.rows.filter((w) => w.on).length;
  return `<header class="top"><button class="back link" data-act="edcancel" aria-label="고치지 않고 돌아가기">${I.back}</button></header>
  <main class="wrap mk ed-page"><h1 class="big">장소 빼기·순서</h1>
    <p class="lead">체크를 끄면 루트에서 빠져요. 오른쪽 손잡이를 잡고 끌면 순서가 바뀌어요.</p>
    <ul class="edl">${editRows(t)}</ul></main>
  <div class="dock"><div class="din"><button class="btn" data-act="edsave"${n ? '' : ' disabled'}>${n ? `${n}곳으로 저장하기` : '한 곳 이상 남겨 주세요'}</button></div></div>`;
}
function redrawEdit(focus = -1) {
  const { t } = parse();
  app.querySelector('.edl').innerHTML = editRows(t);
  if (focus >= 0) app.querySelectorAll('.edh')[focus]?.focus();
}
const moveRow = (from, to) => { ed.rows.splice(to, 0, ed.rows.splice(from, 1)[0]); };
// 손잡이를 끌어 순서 바꾸기: 잡은 줄은 손가락을 따라가고, 나머지는 한 칸씩 비켜 준다
app.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-drag]');
  if (!h || !ed || e.button > 0) return;
  e.preventDefault();
  const li = h.closest('.edr'), all = [...li.parentElement.children], from = all.indexOf(li);
  const tall = li.offsetHeight, y0 = e.clientY + window.scrollY;
  let y = e.clientY, to = from, on = true;
  try { h.setPointerCapture(e.pointerId); } catch { /* 이미 손을 뗌 */ }
  li.classList.add('held');
  buzz(8);
  const place = () => {
    const dy = Math.max(-from * tall, Math.min((all.length - 1 - from) * tall, y + window.scrollY - y0));
    li.style.transform = `translateY(${dy}px)`;
    const k = from + Math.round(dy / tall);
    if (k === to) return;
    to = k;
    all.forEach((el, i) => { if (el !== li) el.style.transform = i > from && i <= to ? `translateY(${-tall}px)` : i < from && i >= to ? `translateY(${tall}px)` : ''; });
  };
  // 화면 끝으로 끌면 목록도 따라 움직인다
  const roll = () => {
    if (!on) return;
    const v = y < 110 ? -7 : y > window.innerHeight - 150 ? 7 : 0;
    if (v) { window.scrollBy(0, v); place(); }
    requestAnimationFrame(roll);
  };
  requestAnimationFrame(roll);
  const move = (ev) => { y = ev.clientY; place(); };
  const end = (ev) => {
    on = false;
    h.removeEventListener('pointermove', move);
    h.removeEventListener('pointerup', end);
    h.removeEventListener('pointercancel', end);
    if (!ed) return;
    if (ev.type === 'pointerup' && to !== from) { moveRow(from, to); buzz(8); }
    redrawEdit();
  };
  h.addEventListener('pointermove', move);
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
});
app.addEventListener('keydown', (e) => {
  const h = e.target.closest?.('[data-drag]');
  if (!h || !ed || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const from = Number(h.closest('.edr').dataset.k), to = from + (e.key === 'ArrowUp' ? -1 : 1);
  if (to < 0 || to >= ed.rows.length) return;
  moveRow(from, to);
  redrawEdit(to);
});

// ─────────────── 핀 고르기: 고른 순서대로 출발 → 경유 → 도착. 한 곳만 고르면 지금 위치에서 그곳으로
let pick = { id: null, list: [] };
const resetPick = () => { pick = { id: null, list: [] }; };

/** 이동수단은 묻지 않는다(지도 앱에서 바꿀 수 있다). 루트에 적힌 이동수단으로 지도 앱을 열어 둔다 */
function suggestMode(r, list) {
  const modes = [];
  for (let k = 1; k < list.length; k++) {
    const lo = Math.min(list[k - 1], list[k]), hi = Math.max(list[k - 1], list[k]);
    for (let i = lo; i < hi; i++) if (r.legs[i]) modes.push(r.legs[i].mode);
  }
  let m = 'car';
  if (modes.length && modes.every((x) => x === 'walk')) m = 'walk';
  else if (modes.includes('car')) m = 'car';
  else if (modes.includes('transit') || modes.includes('bus')) m = 'transit';
  return modeAllowed(m, list.length) ? m : 'car';
}

const pickedOf = (id) => (pick.id === id ? pick.list : []);
let sheetWasOpen = false;
/** 루트 페이지·내 루트: 화면 아래에 붙는 '가는 길' 창. 지도는 그대로 누를 수 있다 */
const goSheet = (r, list) => `<section class="gosheet${sheetWasOpen ? '' : ' in'}" aria-label="가는 길"><div class="grab" data-grab></div>${goPanel(r, list)}</section>`;

function goPanel(r, list) {
  list = list.filter((i) => r.stops[i]);
  if (!list.length) return '';
  const pts = list.map((i) => r.stops[i]);
  const one = list.length === 1;
  const to = pts[pts.length - 1];
  const kr = isKorea(to);
  // 택시는 한 곳(지금 위치 → 그곳)이나 두 곳(출발 → 도착)일 때. 이름 없는 한국 장소는 이름을 적은 뒤에
  const taxiOk = !r.noTaxi && list.length <= 2 && (to.named !== false || !kr);
  const taxi = taxiOk ? taxiLink(to, one ? null : pts[0]) : null;
  const nav = one ? navLink(null, to) : routeLink(pts, suggestMode(r, list));
  const title = one
    ? `<span class="gostop"><span class="pnum">${list[0] + 1}</span><b>${esc(to.name)}</b></span>`
    : list.map((i, k) => `${k ? '<i aria-hidden="true">→</i>' : ''}<span class="gostop${fx.pick === i ? ' in' : ''}"><span class="pnum">${i + 1}</span><b>${esc(r.stops[i].name)}</b></span>`).join('');
  let note = '';
  if (one) note = '한 곳 더 누르면 여기서 출발해요';
  else if (list.length > 2 && !r.noTaxi) note = '택시는 두 곳까지만 부를 수 있어요';
  if (list.length <= 2 && to.named === false && kr) note = '장소 이름을 적으면 택시도 부를 수 있어요';
  if (taxi && !taxi.fromOk) note = `택시는 지금 위치에서 ${esc(to.name)}까지로 열려요`;
  return `
    <div class="gohead">
      <div class="gotitle${fx.swap ? ' swap' : ''}">${title}</div>
      <span class="goicons">
        ${one ? '' : `<button class="iconbtn" data-act="preverse" aria-label="출발과 도착 바꾸기"${fx.swap ? ' data-spin' : ''}>${I.swap}</button>`}
        <button class="iconbtn" data-act="pclear" aria-label="닫기">${I.close}</button></span>
    </div>
    ${one ? '<p class="gosub">지금 위치에서 출발해요</p>' : ''}
    <div class="go-acts${taxi ? '' : ' one'}">${navButton(nav)}${taxi ? taxiButton(taxi) : ''}</div>
    ${note ? `<p class="gonote">${note}</p>` : ''}`;
}

// ─────────────── 만들기 (사진 고르기)
let mk = { phase: 'pick', total: 0, read: 0, poster: null, file: null, show: false };

// 사진 고르는 칸 뒤에 깔리는 노선 (장식)
const DROP_LINE = '<svg class="dline" viewBox="0 0 350 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-20 62H70Q86 62 97 73L132 108Q143 119 159 119H224Q240 119 251 130L268 147Q279 158 279 174V214Q279 230 290 241L380 331" fill="none" stroke="var(--pl)" stroke-width="15" stroke-linecap="round"/><g fill="var(--pb)" stroke="var(--pl)" stroke-width="9"><circle cx="46" cy="62" r="13"/><circle cx="279" cy="196" r="13"/></g></svg>';

function makeView() {
  if (pm && !pm.id) return pickView(null);
  if (mk.phase === 'reading') {
    return `${top('')}<main class="wrap"><div class="reading"><div class="rstack" aria-hidden="true"><span class="spin"></span></div>
      <h1 class="big">사진을 읽고 있어요</h1><p class="meta" id="rdn">${mk.read}/${mk.total}장</p>
      <div class="bar"><i style="width:${mk.total ? (mk.read / mk.total) * 100 : 0}%"></i></div></div></main>`;
  }
  if (mk.phase === 'fail') {
    return `${top('#home')}<main class="wrap mk fail">
      <h1 class="big">위치가 있는 사진을<br>찾지 못했어요</h1>
      <p class="lead">사진 ${mk.total}장을 읽었지만 위치정보가 남은 사진이 없었어요.${platform() === 'android' ? ' 안드로이드에서 이 화면이 나오면 어떤 앱으로 사진을 골랐는지 알려 주세요.' : ''}</p>
      <ul class="notes"><li>카메라 앱으로 찍은 원본 사진을 골라 주세요.</li><li>메신저로 받은 사진, 캡처, 편집 앱에서 저장한 사진은 위치가 지워져 있을 수 있어요.</li><li>휴대폰 카메라 설정에서 위치 저장이 꺼져 있었는지도 확인해 주세요.</li></ul>
      ${mk.left?.length ? '<p class="lead failhand">이 사진들로 만들고 싶으면 지도에서 자리를 직접 찍어 주세요.</p>' : ''}
      ${mk.left?.length ? `<button class="btn" data-act="pmhand">지도에서 자리 찍어 만들기</button>` : ''}
      <label class="btn${mk.left?.length ? ' ghost' : ''} pickagain">사진 다시 고르기<input type="file" accept="image/*,.heic,.heif" multiple data-act="files"></label>
    </main>`;
  }
  return `${top('#home')}<main class="wrap mk">
    <h1 class="big">내 여행 사진으로<br>루트 만들기</h1>
    <p class="lead">사진에 남은 위치와 시간으로 다닌 곳을 순서대로 이어요.</p>
    <label class="drop" style="${paintVars(PAINT.azure)}">${DROP_LINE}<input type="file" accept="image/*,.heic,.heif" multiple data-act="files" aria-label="사진 고르기">
      <span class="dropin"><span class="ic">${I.photo}</span><b class="big">사진 고르기</b><small>여러 장을 한 번에 골라도 돼요</small></span></label>
    <ul class="notes"><li>사진은 이 폰 안에서만 읽고 어디에도 보내지 않아요.</li>
      <li>카메라로 찍은 원본 사진이어야 해요. 메신저로 받은 사진이나 캡처에는 위치가 없을 수 있어요.</li>
      ${trips().length ? '<li>지금까지 만든 루트는 그대로 남아요.</li>' : ''}</ul>
  </main>`;
}

// ─────────────── 내 루트
function posterView(mine) {
  const desk = platform() === 'desktop';
  let canShare = false;
  try { canShare = Boolean(mk.file && navigator.canShare && navigator.canShare({ files: [mk.file] })); } catch { canShare = false; }
  const backBtn = `<button class="back link" data-act="unposter" aria-label="뒤로">${I.back}</button>`;
  let dock, hint;
  if (isApp() && mk.file) {
    dock = '<button class="btn" data-act="savephoto">사진첩에 저장</button><button class="btn ghost keep" data-act="share">공유</button>';
    hint = '사진첩에 저장하거나 인스타로 바로 보낼 수 있어요';
  } else if (canShare) {
    dock = '<button class="btn" data-act="share">저장·공유하기</button>';
    hint = '공유 창에서 저장하거나 인스타에 올릴 수 있어요';
  } else if (desk && !inFrame()) {
    dock = `<a class="btn" href="${mk.poster}" download="rootlog-poster.jpg">이미지 저장하기</a>`;
    hint = '컴퓨터에 이미지 파일로 저장돼요';
  } else {
    dock = '<button class="btn ghost" data-act="unposter">내 루트로 돌아가기</button>';
    hint = desk ? '이미지를 오른쪽 클릭해서 저장하세요' : '이미지를 길게 눌러 사진첩에 저장하세요';
  }
  const now = paintOf(mine);
  const paints = MINE_PAINTS.map((k) => `<button class="sw${PAINT[k] === now ? ' on' : ''}" data-act="paint" data-k="${k}" style="${paintVars(PAINT[k])}" aria-label="포스터 색 바꾸기"${PAINT[k] === now ? ' aria-pressed="true"' : ''}><i></i></button>`).join('');
  return `<header class="top">${backBtn}</header><main class="wrap pview">
      <img class="posterimg" src="${mk.poster}" alt="${esc(mine.title)} 포스터">
      <div class="sws" role="group" aria-label="포스터 색">${paints}</div>
      <p class="save">${hint}<small>인스타 게시물 비율(4:5)로 만들었어요</small></p>
    </main><div class="dock"><div class="din">${dock}</div></div>`;
}

// ─────────────── 백업: 루트는 이 기기에만 있어서, 파일로 저장해 두고 다시 불러올 수 있게 한다
const loadBtn = (label) => `<label class="link loadbtn">${label}<input type="file" accept=".json,application/json" data-act="restore" aria-label="${label}"></label>`;
const keepWhy = () => (isApp() ? '루트는 이 앱 안에만 있어요. 폰을 바꾸거나 앱을 지우기 전에 백업해 두세요.'
  : platform() === 'ios' && !standalone() ? '루트는 이 브라우저 안에만 있어요. 아이폰은 7일 동안 안 들어온 사이트의 저장 내용을 지울 수 있으니 백업해 두세요.'
    : '루트는 이 브라우저 안에만 있어요. 방문 기록을 지우거나 기기를 바꾸면 사라지니 백업해 두세요.');
/** full: 목록 화면(불러오기까지). 아니면 방금 만든 루트 아래의 짧은 안내 */
function keepBox(full) {
  if (inFrame()) return '';
  const bk = store.get('bk'), now = trips();
  const fresh = bk && now.every((t) => t.made <= bk.at);
  return `<section class="keepbox"><p>${full && fresh ? `${fmtDate(bk.at)}에 백업했어요. 루트를 고치면 다시 백업해 주세요.` : keepWhy()}</p>
    <div><button data-act="backup">${I.save}백업 파일 저장</button>${full ? `<label class="loadbtn">${I.open}불러오기<input type="file" accept=".json,application/json" data-act="restore" aria-label="백업 파일 불러오기"></label>` : ''}</div></section>`;
}
const fmtDate = (at) => { const d = new Date(at); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
async function saveBackup() {
  syncInputs();
  const all = trips();
  if (!all.length) return;
  const name = `rootlog-backup-${dayKey(Date.now())}.json`, text = backupText(all);
  if (isApp()) { if (!(await appFile(name, text).catch(() => false))) return; }
  else {
    const file = new File([text], name, { type: 'application/json' });
    let sent = false;
    // 아이폰 브라우저는 공유 창의 '파일에 저장'이 가장 확실하다
    try { if (platform() === 'ios' && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); sent = true; } } catch (err) { if (err?.name === 'AbortError') return; }
    if (!sent) {
      const a = document.createElement('a'), url = URL.createObjectURL(file);
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
    }
  }
  store.set('bk', { at: Date.now(), n: all.length });
  if (parse().v === 'mines') render();
  const inside = inAppName();
  toast(inside && !isApp() ? `${inside} 안에서는 파일이 저장되지 않을 수 있어요. 다른 브라우저에서 열어 주세요` : `루트 ${all.length}개를 백업 파일에 담았어요`);
}
async function loadBackup(file) {
  if (!file) return;
  if (file.size > 150e6) { toast('파일이 너무 커요. 루트로그 백업 파일인지 확인해 주세요'); return; }
  let r = null;
  try { r = readBackup(await file.text()); } catch { r = null; }
  if (!r) { toast('루트로그 백업 파일이 아니에요'); return; }
  let add = 0, same = 0, lost = false;
  for (const t of r.trips) { if (tripById(t.id)) same++; else { if (!(await putTrip(t))) lost = true; add++; } }
  askKeep();
  render();
  toast(lost ? '불러왔지만 저장 공간이 모자라서 창을 닫으면 사라질 수 있어요'
    : add ? `루트 ${add}개를 불러왔어요${same ? `. 이미 있는 ${same}개는 그대로 뒀어요` : ''}${r.bad ? `. ${r.bad}개는 읽지 못했어요` : ''}`
      : same ? '이미 다 있는 루트예요' : '파일에서 루트를 찾지 못했어요');
}
/** 브라우저에 '함부로 지우지 말아 달라'고 부탁한다 (들어줄지는 브라우저가 정한다) */
const askKeep = () => { if (!isApp() && !/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); };

/** 내 루트 목록 */
function minesView() {
  const all = trips();
  if (!all.length) {
    return `${top('#home')}<main class="wrap mk">
      <h1 class="big">아직 만든<br>루트가 없어요</h1>
      <p class="lead">여행 사진을 고르면 다닌 곳이 포스터 한 장으로 정리돼요.</p>
      <div class="ghost-poster">${metroSvg(ROUTES[0], { face: false, r: 15, lw: 15, pad: 44, gap: 96 })}<b class="pname" style="--n:4">내 여행</b></div>
      ${inFrame() ? '' : `<p class="loadrow">백업해 둔 루트가 있나요? ${loadBtn('백업 파일 불러오기')}</p>`}
      </main><div class="dock"><div class="din"><a class="btn" href="#make">내 사진으로 만들기</a></div></div>`;
  }
  const card = (t) => poster(tripRoute(t), { href: `#m-${t.id}`, cls: 'mini', name: t.title, left: t.src ? '링크로 받은 루트' : '내가 만든 루트', right: `${t.days ? `${lenOf({ ...t, apart: isApart(t) })}, ` : ''}${t.stops.length}곳` });
  return `${top('#home')}<main class="golist mlist"><div class="ghead"><h1 class="big">내 루트</h1><small class="cnt">${all.length}개</small></div>
    <div class="wrap grid flist">${all.map(card).join('')}</div>${keepBox(true)}</main>
    <div class="dock"><div class="din"><a class="btn" href="#make">내 사진으로 만들기</a></div></div>`;
}

// ─────────────── 장소 이름 추천: 사진 찍은 자리 근처의 가게·명소 이름 (js/places.js). 고르는 건 사람이 한다
const sugs = new Map();
const sugKey = (s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`;
const chip = (c, attrs) => `<button class="sg" ${attrs}><b>${esc(c.name)}</b>${c.label ? `<small>${esc(c.label)}</small>` : ''}</button>`;
const sugChips = (s, i) => (sugs.get(sugKey(s)) || []).map((c, k) => chip(c, `data-act="sug" data-i="${i}" data-k="${k}"`)).join('');
const askText = (t) => (t.stops.some((s) => !s.name && sugs.get(sugKey(s))?.length) ? '사진 찍은 곳 근처 이름이에요. 맞는 이름을 누르거나 직접 적어 주세요.' : '장소 이름을 적어 주세요. 포스터에도 들어가요.');
function fillSug(i) {
  const t = parse().t, s = t?.stops[i], row = app.querySelector(`[data-sug="${i}"]`), ask = document.getElementById('askn');
  if (!s || !row) return;
  const html = s.name ? '' : sugChips(s, i);
  if (row.innerHTML !== html) { row.innerHTML = html; row.classList.toggle('in', Boolean(html)); }
  if (ask) { ask.hidden = t.stops.every((x) => x.name); ask.textContent = askText(t); }
}
let sugRun = 0;
async function loadSugs(t) {
  const me = ++sugRun;
  if (inFrame()) return;
  const want = [...t.stops.entries()].filter(([, s]) => !s.name && !sugs.has(sugKey(s)));
  let k = 0;
  const work = async () => {
    while (k < want.length && me === sugRun) {
      const [i, s] = want[k++], r = await namesNear(s.lat, s.lng).catch(() => []);
      if (r.length) sugs.set(sugKey(s), r);
      if (me === sugRun && parse().t?.id === t.id) fillSug(i);
    }
  };
  await Promise.all([work(), work(), work()]);
}

// ─────────────── 장소 더 넣기: 사진으로, 또는 지도에서 자리를 찍어서
function openAddSheet() {
  syncInputs();
  if (!parse().t) return;
  openModal('장소 더 넣기', `
    <b class="ts-title">장소 더 넣기</b>
    <label class="menurow two"><span>사진으로 넣기<small>사진에 남은 위치와 시각으로 자리를 찾아요</small></span>${I.chev}<input type="file" accept="image/*,.heic,.heif" multiple data-add="files" aria-label="사진으로 넣기"></label>
    <button class="menurow two" data-ms="addmap"><span>지도에서 찍어 넣기<small>사진이 없는 곳도 넣을 수 있어요</small></span>${I.chev}</button>
    <button class="btn ghost" data-ms="close">닫기</button>`);
}
const hasGeo = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng);
const hasTime = (p) => Number.isFinite(p.time);
const leftOf = (photos) => photos.slice(0, 12).map((p) => ({ thumb: p.thumb || null, time: hasTime(p) ? p.time : null, lat: hasGeo(p) ? p.lat : null, lng: hasGeo(p) ? p.lng : null }));
/** 분석한 장소를 저장하는 모양으로 */
function stopsFrom(res, photos, noTime = false) {
  const of = new Map(photos.map((p) => [p.id, p]));
  return res.stops.map((s) => ({
    name: s.poiId ? s.name : '',
    lat: s.lat, lng: s.lng, arrive: noTime ? null : s.arrive, depart: noTime ? null : s.depart,
    count: s.photoIds.length,
    thumbs: s.photoIds.map((id) => of.get(id).thumb).filter(Boolean).slice(0, 12),
    times: s.photoIds.map((id) => (noTime || !hasTime(of.get(id)) ? null : of.get(id).time)).slice(0, 12),
    geos: s.photoIds.map((id) => hasGeo(of.get(id))).slice(0, 12),
  }));
}
async function addFiles(files) {
  const id = parse().t?.id;
  if (!files.length || !id) return;
  openModal('사진 읽는 중', `<b class="ts-title">사진을 읽고 있어요</b><p class="meta" id="addn">0/${files.length}장</p><div class="bar"><i id="addb" style="width:0"></i></div>`);
  try { await loadExifr(); } catch { closeModal(); toast('사진 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요'); return; }
  const all = [];
  for (let i = 0; i < files.length; i++) {
    all.push(await readPhotoFile(files[i].open ? await files[i].open() : files[i], i));
    const n = document.getElementById('addn'), b = document.getElementById('addb');
    if (n) n.textContent = `${i + 1}/${files.length}장`;
    if (b) b.style.width = `${((i + 1) / files.length) * 100}%`;
  }
  const cur = tripById(id);
  if (!cur) { closeModal(); return; }
  // 이미 들어 있는 사진(같은 시각, 같은 자리)은 건너뛴다
  const photos = all.filter((p) => !(hasTime(p) && cur.stops.some((s) => s.times?.includes(p.time) && (!hasGeo(p) || distM(s, p) < 400))));
  const dup = all.length - photos.length;
  const full = photos.filter((p) => hasGeo(p) && hasTime(p));
  const fresh = [...(full.length ? stopsFrom(analyzePhotos(full), full) : []),
    ...photos.filter((p) => hasGeo(p) && !hasTime(p)).map((p) => ({ name: '', lat: p.lat, lng: p.lng, arrive: null, depart: null, count: 1, thumbs: p.thumb ? [p.thumb] : [], times: [null], geos: [true] }))];
  const r = addStops(cur, fresh);
  let next = { ...cur, ...r.patch }, merged = r.merged;
  const lost = [];
  for (const p of photos.filter((x) => !hasGeo(x))) { const q = addByTime(next, p); if (q) { next = { ...next, ...q }; merged++; } else lost.push(p); }
  const left = [...(cur.left || []), ...leftOf(lost)].slice(0, 12);
  closeModal();
  if (r.added || merged || lost.length) { putTrip({ ...next, left, edited: true, paint: cur.paint || paintKey(tripRoute(cur)) }); mk.poster = null; }
  if (parse().t?.id !== id) { toast('사진을 루트에 넣었어요'); return; }
  if (!r.added && !merged && lost.length) { startPick('left'); toast('사진에 위치가 없어요. 지도에서 자리를 찍어 주세요'); return; }
  if (r.added || merged) fx = { line: 'all' };
  render();
  const say = [r.added ? `장소 ${r.added}곳을 넣었어요` : '', merged ? `있던 장소에 사진 ${merged}장을 더했어요` : '', !r.added && !merged && dup ? '이미 들어 있는 사진이에요' : ''].filter(Boolean);
  toast(say.join('. ') || '넣을 사진을 찾지 못했어요');
}

/** 지도에서 자리 찍기. mode: 'left' 자리를 모르는 사진을 하나씩 / 'map' 사진 없이 장소만. id가 없으면 새 루트를 만드는 중 */
let pm = null;
let pmStay = false;
function startPick(mode, photos = null) {
  syncInputs();
  const t = photos ? null : parse().t;
  if (!t && !photos) return;
  const n = photos ? photos.length : mode === 'left' ? t.left?.length || 0 : 1;
  if (!n) return;
  pm = { id: t?.id || null, mode, photos, total: n, step: 1, name: '', at: null, zoom: 0, cam: null, map: null };
  resetPick();
  render();
}
const pmPhoto = (t) => (pm.mode === 'left' ? (pm.photos || t?.left || [])[0] || null : null);
function pickView(t) {
  const ph = pmPhoto(t);
  return `<div class="pm" style="${paintVars(t ? paintOf(tripRoute(t)) : PAINT.azure)}">
    <header class="top"><button class="back link" data-act="pmcancel" aria-label="그만두고 돌아가기">${I.back}</button><b class="pm-t">${ph ? '어디서 찍은 사진이에요?' : '어디를 넣을까요?'}</b>${pm.total > 1 ? `<small class="pm-n">${pm.step}/${pm.total}</small>` : ''}</header>
    <div class="pm-map" id="pmMap"><p class="pm-off">지도를 여는 중이에요</p>
      <div class="pm-pin${ph ? ' ph' : ''}" aria-hidden="true">${ph ? (ph.thumb ? `<img src="${ph.thumb}" alt="">` : `<span>${I.photo}</span>`) : '<span></span>'}</div>
      <div class="pm-z"><button data-act="pmz" data-d="1" aria-label="지도 확대">${I.plus}</button><button data-act="pmz" data-d="-1" aria-label="지도 축소">${I.minus}</button></div></div>
    <div class="pm-card">
      ${ph && t?.stops.length ? `<p class="pm-l">이미 있는 장소면 바로 고르세요</p><div class="sug into">${t.stops.map((s, i) => `<button class="sg" data-act="pminto" data-i="${i}"><i>${i + 1}</i><b>${esc(s.name || `${i + 1}번째 장소`)}</b></button>`).join('')}</div>` : ''}
      <p class="pm-l" id="pmTip">지도를 움직여서 핀 끝을 맞춰 주세요</p>
      <div class="sug" id="pmSug"></div>
      <input class="pm-name" data-act="pmname" value="${esc(pm.name)}" maxlength="40" placeholder="장소 이름 (나중에 적어도 돼요)" aria-label="장소 이름" enterkeyhint="done">
      <button class="btn" data-act="pmsave" disabled>여기로 넣기</button>
      ${ph ? '<button class="link pm-skip" data-act="pmskip">이 사진은 빼기</button>' : ''}
    </div></div>`;
}
let pmT = 0, pmAsk = 0;
/** 지도가 멈출 때마다: 충분히 확대됐는지 보고, 핀 근처 이름을 찾아 준다 */
function pmMoved(at, zoom) {
  if (!pm) return;
  pm.at = at; pm.zoom = zoom; pm.cam = { center: [at.lng, at.lat], zoom };
  const near = zoom >= 12.5, go = app.querySelector('[data-act=pmsave]'), tip = document.getElementById('pmTip');
  if (go) go.disabled = !near;
  if (tip) tip.textContent = near ? '지도를 움직여서 핀 끝을 맞춰 주세요' : '조금 더 확대해서 자리를 맞춰 주세요';
  clearTimeout(pmT);
  const me = ++pmAsk;
  pmT = setTimeout(async () => {
    const r = zoom >= 14 ? await namesNear(at.lat, at.lng, 5).catch(() => []) : [], box = document.getElementById('pmSug');
    if (me !== pmAsk || !pm || !box) return;
    pm.sug = r;
    box.innerHTML = r.map((c, k) => chip(c, `data-act="pmsug" data-k="${k}"`)).join('');
    box.classList.toggle('in', r.length > 0);
  }, 260);
}
async function mountPick() {
  const el = document.getElementById('pmMap'), mine = pm;
  if (!el || !mine) return;
  const t = mine.id ? tripById(mine.id) : null, r = t ? tripRoute(t) : null, ph = pmPhoto(t);
  const w = el.clientWidth || 390, h = el.clientHeight || 360;
  let cam = Number.isFinite(ph?.lat) ? { center: [ph.lng, ph.lat], zoom: 16 } : mine.cam || (r ? cameraOf(r.stops, w, h, 70) : { center: [127.8, 36.2], zoom: 6 });
  // 장소들이 멀리 떨어져 있어 지도가 너무 넓어지면, 시각이 가장 가까운(모르면 마지막) 장소 둘레에서 시작한다
  if (r && !mine.cam && cam.zoom < 9) {
    const near = ph?.time ? r.stops.filter((s) => s.arrive).sort((a, b) => Math.abs(a.arrive - ph.time) - Math.abs(b.arrive - ph.time))[0] : null, s = near || r.stops[r.stops.length - 1];
    cam = { center: [s.lng, s.lat], zoom: 12.5 };
  }
  try {
    const map = await pickMap(el, { ...cam, zoom: Math.min(cam.zoom, 16), theme: softOf(t ? paintOf(r) : PAINT.azure), stops: r?.stops || [], onMove: pmMoved, onStop: (i) => { if (pmPhoto(t)) pmSave(i); } });
    if (pm !== mine || !el.isConnected) { map?.end(); return; }
    mine.map = map;
  } catch {
    const off = el.querySelector('.pm-off');
    el.classList.add('off');
    if (off) off.textContent = inFrame() ? '미리보기 화면에서는 지도를 열 수 없어요' : r && ph ? '지도를 열지 못했어요. 아래에서 있던 장소를 고를 수 있어요' : '지도를 열지 못했어요. 인터넷 연결을 확인해 주세요';
  }
}
function pmSave(into = null) {
  if (!pm || (into == null && (!pm.at || pm.zoom < 12.5))) return;
  const t0 = pm.id ? tripById(pm.id) : null, ph = pmPhoto(t0);
  const name = (app.querySelector('.pm-name')?.value || '').trim();
  const t = t0 || { id: newId(), made: Date.now(), title: '나의 여행 루트', stops: [], legs: [], days: 0, noTime: true, total: pm.total, located: 0, dropped: 0, edited: true, paint: minePaint([pm.at], trips()[0]?.paint) };
  const r = addByHand(t, ph, into != null ? { into } : { lat: pm.at.lat, lng: pm.at.lng, name });
  const left = pm.mode === 'left' ? (pm.photos || t.left || []).slice(1) : t.left || [];
  putTrip({ ...t, ...r.patch, left, edited: true, paint: t.paint || paintKey(tripRoute(t)) });
  if (!t0) askKeep();
  mk.poster = null;
  buzz(16);
  pmNext(t.id, left, into != null ? '사진을 넣었어요' : r.end && r.at > 0 ? '맨 뒤에 넣었어요. ‘장소 빼기·순서’에서 옮길 수 있어요' : '루트에 넣었어요');
}
/** 남은 사진이 있으면 다음 사진으로, 없으면 루트로 돌아간다 */
function pmNext(id, left, say) {
  const more = pm.mode === 'left' && left.length > 0, isNew = !pm.id;
  if (more) pm = { ...pm, id, photos: id ? null : left, step: pm.step + 1, name: '', at: null, map: null };
  else { pm = null; fx = { line: 'all' }; }
  if (isNew && id) { mk = { phase: 'pick', total: 0, read: 0, poster: null, file: null, show: false }; pmStay = more; location.hash = `#m-${id}`; setTimeout(() => toast(say), 60); return; }
  render();
  toast(more ? `${say}. 다음 사진이에요` : say);
}
function pmSkip() {
  const t = pm.id ? tripById(pm.id) : null, left = (pm.photos || t?.left || []).slice(1);
  if (t) putTrip({ ...t, left });
  if (!t && !left.length) { pm = null; render(); return; }
  if (!t) { pm = { ...pm, photos: left, step: pm.step + 1, name: '' }; render(); return; }
  pmNext(t.id, left, '사진을 뺐어요');
}

function mineView(mine) {
  if (ed?.id === mine.id) return editView(mine);
  if (pm?.id === mine.id) return pickView(mine);
  if (mk.show && mk.poster) return posterView(mine);
  const legs = mine.legs;
  const picked = pickedOf(`m-${mine.id}`);
  let items = '';
  mine.stops.forEach((s, i) => {
    const img = s.thumbs?.[0] ? `<img class="sph" src="${s.thumbs[0]}" alt="">` : `<span class="sph ph-num">${i + 1}</span>`;
    items += `<li class="st mstop${picked.includes(i) ? ' sel' : ''}" id="ms${i}">
      <button class="thumbbtn" data-act="mopen" data-i="${i}" aria-label="${i + 1}번째 장소 사진 보기">${img}</button>
      <div class="sbody">
        <label class="ed"><textarea class="name-in" rows="1" data-act="name" data-i="${i}" placeholder="장소 이름 적기" aria-label="${i + 1}번째 장소 이름" enterkeyhint="done">${esc(s.name)}</textarea>${I.pen}</label>
        <button class="rowbtn" data-act="mopen" data-i="${i}">${s.arrive ? `${fmtTime(s.arrive)} · ` : ''}${s.count ? `사진 ${s.count}장` : '지도에서 보기'}${I.chev}</button>
      </div>
      <button class="gobtn" data-act="goto" data-i="${i}" aria-label="${i + 1}번째 장소 가는 길">${I.go}</button></li>
      <li class="sugrow" data-sug="${i}">${s.name ? '' : sugChips(s, i)}</li>`;
    const lg = legs[i];
    if (lg && i < mine.stops.length - 1) items += `<li class="leg">${MODE_LABEL[lg.mode]}${lg.min ? ` 약 ${fmtDur(lg.min)}` : ''}</li>`;
  });
  items += `<li class="addrow"><button data-act="add"><i>${I.plus}</i>장소 더 넣기</button></li>`;
  const unnamed = mine.stops.some((s) => !s.name), left = mine.left || [];
  const warn = mine.located < mine.total, fresh = mine.total && !mine.edited; // 고친 뒤에는 처음 읽은 사진 수를 보여 주지 않는다
  const menuBtn = `<button class="iconbtn" data-act="menu" aria-label="더 보기">${I.more}</button>`;
  const mr = tripRoute(mine);
  return `${lineTop(mr, picked, menuBtn, listHash === '#home' ? '#home' : '#mine')}
    <main class="rsheet" style="${paintVars(paintOf(mr))}"><div class="wrap">
      <label class="ed ed-title"><input class="title-in" data-act="title" value="${esc(mine.title)}" aria-label="루트 제목" enterkeyhint="done">${I.pen}</label>
      <p class="rsub">${mine.src ? '<i class="tag">받은 루트</i>' : ''}${mine.days ? `${lenOf({ ...mine, apart: isApart(mine) })}, ` : mine.src ? '' : '날짜 정보 없음, '}${mine.stops.length}곳${kmPart(mine.km)}</p>
      <div class="quick"><button data-act="send">${I.link}링크로 보내기</button><button data-act="edit">${I.list}장소 빼기·순서</button></div>
      ${fresh ? `<span class="found${warn ? ' warn' : ''}">사진 ${mine.total}장 중 ${mine.located}장에서 위치를 찾았어요</span>` : ''}
      ${left.length ? `<div class="leftcard"><div class="lth">${left.slice(0, 3).map((x, i) => (x.thumb ? `<img src="${x.thumb}" alt="">` : `<span class="ph-num">${i + 1}</span>`)).join('')}</div>
        <p><b>자리를 모르는 사진 ${left.length}장</b><small>어디였는지 지도에서 찍어 주면 루트에 넣을게요</small></p><button data-act="pmleft">자리 찍기</button></div>`
    : fresh && mine.dropped ? `<p class="pnote">위치도 촬영 시각도 없는 사진 ${mine.dropped}장은 루트에서 뺐어요</p>` : ''}
      ${fresh && mine.noTime ? '<p class="pnote">사진에 촬영 시각이 없어서 고른 순서대로 장소를 이었어요. 순서가 다르면 ‘장소 빼기·순서’에서 바꿔 주세요</p>' : ''}
      ${unnamed ? `<p class="askname" id="askn">${askText(mine)}</p>` : ''}
      <ol class="ln mine">${items}</ol>
      ${fresh && !isApp() && platform() !== 'desktop' && !store.get('bk') ? keepBox(false) : ''}
    </div></main>
    ${picked.length ? goSheet(mr, picked) : `<div class="dock"><div class="din">${mine.src ? `<a class="btn" href="#f-m-${mine.id}">이 루트 따라가기</a>` : '<button class="btn" data-act="poster">포스터 만들기</button>'}</div></div>`}`;
}

/** 포스터 이미지를 공유 창에 넘길 파일로 바꾼다 (안 되면 null → 길게 눌러 저장 안내로) */
async function posterFile(url) {
  try {
    let blob;
    if (url.startsWith('data:')) {
      const bin = atob(url.slice(url.indexOf(',') + 1));
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      blob = new Blob([u8], { type: 'image/jpeg' });
    } else {
      blob = await (await fetch(url)).blob();
    }
    return new File([blob], 'rootlog-poster.jpg', { type: 'image/jpeg' });
  } catch { return null; }
}

let paintBusy = false;
/** 지금 내 루트로 포스터 이미지를 만든다 (색을 바꿀 때도 다시 부른다) */
async function drawPoster(mine) {
  mk.poster = await makePoster({
    title: mine.title || '나의 여행 루트',
    sub: `${mine.days ? `${lenOf({ ...mine, apart: isApart(mine) })}, ` : ''}${mine.stops.length}곳${kmPart(mine.km)}`,
    stops: mine.stops, paint: paintOf(mine), site: SITE_URL,
  });
  mk.file = await posterFile(mk.poster);
}

/** 읽는 동안에는 화면을 다시 그리지 않고 숫자·막대·사진만 바꾼다 (다시 그리면 움직임이 끊긴다) */
function readingTick(thumb) {
  const n = document.getElementById('rdn');
  if (!n) return;
  n.textContent = `${mk.read}/${mk.total}장`;
  const bar = app.querySelector('.reading .bar i');
  if (bar) bar.style.width = `${(mk.read / mk.total) * 100}%`;
  const st = app.querySelector('.rstack');
  if (st && thumb) {
    st.querySelector('.spin')?.remove();
    const im = document.createElement('img');
    im.src = thumb; im.alt = '';
    im.style.setProperty('--r', `${((mk.read * 37) % 25) - 12}deg`);
    st.appendChild(im);
    while (st.children.length > 5) st.firstChild.remove();
  }
}

async function handleFiles(files) {
  if (!files.length) return;
  mk = { phase: 'reading', total: files.length, read: 0, poster: null, file: null, show: false };
  render();
  try { await loadExifr(); } catch {
    mk = { ...mk, phase: 'pick' };
    render();
    toast('사진 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요');
    return;
  }
  render();
  const photos = [];
  for (let i = 0; i < files.length; i++) {
    photos.push(await readPhotoFile(files[i].open ? await files[i].open() : files[i], i)); // 앱에서 고른 사진은 차례가 됐을 때 하나씩 꺼낸다
    mk.read = i + 1;
    readingTick(photos[i].thumb);
  }
  const located = photos.filter((p) => Number.isFinite(p.lat)).length;
  // 위치는 있는데 촬영 시각이 하나도 없으면(편집 앱에서 저장한 사진 등) 고른 순서대로 잇는다
  const noTime = located > 0 && !photos.some((p) => Number.isFinite(p.lat) && Number.isFinite(p.time));
  if (noTime) {
    let k = 0;
    for (const p of photos) if (Number.isFinite(p.lat)) p.time = Date.UTC(2000, 0, 1) + (k++) * 20 * 60000;
  }
  const res = analyzePhotos(photos);
  if (!res.stops.length) { mk = { ...mk, phase: 'fail', total: files.length, located, left: leftOf(photos) }; render(); return; }
  const stops = stopsFrom(res, photos, noTime), lost = photos.filter((p) => res.unplaced.includes(p.id));
  // 사진 사이의 시간에는 머문 시간도 들어 있어서, 거리로 어림한 시간보다 한참 길면 어림한 쪽을 쓴다
  const legs = res.segments.map((g, i) => {
    const mode = g.mode === 'bus' ? 'transit' : g.mode, guess = legBetween(stops[i], stops[i + 1], mode).min;
    return { mode, min: !noTime && g.gapMin > 0 && g.gapMin <= guess * 1.6 + 8 ? g.gapMin : guess };
  });
  const days = noTime ? 0 : countDays(res.stops);
  const mine = {
    id: newId(), made: Date.now(), title: noTime ? '나의 여행 루트' : `${Number(dayKey(stops[0].arrive).slice(5, 7))}월 ${Number(dayKey(stops[0].arrive).slice(8))}일 여행`,
    stops, legs, km: res.stats.routeKm, days, total: photos.length, located, dropped: lost.length, left: leftOf(noTime ? lost.map((p) => ({ ...p, time: null })) : lost), noTime, paint: minePaint(stops, trips()[0]?.paint),
  };
  const kept = await putTrip(mine);
  askKeep();
  mk = { phase: 'pick', total: 0, read: 0, poster: null, file: null, show: false };
  resetPick();
  if (location.hash === '#make') { await wait(500); showOff = true; location.hash = `#m-${mine.id}`; }
  else { render(); toast('내 루트가 완성됐어요. 내 루트에서 볼 수 있어요'); }
  if (!kept) setTimeout(() => toast('이 브라우저에는 저장이 안 돼서 창을 닫으면 사라져요. 포스터로 남겨 주세요'), 900);
}

/** 보고 있는 내 루트를 고친다. slow: 글자를 적는 동안에는 모았다가 저장 */
function saveMine(patch, slow = false) {
  const { t } = parse();
  if (t) putTrip({ ...t, ...patch }, slow);
}

// ─────────────── 라우팅
function parse() {
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch { /* 잘못된 주소는 홈으로 */ }
  if (h === 'make') return { v: 'make' };
  if (h === 'mine') return { v: 'mines' };
  if (h.startsWith('m-')) { const t = tripById(h.slice(2)); return t ? { v: 'mine', t, r: tripRoute(t) } : { v: 'mines' }; }
  if (h.startsWith('s-')) { const r = openRoute(h.slice(2)); return r ? { v: 'route', r } : { v: 'badlink' }; }
  if (h === 'go') return { v: 'go' };
  if (h === 'privacy') return { v: 'privacy' };
  if (h.startsWith('c-') && folderById(h.slice(2))) return { v: 'folder', f: folderById(h.slice(2)) };
  if (h.startsWith('t-') && cityById(h.slice(2))) return { v: 'city', c: cityById(h.slice(2)) };
  if (h.startsWith('r-') && routeById(h.slice(2))) return { v: 'route', r: routeById(h.slice(2)) };
  if (h.startsWith('f-') && anyRoute(h.slice(2))) return { v: 'follow', r: anyRoute(h.slice(2)) };
  return { v: 'home' };
}

/** 핀 고르기 (그림 지도·카카오맵 핀, 장소 카드 '가는 길' 버튼, 가는 길 창 버튼이 함께 쓴다) */
function pickAct(act, i) {
  const p = parse();
  const pr = p.r;
  if (!pr) return;
  if (p.v === 'mine') syncInputs();
  if (pick.id !== pr.id) pick = { id: pr.id, list: [] };
  const had = pick.list.length;
  if (act === 'pin') {
    const at = pick.list.indexOf(i);
    if (at >= 0) { pick.list.splice(at, 1); fx = { swapin: p.v === 'follow' && !pick.list.length }; }
    else if (pick.list.length >= MAX_PICK) { toast(`장소는 최대 ${MAX_PICK}곳까지 고를 수 있어요`); return; }
    else { pick.list.push(i); fx = { pick: i, line: had ? 'add' : '', swapin: p.v === 'follow' && !had }; }
    buzz(8);
  }
  if (act === 'goto') {
    // 이미 고른 곳을 목록에서 다시 누르면 닫는다
    pick.list = had === 1 && pick.list[0] === i ? [] : [i];
    fx = { pick: pick.list.length ? i : null, swapin: p.v === 'follow' };
    buzz(8);
  }
  if (act === 'preverse') { pick.list.reverse(); fx = { swap: true, line: 'all' }; buzz(8); }
  if (act === 'pclear') { pick.list = []; fx = { swapin: p.v === 'follow' }; }
  const sheet = app.querySelector('.gosheet');
  if (had && !pick.list.length && sheet && !calm()) {
    // 닫힐 때도 내려가는 모습을 보여 주고 지운다
    sheet.classList.add('out');
    setTimeout(render, 170);
    return;
  }
  render();
}

/** 잘리거나 잘못된 링크로 들어왔을 때 */
const badLinkView = () => `${top('#home')}<main class="wrap mk"><h1 class="big">루트를 열 수<br>없는 링크예요</h1>
  <p class="lead">보내는 중에 링크 뒤쪽이 잘렸을 수 있어요. 보낸 사람에게 링크를 다시 받아 주세요.</p></main>
  <div class="dock"><div class="din"><a class="btn" href="#home">다른 루트 구경하기</a></div></div>`;

let lastView = null;
const seen = new Map(); // 목록마다 보던 스크롤 위치
let railX = 0;
let showOff = false; // 방금 만든 루트를 보여 줄 차례
function render() {
  const p = parse();
  if (showOff && p.v === 'mine') { fx = { reveal: true }; showOff = false; buzz(16); }
  const key = location.hash + (p.v === 'make' ? mk.phase : '') + (p.v === 'mine' ? (ed ? '/edit' : pm ? '/pick' : mk.show ? '/poster' : '') : '') + (pm && p.v === 'make' ? '/pick' : '');
  const moved = key !== lastView;
  if (moved && lastView !== null) seen.set(lastView, window.scrollY);
  const isList = p.v === 'home' || p.v === 'folder' || p.v === 'city' || p.v === 'go' || p.v === 'mines';
  if (isList) listHash = location.hash || '#home';
  entering = moved;
  const html = p.v === 'go' ? goListView() : p.v === 'folder' ? folderView(p.f) : p.v === 'city' ? cityView(p.c) : p.v === 'route' ? routeView(p.r) : p.v === 'follow' ? followView(p.r) : p.v === 'make' ? makeView() : p.v === 'mine' ? mineView(p.t) : p.v === 'mines' ? minesView() : p.v === 'badlink' ? badLinkView() : p.v === 'privacy' ? privacyView() : homeView();
  app.innerHTML = html;
  fitNames();
  const has = (sel) => Boolean(app.querySelector(sel));
  sheetWasOpen = has('.gosheet');
  document.body.classList.toggle('has-dock', has('.dock'));
  document.body.classList.toggle('picking', sheetWasOpen);
  if (moved) {
    // 루트를 보고 목록으로 돌아오면 보던 자리로
    const from = lastView || '';
    const back = (p.v === 'home' && from !== '') || (p.v === 'go' && /^#[rc]-/.test(from)) || (p.v === 'folder' && /^#[rt]-/.test(from)) || (p.v === 'city' && /^#r-/.test(from)) || (p.v === 'mines' && /^#m-/.test(from));
    window.scrollTo(0, back ? seen.get(key) || 0 : 0);
    // 첫 화면은 그대로, 화면을 옮길 때만 내용이 살짝 올라오며 나타난다
    app.classList.remove('pg-in');
    if (lastView !== null) { void app.offsetWidth; app.classList.add('pg-in'); }
  } else app.classList.remove('pg-in');
  // 홈의 포스터 줄도 보던 자리로
  const rail = app.querySelector('.rail');
  if (rail) {
    if (railX) rail.scrollLeft = railX;
    rail.addEventListener('scroll', () => { railX = rail.scrollLeft; }, { passive: true });
  }
  lastView = key;
  first = false;
  // 진행 막대는 이전 값에서 지금 값으로 자란다
  app.querySelectorAll('[data-w]').forEach((el) => { void el.offsetWidth; el.style.width = `${el.dataset.w}%`; });
  // 주소창 색도 루트 색으로
  const paint = p.v === 'route' ? softOf(paintOf(p.r)) : p.v === 'folder' ? nationOf(p.f.id) : p.v === 'city' ? CITY_THEME : p.v === 'mine' && has('.cover') ? softOf(paintOf(p.r)) : null;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', paint ? paint.bg : '#ffffff');
  document.title = p.v === 'city' ? `${p.c.name} 루트 · 루트로그` : p.v === 'folder' ? `${p.f.name} 루트 · 루트로그` : p.v === 'route' || p.v === 'mine' ? `${p.r.title} · 루트로그` : '루트로그';
  mountMaps(fx);
  if (p.v === 'city') { mountCover(cityBox(p.c), CITY_THEME); const el = app.querySelector('.ccard.on'); if (cityNow(p.c)) slideTo(el, false); }
  else if (has('.cover.line')) mountCover(lineBox(p.r), softOf(paintOf(p.r)));
  tintHome();
  fx = {};
  document.body.classList.toggle('picking-place', has('.pm'));
  if (has('.pm')) mountPick(); else if (p.v === 'mine' && has('.ln.mine')) loadSugs(p.t);
}

/** 홈 바탕: 지금 앞에 있는 포스터의 색을 연하게 깐다. 옆으로 넘기면 부드럽게 바뀐다 (움직임은 index.html의 @property --bg) */
function tintHome() {
  const root = document.documentElement, rail = app.querySelector('.rail');
  if (!rail) { root.style.removeProperty('--bg'); return; }
  const bg = frontOf(rail, '.poster')?.style.getPropertyValue('--ps').trim();
  if (!bg || root.style.getPropertyValue('--bg') === bg) return;
  root.style.setProperty('--bg', bg);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg);
}
app.addEventListener('scroll', (e) => {
  if (e.target.classList?.contains('rail')) tintHome();
  if (e.target.classList?.contains('crail')) { const p = parse(), el = frontOf(e.target, '.ccard'); if (p.v === 'city' && el) cityPick(p.c, Number(el.dataset.i)); }
}, true);

/** 따라가기: 먼저 그려 둔 그림 지도 위에 진짜 지도를 얹는다. 카카오맵 키가 있고 한국 루트면 카카오맵, 아니면 OpenStreetMap */
function mountMaps(now = {}) {
  const onPin = (i) => pickAct('pin', i);
  mountKmaps(app, { routeOf: anyRoute, onPin, onFail: () => mountMaps() });
  mountVmaps(app, { routeOf: anyRoute, onPin, skip: kakaoTakes, fx: now });
}

function onMove() {
  document.getElementById('toast').classList.remove('on');
  closeTaxiSheet(true);
  closeModal(true);
  // 화면을 옮기면 고른 핀과 포스터 보기는 처음으로 (따라가기에 선택이 따라 들어오지 않게)
  resetPick();
  mk.show = false;
  ed = null;
  if (!pmStay) pm = null;
  pmStay = false;
  if (location.hash !== '#make' && mk.phase === 'fail') mk.phase = 'pick';
  render();
  if (location.hash === '#make') loadExifr().catch(() => {});
}
window.addEventListener('hashchange', onMove);

app.addEventListener('click', async (e) => {
  const p = parse();
  if (p.v === 'follow' && !pickedOf(p.r.id).length && e.target.closest('.go-acts')) {
    // 지도나 택시 앱에 다녀오면 다음에 누를 것은 '도착했어요'. 앱이 열리는 사이에 바꿔 둔다
    const now = `${p.r.id}|${store.get('f.' + p.r.id, 0)}`;
    setTimeout(() => { went = now; if (parse().r?.id === p.r.id && `${p.r.id}|${store.get('f.' + p.r.id, 0)}` === now) app.querySelector('.fbody')?.classList.add('went'); }, 700);
  }
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  if (act === 'pin' || act === 'goto' || act === 'preverse' || act === 'pclear') {
    pickAct(act, Number(t.dataset.i));
    return;
  }
  if (act === 'ccard' || act === 'cpick') {
    // 앞에 있는 카드는 링크 그대로 루트를 열고, 옆 카드나 지도의 회색 선을 누르면 그 루트를 앞으로 가져온다
    const el = app.querySelectorAll('.ccard')[Number(t.dataset.i)];
    if (el.classList.contains('on')) return;
    e.preventDefault();
    buzz(8);
    slideTo(el);
    return;
  }
  if (act === 'gofind') { findOpen = true; return; } // 링크는 그대로 이동한다
  if (act === 'findtoggle') {
    findOpen = !(findOpen || findQ);
    if (!findOpen) findQ = '';
    render();
    if (findOpen) app.querySelector('[data-find]')?.focus();
    return;
  }
  if (act === 'paint') {
    if (paintBusy) return;
    paintBusy = true;
    saveMine({ paint: t.dataset.k });
    buzz(8);
    try { await drawPoster(parse().t); } catch { toast('색을 바꾸지 못했어요. 다시 눌러 주세요'); }
    paintBusy = false;
    if (mk.show) render();
    return;
  }
  if (act === 'nation') {
    if ((nation[p.f.id] || '') === t.dataset.c) return;
    nation[p.f.id] = t.dataset.c;
    buzz(8);
    render();
    app.querySelector('.flist')?.classList.add('fade-in');
    app.querySelector('.nchip.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    return;
  }
  if (act === 'arrive' || act === 'prev' || act === 'restart') {
    if (t.disabled) return;
    const k = 'f.' + p.r.id;
    const cur = store.get(k, 0);
    const next = act === 'arrive' ? cur + 1 : act === 'prev' ? Math.max(0, cur - 1) : 0;
    store.set(k, next);
    document.getElementById('toast').classList.remove('on');
    if (act === 'arrive') {
      // 버튼이 먼저 '도착!'으로 답하고, 그다음 화면이 다음 장소로 넘어간다
      const at = location.hash;
      t.disabled = true;
      t.classList.add('ok');
      t.innerHTML = `${I.tick}도착!`;
      app.querySelector('.kpin.active')?.closest('.kpin-wrap').classList.add('stamp');
      buzz(next >= p.r.stops.length ? [14, 60, 14, 60, 30] : 18);
      await wait(620);
      if (location.hash !== at) return;
      fx = next >= p.r.stops.length ? { finish: true, step: 1 } : { step: 1 };
    } else fx = { step: act === 'prev' ? -1 : 0, swapin: act === 'restart' };
    render();
    return;
  }
  if (act === 'taxisheet') {
    openTaxiSheet(t.dataset.name, t.dataset.open || '');
    return;
  }
  if (act === 'taxigo') {
    // 링크는 그대로 열리게 두고(막지 않음), 도착지가 비어 있을 때를 대비해 이름만 조용히 복사한다
    const name = t.dataset.name, open = t.getAttribute('href');
    copySync(name);
    let left = false;
    const away = () => { left = true; };
    document.addEventListener('visibilitychange', away, { once: true });
    window.addEventListener('pagehide', away, { once: true });
    setTimeout(() => { if (!left && document.visibilityState === 'visible') openTaxiSheet(name, open, true); }, 5000);
    return;
  }
  if (act === 'mopen') {
    syncInputs();
    openPlaceSheet(Number(t.dataset.i));
    return;
  }
  if (act === 'menu') { syncInputs(); openMineMenu(); return; }
  if (act === 'poster') { showPoster(t); return; }
  if (act === 'send') { openSendSheet(); return; }
  if (act === 'sendroute') {
    const note = linkNote();
    if (await sendLink(`${siteBase()}#r-${p.r.id}`, p.r.title) && note && !canSend()) toast(`링크를 복사했어요. ${note}`);
    return;
  }
  if (act === 'keep') {
    const src = p.r.id.slice(2), t2 = { id: newId(), made: Date.now(), src, title: p.r.title, days: p.r.days, km: p.r.km, paint: p.r.paint, legs: p.r.legs, stops: p.r.stops.map((s) => ({ name: s.named ? s.name : '', lat: s.lat, lng: s.lng, day: s.day, count: 0, thumbs: [] })) };
    const kept = await putTrip(t2);
    buzz(16);
    render();
    toast(kept ? '내 루트에 담았어요' : '이 브라우저에는 저장이 안 돼서 창을 닫으면 사라져요');
    return;
  }
  if (act === 'edit') { startEdit(); return; }
  if (act === 'add') { openAddSheet(); return; }
  if (act === 'backup') { saveBackup(); return; }
  if (act === 'sug') {
    const i = Number(t.dataset.i), c = sugs.get(sugKey(p.t.stops[i]))?.[Number(t.dataset.k)], inp = app.querySelector(`.name-in[data-i="${i}"]`);
    if (!c || !inp) return;
    inp.value = c.name;
    fitName(inp);
    buzz(8);
    syncInputs(true);
    fillSug(i);
    inp.closest('.ed').classList.add('got');
    return;
  }
  if (act === 'pmleft') { startPick('left'); return; }
  if (act === 'pmhand') { startPick('left', mk.left); return; }
  if (act === 'pmcancel') { pm = null; render(); return; }
  if (act === 'pmz') { pm?.map?.zoom(Number(t.dataset.d)); return; }
  if (act === 'pmsug') {
    const c = pm?.sug?.[Number(t.dataset.k)], inp = app.querySelector('.pm-name');
    if (!c || !inp) return;
    inp.value = pm.name = c.name;
    buzz(8);
    app.querySelectorAll('#pmSug .sg').forEach((b) => b.classList.toggle('on', b === t));
    return;
  }
  if (act === 'pmsave') { pmSave(); return; }
  if (act === 'pminto') { pmSave(Number(t.dataset.i)); return; }
  if (act === 'pmskip') { pmSkip(); return; }
  if (act === 'edcancel') { ed = null; render(); return; }
  if (act === 'edpick') {
    const w = ed.rows[Number(t.dataset.k)];
    w.on = !w.on;
    buzz(8);
    t.setAttribute('aria-checked', w.on);
    t.closest('.edr').classList.toggle('off', !w.on);
    const n = ed.rows.filter((x) => x.on).length, b = app.querySelector('[data-act=edsave]');
    b.disabled = !n;
    b.textContent = n ? `${n}곳으로 저장하기` : '한 곳 이상 남겨 주세요';
    return;
  }
  if (act === 'edsave') {
    const order = ed.rows.filter((w) => w.on).map((w) => w.i);
    const same = order.length === p.t.stops.length && order.every((i, k) => i === k);
    ed = null;
    if (!same) { saveMine({ ...rebuild(p.t, order), paint: paintKey(p.r), edited: true }); mk.poster = null; fx = { line: 'all' }; }
    render();
    if (!same) toast('루트를 고쳤어요');
    return;
  }
  if (act === 'install') { openInstall(); return; }
  if (act === 'savephoto') {
    const how = await appSave(mk.file).catch(() => 'fail');
    toast(how === 'ok' ? '사진첩에 저장했어요' : how === 'denied' ? '아이폰 설정 > 루트로그에서 사진 추가를 허용해 주세요' : '저장하지 못했어요. 다시 눌러 주세요');
    return;
  }
  if (act === 'share' && isApp()) {
    await appShare({ title: p.t?.title || '', image: mk.file }).catch(() => toast('공유 창을 열지 못했어요'));
    return;
  }
  if (act === 'share') {
    try {
      await navigator.share({ files: [mk.file], title: p.t?.title || '나의 여행 루트' });
    } catch (err) {
      if (err?.name !== 'AbortError') toast('공유 창을 열지 못했어요. 이미지를 길게 눌러 저장해 주세요');
    }
    return;
  }
  if (act === 'unposter') { mk.show = false; render(); }
});

async function showPoster(btn) {
  if (btn.disabled) return;
  syncInputs();
  const { t } = parse();
  if (!t) return;
  const label = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>포스터 만드는 중';
  try {
    await drawPoster(t);
    if (parse().t?.id !== t.id) return; // 만드는 사이에 다른 화면으로 갔다
    mk.show = true;
    render();
  } catch (err) {
    btn.disabled = false;
    btn.innerHTML = label;
    toast(`포스터를 만들지 못했어요 (${String(err?.message || err).slice(0, 60)})`);
  }
}

// 손잡이를 잡고 끌어내리면 창이 따라 내려오고, 충분히 내리거나 휙 내리면 닫힌다
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-grab]');
  if (!h) return;
  const card = h.parentElement;
  const y0 = e.clientY, t0 = e.timeStamp;
  let dy = 0;
  h.setPointerCapture?.(e.pointerId);
  card.style.transition = 'none';
  const move = (ev) => { dy = Math.max(0, ev.clientY - y0); card.style.transform = `translateY(${dy}px)`; };
  const up = (ev) => {
    h.removeEventListener('pointermove', move);
    h.removeEventListener('pointerup', up);
    h.removeEventListener('pointercancel', up);
    card.style.transition = '';
    const fast = dy > 24 && dy / Math.max(1, ev.timeStamp - t0) > 0.5;
    if (dy > 90 || fast) {
      card.style.setProperty('--from', `${dy}px`);
      card.style.transform = '';
      if (card.classList.contains('gosheet')) pickAct('pclear', 0);
      else if (card.closest('#tsheet')) closeTaxiSheet(); else closeModal();
    } else card.style.transform = '';
  };
  h.addEventListener('pointermove', move);
  h.addEventListener('pointerup', up);
  h.addEventListener('pointercancel', up);
});
// 아이폰 사파리는 터치 신호를 듣는 곳이 있어야 버튼 눌림(:active) 모양이 켜진다
document.addEventListener('touchstart', () => {}, { passive: true });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeTaxiSheet(); closeModal(); } });

/** 긴 장소 이름은 잘리지 않고 두 줄까지 보이게 칸 높이를 맞춘다 */
function fitName(el) {
  el.style.height = 'auto';
  if (!el.value) { el.style.height = ''; return; }
  if (el.scrollHeight) el.style.height = `${el.scrollHeight + 2}px`;
}
const fitNames = () => app.querySelectorAll('.name-in').forEach(fitName);
window.addEventListener('resize', fitNames);
document.fonts?.ready?.then(fitNames);

function syncInputs(now = false) {
  const mine = parse().t;
  if (!mine) return;
  const names = app.querySelectorAll('.name-in');
  const ti = app.querySelector('.title-in');
  if (!names.length && !ti) return;
  const stops = mine.stops.slice();
  names.forEach((el) => {
    const i = Number(el.dataset.i);
    if (stops[i]) stops[i] = { ...stops[i], name: el.value.replace(/\s+/g, ' ').trim() };
  });
  saveMine({ stops, ...(ti ? { title: ti.value.trim() || '나의 여행 루트' } : {}) }, !now);
}
app.addEventListener('input', (e) => {
  if (e.target.matches('.name-in')) {
    // 붙여 넣은 줄바꿈은 빈칸으로
    if (e.target.value.includes('\n')) {
      const done = /^insert(LineBreak|Paragraph)$/.test(e.inputType || '');
      e.target.value = e.target.value.replace(/\s*\n\s*/g, ' ');
      if (done) { e.target.value = e.target.value.trim(); e.target.blur(); }
    }
    fitName(e.target);
  }
  if (e.target.matches('.name-in, .title-in')) syncInputs();
  if (pm && e.target.matches('.pm-name')) pm.name = e.target.value;
  // 찾기: 입력칸은 그대로 두고 결과만 바꾼다 (한글 조합이 끊기지 않게)
  if (e.target.matches('[data-find]')) {
    findQ = e.target.value;
    document.getElementById('found').innerHTML = foundView();
  }
});
// 노선도의 역은 키보드로도 누를 수 있다
app.addEventListener('keydown', (e) => {
  const g = e.target.closest?.('g[data-act=pin]');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickAct('pin', Number(g.dataset.i)); }
});
// 키보드의 완료(엔터)를 누르면 입력을 마친다
app.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing && e.target.matches('.name-in, .title-in, .pm-name, [data-find]')) { e.preventDefault(); e.target.blur(); }
});
// 한글을 조합하는 중에 버튼을 누르면 첫 클릭이 조합을 끝내는 데 쓰일 수 있어서, 누르는 순간 입력칸을 먼저 내려놓는다
app.addEventListener('pointerdown', (e) => {
  if (e.target.closest('[data-act=poster],[data-act=goto],[data-act=mopen],[data-act=menu],[data-act=send],[data-act=edit],[data-act=add],[data-act=pmsave]') && document.activeElement?.matches?.('input, textarea')) document.activeElement.blur();
});
// 아이폰 앱에서는 '사진 고르기'가 사진첩을 바로 연다
app.addEventListener('click', async (e) => {
  if (!isApp() || !e.target.matches('input[data-act=files]')) return;
  e.preventDefault();
  handleFiles(await appPick().catch(() => []));
});
app.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.act === 'files') handleFiles(Array.from(t.files || []));
  if (t.dataset.act === 'title') saveMine({ title: t.value.trim() || '나의 여행 루트' });
  if (t.dataset.act === 'name') { syncInputs(true); fillSug(Number(t.dataset.i)); if (!t.value.trim()) loadSugs(parse().t); }
  if (t.dataset.act === 'restore') { loadBackup(t.files?.[0]); t.value = ''; }
});

// '사진으로 넣기'는 아래에서 올라온 창 안에 있어서 따로 듣는다
document.addEventListener('click', async (e) => {
  if (!isApp() || !e.target.matches?.('input[data-add=files]')) return;
  e.preventDefault();
  addFiles(await appPick().catch(() => []));
});
document.addEventListener('change', (e) => { if (e.target.matches?.('input[data-add=files]')) addFiles(Array.from(e.target.files || [])); });

// 저장된 내 루트를 읽고 나서 첫 화면을 그린다 (보통 수십 ms). 늦어지면 먼저 그리고, 읽힌 뒤 다시 그린다
let shown = false;
const start = () => { if (!shown) { shown = true; render(); } };
setTimeout(start, 900);
loadTrips().catch(() => {}).then(() => { if (shown) render(); else start(); });
if (location.hash === '#make') loadExifr().catch(() => {});
keepOffline(inFrame());
