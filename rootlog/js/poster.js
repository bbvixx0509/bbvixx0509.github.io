// 내 루트를 인스타 세로 비율(1080×1350) 포스터 이미지로 그린다.
// 위는 연한 지도 위에 큰 사진과 노선, 아래는 루트 색을 가득 채운 제목 칸.
import { metroOf, legPath, softOf } from './metro.js?v=1228i';
import { shotAt } from './vmap.js?v=1228i';

const W = 1080, H = 1350, X = 72, IW = W - X * 2;
const BIG = '"Gasoek", "Pretendard", sans-serif';
const TEXT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

const loadImg = (src) => new Promise((res) => {
  if (!src) { res(null); return; }
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});

/** 제목을 칸에 꽉 차게: 한 줄이 충분히 크면 한 줄, 길면 띄어쓰기에서 나눠 두 줄 */
function fitTitle(ctx, title) {
  const words = String(title).trim().split(/\s+/), text = words.join(' ');
  const size = (lines, max) => { ctx.font = `400 100px ${BIG}`; return Math.min(max, (IW / Math.max(...lines.map((l) => ctx.measureText(l).width))) * 100); };
  let best = { lines: [text], s: size([text], 250) };
  if (best.s < 170) {
    const cuts = words.length > 1 ? words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]) : [...text].length > 9 ? [[text.slice(0, Math.ceil(text.length / 2)), text.slice(Math.ceil(text.length / 2))]] : [];
    for (const l of cuts) { const s = size(l, 168); if (s > best.s * 1.15) best = { lines: l, s }; }
  }
  return best;
}

export async function makePoster({ title, sub, stops, paint, site = '' }) {
  // 글꼴이 글자 묶음별로 나뉘어 있어서, 포스터에 들어갈 글자를 미리 불러 둔다 (늦으면 1.5초까지만)
  const sample = [title, sub, '루트로그', ...stops.map((s) => s.name || '')].join(' ');
  try {
    await Promise.race([
      Promise.all(['400 100px "Gasoek"', '800 30px "Pretendard"', '700 34px "Pretendard"'].map((f) => document.fonts.load(f, `${sample} 0123456789`))),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch { /* 기본 글꼴로 그린다 */ }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const soft = softOf(paint), INK = '#101114';

  // ── 아래 제목 칸: 제목 크기에 맞춰 높이가 정해지고, 그 위는 전부 지도
  const t = fitTitle(ctx, title);
  const lh = t.s * 1.06, foot = Math.round(64 + lh * t.lines.length + 104), mapH = H - foot;

  // ── 지도 위 역 자리. 장소가 적을수록 사진을 크게
  const n = stops.length;
  const want = n <= 2 ? 176 : n === 3 ? 154 : n === 4 ? 136 : n === 5 ? 120 : n === 6 ? 108 : n <= 9 ? 84 : 48;
  const small = n > 9, fs = n <= 4 ? 40 : n <= 6 ? 36 : 32, tag = fs + 26;
  const named = !small && stops.some((s) => s.name);
  const m = metroOf(stops, W, mapH, { pad: [want + 40, want + 32, want + (named ? tag + 34 : 40), want + 32], gap: want * 2 + 44, geo: true, pack: 1.02 });
  // 붙어 있는 역이 있으면 그 사이로 노선이 보일 만큼 사진을 줄인다
  const near = Math.min(...m.p.flatMap(([x, y], i) => m.p.slice(0, i).map(([a, b]) => Math.hypot(a - x, b - y))), Infinity);
  const r = Math.round(Math.min(want, near / 2 - 14));

  // ── 바탕: 루트 색을 연하게 푼 진짜 지도. 못 받으면 같은 색의 빈 바탕으로 둔다 (5초까지만 기다린다)
  ctx.fillStyle = soft.bg;
  ctx.fillRect(0, 0, W, H);
  const K = 390 / W; // 화면의 지도와 길 굵기가 같아 보이게 폰 너비로 찍어서 키운다
  const url = await Promise.race([
    shotAt({ center: m.at(W / 2, mapH / 2), zoom: m.zoom + Math.log2(K), w: 390, h: Math.ceil(mapH * K), ratio: 1 / K, theme: soft }).catch(() => null),
    new Promise((res) => setTimeout(() => res(null), 5000)),
  ]);
  const [bg, imgs] = await Promise.all([loadImg(url), Promise.all(stops.map((s) => loadImg(s.thumbs?.[0])))]);
  if (bg) ctx.drawImage(bg, 0, 0, W, bg.height * (W / bg.width));

  // ── 노선: 흰 테두리 위에 진한 색
  const lw = small ? 26 : 34;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, width] of [['#ffffff', lw + 18], [soft.line, lw]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    m.legs.forEach((g) => ctx.stroke(new Path2D(legPath(g, 62))));
  }
  // 겹쳐서 비켜 놓은 역은 실제 자리에 점을 찍어 잇는다
  m.p.forEach(([x, y], i) => {
    const [a, b] = m.home[i];
    if (m.p.some(([c, d]) => Math.hypot(a - c, b - d) <= r + 50)) return; // 실제 자리가 사진에 가려지면 점도 필요 없다
    ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(x, y); ctx.stroke();
    ctx.beginPath(); ctx.arc(a, b, 12, 0, Math.PI * 2); ctx.fill();
  });

  // ── 역: 색 테두리 + 흰 테두리 + 사진
  const disc = (x, y, q, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, q, 0, Math.PI * 2); ctx.fill(); };
  m.p.forEach(([x, y], i) => {
    const im = small ? null : imgs[i];
    disc(x, y, r, soft.line);
    disc(x, y, r - 10, '#ffffff');
    if (im) {
      const q = r - 20;
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, q, 0, Math.PI * 2); ctx.clip();
      const k = Math.max((q * 2) / im.width, (q * 2) / im.height);
      ctx.drawImage(im, x - (im.width * k) / 2, y - (im.height * k) / 2, im.width * k, im.height * k);
      ctx.restore();
    }
    // 번호: 사진이 있으면 오른쪽 위에 작게, 없으면 한가운데 크게
    const b = im ? Math.max(25, r * 0.22) : 0, bx = im ? x + r * 0.72 : x, by = im ? y - r * 0.72 : y;
    if (im) disc(bx, by, b, INK);
    ctx.fillStyle = im ? '#ffffff' : INK;
    ctx.font = `800 ${Math.round(im ? b * 1.15 : r * 0.9)}px ${TEXT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), bx, by + (im ? b * 0.08 : r * 0.05));
  });

  // ── 장소 이름: 흰 이름표. 아래 → 오른쪽 → 왼쪽 → 위 → 대각선에서 다른 사진·이름표와 안 겹치는 자리를 찾고, 없으면 적지 않는다
  ctx.font = `800 ${fs}px ${TEXT}`;
  const boxes = [];
  const onPhoto = (b) => m.p.some(([x, y]) => Math.hypot(x - Math.max(b[0], Math.min(b[2], x)), y - Math.max(b[1], Math.min(b[3], y))) < r + 8);
  const line = m.legs.flatMap((g) => g.slice(1).map((b, i) => [g[i], b]));
  const free = (b) => b[0] >= 24 && b[2] <= W - 24 && b[1] >= 24 && b[3] <= mapH - 16 && !onPhoto(b) && !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const onLine = (b) => line.some(([p, q]) => { for (let k = 0; k <= 24; k++) { const x = p[0] + ((q[0] - p[0]) * k) / 24, y = p[1] + ((q[1] - p[1]) * k) / 24; if (x > b[0] - 20 && x < b[2] + 20 && y > b[1] - 20 && y < b[3] + 20) return true; } return false; });
  if (!small) stops.forEach((s, i) => {
    if (!s.name) return;
    const name = [...s.name].length > 12 ? `${[...s.name].slice(0, 11).join('')}…` : s.name;
    const [x, y] = m.p[i], w = ctx.measureText(name).width + fs * 1.2, h = tag;
    // 가장자리 사진의 이름표는 화면 안으로 밀어 넣는다
    const mid = Math.max(28, Math.min(W - 28 - w, x - w / 2));
    const at = [[mid, y + r + 12], [x + r + 14, y - h / 2], [x - r - 14 - w, y - h / 2], [mid, y - r - 12 - h],
      [x + r * 0.35 - w, y + r + 8], [x - r * 0.35, y + r + 8], [x + r * 0.35 - w, y - r - 8 - h], [x - r * 0.35, y - r - 8 - h]].map(([a, b]) => [a, b, a + w, b + h]);
    const spot = at.find((b) => free(b) && !onLine(b)) || at.find(free);
    if (!spot) return;
    boxes.push(spot);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(spot[0], spot[1], w, h, h / 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name, spot[0] + w / 2, spot[1] + h / 2 + 2);
  });

  // ── 제목 칸
  ctx.fillStyle = paint.bg;
  ctx.fillRect(0, mapH, W, foot);
  if (bg) { // 지도 데이터 출처 (OpenStreetMap 사용 조건)
    ctx.font = `600 20px ${TEXT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(16,17,20,.6)';
    ctx.fillText('© OpenStreetMap', W - 24, mapH - 18);
  }
  ctx.fillStyle = paint.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 ${t.s}px ${BIG}`;
  const infoY = H - 62, titleY = infoY - 66;
  t.lines.forEach((l, i) => ctx.fillText(l, X - t.s * 0.03, titleY - lh * (t.lines.length - 1 - i)));
  ctx.font = `700 36px ${TEXT}`;
  ctx.fillText(sub, X, infoY);
  // 오른쪽 아래 서명: 로고. 배포 주소가 정해지면(config.js) 포스터를 본 사람이 들어올 수 있게 주소를 적는다
  ctx.textAlign = 'right';
  if (!site) ctx.font = `400 44px ${BIG}`;
  ctx.fillText(site || '루트로그', W - X, infoY);

  try {
    return c.toDataURL('image/jpeg', 0.92);
  } catch {
    // 일부 브라우저에서 막히면 blob 주소로 만든다
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
    if (!blob) throw new Error('이미지로 바꾸지 못했어요');
    return URL.createObjectURL(blob);
  }
}
