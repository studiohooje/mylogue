// 7.0.0 밝은 테마: 화면 코드가 직접 넣은 색(style="…", svg fill·stroke)은 CSS로 덮을 수 없어서,
// 밝은 테마일 때만 같은 규칙(light-color.js)으로 바꾸고 원래 값은 data-lt-* 에 적어 두었다가 어두운 테마로 돌아오면 되돌린다.
// 이 파일은 app.js를 import하지 않는다.
import {convDecl} from './light-color.js';

const SEL = '[style],[fill],[stroke],[stop-color]';
const ATTRS = ['fill', 'stroke', 'stop-color'];
let obs = null;
const wrote = new WeakMap();   // 우리가 바꿔 쓴 값(그 변화는 다시 처리하지 않음)
const mark = (e, at, v) => { const w = wrote.get(e) || {}; w[at] = v; wrote.set(e, w); };

const DECL = /(^|;)(\s*)([\w-]+)(\s*):([^;]+)/g;
const convs = new WeakMap();   // 요소별 {속성: [원래 값, 바꾼 값]} — 화면 코드가 style 일부만 고쳤을 때 원래 색을 되살리는 데 씀
let refs = [];                 // 바꾼 요소(WeakRef) — 화면에서 잠시 떼어 둔 요소도 되돌리기 위해
let S = null;                  // 색 표기 맞춤용 빈 요소(브라우저가 hsl을 rgb로 바꿔 적기 때문)
const norm = (p, v) => { S ||= document.createElement('i'); S.style.cssText = ''; S.style.setProperty(p, v.trim()); return S.style.getPropertyValue(p); };

function fixStyle(e, st) {
  const m = {};
  const out = st.replace(DECL, (x, a, s1, p, s2, v) => { const n = !p.startsWith('--pg') && convDecl(p, v); /* --pg*: motion.js가 이미 밝은 바탕에서 읽은 값 */ if (!n) return x; m[p] = [v, n]; return `${a}${s1}${p}${s2}:${n}`; });
  if (out !== st) { e.setAttribute('data-lt-style', st); convs.set(e, m); mark(e, 'style', out); e.setAttribute('style', out); refs.push(new WeakRef(e)); }
}
function fixEl(e) {
  if (e.closest('mask')) return;   // 마스크 안의 흰색은 '보이는 부분' 표시라 색을 바꾸면 안 됨
  if (e.hasAttribute('style') && !e.hasAttribute('data-lt-style')) fixStyle(e, e.getAttribute('style'));
  for (const at of ATTRS) {
    const v = e.getAttribute(at);
    if (v == null || e.hasAttribute(`data-lt-${at}`)) continue;
    const n = convDecl(at, v);
    if (n) { e.setAttribute(`data-lt-${at}`, v); mark(e, at, n); e.setAttribute(at, n); refs.push(new WeakRef(e)); }
  }
}
// 화면 코드가 style을 바꿨을 때: 우리가 바꿔 둔 색이 그대로 남은 칸은 원래 색으로 되돌린 값을 새 원본으로 삼는다.
function restyle(e) {
  const cur = e.getAttribute('style'), m = convs.get(e);
  if (cur == null) { e.removeAttribute('data-lt-style'); return; }
  const orig = m ? cur.replace(DECL, (x, a, s1, p, s2, v) => m[p] && norm(p, v) === norm(p, m[p][1]) ? `${a}${s1}${p}${s2}:${m[p][0]}` : x) : cur;
  e.removeAttribute('data-lt-style'); convs.delete(e);
  if (!e.closest('mask')) fixStyle(e, orig);
}
function fixTree(root) {
  if (root.nodeType !== 1 || root.matches('.mlg-ghost')) return;   // 떠나는 화면 복사본은 이미 바뀐 색이라 또 바꾸면 검게 뒤집힘
  if (root.matches(SEL)) fixEl(root);
  for (const e of root.querySelectorAll(SEL)) fixEl(e);
}
function restore() {
  const els = new Set(document.querySelectorAll('[data-lt-style],[data-lt-fill],[data-lt-stroke],[data-lt-stop-color]'));
  for (const r of refs) { const e = r.deref(); if (e) els.add(e); }
  refs = [];
  for (const e of els) {
    for (const at of ['style', ...ATTRS]) { const k = `data-lt-${at}`; if (e.hasAttribute(k)) { e.setAttribute(at, e.getAttribute(k)); e.removeAttribute(k); } }
    convs.delete(e);
  }
}

// on: 밝은 테마 여부. 여러 번 불러도 됨.
export function lightInline(on, doc = globalThis.document) {
  if (!doc?.body) return;
  if (!on) { obs?.disconnect(); obs = null; restore(); return; }
  fixTree(doc.body);
  if (obs) return;
  obs = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'attributes') { const e = m.target, at = m.attributeName; if (e.closest('.mlg-ghost')) continue; if (wrote.get(e)?.[at] === e.getAttribute(at)) continue; if (at === 'style') restyle(e); else { e.removeAttribute(`data-lt-${at}`); fixEl(e); } }
      else for (const n of m.addedNodes) fixTree(n);
    }
    if (refs.length > 4000) refs = refs.filter(r => r.deref());  // 사라진 요소는 정리
  });
  obs.observe(doc.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['style', ...ATTRS]});
}
