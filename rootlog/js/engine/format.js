// 화면 표시용 포맷터 (순수 함수)

const TZ = 'Asia/Seoul';

export function fmtDur(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}시간 ${r}분` : `${h}시간`;
}

export function fmtKm(km) {
  if (km < 1) return `${Math.round(km * 1000)}m`;
  return `${km >= 100 ? Math.round(km) : Math.round(km * 10) / 10}km`;
}

const timeFmt = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
export const fmtTime = (ms) => timeFmt.format(new Date(ms));

const dateFmt = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TZ,
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});
export const fmtDate = (ms) => dateFmt.format(new Date(ms));

const ymdFmt = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TZ,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
export const fmtYmd = (ms) => ymdFmt.format(new Date(ms));

export function daysLabel(stats) {
  if (!stats || stats.nights <= 0) return '당일치기';
  return `${stats.nights}박 ${stats.days}일`;
}

export function relTime(ms, now = Date.now()) {
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  if (d < 30) return `${Math.floor(d / 7)}주 전`;
  if (d < 365) return `${Math.floor(d / 30)}개월 전`;
  return `${Math.floor(d / 365)}년 전`;
}

export function compact(n) {
  if (n >= 10000) return `${Math.round(n / 1000) / 10}만`;
  if (n >= 1000) return n.toLocaleString('ko-KR');
  return String(n);
}

/** 받침에 맞춰 을/를을 붙인다 (한글이 아니면 '을(를)') */
export function withEulReul(word) {
  const w = String(word ?? '');
  const code = w.charCodeAt(w.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return `${w}${(code - 0xac00) % 28 ? '을' : '를'}`;
  return `${w}을(를)`;
}
