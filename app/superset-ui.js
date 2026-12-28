// 5.13.54 대표님(목업 v2 확정): 실시간 입력 슈퍼세트 화면과 누르기. 순서 계산은 superset.js
import {$s, $f} from './app-state.js';
import {ssStart, ssAfterSet, ssSkip, ssEnd, ssAdd, ssGroupsWith, ssActive, SS_MAX, LETTERS} from './superset.js';
import {prefillFor} from './set-prefill.js';
import {lastSession, findMachine, quickTime} from './quick-entry.js';
import {cancelRestNotice, restSync} from './rest-screen.js';
import {prefsOf} from './prefs.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const nameOf = id => ($f.allExercises?.() || []).find(x => (x.id || x.name) === id)?.name || String(id || '').replace(/^exercise:/, '');
const doneCount = (s, id) => (s.sets || []).filter(x => x.exerciseId === id && !x.timed).length;

// 위 줄: 지금 할 종목은 보라, 이번 라운드에 한 종목은 ✓, 건너뛴 종목은 –, 끝낸 종목은 흐리게 'N세트 끝'
export function ssBarHTML(s, {rest = false} = {}){
  const ss = s?.ss; if(!ss) return '';
  const cur = rest ? s.next?.exerciseId : s.exerciseId, roundEnd = rest && s.ssRoundEnd;
  const label = roundEnd ? `${ss.round - 1}라운드 끝` : ssActive(ss).length < ss.members.length && ssActive(ss).length === 1 ? '' : `${ss.round}라운드`;
  const chips = ss.members.map((m, i) => {
    const id = m.exerciseId, ended = ss.ended.includes(id), done = roundEnd || ss.done.includes(id), skip = !roundEnd && ss.skip.includes(id), on = !roundEnd && id === cur && !ended;
    const st = ended ? 'end' : on ? 'on' : done ? 'done' : skip ? 'skip' : '';
    const ico = ended || done && !on ? '✓' : skip ? '–' : LETTERS[i];
    const tap = !ended && !on && !done;
    return `<${tap ? `button type="button" data-ss-jump="${esc(id)}"` : 'span'} class="ss-c${st ? ' ' + st : ''}"${on ? ' aria-current="true"' : ''}><i aria-hidden="true">${ico}</i>${esc(nameOf(id))}${ended ? `<small>${doneCount(s, id)}세트 끝</small>` : ''}</${tap ? 'button' : 'span'}>`;
  }).join('<span class="ss-arr" aria-hidden="true">→</span>');
  return `<div class="ss-bar" role="group" aria-label="슈퍼세트"><div class="ss-top"><b>슈퍼세트<em>${label}</em></b><button type="button" data-ss-mgr>묶음 ⋯</button></div><div class="ss-row">${chips}<span class="ss-loop" aria-label="다시 처음 종목으로">↻</span></div></div>`;
}
export const ssActsHTML = s => s?.ss && s.editIndex < 0 ? `<div class="ss-acts"><button type="button" data-ss-skip>이번엔 건너뛰기</button><button type="button" class="end" data-ss-end>여기서 끝</button></div>` : '';
export const ssChipHTML = s => s && !s.ss && s.exerciseId ? `<button type="button" class="q-pill ss-chip" data-ss-open>⇄ 슈퍼세트</button>` : '';
export function ssPickHeadHTML(s){
  const p = s?.ssPick; if(!p) return '';
  const base = s.ss ? s.ss.members.map(m => m.exerciseId) : [s.exerciseId], all = [...base, ...p.picked.map(x => x.exerciseId)], room = SS_MAX - all.length;
  const chips = all.map((id, i) => `<span class="ss-c ${i < base.length ? 'done' : 'on'}"><i>${LETTERS[i]}</i>${esc(nameOf(id))}</span>`).join('<span class="ss-arr" aria-hidden="true">→</span>') + (room > 0 ? `<span class="ss-arr" aria-hidden="true">→</span><span class="ss-c empty"><i>${LETTERS[all.length]}</i>더하기</span>` : '');
  const n = all.length, ok = n >= 2 && p.picked.length > 0;
  return `<div class="ss-pickhead"><h4>${s.ss ? '더할 종목' : '함께 묶을 종목'}<small>최대 ${SS_MAX}종목</small></h4><div class="ss-row">${chips}</div><div class="ss-pickdone"><button type="button" class="no" data-ss-pick-no>취소</button><button type="button" class="ok" data-ss-pick-ok ${ok ? '' : 'disabled'}>${s.ss ? `${p.picked.length}종목 더하기` : `${n}종목 묶기`}</button></div></div>`;
}
export function ssMgrHTML(s){
  const ss = s?.ss; if(!ss || !s.ssMgr) return '';
  const rows = ss.members.map((m, i) => { const id = m.exerciseId, n = doneCount(s, id), st = ss.ended.includes(id) ? `${n}세트 끝` : id === s.exerciseId && !s.rest ? '지금' : `${n}세트 함`; return `<div class="ln"><i>${LETTERS[i]}</i><span>${esc(nameOf(id))}<small>${st}</small></span></div>`; }).join('');
  const gap = [[0, '바로'], [15, '15초'], [30, '30초']].map(([v, l]) => `<button type="button" class="${ss.gap === v ? 'on' : ''}" data-ss-gap="${v}" aria-pressed="${ss.gap === v}">${l}</button>`).join('');
  return `<div class="ss-mgr-dim" data-ss-mgr-close></div><div class="ss-mgr" role="dialog" aria-label="슈퍼세트 묶음"><h4>슈퍼세트 묶음</h4>${rows}${ss.members.length < SS_MAX ? `<button type="button" class="add" data-ss-add>＋ 종목 더하기 (최대 ${SS_MAX})</button>` : ''}<p class="lbl">종목 사이 쉬기</p><div class="seg" role="group" aria-label="종목 사이 쉬기">${gap}</div><button type="button" class="end" data-ss-off>묶음 풀기 · 따로 하기</button></div>`;
}

// 그 종목의 다음 세트 값: 오늘 한 마지막 본세트 → 없으면 지난 기록(평소 채우기)
function memberNext(s, id){
  const m = s.ss?.members.find(x => x.exerciseId === id), machineId = m?.machineId || $f.quickMachineFor?.(id, s.gymName)?.id || '';
  const last = [...(s.sets || [])].reverse().find(x => x.exerciseId === id && !x.timed && x.type !== '웜업');
  if(last) return {exerciseId: id, machineId: last.machineId ?? machineId, weight: last.weight, reps: last.reps, unit: last.unit, kind: 'main', side: last.side || 'both', changed: false};
  const ps = {...s, exerciseId: id, machineId, side: 'both'}, f = prefillFor(ps, $s.db, {warm: false, lastSession, machineUnit: findMachine($s.db, $s.sharedCatalog, machineId, ps)?.unit || ''});
  return {exerciseId: id, machineId, weight: f.weight ?? 0, reps: f.reps ?? 10, unit: f.unit || 'kg', kind: 'main', side: 'both', changed: false};
}
// 쉬지 않고 바로 그 종목 세트 화면으로(휴식 끝 버튼을 누른 것과 같게, 쉰 시간은 0)
function applyNow(s, n){
  if(!n?.exerciseId) return;
  s.exerciseId = n.exerciseId; s.machineId = n.machineId || ''; s.weight = n.weight; s.reps = n.reps; s.unit = n.unit || s.unit; s.side = n.side || 'both';
  s.warm = false; s.fillKind = ''; s.pendingRest = 0; try{ cancelRestNotice(); }catch{}
  s.rest = null; s.next = null; s.restPanel = 'main'; s.ssRoundEnd = false; s.editing = true; s.editIndex = -1; s.completedAt = quickTime(s.date);
}
function startRest(s, n, target){ s.rest = {at: Date.now(), target: target || prefsOf($s.db).restSec}; s.restPanel = 'main'; s.next = n; }
function go(s, r){
  if(!r.next){ s.ss = r.ss; return; }
  s.ss = r.ss; const n = memberNext(s, r.next);
  if(r.roundEnd){ s.ssRoundEnd = true; startRest(s, n); } else applyNow(s, n);
}
// 세트를 저장한 직후(쉬는 화면이 막 만들어진 뒤): 라운드 중이면 바로(또는 짧게 쉬고) 다음 종목, 라운드 끝이면 쉬고 처음 종목
export function ssAfterSave(s){
  const ss = s.ss; if(!ss || !ssActive(ss).some(m => m.exerciseId === s.exerciseId)) return;
  const r = ssAfterSet(ss, s.exerciseId); s.ss = r.ss; const n = memberNext(s, r.next);
  if(r.roundEnd){ s.ssRoundEnd = true; s.next = n; return; }
  s.ssRoundEnd = false;
  if(ss.gap > 0){ s.rest.target = ss.gap; s.next = n; } else applyNow(s, n);
}
export function ssClick(t){
  const s = $s.quickWorkout, d = t.dataset || {}; if(!s) return false;
  if(d.ssOpen !== undefined){ restSync(s); s.ssPick = {picked: []}; s.query = ''; s.listOpen = false; $f.render(); document.querySelector?.('.sheet')?.scrollTo?.({top: 0}); return true; }
  if(s.ssPick){
    if(d.ssPickNo !== undefined){ s.ssPick = null; s.query = ''; $f.render(); return true; }
    if(d.ssPickOk !== undefined){
      const picked = s.ssPick.picked; s.ssPick = null; s.query = '';
      if(s.ss){ for(const p of picked) s.ss = ssAdd(s.ss, p); }
      else { s.ss = ssStart([{exerciseId: s.exerciseId, machineId: s.machineId}, ...picked]); s.ssRoundEnd = false; /* 쉬는 중에 묶으면 하던 종목은 방금 한 것 → 바로 다음 종목 세트로 */if(s.rest) go(s, ssAfterSet(s.ss, s.exerciseId)); }
      s.ssGroups = ssGroupsWith(s.ssGroups || {}, s.ss); $f.render(); return true;
    }
    if(d.qEx && !t.closest?.('.q-pill-sheet')){
      const item = ($f.allExercises?.() || []).find(x => (x.id || x.name) === d.qEx), id = item ? (item.id || item.name) : d.qEx;
      const base = s.ss ? s.ss.members.map(m => m.exerciseId) : [s.exerciseId], p = s.ssPick.picked;
      if(base.includes(id)){ $f.toast('이미 묶은 종목이에요.'); return true; }
      if(p.some(x => x.exerciseId === id)) s.ssPick.picked = p.filter(x => x.exerciseId !== id);
      else if(base.length + p.length >= SS_MAX){ $f.toast(`최대 ${SS_MAX}종목까지 묶을 수 있어요.`); return true; }
      else s.ssPick.picked = [...p, {exerciseId: id, machineId: d.qMach ?? ($f.quickMachineFor?.(id, s.gymName)?.id || '')}];
      s.query = ''; $f.render(); return true;
    }
  }
  if(!s.ss) return false;
  if(d.ssMgr !== undefined){ s.ssMgr = true; $f.render(); return true; }
  if(d.ssMgrClose !== undefined){ s.ssMgr = false; $f.render(); return true; }
  if(d.ssGap !== undefined){ s.ss = {...s.ss, gap: Number(d.ssGap)}; $f.render(); return true; }
  if(d.ssAdd !== undefined){ s.ssMgr = false; s.ssPick = {picked: []}; s.query = ''; $f.render(); return true; }
  if(d.ssOff !== undefined){ s.ssMgr = false; s.ss = null; s.ssRoundEnd = false; $f.render(); $f.toast('슈퍼세트를 풀었어요. 한 기록은 그대로예요.'); return true; }
  if(d.ssJump){
    const n = memberNext(s, d.ssJump);
    if(s.rest && s.next){ s.next = {...n, changed: true}; s.restPanel = 'main'; } else applyNow(s, n);
    $f.render(); return true;
  }
  if(d.ssSkip !== undefined){ go(s, ssSkip(s.ss, s.exerciseId)); $f.render(); document.querySelector?.('.sheet')?.scrollTo?.({top: 0}); return true; }
  if(d.ssEnd !== undefined){
    const r = ssEnd(s.ss, s.exerciseId);
    if(r.single){ const n = r.next ? memberNext(s, r.next) : null; s.ss = null; s.ssRoundEnd = false; if(n) applyNow(s, n); $f.toast('남은 종목만 이어서 해요.'); }
    else go(s, r);
    $f.render(); document.querySelector?.('.sheet')?.scrollTo?.({top: 0}); return true;
  }
  return false;
}
