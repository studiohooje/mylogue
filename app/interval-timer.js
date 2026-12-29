// 6.15.0 인터벌 타이머: 운동·쉬기를 번갈아 재고, 끝나면 유산소로 기록. 남은 시간은 시계로 셈(화면이 꺼졌다 켜져도 맞음). app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {createCues} from './guide.js';
import {prefsOf} from './prefs.js';
import {cleanWorkout} from './domain.js';

export const PRESETS = [['타바타 20·10', 20, 10, 8], ['40·20', 40, 20, 8], ['30·30', 30, 30, 10]];
const fmt = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const fresh = () => ({w: 40, r: 20, n: 8, ms: 0, at: 0, cue: ''});
const st = () => $s.iv ||= fresh();
const spent = s => s.ms + (s.at ? Date.now() - s.at : 0);
// 지난 시간(ms) → 지금 몇 번째, 운동/쉬기, 남은 초. 마지막 쉬기는 없다
export function ivAt({w, r, n}, ms){
  const total = (n * (w + r) - r) * 1000; if(ms >= total) return {done: true, i: n, left: 0, p: 1, total};
  const i = Math.floor(ms / ((w + r) * 1000)), x = ms - i * (w + r) * 1000, on = x < w * 1000;
  return {i, on, left: Math.ceil(((on ? w : w + r) * 1000 - x) / 1000), p: on ? x / (w * 1000) : 1, total};
}
const liveHTML = s => { const ms = spent(s), a = ivAt(s, ms), idle = !ms;
  return `<div class="iv-top${a.done ? ' done' : a.on || idle ? '' : ' rest'}"><b>${a.done ? '끝!' : a.on || idle ? '운동' : '쉬기'}</b><strong>${a.done ? fmt(Math.round(a.total / 1000)) : fmt(a.left)}</strong><span>${a.done ? `${s.n}번 다 했어요` : `${a.i + 1} / ${s.n}번째${a.on ? a.i + 1 < s.n ? ` · 다음은 쉬기 ${s.r}초` : ' · 마지막' : ` · 다음은 운동 ${s.w}초`}`}</span></div><div class="iv-bar">${Array.from({length: s.n}, (_, i) => `<i style="--p:${i < a.i ? 100 : i === a.i && !a.done ? Math.round(a.p * 100) : a.done ? 100 : 0}%"></i>`).join('')}</div>`; };
export function intervalHTML(){
  const s = st(), started = spent(s) > 0, a = ivAt(s, spent(s)), off = started ? ' disabled' : '', own = !PRESETS.some(([, w, r]) => s.w === w && s.r === r), step = (k, t, v) => `<div class="iv-row"><b>${t}</b><span><button type="button"${off} data-iv-step="${k}|-1" aria-label="${t} 줄이기">−</button><em>${v}</em><button type="button"${off} data-iv-step="${k}|1" aria-label="${t} 늘리기">+</button></span></div>`;
  return `<div class="iv"><div id="iv-live" role="timer" aria-live="off">${liveHTML(s)}</div><div class="ad-chips">${PRESETS.map(([t, w, r, n], i) => `<button type="button" class="${s.w === w && s.r === r ? 'on' : ''}"${off} data-iv-set="${i}">${t}</button>`).join('')}<button type="button" class="${own ? 'on' : ''}"${off} data-iv-own>직접</button></div><div>${step('w', '운동', `${s.w}초`)}${step('r', '쉬기', `${s.r}초`)}${step('n', '횟수', `${s.n}번`)}</div>
 <div class="iv-go">${!started ? '<button type="button" class="button" data-iv-go>시작</button>' : `${a.done ? '<button type="button" class="button secondary" data-iv-reset>다시</button>' : `<button type="button" class="button secondary" data-iv-go>${s.at ? '멈춤' : '계속'}</button>`}<button type="button" class="button" data-iv-save>${a.done ? '기록하기' : '끝내고 기록하기'}</button>`}</div>${started && !a.done && !s.at ? '<button type="button" class="text-button iv-x" data-iv-reset>처음부터</button>' : ''}</div>`;
}
let tick = null, cues = null;
const stop = s => { if(s.at){ s.ms = spent(s); s.at = 0; } clearInterval(tick); tick = null; cues?.keepAwake(false); };
function run(){
  const s = st(), el = document.getElementById('iv-live');
  if(!el){ stop(s); return; } // 창을 닫으면 멈춘다
  const a = ivAt(s, spent(s)); el.innerHTML = liveHTML(s);
  const key = a.done ? 'end' : `${a.i}${a.on}`;
  if(key !== s.cue){ s.cue = key; cues?.play(a.done ? {say: '끝! 수고했어요', beep: 1, go: 1} : {say: a.on ? '운동' : '쉬기', beep: 1, go: a.on}); }
  else if(!a.done && a.left <= 3 && s.sec !== `${key}${a.left}`){ s.sec = `${key}${a.left}`; cues?.play({beep: 1}); }
  if(a.done){ stop(s); s.ms = a.total; $f.render(); }
}
// 6.16.0 다른 앱에 갔다 오면 폰이 '화면 켜 두기'를 풀고 소리를 멈춘다 → 돌아오면 다시
globalThis.document?.addEventListener?.('visibilitychange', () => { if(document.visibilityState === 'visible' && $s.iv?.at){ cues?.keepAwake(prefsOf($s.db).keepAwake); cues?.unlock(); } });
export function intervalClick(t){
  const d = t.dataset || {}; if(!Object.keys(d).some(k => /^iv[A-Z]/.test(k))) return false;
  const s = st();
  if(d.ivSet !== undefined){ const [, w, r, n] = PRESETS[Number(d.ivSet)]; Object.assign(s, {w, r, n}); }
  else if(d.ivOwn !== undefined){ if(PRESETS.some(([, w, r]) => s.w === w && s.r === r)) Object.assign(s, {w: 45, r: 15}); }
  else if(d.ivStep){ const [k, v] = d.ivStep.split('|'), [lo, hi, by] = {w: [5, 600, 5], r: [5, 600, 5], n: [1, 40, 1]}[k]; s[k] = Math.max(lo, Math.min(hi, s[k] + Number(v) * by)); }
  else if(d.ivReset !== undefined){ stop(s); Object.assign(s, {ms: 0, cue: '', sec: ''}); }
  else if(d.ivGo !== undefined){ if(s.at) stop(s); else { cues = createCues(prefsOf($s.db).cue); cues.unlock(); cues.keepAwake(prefsOf($s.db).keepAwake); s.at = Date.now() - (s.ms ? 0 : 1); clearInterval(tick); tick = setInterval(run, 200); $f.render(); run(); return true; } }
  else if(d.ivSave !== undefined){ stop(s); const now = new Date().toISOString(), a = ivAt(s, s.ms), min = Math.max(1, Math.round(Math.min(s.ms, a.total) / 60000)), did = a.done ? s.n : a.i + (a.on ? 0 : 1);
    const w = cleanWorkout({date: $f.today(), title: '인터벌', finishedAt: now, loggedAt: now, exercises: [{exerciseId: 'exercise:인터벌 운동', name: '인터벌 운동', part: '유산소', kind: 'cardio', durationMin: min, note: `운동 ${s.w}초 · 쉬기 ${s.r}초 × ${did}번`, sets: []}]});
    $s.db = $f.save({...$s.db, workouts: [...($s.db.workouts || []), w]}); $s.iv = fresh(); $s.modal = null; $s.selectedDate = w.date; $f.render(); $f.toastUndo(`인터벌 ${min}분을 기록했어요.`, () => { $s.db = $f.save({...$s.db, workouts: $s.db.workouts.filter(x => x.id !== w.id)}); $f.render(); }); return true; }
  $f.render(); return true;
}
