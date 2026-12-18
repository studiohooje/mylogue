// 2026-12-18 대표님: 세트를 넣을 때마다 '들어갔다'·'해냈다'가 느껴지게 + 연달아 잘못 눌리지 않게 + 맨 위로.
export const SAVE_GAP = 1200; // 이 안에 다시 누른 '세트 완료'는 무시(손가락 두 번 눌림)
export const tooSoon = (last, now = Date.now()) => now - (last || 0) < SAVE_GAP;
export function setSavedFx(label){
 const d = globalThis.document; if(!d?.body?.append) return;
 /* 다시 그릴 때 스크롤을 되돌려 놓는 처리(다음 프레임)보다 뒤에 올린다 */setTimeout(() => d.querySelector('.sheet')?.scrollTo?.({top: 0, behavior: 'smooth'}), 60);
 d.querySelector('.set-fx')?.remove();
 const fx = d.createElement('div'); fx.className = 'set-fx'; fx.setAttribute('role', 'status');
 fx.innerHTML = `<div class="set-fx-badge"><i aria-hidden="true">✓</i><b></b></div>`; fx.querySelector('b').textContent = label;
 d.body.append(fx); setTimeout(() => fx.remove(), 900);
 setTimeout(() => { const c = [...d.querySelectorAll('.rt-set')].pop(); c?.classList.add('fx-pop'); }, 30);
}
