// 6.8.0 대표님: 마일로 코치가 화면 한 칸을 차지하지 않고 오른쪽 아래에 떠 있다.
// 할 말이 있을 때만 말풍선이 열리고 몇 초 뒤 얼굴만 남는다. ✕는 오늘 하루 말풍선을 닫는다. 얼굴을 누르면 다시 열리고, 할 말이 없으면 아일로그로.
// 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {actualDB} from './domain.js';
import {miloNote} from './home-voice.js';

const OFF = 'mylogue.miloOff';
const offToday = () => { try { return localStorage.getItem(OFF) === $f.today(); } catch { return false; } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
let timer = 0;

export function todayMilo() {
  if ($s.selectedDate !== $f.today()) return null;
  try { return miloNote(actualDB($s.db), $f.today()); } catch { return null; }
}
export function miloFloatHTML() {
  if ($s.page !== 'home' || $s.selectedDate !== $f.today()) return '';
  const n = todayMilo();
  if (n && $s.miloOpen === undefined && !offToday()) { $s.miloOpen = true; clearTimeout(timer); timer = setTimeout(() => { if ($s.miloOpen) { $s.miloOpen = false; $f.render(); } }, 8000); }
  const open = !!(n && $s.miloOpen);
  const act = n?.action?.modal ? ` <button type="button" class="milo-go" data-modal="${esc(n.action.modal)}" data-milo-close>${esc(n.action.label || '보기')}</button>` : '';
  return `<div class="milo-float${open ? ' open' : ''}">${open ? `<div class="milo-bub" role="status"><p>${esc(n.title)}${act}</p><button type="button" class="milo-x" data-milo-x aria-label="오늘은 닫기">×</button></div>` : ''}<button type="button" class="milo-face-btn" ${n ? 'data-milo-face' : 'data-page="dialog"'} aria-label="${n ? (open ? '마일로 코치 말 접기' : '마일로 코치 말 보기') : '마일로 코치와 이야기하기'}">${n && !open ? '<i class="milo-dot" aria-hidden="true"></i>' : ''}</button></div>`;
}
export function miloClick(t) {
  if (t.dataset?.miloFace !== undefined) { clearTimeout(timer); $s.miloOpen = !$s.miloOpen; $f.render(); return true; }
  if (t.dataset?.miloX !== undefined) { clearTimeout(timer); $s.miloOpen = false; try { localStorage.setItem(OFF, $f.today()); } catch {} $f.render(); return true; }
  if (t.dataset?.miloClose !== undefined) { clearTimeout(timer); $s.miloOpen = false; } // 바로 아래 data-modal 처리로 이어짐
  return false;
}
