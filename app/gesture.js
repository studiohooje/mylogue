// 5.22.1 대표님: 손가락을 따라오는 전환 — 창(시트)을 아래로 끌어 닫는다. 끄는 만큼 뒤 화면이 원래 크기로, 어둡기도 옅어진다.
// 닫기는 기존 #close 버튼 길을 그대로 타므로 '작성 중 닫기' 확인·기록 정리가 똑같이 돈다.
// 화면 끝 밀어 뒤로 가기는 만들지 않는다(덱스·비티·로드 조사 일치): 안드로이드는 시스템 뒤로(→popstate),
// 아이폰 홈 화면 앱·사파리도 시스템 밀기가 있어 직접 만들면 부딪치고, 끄는 동안 뒤에 이전 화면이 없다.
// 덱스·비티 검사 반영: 두 손가락·끄는 중 다시 그리기·창 안의 작은 창·머리줄 판정·멈췄다 놓기·가로 스크롤·키보드·폴드 접기.
// 이 파일은 app.js를 import하지 않는다.
import {sinkScale} from './motion.js';
export {sinkScale};
const EASE = 'cubic-bezier(.32,.72,0,1)';
// 놓았을 때 닫을지(vaul 25%·400px/s, react-modal-sheet 60%·500px/s → 30%·최대 220px 또는 500px/s). 놓는 순간 뚜렷하게 위로 튕기면 취소.
export const closeCommit = (dy, h, v) => v >= -0.2 && (dy > Math.min(h * 0.3, 220) || (dy > 16 && v > 0.5));
// 손가락 아래부터 창까지 스크롤 중인 상자가 있으면(맨 위가 아니면) 끌지 않고 스크롤
export const scrolledAbove = (el, stop) => { for (let n = el; n && n !== stop.parentElement; n = n.parentElement) if (n.scrollTop > 1) return true; return false; };
const sideScroll = (el, stop) => { for (let n = el; n && n !== stop; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
// 창 안에 작은 창(방식·머신 고르기, 저장 확인, 체중계 결과)이 떠 있으면 바깥 창은 끌지 않는다
const SUB = '.q-pill-dim,.q-pill-sheet,.live-ask-dim,.live-ask,.sc-dim,.sc-sheet';

const timers = new WeakMap();
const snap = (el, prop = 'transform') => {
  clearTimeout(timers.get(el));
  el.style.transition = `${prop === 'transform' ? 'transform' : 'background-color'} 300ms ${EASE}`;
  if (prop === 'transform') el.style.transform = ''; else el.style.backgroundColor = '';
  timers.set(el, setTimeout(() => { el.style.transition = ''; el.style.willChange = ''; }, 340));
};
const hold = el => { if (!el) return; clearTimeout(timers.get(el)); el.style.transition = 'none'; };

let g = null, raf = 0, lastW = globalThis.innerWidth || 0;
function paint(){
  raf = 0; if (!g?.on) return;
  const y = Math.max(0, g.dy), p = Math.min(1, y / g.h);
  g.el.style.transform = `translate3d(0,${y}px,0)`;
  if (g.sh) g.sh.style.transform = `scale(${(g.sc + (1 - g.sc) * p).toFixed(4)})`;
  if (g.bd) g.bd.style.backgroundColor = `rgba(3,7,19,${(0.71 * (1 - p)).toFixed(3)})`;
}
function start(e){
  if (g?.on) { cancel(); return; } // 두 번째 손가락: 하던 끌기는 제자리로
  g = null; if (e.touches.length !== 1) return;
  const sheet = e.currentTarget, t = e.touches[0], doc = sheet.ownerDocument, tgt = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
  // 5.22.2 메이트 창(.mate-sheet)도: 닫기는 그 창 머리줄의 ✕ 버튼
  const mate = sheet.classList.contains('mate-sheet'), closer = mate ? sheet.querySelector('.mate-sh .mate-ib') : doc.getElementById('close');
  if (!tgt || sheet.closest('.mlg-ghost') || !closer || sheet.querySelector(SUB)) return;
  if (tgt.closest('input,textarea,select,[contenteditable],[data-no-drag],#gym-map,.gym-map')) return;
  const head = !!tgt.closest('.sheet-head,.live-head,.mate-sh');
  // 머리줄이 아니면 맨 위까지 올라가 있을 때만(아니면 스크롤). 운동 중 화면은 머리줄에서만.
  if (!head && (sheet.closest('.live-sheet') || scrolledAbove(tgt, sheet))) return;
  const reduce = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  g = {el: sheet, doc, closer, bd: mate ? null : sheet.closest('.modal-backdrop'), sh: reduce || mate ? null : doc.querySelector('.shell.mlg-sink,.shell.mlg-sunk'), sc: sinkScale(globalThis.innerWidth || 400),
    id: t.identifier, x0: t.clientX, y0: t.clientY, dy: 0, h: sheet.getBoundingClientRect().height, side: sideScroll(tgt, sheet), on: false, lt: e.timeStamp, lp: t.clientY, v: 0};
}
function move(e){
  if (!g) return; const t = [...e.touches].find(x => x.identifier === g.id); if (!t) return;
  const dx = t.clientX - g.x0, dy = t.clientY - g.y0, ok = dy > 0 && dy >= Math.abs(dx) * 1.3;
  if (!g.on) {
    // 방향이 맞는 동안은 처음부터 스크롤을 막아야 브라우저가 터치를 가져가지 않는다(가로로 넘기는 줄 위에서는 기다림)
    if (Math.hypot(dx, dy) < 8) { if (ok && !g.side && e.cancelable) e.preventDefault(); return; }
    if (!ok || !e.cancelable) { g = null; return; }
    // 올라오는 중에 바로 잡아도 손가락을 따라오게: 진행 중인 효과는 끝 상태로
    for (const el of [g.el, g.sh, g.bd]) el?.getAnimations?.().forEach(a => a.finish());
    g.on = true; hold(g.el); g.el.style.willChange = 'transform'; hold(g.sh); if (g.sh) g.sh.style.willChange = 'transform'; hold(g.bd); g.bd?.classList.add('mlg-dragging');
    g.doc.activeElement?.blur?.(); // 키보드가 떠 있으면 같이 내림
  }
  e.preventDefault();
  const dt = e.timeStamp - g.lt; if (dt > 0) { g.v = 0.7 * ((t.clientY - g.lp) / dt) + 0.3 * g.v; g.lp = t.clientY; g.lt = e.timeStamp; }
  g.dy = dy; if (!raf) raf = (globalThis.requestAnimationFrame || (f => setTimeout(f, 8)))(paint);
}
function settle(s, closed){
  if (s.bd) { s.bd.classList.remove('mlg-dragging'); if (s.doc.contains(s.bd)) snap(s.bd, 'bg'); }
  if (s.sh && s.doc.contains(s.sh) && !closed) snap(s.sh);
  if (s.doc.contains(s.el)) snap(s.el);
}
function end(e){
  const s = g; g = null; if (!s?.on) return;
  if (raf) { (globalThis.cancelAnimationFrame || clearTimeout)(raf); raf = 0; }
  const t = [...(e.changedTouches || [])].find(x => x.identifier === s.id), d = t ? t.clientY - s.y0 : s.dy;
  const v = e.timeStamp - s.lt > 80 ? 0 : s.v; // 멈췄다 놓으면 튕긴 게 아님
  const go = e.type === 'touchend' && s.doc.contains(s.el) && closeCommit(d, s.h, v);
  if (!go) { settle(s, false); return; }
  s.closer?.click();
  // 닫히지 않았으면(확인 창에서 '아니요' 등) 제자리로
  setTimeout(() => settle(s, !s.doc.contains(s.el)), 60);
}
const cancel = () => end({type: 'touchcancel', timeStamp: 0});
// 그릴 때마다 부른다: 지금 떠 있는 창에만 터치를 건다(문서 전체에 걸면 일반 스크롤이 무거워짐)
export function bindSheetDrag(doc = globalThis.document){
  if (g?.on && !doc?.contains?.(g.el)) cancel(); // 끄는 도중 화면이 다시 그려졌으면 정리
  for (const sheet of doc?.querySelectorAll?.('.modal-backdrop:not(.mlg-ghost) .sheet, .mate-ov .mate-sheet') || []) {
    if (sheet.__mlgDrag) continue; sheet.__mlgDrag = true;
    sheet.addEventListener('touchstart', start, {passive: true});
    sheet.addEventListener('touchmove', move, {passive: false});
    sheet.addEventListener('touchend', end, {passive: true});
    sheet.addEventListener('touchcancel', end, {passive: true});
  }
}
// 폴드를 접거나 펼쳐 폭이 바뀌면 하던 끌기는 취소(주소창·키보드로 높이만 바뀌는 건 무시)
globalThis.addEventListener?.('resize', () => { const w = globalThis.innerWidth || 0; if (w === lastW) return; lastW = w; if (g?.on) cancel(); else g = null; });
