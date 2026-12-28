// 6.8.0 대표님: 마일로 코치가 화면 한 칸을 차지하지 않고 오른쪽 아래에 떠 있다.
// 6.13.0 대표님: 때에 맞춰 먼저 말하고(말마다 바로 할 버튼), 얼굴을 누르면 할 일 목록을 연다. 아일로그로는 '마일로에게 묻기'만.
// 같은 말은 하루 한 번, 말과 말 사이는 한 시간 이상(운동을 마친 칭찬만 바로). ✕는 오늘 하루 먼저 말하지 않는다.
// 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {actualDB} from './domain.js';
import {miloNote, miloMoments, miloMenu, mealNow} from './home-voice.js';
import {prefsOf} from './prefs.js';
import {tracksOn} from './rest-rules.js';
import {liveActive} from './live-session.js';
import {can} from './plan.js';
import {emptyQuickMeal, mealToRow} from './quick-entry.js';
import {usable, WHY} from './voice-input.js';

const OFF = 'mylogue.miloOff', SAID = 'mylogue.miloSaid', GAP = 60 * 6e4, SHOW = 12000;
const offToday = () => { try { return localStorage.getItem(OFF) === $f.today(); } catch { return false; } };
const said = () => { try { const x = JSON.parse(localStorage.getItem(SAID) || 'null'); if (x?.d === $f.today() && Array.isArray(x.ids)) return x; } catch {} return {d: $f.today(), ids: [], at: 0}; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
let timer = 0;

export function todayMilo() {
  if ($s.selectedDate !== $f.today()) return null;
  try { return miloNote(actualDB($s.db), $f.today()); } catch { return null; }
}
const opts = () => { const goal = Number($s.db.settings?.proteinGoal) || Number($s.db.settings?.calorieGoal) && Number($s.db.settings?.proteinPctGoal); return {tracks: tracksOn($s.db, $f.today(), prefsOf($s.db).tracks), live: liveActive($s.quickWorkout, $s.db), left: goal ? $f.remainToday().protein : null}; };
function moments() {
  try {
    const n = todayMilo(), list = miloMoments($s.db, $f.today(), new Date(), opts()).map(m => can('what-to-eat') ? m : {...m, acts: m.acts.map(x => x.k === 'eat' ? {k: 'meal', label: '식사 남기기'} : x)}); // 추천은 플러스
    return n ? [...list, {id: n.kind, title: n.title, acts: n.action?.modal ? [{k: n.action.modal === 'body' ? 'body' : 'meal', label: n.action.label || '보기'}] : []}] : list;
  } catch { return []; }
}
// 버튼이 하는 일은 앱에 원래 있던 길 그대로. 창은 간편·자세히를 고른 대로 열린다
const ATTR = {workout: 'data-modal="workout"', meal: 'data-modal="batch"', body: 'data-modal="body"', eat: 'data-pg-sec="food:wte"', ask: 'data-page="dialog"', rest: 'id="toggle-rest"', again: '', voice: ''};
const btn = a => { const why = a.k === 'voice' && !usable() ? WHY : a.k === 'eat' && !can('what-to-eat') ? '플러스' : ''; return `<button type="button" data-milo-do="${a.k}" ${ATTR[a.k]}${why ? ' class="off"' : ''}>${esc(a.label)}${why ? `<small>${why}</small>` : ''}</button>`; };
function say() {
  if ($s.miloOpen === 'menu') return null;
  const list = moments();
  if ($s.miloOpen) { const cur = list.find(m => m.id === $s.miloOpen); if (cur) return cur; $s.miloOpen = ''; } // 그새 기록했으면 말풍선도 닫힌다
  if (offToday()) return null;
  const s = said(), m = list.find(x => !s.ids.includes(x.id) && (x.id.startsWith('done-') || Date.now() - s.at >= GAP));
  if (!m) return null;
  $s.miloOpen = m.id; try { localStorage.setItem(SAID, JSON.stringify({d: s.d, ids: [...s.ids, m.id], at: Date.now()})); } catch {}
  clearTimeout(timer); timer = setTimeout(() => { if ($s.miloOpen === m.id) { $s.miloOpen = ''; $f.render(); } }, SHOW);
  return m;
}
export function miloFloatHTML() {
  if ($s.page !== 'home' || $s.selectedDate !== $f.today()) return '';
  const m = say(), menu = $s.miloOpen === 'menu';
  const bub = menu ? `<div class="milo-bub menu" role="group" aria-label="마일로 코치 할 일">${miloMenu($s.db, $f.today(), new Date(), opts()).map(btn).join('')}</div>`
    : m ? `<div class="milo-bub" role="status"><div class="milo-t"><p>${esc(m.title)}</p><button type="button" class="milo-x" data-milo-x aria-label="오늘은 닫기">×</button></div>${m.acts.length ? `<div class="milo-acts">${m.acts.map(btn).join('')}</div>` : ''}</div>` : '';
  return `<div class="milo-float${bub ? ' open' : ''}">${bub}<button type="button" class="milo-face-btn" data-milo-face aria-expanded="${menu}" aria-label="마일로 코치 할 일 ${menu ? '닫기' : '열기'}"></button></div>`;
}
// 어제 그 끼니를 지금 시각으로 한 번에 기록(되돌리기 있음). 담던 식사가 있으면 건드리지 않는다
function again() {
  const y = mealNow($s.db, $f.today()).again; if (!y) { $f.render(); return; }
  const held = $s.quickMeal, before = $s.db.meals, press = () => $f.quickClickRaw({dataset: {}, id: 'q-save-meal'});
  $s.quickMeal = {...emptyQuickMeal($f.today(), new Date().toTimeString().slice(0, 5)), rows: y.items.map(mealToRow)}; $s.modal = 'quick-meal';
  try { press(); if ($s.db.meals === before) press(); } // 양이 아주 크면 한 번 더 묻는데, 어제 이미 먹은 양이라 그대로 저장
  finally { $s.modal = null; $s.quickMeal = held; }
  const ids = new Set($s.db.meals.filter(m => !before.includes(m)).map(m => m.id)); $f.render();
  if (ids.size) $f.toastUndo(`${ids.size}가지를 그대로 기록했어요.`, () => { $s.db = $f.save({...$s.db, meals: $s.db.meals.filter(m => !ids.has(m.id))}); $f.render(); });
}
export function miloClick(t) {
  const d = t.dataset || {};
  if (d.miloFace !== undefined) { clearTimeout(timer); $s.miloOpen = $s.miloOpen === 'menu' ? '' : 'menu'; $f.render(); return true; }
  if (d.miloX !== undefined) { clearTimeout(timer); $s.miloOpen = ''; try { localStorage.setItem(OFF, $f.today()); } catch {} $f.render(); return true; }
  if (!d.miloDo) return false;
  if (d.miloDo === 'voice' && !usable()) { $f.toast(WHY); return true; }
  clearTimeout(timer); $s.miloOpen = '';
  if (d.miloDo === 'again') { again(); return true; }
  if (d.miloDo === 'voice') { if (!$s.quickMeal?.rows?.length) $s.quickMeal = emptyQuickMeal($f.today(), new Date().toTimeString().slice(0, 5)); $s.modal = 'quick-meal'; $f.quickClickRaw({dataset: {voice: 'meal'}, id: ''}); return true; }
  if (d.miloDo === 'ask') $s.dialTry = true;
  return false; // 나머지는 버튼에 달린 data-modal·data-page·data-pg-sec·id가 이어서 처리
}
// 다른 앱에 다녀오면 그새 할 말이 생겼는지 다시 본다(말풍선은 화면을 그릴 때 정해진다)
try { globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $s.page === 'home' && !$s.modal && $s.miloOpen !== 'menu') $f.render?.(); }); } catch {}
