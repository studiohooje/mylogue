// 2026-12-28 대표님(목업 확정): 말로 기록하기. 식사·운동 창의 마이크 → 듣는 창 → 지금 있는 확인 화면. 간편·자세히가 같이 쓴다.
// - 소리는 브라우저(폰)의 받아쓰기가 글로 바꾸고, 앱은 글만 받는다. 글을 음식·종목으로 나누는 건 기존 AI 글 입력(converse)이 한다.
// - 받아쓰기를 못 쓰는 폰·브라우저에서는 같은 창에 적는 칸을 연다(키보드의 마이크로 말해도 됨).
// 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {aiRequest, aiUsable} from './ai-client.js';
import {replyToMsg} from './ai-chat.js';
import {aiContextText} from './ai-paste.js';
import {chatContext} from './ai-coach-ui.js';
import {cloudState} from './cloud-sync.js';
import {isDemo} from './plan.js';
import {isLive, quickTime} from './quick-entry.js';
import {isFuture} from './domain.js';
import {fullDB} from './app-chat.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = v => Number(v || 0).toLocaleString('ko-KR', {maximumFractionDigits: 1});
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
export const usable = () => aiUsable() && (!!cloudState.user || isDemo());
export const WHY = '로그인하면 쓸 수 있어요';
// 마이크 단추(kind: meal·workout). 로그인 전에는 회색, 누르면 이유
export const micHTML = (kind, {text = '', cls = 'vo-mic'} = {}) => `<button type="button" class="${cls}${usable() ? '' : ' off'}" data-voice="${kind}" aria-label="말로 기록"${usable() ? '' : ' aria-disabled="true"'}>${MIC}${text}</button>`;
export const withMic = (input, kind) => `<div class="vo-s">${input}${micHTML(kind)}</div>`;

// ── 듣기
let rec = null;
const engine = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
function hush(){ const r = rec; rec = null; if(r){ r.onresult = r.onend = r.onerror = null; try{ r.abort(); }catch{} } }
function listen(v){
  hush(); const E = engine(); if(!E){ v.state = 'type'; return; }
  const r = new E(), base = v.text ? `${v.text} ` : ''; r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1;
  r.onresult = e => { if($s.voice !== v || !alive(v)){ hush(); return; } v.text = (base + [...e.results].map(x => x[0]?.transcript || '').join(' ')).replace(/\s+/g, ' ').trim().slice(0, 300); const p = document.getElementById('vo-say'); if(p) p.textContent = v.text; const b = document.getElementById('vo-done'); if(b) b.disabled = !v.text; };
  r.onerror = e => { if($s.voice !== v) return; if(e.error !== 'no-speech' && e.error !== 'aborted'){ hush(); v.state = 'type'; v.note = e.error === 'not-allowed' ? '마이크가 꺼져 있어요. 글로 적거나 키보드의 마이크로 말해 주세요.' : ''; $f.render(); } };
  r.onend = () => { if(rec !== r) return; rec = null; if($s.voice === v && v.state === 'listen'){ v.state = 'pause'; $f.render(); } };
  rec = r; v.state = 'listen'; try{ r.start(); }catch{ hush(); v.state = 'type'; }
}
const alive = v => $s.modal === v.modal && (v.kind === 'meal' ? $s.quickMeal : $s.quickWorkout) === v.s;
export function voiceClose(){ hush(); $s.voice = null; }

// ── 창
const setText = e => e.kind === 'cardio' ? [e.durationMin ? `${fmt(e.durationMin)}분` : '', e.distanceKm ? `${fmt(e.distanceKm)}km` : ''].filter(Boolean).join(' · ') : (l => l.every(x => x === l[0]) ? `${l[0]} · ${l.length}세트` : l.join(' / '))(e.sets.map(x => `${x.type === '웜업' ? '웜업 ' : ''}${fmt(x.weight)}${x.unit === 'level' ? '단계' : x.unit} × ${x.reps}회`));
export function voiceHTML(){
  const v = $s.voice; if(!v) return null; if(!alive(v)){ voiceClose(); return null; }
  const go = (label, on = true) => `<button type="button" class="ez-go" id="vo-done" data-voice-go${on ? '' : ' disabled'}>${label}</button>`;
  const body = v.state === 'read' ? `<p class="vo-say">${esc(v.text)}</p><p class="ez-wait" role="status">${v.kind === 'meal' ? '음식을' : '운동을'} 정리하는 중…</p>`
    : v.state === 'check' ? `<div class="ez-list">${v.ex.map(e => `<div class="ez-row"><b>${esc(e.name)}</b><span class="ez-v"><small>${setText(e)}</small></span></div>`).join('')}</div><button type="button" class="ez-go" data-voice-save>기록하기</button><button type="button" class="ez-t ez-mid" data-voice-again>다시 말하기</button>`
    : v.state === 'type' ? `${v.note ? `<p class="hint">${esc(v.note)}</p>` : ''}<textarea id="vo-text" rows="3" maxlength="300" aria-label="먹은 것이나 운동한 것" placeholder="${v.kind === 'meal' ? '점심에 제육덮밥 먹고 콜라 한 캔' : '레그프레스 100키로 12개씩 3세트'}">${esc(v.text)}</textarea>${go('넣기')}`
    : `<p class="vo-say" id="vo-say" aria-live="polite">${esc(v.text)}</p><div class="vo-wave${v.state === 'listen' ? ' on' : ''}" aria-hidden="true">${[18, 34, 56, 40, 68, 48, 30, 60, 44, 24, 38, 16].map((h, i) => `<i style="height:${h}px;animation-delay:${i * -90}ms"></i>`).join('')}</div>${go('다 말했어요', !!v.text)}${v.state === 'pause' ? `<button type="button" class="ez-t ez-mid" data-voice-more>${v.text ? '이어서 말하기' : '다시 듣기'}</button>${v.text ? '<button type="button" class="ez-t ez-mid" data-voice-again>다시 말하기</button>' : ''}` : ''}`;
  return `<div class="modal-backdrop quick-palette ez-sheet vo-sheet" id="backdrop"><div class="sheet" role="dialog" aria-modal="true" aria-label="말로 기록"><div class="sheet-head"><h2>말로 기록</h2><button class="close" id="close" aria-label="닫기">×</button></div><div class="ez">${body}</div></div></div>`;
}

// ── 넣기
// 말 속에 때가 있을 때만 시각을 바꾼다(없으면 창에서 고른 때 그대로)
const SAID_DAY = /어제|그제|그저께|엊그제|내일/, SAID_TIME = /아침|점심|저녁|야식|새벽|오전|오후|\d+\s*시|[한두세네]\s*시|시간\s*전|분\s*전|아까/;
export function saidWhen(s, item, say, today){
  if(!item?.date || !(SAID_DAY.test(say) || SAID_TIME.test(say))) return null;
  const d = new Date(item.loggedAt), date = SAID_DAY.test(say) ? item.date : s.date, time = SAID_TIME.test(say) && !Number.isNaN(+d) ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : s.time;
  return {date, time, when: isFuture(`${date}T${time}:00`) ? 'plan' : date === today && !SAID_TIME.test(say) ? s.when || 'now' : 'past', ...(['아침', '점심', '저녁', '간식', '야식'].includes(item.slot) ? {slot: item.slot} : {})};
}
// 말한 운동의 때(말하지 않았으면 null)
export function saidWorkoutAt(s, d, say){
  if(!d?.date || !(SAID_DAY.test(say) || SAID_TIME.test(say))) return null;
  const date = SAID_DAY.test(say) ? d.date : s.date, time = SAID_TIME.test(say) && d.loggedAtTime || quickTime(date).slice(11, 16);
  return `${date}T${time}`;
}
async function ask(v){
  const d = new Date(), p = n => String(n).padStart(2, '0'), today = $f.today(); await fullDB();
  const r = await aiRequest('converse', {messages: [{role: 'user', text: v.text}], images: [], context: `지금은 ${v.kind === 'meal' ? '식단' : '운동'} 대화예요.\n${aiContextText($s.db)}\n${chatContext($s.db, today)}`.slice(0, 6000), today, now: `${p(d.getHours())}:${p(d.getMinutes())}`});
  return replyToMsg(r.text, $s.db);
}
async function send(v){
  hush(); const t = document.getElementById('vo-text'); if(t) v.text = t.value.trim(); if(!v.text){ $f.toast(v.kind === 'meal' ? '먹은 것을 말해 주세요.' : '운동한 것을 말해 주세요.'); return; }
  v.state = 'read'; $f.render();
  try{
    const msg = await ask(v); if($s.voice !== v || !alive(v)) return;
    const data = (msg.cards || []).filter(c => c.type === v.kind).map(c => c.parsedData), s = v.s;
    if(v.kind === 'meal'){
      const items = data.flatMap(x => x?.items || []).filter(x => x.name); if(!items.length) throw Error(msg.cards.length ? '음식을 찾지 못했어요. 먹은 것을 다시 말해 주세요.' : msg.text);
      if(new Set(items.map(x => `${x.date}|${x.slot}`)).size > 1 && (SAID_DAY.test(v.text) || SAID_TIME.test(v.text))) throw Error('한 끼씩 말해 주세요.');
      const w = s.rows.length || s.groupId || s.joinPlanned ? null : saidWhen(s, items[0], v.text, $f.today()); if(w) Object.assign(s, w, {ezTouched: true, whenPicked: true});
      s.rows = [...s.rows, ...items.map(x => v.rowOf(x))]; $s.sheetDirty = true;
    }else{
      const all = data.flatMap(x => x?.exercises || []), known = all.map(e => ({...e, item: $f.allExercises().find(x => (x.id || x.name) === e.exerciseId)})).filter(e => e.item && (e.kind === 'cardio' ? e.durationMin > 0 || e.distanceKm > 0 : e.sets?.length));
      const lost = all.filter(e => !known.some(k => k.name === e.name)).map(e => e.name); if(!known.length) throw Error(lost.length ? `'${lost[0]}' 종목을 찾지 못했어요. 종목 이름을 다시 말해 주세요.` : msg.cards.length ? '운동을 찾지 못했어요. 종목 이름을 다시 말해 주세요.' : msg.text);
      if(lost.length) $f.toast(`'${lost[0]}'${lost.length > 1 ? ` 외 ${lost.length - 1}개` : ''}는 찾지 못해 뺐어요.`);
      const at = saidWorkoutAt(s, data[0], v.text);
      if(at){ if(at.slice(0, 10) !== s.date && (s.sets.length || s.workoutId)) throw Error('하던 운동을 마친 뒤에 다른 날 운동을 적어 주세요.'); if(isFuture(at)) throw Error('앞으로 할 운동은 일정에 넣어 주세요.'); if(!s.sets.length){ Object.assign(s, {date: at.slice(0, 10), live: false, sayAt: at}); if(s.ez && !s.ez.going) s.ez.tab = 'after'; } }
      if(v.easy) v.easy(s, known);
      else if(isLive(s)){ fillLive(s, known); return; }
      else if(known.some(e => e.kind !== 'cardio' && e.sets.some(x => !(x.reps > 0)))) throw Error('무게와 횟수도 같이 말해 주세요. 예: 100키로 12개씩 3세트');
      else{ v.ex = known; v.state = 'check'; $f.render(); return; }
    }
    voiceClose(); $f.render();
  }catch(e){ if($s.voice === v){ v.state = engine() ? 'pause' : 'type'; $f.render(); $f.toast(e.message || 'AI에게 보내지 못했어요.', 5000); } }
}
const pick = (id, mach) => $f.quickClickRaw({id: '', dataset: {qEx: id, ...(mach ? {qMach: mach} : {})}, closest: () => null});
// 실시간: 첫 종목의 무게·횟수를 채워 두고(세트는 사람이 완료), 나머지 종목은 다음 차례로
function fillLive(s, list){
  const e = list[0], x = e.sets?.find(y => y.type !== '웜업') || e.sets?.[0]; $s.voice = null; pick(e.exerciseId, e.machineId);
  if(x){ const f = {...(x.weight > 0 ? {weight: x.weight, unit: x.unit} : {}), ...(x.reps > 0 ? {reps: x.reps} : {})}; if(s.rest && s.next) Object.assign(s.next, f); else Object.assign(s, f, {editing: true, editIndex: -1}); }
  s.queue = [...new Set([...(s.queue || []), ...list.slice(1).map(y => y.exerciseId)])].filter(id => id !== e.exerciseId);
  $f.render(); if(e.kind === 'cardio') fillTimed(e);
}
const fillTimed = e => { for(const [id, val] of [['q-t-min', e.durationMin], ['q-t-km', e.distanceKm]]){ const i = document.getElementById(id); if(i && val){ i.value = val; i.dispatchEvent(new Event('input', {bubbles: true})); } } };
// 끝난 운동: 확인한 세트를 원래 '＋ 추가'와 같은 길로 하나씩
function saveAll(v){
  const {s, ex} = v; voiceClose();
  for(const e of ex){
    pick(e.exerciseId, e.machineId);
    for(const x of e.kind === 'cardio' ? [e] : e.sets){
      if(e.kind !== 'cardio') Object.assign(s, {weight: x.weight, reps: x.reps, unit: x.unit, warm: x.type === '웜업', editing: true, editIndex: -1, ...(x.side ? {side: x.side} : {})});
      $s.lastSetSave = 0; $f.render(); if(e.kind === 'cardio'){ fillTimed(e); const t = document.getElementById('q-t-time'); if(t && s.sayAt) t.value = s.sayAt; } $f.quickClickRaw({id: e.kind === 'cardio' ? 'q-timed-save' : 'q-save-set', dataset: {}, closest: () => null});
    }
  }
}

// ── 누르기. rowOf·easy는 easy-input.js가 넘긴다(음식 줄 만들기, 간편 운동 줄에 넣기)
export function voiceClick(t, {rowOf, easy = null} = {}){
  const d = t.dataset || {}, v = $s.voice;
  if(d.voice){
    if(!usable()){ $f.toast(WHY); return true; }
    const s = d.voice === 'meal' ? $s.quickMeal : $s.quickWorkout; if(!s) return true;
    $s.voice = {kind: d.voice, modal: $s.modal, s, text: '', state: 'listen', rowOf, easy: d.voice === 'workout' && s.ez && $s.db.settings?.preferences?.inputMode === 'easy' ? easy : null};
    listen($s.voice); $f.render(); document.getElementById('vo-text')?.focus(); return true;
  }
  if(!v) return false;
  if(d.voiceGo !== undefined) send(v);
  else if(d.voiceMore !== undefined){ listen(v); $f.render(); }
  else if(d.voiceAgain !== undefined){ v.text = ''; v.ex = null; listen(v); $f.render(); }
  else if(d.voiceSave !== undefined) saveAll(v);
  else return false;
  return true;
}
