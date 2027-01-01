// 5.22.0 대표님: 아이폰처럼 화면이 밀려 들어오고 나가게. 떠나는 화면을 잠깐 복사해(유령) 밀어내고, 새 화면은 반대쪽에서 들어온다.
// 화면 그리기는 그대로 바로 끝나므로(비동기 아님) 그린 뒤 DOM을 찾는 기존 코드에 영향이 없다.
// 5.22.1 덱스·비티 검사 반영: 들어오기 표시는 끝나면 지움(쌓임 순서가 남아 카메라 셔터를 아래 메뉴가 덮던 것), 유령은 보이는 부분만·머리줄 아래만,
// 같은 종류 유령은 하나만, 닫히는 창의 스크롤 자리 유지, 뒤 화면 중심은 스크롤 위치로 계산.
// 이 파일은 app.js를 import하지 않는다.
const ORDER = {home: 0, food: 1, workout: 2, body: 3, calendar: 4, analysis: 5, settings: 6, 'coach-dash': 10, 'coach-clients': 11, 'coach-schedule': 12, 'my-coach': 13, mate: 20, dialog: 30};
export const pageDir = (from, to) => ((ORDER[to] ?? 7) >= (ORDER[from] ?? 7) ? 'fwd' : 'back');
// 창 뒤 화면 크기: 좌우 13px씩(vaul). 폴드 펼친 화면에서 지나치게 작아지지 않게.
export const sinkScale = w => Math.max(0.9, Math.min(0.97, (w - 26) / Math.max(1, w)));
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
// 사파리·크롬이 뒤로 가기에서 이미 자체 밀기 화면을 보여 줬으면(hasUAVisualTransition) 한 번 더 밀지 않는다
let uaDone = false;
globalThis.addEventListener?.('popstate', e => { uaDone = !!e.hasUAVisualTransition; }, true);

let pageGhost = null, dragX = 0;
// 새 화면을 그리고 스크롤 자리를 되찾은 뒤: 떠나는 화면은 새 머리줄 아래만 보이게(머리줄·그 위 띠를 덮지 않게)
const clipUnderHeader = () => { const g = pageGhost; pageGhost = null; if (!g?.isConnected) return;
  const hb = (document.querySelector('.shell > .log-tabs') || document.querySelector('.shell > header'))?.getBoundingClientRect().bottom || 0, top = parseFloat(g.style.top) || 0;
  if (hb > top) g.style.clipPath = `inset(${Math.round(hb - top)}px 0 0 -90px)`; };
/* 6.19.1 움직이는 동안의 바탕을 실제 화면 바탕(색 + 위쪽 은은한 빛)과 똑같이 — 다르면 다 움직인 순간 색이 바뀐다 */
const paintBg = (el, x, y) => { const c = getComputedStyle(document.body), b = document.body.getBoundingClientRect();
  for (const [k, v] of [['--pgc', c.backgroundColor], ['--pgi', c.backgroundImage], ['--pgs', `${b.width}px ${b.height}px`], ['--pgp', `${b.left - x}px ${b.top - y}px`]]) el.style.setProperty(k, v); };
const logOf = p => Math.floor((ORDER[p] ?? 7) / 10);
function ghost(el, cls, kind, otherLog = false){
  document.querySelectorAll(`.mlg-ghost[data-g="${kind}"]`).forEach(x => x.remove());
  const tf = el.style.transform; el.style.transform = ''; const r = el.getBoundingClientRect(); el.style.transform = tf;
  const vh = globalThis.innerHeight || 800, kids = kind === 'page' ? [...el.children].map(c => c.getBoundingClientRect()) : null;
  const mf = kind === 'page' ? el.querySelector(':scope > .milo-float')?.getBoundingClientRect() : null;
  const g = el.cloneNode(true);
  // 화면 밖 자식은 버림(긴 화면 복사 비용), id는 지우되 그림(svg) 안 id는 둠(그라데이션 깨짐)
  if (kids) [...g.children].forEach((c, i) => { const k = kids[i]; if (k && (k.bottom < 0 || k.top > vh)) c.style.visibility = 'hidden'; });
  g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => { if (!x.closest('svg')) x.removeAttribute('id'); });
  g.classList.remove('mlg-in-fwd', 'mlg-in-back', 'mlg-modal-enter', 'mlg-dragging');
  /* 6.8.1 손가락으로 끌던 화면이면 그 자리에서 이어 나간다(뒤로 튀어 돌아오지 않게) */
  const gx = /translate3d\((-?[\d.]+)px/.exec(g.style.transform || '')?.[1]; if (gx) { g.style.setProperty('--gx', `${gx}px`); g.style.transition = 'none'; g.classList.add('mlg-from-drag'); }
  if (kind === 'page') dragX = gx ? Number(gx) : 0;
  /* 6.8.2 떠 있는 마일로도 복사본 안 같은 자리에(복사본과 한 장으로 움직이게) */
  const gm = mf && g.querySelector(':scope > .milo-float'); if (gm) Object.assign(gm.style, {position: 'absolute', top: `${Math.round(mf.top - r.top)}px`, left: `${Math.round(mf.left - r.left)}px`, right: 'auto', bottom: 'auto', width: `${Math.round(mf.width)}px`});
  g.classList.add('mlg-ghost', cls); g.dataset.g = kind; g.setAttribute('aria-hidden', 'true'); g.inert = true;
  Object.assign(g.style, {position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${kind === 'page' ? Math.max(r.height, vh - r.top) : r.height}px`, margin: '0'}); g.style.setProperty('--gut', `${-Math.ceil(r.left)}px`); if (kind === 'page') paintBg(g, r.left, r.top);
  /* 6.19.1 전수검사: 복사본은 머리줄 옆이 아니라 위 여백 규칙이 빠져 16px 튀었고, 반투명한 채 새 화면 위를 지나가 두 화면이 겹쳐 보였다 */
  if (kind === 'page') { g.style.padding = getComputedStyle(el).padding; g.style.opacity = ''; const hs = g.querySelectorAll('h1,h2,h3'); el.querySelectorAll('h1,h2,h3').forEach((n, i) => { if (hs[i]) hs[i].style.fontSize = getComputedStyle(n).fontSize; }); }
  /* 로그를 옮기면 html의 색이 먼저 바뀐다 — 떠나는 화면은 원래 바탕·강조색 그대로 나가게 */
  if (kind === 'page') { const cs = getComputedStyle(document.documentElement); for (const v of ['--bg', '--t-bg', '--t-a', '--surface', '--line']) { const x = cs.getPropertyValue(v); if (x) g.style.setProperty(v, x); } }
  if (otherLog) { const to = [g, ...g.querySelectorAll('*')]; [el, ...el.querySelectorAll('*')].forEach((n, i) => { const b = n.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > vh || !to[i]?.style) return;
    const c = getComputedStyle(n), set = (k, v) => to[i].style.setProperty(k, v, 'important'); /* 밝은 화면 규칙이 !important라 같이 붙여야 원래 색이 남는다 */ set('color', c.color); if (n === el) return; for (const k of ['background-color', 'background-image', 'border-color', 'box-shadow']) set(k, c.getPropertyValue(k)); }); }
  document.body.append(g); if (kind === 'page') pageGhost = g;
  if (kind === 'sheet') { const a = el.querySelector('.sheet'), b = g.querySelector('.sheet'); if (a && b) b.scrollTop = a.scrollTop; }
  const done = () => g.remove();
  g.addEventListener('animationend', e => { if (e.target === g) done(); });
  setTimeout(done, 700);
}

// 다시 그리기 직전에 부른다. 돌려준 값을 motionAfter에 넘긴다.
// back: 뒤로 가기(폰 버튼·밀기·popstate)면 메뉴 순서와 상관없이 '뒤로' 방향
let riseFrom = '';
export function motionBefore({pageChanged, modalChanged, from, to, hadModal, hasModal, back}){
  if (typeof document === 'undefined' || !document.body) return '';
  if (calm()) { if (modalChanged) document.querySelector('.shell')?.classList.remove('mlg-sink', 'mlg-sunk', 'mlg-rise'); return ''; }
  let dir = '';
  if (back && uaDone) { uaDone = false; pageChanged = false; }
  if (pageChanged && from && !hadModal) { const m = document.querySelector('main'); dir = back ? 'back' : pageDir(from, to); if (m) ghost(m, `mlg-out-${dir}`, 'page', logOf(from) !== logOf(to)); }
  if (modalChanged && hadModal) { const b = document.querySelector('.modal-backdrop:not(.mlg-ghost)'); if (b) ghost(b, 'mlg-sheet-out', 'sheet'); }
  // 창이 새로 뜨면 뒤 화면이 살짝 작아지고(sink), 창에서 창으로는 그대로(sunk), 창이 모두 닫히면 원래대로(rise)
  if (modalChanged && hasModal) dir += hadModal ? ' sunk' : ' sink';
  else if (modalChanged && hadModal) { dir += ' rise'; const sh = document.querySelector('.shell'); riseFrom = sh ? getComputedStyle(sh).transform : ''; }
  return dir.trim();
}
// 새 화면 들어오기. at: 이미 지난 시간(ms) — 움직이는 도중에 다시 그려졌을 때 그 자리에서 이어 간다
let entering = null;
const drop = (el, cls) => { const f = () => { el.classList.remove(...cls); el.style.animationDelay = ''; }; el.addEventListener('animationend', e => { if (e.target === el) f(); }, {once: true}); setTimeout(f, 520); };
function enterPage(m, d, drag, at = 0){
  entering = {m, d, drag, g: document.querySelector('.mlg-ghost[data-g="page"]')};
  /* 6.8.2 대표님: 손가락으로 끌다 넘기면 새 화면은 떠나는 화면 바로 오른쪽 끝에서 출발(사이에 빈 띠가 없게) */
  if (drag < 0) { m.style.setProperty('--in-from', `calc(100% + ${drag}px)`); m.classList.add('mlg-from-drag'); }
  /* 6.19.1 대표님: 넘어갈 때 잔상 — 새 화면이 좌우 여백과 아래 끝까지 덮는다(안 덮으면 그 틈으로 떠나는 화면이 비침) */
  const r = m.getBoundingClientRect(); paintBg(m, 0, r.top); m.style.setProperty('--gut', `${-Math.ceil(r.left)}px`); m.style.setProperty('--fill', `${Math.max(0, Math.ceil((globalThis.innerHeight || 800) - r.top))}px`);
  if (at) m.style.animationDelay = `${-at}ms`;
  m.classList.add(`mlg-in-${d}`); drop(m, ['mlg-in-fwd', 'mlg-in-back', 'mlg-from-drag']);
}
/* 6.19.2 대표님: 메잇로그로 넘어갈 때 메인이 남음 — 넘어가는 중에 방 소식이 와서 다시 그리면 새 화면만 움직임을 잃고, 떠나는 화면이 그 위에 남았다 */
function resumePage(m){
  const e = entering; if (!e || e.m === m) return;
  if (!e.g?.isConnected) { entering = null; return; }
  enterPage(m, e.d, e.drag, Number(e.g.getAnimations?.()[0]?.currentTime) || 0);
}
// y: 지금 보고 있는 스크롤 위치(창이 떠 있으면 잠그기 전 자리)
export function motionAfter(dir, y = globalThis.scrollY || 0){
  const m = globalThis.document?.querySelector?.('main'); if (!m) return;
  if (!/fwd|back/.test(dir)) resumePage(m);
  if (!dir) return; const sh = document.querySelector('.shell') || m;
  for (const d of dir.split(' ')) {
    if (/^(sink|sunk|rise)$/.test(d)) continue;
    enterPage(m, d, d === 'fwd' ? dragX : 0); if (d === 'fwd' && dragX < 0) dragX = 0;
    (globalThis.requestAnimationFrame || setTimeout)(clipUnderHeader);
  }
  if (/sink|sunk|rise/.test(dir)) {
    sh.classList.remove('mlg-sink', 'mlg-sunk', 'mlg-rise');
    sh.style.setProperty('--mlg-sc', sinkScale(globalThis.innerWidth || 400).toFixed(4));
    // 뒤 화면은 보이는 화면 가운데를 기준으로(축소 전 위치로 계산)
    sh.style.transformOrigin = `50% ${Math.round(y + (globalThis.innerHeight || 800) / 2 - (sh.offsetTop || 0))}px`;
    if (/rise/.test(dir)) {
      // 끌어서 닫았으면 끌던 크기에서부터 원래대로
      sh.style.setProperty('--mlg-from', riseFrom && riseFrom !== 'none' ? riseFrom : 'scale(var(--mlg-sc))');
      sh.style.transform = ''; sh.style.transition = ''; sh.style.willChange = '';
      sh.classList.add('mlg-rise'); drop(sh, ['mlg-rise']);
    } else sh.classList.add(/sunk/.test(dir) ? 'mlg-sunk' : 'mlg-sink');
  }
}
