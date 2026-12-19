// 5.22.0 대표님: 아이폰처럼 화면이 밀려 들어오고 나가게. 떠나는 화면을 잠깐 복사해(유령) 밀어내고, 새 화면은 반대쪽에서 들어온다.
// 화면 그리기는 그대로 바로 끝나므로(비동기 아님) 그린 뒤 DOM을 찾는 기존 코드에 영향이 없다.
const ORDER = {home: 0, body: 1, food: 1.1, workout: 1.2, calendar: 1.3, mate: 3, analysis: 4, settings: 5};
export const pageDir = (from, to) => ((ORDER[to] ?? 6) >= (ORDER[from] ?? 6) ? 'fwd' : 'back');
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

function ghost(el, cls){
  const r = el.getBoundingClientRect(), g = el.cloneNode(true);
  g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  g.classList.remove('mlg-in-fwd', 'mlg-in-back', 'mlg-modal-enter', 'mlg-page-enter');
  g.classList.add('mlg-ghost', cls); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  Object.assign(g.style, {position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0'});
  document.body.append(g);
  const done = () => g.remove();
  g.addEventListener('animationend', e => { if (e.target === g) done(); });
  setTimeout(done, 700);
}

// 다시 그리기 직전에 부른다. 돌려준 방향을 motionAfter에 넘긴다.
export function motionBefore({pageChanged, modalChanged, from, to, hadModal}){
  if (typeof document === 'undefined' || !document.body || calm()) return '';
  let dir = '';
  if (pageChanged && from && !hadModal) { const m = document.querySelector('main'); dir = pageDir(from, to); if (m) ghost(m, `mlg-out-${dir}`); }
  if (modalChanged && hadModal) { const b = document.querySelector('.modal-backdrop'); if (b) ghost(b, 'mlg-sheet-out'); }
  return dir;
}
export function motionAfter(dir){ if (dir) document.querySelector?.('main')?.classList.add(`mlg-in-${dir}`); }
