// 2026-12-18 대표님: 세트를 넣을 때마다 '들어갔다'·'해냈다'가 느껴지게 + 연달아 잘못 눌리지 않게 + 맨 위로.
export const SAVE_GAP = 2000; // 이 안에 다시 누른 '세트 완료'는 무시(손가락 두 번 눌림) · 5.21.5 1.2초→2초, 버튼에 잠긴 게 보이게
export const tooSoon = (last, now = Date.now()) => now - (last || 0) < SAVE_GAP;
export function setSavedFx(label){
 const d = globalThis.document; if(!d?.body?.append) return;
 /* 다시 그릴 때 스크롤을 되돌려 놓는 처리(다음 프레임)보다 뒤에 올린다 */setTimeout(() => d.querySelector('.sheet')?.scrollTo?.({top: 0, behavior: 'smooth'}), 60);
 d.querySelector('.set-fx')?.remove();
 /* 5.21.5 대표님(목업 2): 글상자 없이 — 원판이 사방으로 튀고 가운데 큰 숫자 + '세트 완료' */
 const n = /^(\d+)세트/.exec(label || ''), COL = ['#f0d466', '#8fe3d9', '#b8aaf2', '#f2a98a'];
 const plates = Array.from({length: 16}, (_, i) => `<span style="--a:${Math.round(i * 22.5 + (i % 3) * 7)}deg;--c:${COL[i % 4]};--s:${[18, 24, 30][i % 3]}px;--d:${(i % 4) * 20}ms"></span>`).join('');
 const fx = d.createElement('div'); fx.className = 'set-fx'; fx.setAttribute('role', 'status');
 fx.innerHTML = `<div class="set-fx-burst" aria-hidden="true">${plates}</div><div class="set-fx-c"><i aria-hidden="true">🏋️</i>${n ? `<b>${n[1]}</b><span>세트 완료</span>` : `<span></span>`}</div>`;
 if (!n) fx.querySelector('.set-fx-c span').textContent = label;
 d.body.append(fx); setTimeout(() => fx.remove(), 1000);
 /* 0.9초 뒤 표의 오늘 마지막 칸이 금빛으로 반짝 · 완료 버튼은 2초 잠김(보이게) */
 setTimeout(() => { const c = [...d.querySelectorAll('.sc2-c.t')].pop(); c?.classList.add('fx-pop'); const g = d.getElementById('rest-go'); if (g && n) { g.classList.add('rt-lock'); g.dataset.lock = `✅ ${n[1]}세트 저장됨`; setTimeout(() => g.classList.remove('rt-lock'), SAVE_GAP); } }, 40);
}
