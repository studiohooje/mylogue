// 5.13.56 대표님: 달력·날짜·리캡을 옆으로 밀 때 '땡겨지고 밀리는' 느낌이 없었다(손을 떼야 화면만 바뀜).
// → 손가락을 따라 움직이고, 넘기면 밀려 나가며 새 화면이 반대쪽에서 들어오고, 덜 밀면 제자리로 튕겨 돌아온다.
// 이 파일은 app.js를 import하지 않는다.
const reduce = () => { try{ return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }catch{ return false; } };
const EASE = 'cubic-bezier(.22,.8,.3,1)';
const set = (el, x, op, ms = 0) => { if(!el) return; el.style.transition = ms ? `transform ${ms}ms ${EASE}, opacity ${ms}ms ${EASE}` : 'none'; el.style.transform = x ? `translate3d(${x}px,0,0)` : ''; el.style.opacity = op == null || op >= 1 ? '' : String(op); };
const clear = el => { if(el){ el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; } };

// 손을 뗐을 때 넘길지: 폭의 22% 넘게 밀었거나, 빠르게 튕겼으면(40px 넘게·0.45px/ms 넘게)
export const swipeCommit = (dx, w, ms) => Math.abs(dx) > w * 0.22 || (Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, ms) > 0.45);
// 끝(더 갈 곳 없음)에서는 고무줄처럼 덜 따라옴
export const rubber = (dx, can) => can ? dx : dx / 3;

/* root: 이벤트를 걸 곳, sel: 손가락을 대는 곳(closest), move: 그 안에서 실제로 움직일 요소(없으면 sel 그 자체),
   go(dir, el): 넘기기(dir 1=다음·왼쪽으로 밂, -1=이전). 넘길 수 없으면 false. after: 다시 그린 뒤 새로 들어올 요소 찾기 */
export function swipeDeck(root, {sel, move = el => el, go, can = () => true, after = () => document.querySelector(sel), ok = () => true, edge = 0, handoff = false}){
  if(!root?.addEventListener) return;
  let st = null;
  root.addEventListener('touchstart', e => {
    st = null; if(e.touches.length !== 1 || !ok(e.target)) return;
    const host = e.target.closest?.(sel); if(!host) return;
    const t = e.touches[0]; if(edge && (t.clientX < edge || t.clientX > (globalThis.innerWidth || 9999) - edge)) return; st = {host, el: move(host), x: t.clientX, y: t.clientY, dx: 0, at: Date.now(), dir: 0, w: host.getBoundingClientRect().width || 360};
  }, {passive: true});
  root.addEventListener('touchmove', e => {
    if(!st) return; const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if(!st.dir){ if(Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if(Math.abs(dx) < Math.abs(dy) * 1.2){ st = null; return; } st.dir = 1; }
    st.dx = dx; const d = rubber(dx, can(dx < 0 ? 1 : -1));
    set(st.el, d, handoff ? 1 : 1 - Math.min(0.35, Math.abs(d) / st.w * 0.5)); /* 6.19.1 화면째 넘길 때는 흐리게 하지 않는다(놓는 순간 밝기가 튐) */
  }, {passive: true});
  const end = () => {
    const s = st; st = null; if(!s || !s.dir) return;
    const dir = s.dx < 0 ? 1 : -1;
    if(!swipeCommit(s.dx, s.w, Date.now() - s.at) || !can(dir)){ set(s.el, 0, 1, 260); setTimeout(() => clear(s.el), 280); return; }
    if(reduce()){ clear(s.el); go(dir, s.el); return; }
    /* 6.8.1 대표님: 메뉴 밀기에서 잔상 — 여기서 한 번 빼고, 다시 그릴 때 화면 전환(motion.js)이 떠나는 화면을 복사해 또 밀어내서 두 번 움직였다.
       handoff면 손가락이 놓인 자리 그대로 바로 넘긴다: 복사본이 그 자리에서 이어 나가고 새 화면 하나만 들어온다 */
    if(handoff){ s.el.style.transition = 'none'; if(go(dir, s.el) === false){ set(s.el, 0, 1, 220); setTimeout(() => clear(s.el), 240); return; } requestAnimationFrame(() => requestAnimationFrame(() => clear(s.el))); return; }
    set(s.el, -dir * s.w * 0.6, 0, 140);
    setTimeout(() => {
      if(go(dir, s.el) === false){ set(s.el, 0, 1, 220); return; }
      // 다시 그리기가 한 박자 늦을 수 있어 새 화면이 나타날 때까지(최대 10프레임) 기다렸다가 들어오는 움직임을 건다
      let tries = 0;
      const enter = () => {
        const n = after();
        if((!n || n === s.host) && tries++ < 10){ requestAnimationFrame(enter); return; } // 같은 요소를 다시 쓰는 화면이면 10프레임 뒤 그대로 씀
        if(!n){ return; }
        const el = n === s.host ? s.el : move(n);
        set(el, dir * Math.min(80, s.w * 0.25), 0.2);
        requestAnimationFrame(() => requestAnimationFrame(() => { set(el, 0, 1, 260); setTimeout(() => clear(el), 280); }));
      };
      enter();
    }, 130);
  };
  root.addEventListener('touchend', end, {passive: true});
  root.addEventListener('touchcancel', () => { if(st){ set(st.el, 0, 1, 200); st = null; } }, {passive: true});
}
