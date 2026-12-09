// 5.13.66 대표님: "폰이면 터치, 웹이면 마우스오버하면 설명이 다 나왔으면" — 앱 전체 공통 말풍선.
// · 설명은 요소의 data-tip(또는 title)에 둔다. ⓘ(.i-tip)는 예전처럼 눌러서 연다(app.js).
// · PC(마우스): 올리면 뜨고, 벗어나면 닫힌다.
// · 폰(손가락): 원래 누를 데가 아닌 곳은 누르면 뜨고, 누르면 열리는 곳(단추·링크)은 꾹 누르면 뜬다(그냥 누르면 원래대로).
// 이 파일은 app.js를 import하지 않는다.
const doc = globalThis.document;
const SEL = '[data-tip],[title]';
const SKIP = 'input,select,textarea,iframe,.i-tip,.gc,.gc *,.tip-pop';
const HOLD = 450;

export function tipPop(tip){
  doc.querySelector('.tip-pop')?.remove();
  if(!tip) return;
  const text = tip.dataset?.tip || tip.getAttribute('title') || '';
  if(!text) return;
  tip.dataset.tip = text; tip.removeAttribute('title'); // 브라우저 기본 말풍선과 겹치지 않게
  const el = doc.createElement('div'); el.className = 'tip-pop'; el.setAttribute('role', 'tooltip'); el.textContent = text; doc.body.append(el);
  const tap = tip.hasAttribute?.('data-tip-tap'), r = tip.getBoundingClientRect();
  // 5.18.9 줄 목록(근육 회복 %)은 글자만큼만, 칸 바로 아래에 — 다른 줄을 가리지 않게
  let w = Math.min(300, innerWidth - 24); if(tap){ el.style.width = 'max-content'; w = Math.min(w, el.offsetWidth + 2); } el.style.width = w + 'px';
  const x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  let y = (tap && tip.closest('.muscle-row') || tip).getBoundingClientRect().bottom + 8; if(y + el.offsetHeight > innerHeight - 12) y = Math.max(12, r.top - 8 - el.offsetHeight);
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.dataset.y = scrollY;
}

// SVG 안 그림은 <title> 자식(근육 그림 등)도 설명으로 쓴다
const svgTitle = node => { for(let n = node; n && n.namespaceURI === 'http://www.w3.org/2000/svg' && n.tagName !== 'svg'; n = n.parentNode){ const t = [...n.children].find(c => c.tagName === 'title'); if(t?.textContent.trim()) return [n, t.textContent.trim()]; } return null; };
export const tipTarget = node => {
  const t = node?.closest?.(SEL);
  if(t && !t.matches(SKIP) && (t.dataset.tip || t.getAttribute('title'))) return t;
  const st = node?.closest && !node.closest(SKIP) ? svgTitle(node) : null;
  if(st){ st[0].dataset.tip = st[1]; return st[0]; }
  return null;
};
// 누르면 원래 무언가 일어나는 곳인지(그러면 꾹 눌러야 설명)
export const pressable = t => !t.hasAttribute?.('data-tip-tap') && !!t.closest('button,a,summary,label,[role=button],[tabindex]') || globalThis.getComputedStyle?.(t).cursor === 'pointer';

export function installTips(){
  if(!doc?.addEventListener) return;
  let hover = null, hold = 0, held = null, start = null;
  const close = () => { clearTimeout(hold); hover = null; tipPop(null); };
  doc.addEventListener('pointerover', e => {
    if(e.pointerType !== 'mouse') return;
    const t = tipTarget(e.target); if(t === hover) return;
    hover = t; if(t) tipPop(t); else if(!doc.querySelector('.tip-on')) tipPop(null);
  });
  doc.addEventListener('pointerdown', e => {
    if(e.pointerType === 'mouse') return;
    const t = tipTarget(e.target); held = null; clearTimeout(hold); if(!t) return;
    start = [e.clientX, e.clientY];
    if(pressable(t)) hold = setTimeout(() => { held = t; tipPop(t); globalThis.navigator?.vibrate?.(10); }, HOLD);
  });
  doc.addEventListener('pointermove', e => { if(start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) clearTimeout(hold); });
  doc.addEventListener('pointerup', () => { clearTimeout(hold); start = null; });
  doc.addEventListener('pointercancel', () => { clearTimeout(hold); start = null; });
  doc.addEventListener('contextmenu', e => { if(held) e.preventDefault(); }, true);
  // 꾹 누른 뒤 손을 떼면 생기는 클릭은 버린다 / 누를 데가 아닌 설명 칸은 눌러서 열고 닫는다
  // app.js의 '바깥 누르면 닫기'보다 뒤에 걸어야 방금 연 말풍선이 바로 닫히지 않는다
  setTimeout(() => doc.addEventListener('click', e => {
    if(held){ const h = held; held = null; if(h.contains(e.target)){ e.preventDefault(); e.stopImmediatePropagation(); tipPop(h); return; } }
    if(e.pointerType === 'mouse' || e.target.closest?.('.i-tip,.tip-pop')) return;
    const t = tipTarget(e.target);
    if(!t) return;
    const open = doc.querySelector('.tip-pop') && t.classList.contains('tip-on'); doc.querySelectorAll('.tip-on').forEach(x => x.classList.remove('tip-on'));
    if(t.hasAttribute('data-tip-tap')){ e.preventDefault(); e.stopImmediatePropagation(); } // 5.18.9 단추 안이어도 눌러서 설명만(근육 회복 %)
    if(pressable(t) || open) tipPop(null); else { t.classList.add('tip-on'); tipPop(t); }
  }, true), 0);
  globalThis.addEventListener?.('scroll', () => { if(hover || held) close(); }, {passive: true});
}
