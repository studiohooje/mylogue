// 7.0.0 밝은 테마(새로 만듦): 예전엔 화면 전체를 뒤집는 필터였는데, 그 방식은 진한 노랑·주황을 갈색·살구색으로 뭉갰다.
// 이제는 어두운 테마의 색을 규칙으로 바꾼 CSS(light-theme.css, tools/make-light.mjs가 만듦)와 화면 속 직접 색 변환(light-inline.js)을 쓴다.
// 규칙: 회색 계열(바탕·글자)만 밝기를 뒤집고, 브랜드 색(노랑·주황·민트·보라)은 그대로. 밝은 강조색 글자는 진하게, 글자 그림자는 없앰,
// 어두운 그림·짙은 색 바탕은 옅게. 이 파일은 순수 함수만 둔다(app.js를 import하지 않음).
export const THEME_SEL = 'html[data-theme="light"]';

export function parseColor(s) {
  s = String(s).trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1]; if (h.length === 5 || h.length === 7) return null;
    if (h.length < 5) h = [...h].map(c => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
  }
  m = s.match(/^rgba?\(([^)]*)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const v = p.slice(0, 3).map(x => x.endsWith('%') ? parseFloat(x) * 2.55 : parseFloat(x));
    let a = p[3] == null ? 1 : p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]);
    if (v.some(Number.isNaN) || Number.isNaN(a)) return null;
    return [...v, a];
  }
  const named = {white: [255, 255, 255, 1], black: [0, 0, 0, 1], silver: [192, 192, 192, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1]};
  return named[s] || null;
}

function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
const fmt = ([h, s, l], a) => `hsl(${h.toFixed(1)} ${(Math.min(1, s) * 100).toFixed(1)}% ${(Math.max(0, Math.min(1, l)) * 100).toFixed(1)}%${a < 1 ? ' / ' + (+a.toFixed(3)) : ''})`;

// kind: fg(글자) | bg(바탕·선) | svg(그림 칠) → 바꾼 색 문자열, 그대로면 null
export function mapColor(c, kind) {
  const [r, g, b, a] = c, [h, s, l] = toHsl([r, g, b]);
  const neutral = s < .28 || (l < .16 && s < .6) || l > .94;
  if (kind === 'svg') {
    if (neutral && (l > .9 || l < .15)) return fmt([h, s * .7, l > .9 ? .2 + (1 - l) : .9], a);
    if (!neutral && l > .7) return fmt([h, s, .45], a);
    if (l < .3) return fmt([h, s * .5, .84 - l * .3], a);
    return null;
  }
  if (kind === 'fg') {
    if (neutral) return l <= .42 ? null : fmt([h, s * .8, Math.max(.1, 1.02 - l)], a);
    return l > .62 ? fmt([h, Math.min(1, s * 1.05), Math.max(.32, 1 - l * .9)], a) : null;
  }
  if (neutral && l > .9 && a >= .9) return null;   // 진한 화면 위 흰 알약(고른 칸)은 흰색 그대로 — 뒤집으면 검은 칸에 검은 글자가 됨
  if (neutral) return fmt([h, s * .7, l < .5 ? 1 - l * .55 : 1 - l], a < 1 && l > .6 ? a * .55 : a);
  if (l < .35) return fmt([h, s * .45, .96 - l * .35], a);
  return null;
}

const FG = /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|accent-color)$/;
const FG_VAR = /(ink|txt|text|fg|-ti$|-tx|mute|sub|dim|label)/i;
const BG_VAR = /(bg|surface|-n$|-gl$|-s$|-s2$|base|card)/i;
const TOK = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black|silver|gray|grey)\b/gi;

function kindOf(prop) {
  if (prop.startsWith('--')) return FG_VAR.test(prop) ? 'fg' : 'bg';
  if (prop === 'fill' || prop === 'stroke') return 'svg';
  if (FG.test(prop)) return 'fg';
  if (/shadow/.test(prop)) return 'sh';
  return 'bg';
}

// 선언 하나(속성, 값) → 밝은 테마 값, 바꿀 게 없으면 null
export function convDecl(prop, value) {
  prop = prop.trim().toLowerCase(); const v = String(value).trim();
  if (FG.test(prop) && /^var\(--/.test(v)) {
    const name = v.match(/^var\((--[\w-]+)/)[1];
    if (BG_VAR.test(name)) return 'hsl(250 12% 10%)';   // 바탕색을 글자로 쓴 곳 = 밝은 버튼 위 진한 글자
    if (!FG_VAR.test(name)) return `color-mix(in oklab, ${v} 58%, #000)`;   // 강조색 글자는 진하게
  }
  const kind = kindOf(prop);
  if (kind === 'sh') {
    if (prop === 'text-shadow') return /#|rgb|black|white/i.test(v) ? 'none' : null;
    // 불투명 그림자는 테두리·바탕 대신 쓴 것(예: 0 0 0 10px #1b2943) → 바탕처럼 바꿈. 반투명 그림자는 그대로
    let ch = false;
    const o = v.replace(TOK, t => { const c = parseColor(t); if (!c || c[3] < 1) return t; const m = mapColor(c, 'bg'); if (!m) return t; ch = true; return m; });
    return ch ? o : null;
  }
  let changed = false;
  const out = v.replace(TOK, (t, ...rest) => {
    const at = rest[rest.length - 2], src = rest[rest.length - 1];
    if (t[0] === '#' && /url\(\s*$/i.test(src.slice(Math.max(0, at - 6), at))) return t;   // url(#그림id)
    const c = parseColor(t); if (!c) return t;
    const m = mapColor(c, kind); if (!m) return t;
    changed = true; return m;
  });
  return changed ? out : null;
}

// --- CSS 글 → 밝은 테마 덮어쓰기 CSS ---
function skip(css, i) {   // 주석·문자열을 건너뛴 다음 위치
  if (css[i] === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); return e < 0 ? css.length : e + 2; }
  if (css[i] === '"' || css[i] === "'") { const q = css[i]; let j = i + 1; while (j < css.length && css[j] !== q) j += css[j] === '\\' ? 2 : 1; return j + 1; }
  return i;
}
function block(css, i) {   // css[i]==='{' → 맞는 '}' 위치
  let d = 0;
  for (let j = i; j < css.length; j++) {
    const k = skip(css, j); if (k !== j) { j = k - 1; continue; }
    if (css[j] === '{') d++; else if (css[j] === '}' && --d === 0) return j;
  }
  return css.length;
}
function decls(body) {   // 'a:b;c:d' → [[a,b,important]]
  const out = []; let cur = '', depth = 0;
  const push = () => { const i = cur.indexOf(':'); if (i > 0) { let p = cur.slice(0, i).trim(), v = cur.slice(i + 1).trim(); const imp = /!important\s*$/i.test(v); if (imp) v = v.replace(/!important\s*$/i, '').trim(); if (p) out.push([p, v, imp]); } cur = ''; };
  for (let j = 0; j < body.length; j++) {
    const k = skip(body, j); if (k !== j) { cur += body.slice(j, k); j = k - 1; continue; }
    const ch = body[j];
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (ch === ';' && depth <= 0) push(); else cur += ch;
  }
  push(); return out;
}
function prefix(sel) {
  return sel.split(/,(?![^(]*\))/).map(s => {
    s = s.trim();
    if (!s || /data-theme/.test(s) || /^(from|to|\d+%)$/.test(s)) return null;
    if (/^:root\b/.test(s)) return s.replace(/^:root/, THEME_SEL);
    if (/^html\b/.test(s)) return s.replace(/^html/, THEME_SEL);
    return `${THEME_SEL} ${s}`;
  }).filter(Boolean).join(',');
}
export function lightCss(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const k = skip(css, i); if (k !== i) { i = k; continue; }
    const open = css.indexOf('{', i), semi = css.indexOf(';', i);
    if (open < 0) break;
    if (semi >= 0 && semi < open && css.slice(i, semi).trim().startsWith('@')) { i = semi + 1; continue; }   // @import·@charset
    const head = css.slice(i, open).replace(/\/\*[\s\S]*?\*\//g, '').trim(), end = block(css, open), body = css.slice(open + 1, end);
    i = end + 1;
    if (head.startsWith('@')) {
      if (/^@(media|supports|layer|container)\b/i.test(head)) { const inner = lightCss(body); if (inner) out += `${head}{\n${inner}}\n`; }
      continue;   // @keyframes·@font-face 등은 그대로 둠
    }
    let d = '';
    const ds = decls(body);
    // 고른 칸(흰 알약 + 진한 글자): 밝은 화면에선 흰 바탕에 묻히니 진한 알약 + 흰 글자로 뒤집음
    const solid = v => { const c = parseColor(v); return c && c[3] >= .9 && c[0] + c[1] + c[2] > 690; };
    const dark = v => { const c = parseColor(v); return c && c[0] + c[1] + c[2] < 200; };
    const pill = ds.some(([p, v]) => /^background(-color)?$/.test(p) && solid(v)) && ds.some(([p, v]) => p === 'color' && dark(v));
    for (const [p, v, imp] of ds) {
      const n = pill && /^background(-color)?$/.test(p) && solid(v) ? 'hsl(222 22% 20%)' : pill && p === 'color' && dark(v) ? '#fff' : convDecl(p, v);
      if (n) d += `${p}:${n}${imp ? ' !important' : ''};`;
    }
    if (d) { const s = prefix(head); if (s) out += `${s}{${d}}\n`; }
  }
  return out;
}
