// 지도 타일 없이 루트를 그림(SVG)으로 그린다. 위치 관계만 맞춘 약도.
// 실제 길처럼 보이는 가짜 도로는 그리지 않는다: 점 배경 + 곡선 경로 + 번호 핀(+ 장소 이름표)
export const MODE_COL = { walk: '#1baf7a', transit: '#eb6834', bus: '#eb6834', car: '#2a78d6', bike: '#eda100' };
export const MODE_LABEL = { walk: '도보', transit: '대중교통', bus: '대중교통', car: '차량', bike: '자전거' };

export function projector(points, W, H, pad) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  let x0 = Math.min(...lngs) * k, x1 = Math.max(...lngs) * k;
  let y0 = Math.min(...lats), y1 = Math.max(...lats);
  const MIN = 0.004; // 너무 가까운 장소만 있을 때 과하게 확대되지 않게
  if (x1 - x0 < MIN) { const c = (x0 + x1) / 2; x0 = c - MIN / 2; x1 = c + MIN / 2; }
  if (y1 - y0 < MIN) { const c = (y0 + y1) / 2; y0 = c - MIN / 2; y1 = c + MIN / 2; }
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2;
  const oy = (H - (y1 - y0) * s) / 2;
  const f = (lat, lng) => [ox + (lng * k - x0) * s, oy + (y1 - lat) * s];
  // 같은 자리·같은 크기로 보이는 실제 지도의 중심과 확대 수준 (MapLibre 기준: 타일 512px)
  f.center = [(x0 + (W / 2 - ox) / s) / k, y1 - (H / 2 - oy) / s];
  f.zoom = Math.log2((s * k * 360) / 512);
  return f;
}

// 가까운 핀이 겹치지 않게 살짝 비켜 놓는다
export function spread(xy, gap, inside = null) {
  const placed = [];
  const angles = [45, -45, 135, -135, 90, -90, 0, 180].map((d) => (d * Math.PI) / 180);
  return xy.map(([x, y]) => {
    let p = [x, y];
    const hit = (q) => placed.some((o) => Math.hypot(q[0] - o[0], q[1] - o[1]) < gap);
    if (hit(p)) {
      const cands = [1, 2, 3].flatMap((ring) => angles.map((a) => [x + Math.cos(a) * gap * ring * 0.9, y - Math.sin(a) * gap * ring * 0.9])).filter((q) => !hit(q));
      p = (inside && cands.find(inside)) || cands[0] || p; // 지도 밖으로 잘리지 않는 쪽을 먼저
    }
    placed.push(p);
    return p;
  });
}

let uid = 0;

/** 두 점 사이를 살짝 휘게 잇는 곡선. 번갈아 반대로 휘어서 지그재그 루트도 겹치지 않게 */
export function curve(a, b, k = 0) {
  const [x1, y1] = a, [x2, y2] = b;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(len * 0.16, 34) * (k % 2 ? -1 : 1);
  const cx = (x1 + x2) / 2 - (dy / len) * bend;
  const cy = (y1 + y2) / 2 + (dx / len) * bend;
  return { cx, cy, d: `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}` };
}

// 이름표 글자 폭 어림 (한글은 글자 크기만큼, 영문·숫자는 그 절반 남짓)
const textW = (t, fs) => [...String(t)].reduce((w, ch) => w + (/[ㄱ-힝]/.test(ch) ? fs * 0.98 : /[A-Z]/.test(ch) ? fs * 0.66 : fs * 0.56), 0);
const shorten = (t, max) => ([...String(t)].length > max ? [...String(t)].slice(0, max - 1).join('') + '…' : String(t));

/** 핀 옆에 장소 이름표를 놓을 자리를 고른다 (오른쪽 → 왼쪽 → 아래 → 위, 화면 밖·다른 핀·다른 이름표와 안 겹치게) */
function placeLabels(xy, names, r, W, H, fs, tags = []) {
  const boxes = xy.map(([x, y]) => [x - r - 3, y - r - 3, x + r + 3, y + r + 3]);
  // 고른 핀 위(또는 아래)에 뜨는 출발·도착 표시 자리도 비워 둔다
  for (const i of tags) { const [x, y] = xy[i]; boxes.push([x - 22, y - r - 30, x + 22, y - r - 2], [x - 22, y + r + 2, x + 22, y + r + 30]); }
  const hit = (b) => b[0] < 4 || b[1] < 4 || b[2] > W - 4 || b[3] > H - 4 || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  return xy.map(([x, y], i) => {
    const t = shorten(names[i], 9);
    const w = textW(t, fs) + 16, h = fs + 11;
    const g = r + 6;
    const cands = [[x + g, y - h / 2], [x - g - w, y - h / 2], [x - w / 2, y + g], [x - w / 2, y - g - h]];
    for (const [bx, by] of cands) {
      const b = [bx, by, bx + w, by + h];
      if (!hit(b)) { boxes.push(b); return { x: bx, y: by, w, h, t }; }
    }
    return null;
  });
}

/**
 * @param route {stops:[{lat,lng,name}], legs:[{mode}], water?:[[lat,lng]]}
 * @param opt {photo({href,w,h,center,zoom}: 미리 찍은 지도 사진. 핀 위치에 맞게 크기·자리를 맞춰 깐다),faces([사진 주소], 있으면 사진 핀),lineIn(고른 선을 그리는 움직임),w,h,pad,pinR,done,active,picked,clickable,labels,bare(바탕 없이: 진짜 지도 사진 위에 얹을 때)}
 */
export function routeSvg(route, opt = {}) {
  const W = opt.w || 360, H = opt.h || 240;
  const pinR = opt.pinR || 13;
  const pad = opt.pad ?? pinR * 2.6;
  const stops = route.stops;
  if (!stops.length) return '';
  const id = `m${++uid}`;
  const P = projector(stops, W, H, pad);
  const raw = stops.map((s) => P(s.lat, s.lng));
  const faces = opt.faces || [];
  const under = opt.under || 0; // 아래쪽이 다른 칸에 가려지는 높이
  const edge = pinR * 1.75;
  const xy = spread(raw, faces.length ? pinR * 2.7 : pinR * 2.1, ([x, y]) => x > edge && x < W - edge && y > edge && y < H - under - edge);
  const lw = opt.line || Math.max(3, pinR * 0.32);
  const dot = Math.max(16, Math.round(W / 22));
  const o = [`<svg class="map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="${opt.clickable ? 'group' : 'img'}" aria-label="루트 약도">`,
    `<defs><pattern id="${id}d" width="${dot}" height="${dot}" patternUnits="userSpaceOnUse"><circle cx="${dot / 2}" cy="${dot / 2}" r="1.15" fill="var(--map-dot, #c9d3e3)"/></pattern>`,
    `<radialGradient id="${id}g" cx="50%" cy="45%" r="65%"><stop offset="0" stop-color="var(--map-glow, #f8fafd)"/><stop offset="1" stop-color="var(--map-bg, #eef2f8)"/></radialGradient>`,
    `<filter id="${id}s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#0f172a" flood-opacity=".28"/></filter></defs>`,
    opt.bare ? '' : `<rect width="${W}" height="${H}" fill="url(#${id}g)"/><rect width="${W}" height="${H}" fill="url(#${id}d)"/>`];
  if (opt.photo) {
    // 사진과 이 지도의 확대 수준 차이만큼 키우거나 줄이고, 사진 한가운데를 같은 좌표에 놓는다
    const { href, w, h, center, zoom } = opt.photo;
    const k = 2 ** (P.zoom - zoom);
    const [cx, cy] = P(center[1], center[0]);
    o.push(`<rect width="${W}" height="${H}" fill="var(--map-bg)"/><image href="${href}" x="${(cx - (w * k) / 2).toFixed(1)}" y="${(cy - (h * k) / 2).toFixed(1)}" width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}" preserveAspectRatio="none"/>`);
  }
  if (!opt.bare && route.water && route.water.length > 1) {
    const pts = route.water.map(([a, b]) => P(a, b));
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    d += `L${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
    o.push(`<path d="${d}" fill="none" stroke="var(--map-water, #cfe0f5)" stroke-width="${(pinR * 1.05).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`);
  }
  // 경로: 흰 테두리 위에 이동수단 색. 도보는 점선
  const line2 = (opt.picked || []).length > 1;
  const pt = opt.paint || { bg: '#0078c2', ink: '#ffffff', on: '#0078c2' };
  o.push(`<g${line2 ? ' opacity=".28"' : ''}>`);
  for (let i = 1; i < xy.length; i++) {
    const { d } = curve(xy[i - 1], xy[i], i);
    const mode = route.legs?.[i - 1]?.mode || 'walk';
    const col = pt.on;
    o.push(`<path d="${d}" fill="none" stroke="var(--map-case, #ffffff)" stroke-width="${(lw + 4.5).toFixed(1)}" stroke-linecap="round"/>`);
    o.push(mode === 'walk'
      ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="${(lw * 1.2).toFixed(1)}" stroke-linecap="round" stroke-dasharray="0.1 ${(lw * 2.3).toFixed(1)}"/>`
      : `<path d="${d}" fill="none" stroke="${col}" stroke-width="${lw.toFixed(1)}" stroke-linecap="round"/>`);
  }
  o.push('</g>');
  if (line2) {
    const pk = opt.picked;
    for (let k = 1; k < pk.length; k++) {
      const { d } = curve(xy[pk[k - 1]], xy[pk[k]], 0);
      const c = opt.lineIn && k === pk.length - 1 ? ' class="pl-in"' : '';
      o.push(`<path${c} pathLength="1" d="${d}" fill="none" stroke="#ffffff" stroke-width="${(lw + 5).toFixed(1)}" stroke-linecap="round"/><path${c} pathLength="1" d="${d}" fill="none" stroke="#101114" stroke-width="${(lw + 0.8).toFixed(1)}" stroke-linecap="round"/>`);
    }
  }
  const done = opt.done ?? -1;
  const active = opt.active ?? -1;
  const picked = opt.picked || [];
  if (opt.labels) {
    const fs = Math.max(11, Math.round(pinR * 0.86));
    const labs = placeLabels(xy, stops.map((s, i) => s.name || `${i + 1}번째 장소`), pinR * (faces.length ? 1.5 : 1.2), W, H - under, fs, picked);
    labs.forEach((l, i) => {
      if (!l) return;
      const on = picked.includes(i) || (!picked.length && i === active);
      o.push(`<g class="mlab${on ? ' on' : ''}"><rect x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" width="${l.w.toFixed(1)}" height="${l.h.toFixed(1)}" rx="${(l.h / 2).toFixed(1)}" fill="${on ? 'var(--ink, #191f28)' : 'var(--card, #ffffff)'}" filter="url(#${id}s)"/>`
        + `<text x="${(l.x + l.w / 2).toFixed(1)}" y="${(l.y + l.h / 2 + fs * 0.36).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${on ? 'var(--card, #ffffff)' : 'var(--ink, #191f28)'}">${esc(l.t)}</text></g>`);
    });
  }
  // 고른 핀은 맨 위에 그린다
  const order = xy.map((_, i) => i).sort((a, b) => (picked.includes(a) ? 1 : 0) - (picked.includes(b) ? 1 : 0));
  for (const i of order) {
    const [x, y] = xy[i];
    const pk = picked.indexOf(i);
    const isPicked = pk >= 0;
    const isDone = !isPicked && i < done;
    const isActive = !picked.length && i === active;
    const face = faces[i];
    const base = face ? pinR * 1.32 : pinR;
    const r = isActive || isPicked ? base * 1.15 : base;
    const isTodo = !isPicked && !isDone && !isActive && active >= 0;
    const fill = isPicked ? '#101114' : isDone ? '#b9bcc4' : isTodo ? '#fff' : pt.bg;
    const ink = isPicked ? '#fff' : isDone ? '#fff' : isTodo ? '#101114' : pt.ink;
    const X = x.toFixed(1), Y = y.toFixed(1);
    if (opt.clickable) o.push(`<g data-act="${typeof opt.clickable === 'string' ? opt.clickable : 'pin'}" data-i="${i}" role="button" tabindex="0" aria-label="${i + 1}번 ${esc(route.stops[i]?.name || '')}" style="cursor:pointer"><circle cx="${X}" cy="${Y}" r="${(r + 14).toFixed(1)}" fill="transparent"/>`);
    if (isActive) o.push(`<circle cx="${X}" cy="${Y}" r="${(r + 10).toFixed(1)}" fill="${pt.on}" opacity=".3"/>`);
    o.push(`<circle cx="${X}" cy="${Y}" r="${(r + 3).toFixed(1)}" fill="${isTodo ? '#101114' : '#fff'}" filter="url(#${id}s)"/>`);
    if (face) {
      // 사진 핀: 동그란 사진 + 오른쪽 위 번호
      const bx = x + r * 0.78, by = y - r * 0.78, br = Math.max(8, pinR * 0.62);
      o.push(`<clipPath id="${id}c${i}"><circle cx="${X}" cy="${Y}" r="${r.toFixed(1)}"/></clipPath><image href="${face}" x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}c${i})"${isDone && done < xy.length ? ' opacity=".45"' : ''}/>`);
      if (isPicked || isActive) o.push(`<circle cx="${X}" cy="${Y}" r="${(r + 1.5).toFixed(1)}" fill="none" stroke="${isPicked ? '#101114' : pt.on}" stroke-width="4"/>`);
      o.push(`<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(br + 1.8).toFixed(1)}" fill="#fff"/><circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br.toFixed(1)}" fill="${isDone ? pt.on : '#101114'}"/>`);
      o.push(`<text x="${bx.toFixed(1)}" y="${(by + br * 0.4).toFixed(1)}" text-anchor="middle" font-size="${(br * 1.22).toFixed(1)}" font-weight="800" fill="#fff">${isDone ? '✓' : i + 1}</text>`);
    } else {
      o.push(`<circle cx="${X}" cy="${Y}" r="${r.toFixed(1)}" fill="${fill}"/>`);
      o.push(`<text x="${X}" y="${(y + r * 0.36).toFixed(1)}" text-anchor="middle" font-size="${(r * 1.02).toFixed(1)}" font-weight="800" fill="${ink}">${isDone ? '✓' : i + 1}</text>`);
    }
    if (isPicked) {
      const lab = picked.length === 1 ? '도착' : pk === 0 ? '출발' : pk === picked.length - 1 ? '도착' : '경유';
      // 바로 위에 다른 핀이 있으면 표시를 핀 아래로 내린다
      const up = !xy.some(([ox, oy], k) => k !== i && Math.abs(ox - x) < 34 && oy < y && y - oy < r + 40);
      const ty = up ? y - r - 15 : y + r + 15;
      o.push(`<rect x="${(x - 19).toFixed(1)}" y="${(ty - 11).toFixed(1)}" width="38" height="21" rx="10.5" fill="#101114"/>`);
      o.push(`<text x="${X}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffffff">${lab}</text>`);
    }
    if (opt.clickable) o.push('</g>');
  }
  o.push('</svg>');
  return o.join('');
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
