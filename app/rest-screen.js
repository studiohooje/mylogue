// 4.21.0 세트 사이 휴식 화면(대표님 2026-11-24): 세트를 저장하면 위·아래로 나뉜다.
// 위: 원형 타이머(바깥 초침, 가운데 쉰 시간). 방식 3가지 — 지정해 두고 쉬기(시간이 되면 진동·소리), 시간만 재기(알림 없음), 사용 안 하기(아래 화면만).
// 아래: 다음 세트 준비 — 지금 정해진 다음 세트(그대로/바꿈) + 중량만 바꾸기 · 방식 바꾸기(방식이 여럿인 머신만) · 다른 운동으로.
// 어떤 방식이든 '🔥 휴식 끝, 다음 세트 시작'을 눌러야 다음 세트 입력으로 넘어간다.
import {unitText, setLoadText, setSideTag, isBlankSet, blankText} from './domain.js';
import {prCheck, PR_STAR} from './pr-mark.js';
import {planBoxHTML, planGroups} from './day-plan.js';
import {specOptions} from './gym-machines.js';
import {exSearchScore} from './catalog.js';
import {GENERIC_MACHINES, armsIso, perSideFor, pairLever, historyStep} from './machines-catalog.js';
import {planFor} from './workout-plan.js';
import {prefillFor} from './set-prefill.js';
import {matchScore} from './suggest.js';
import {setTipHTML, tipChipHTML, tipOn} from './set-tip.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = (v, d = 1) => Number(v || 0).toLocaleString('ko-KR', {maximumFractionDigits: d});
export const REST_MODES = [['alarm', '지정해 두고 쉬기'], ['track', '시간만 재기'], ['off', '사용 안 하기']];
export const REST_PRESETS = [60, 90, 120, 180];
export const SIDE_LABEL = {both: '양쪽 함께', single: '한쪽씩', alt: '번갈아'};
export const restMode = db => ['alarm', 'track', 'off'].includes(db.settings?.restMode) ? db.settings.restMode : 'alarm';
export const clock = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
const R = 104, C = 2 * Math.PI * R;

// 이 종목에서 고를 수 있는 방식(양쪽 함께 · 한쪽씩) — 머신의 움직임 방식이 둘 이상일 때만
export function sideOptions(machine){
  if (!machine) return [];
  const base = GENERIC_MACHINES.find(g => g.id === (machine.baseId || machine.id));
  const load = machine.load || base?.load, o = specOptions(base?.load || load, load);
  return o.sided.length > 1 ? ['both', 'single'] : [];
}
// 2026-11-27 대표님: 머신·케이블·덤벨 종목은 양쪽 함께가 기본이고 한쪽씩(한 손·한 다리)도 고를 수 있게. 이름부터 한쪽인 종목·바벨·맨몸은 제외
// 전수 점검(2026-11-27): 한쪽씩이 말이 안 되는 것(덤벨 하나를 두 손으로·두 발로만 하는 머신·바 하나 잡는 케이블)과
// 한쪽 전용 종목이 따로 있는 것(원암 덤벨 로우·싱글 레그 프레스 등 — 같은 운동이 두 갈래로 쌓이지 않게)은 뺀다
/* 5.13.39 대표님: 건건이 말고 한쪽으로 할 수 있는 건 다 — 처음엔 양쪽 함께, 한 번 고르면 다음에도 그대로. 여기엔 몸 구조상 한쪽이 안 되는 것(한 기구를 두 손·두 발로)만 남김 */
const NO_SINGLE = new Set(["고블릿 스쿼트","케틀벨 고블릿 스쿼트","덤벨 풀오버","덤벨 스퀴즈 프레스","덤벨 힙 쓰러스트","스모 스쿼트","덤벨 스모 데드리프트","케틀벨 데드리프트","파머스 워크","덤벨 레그 컬","덤벨 스쿼트","덤벨 프론트 스쿼트","덤벨 데드리프트","덤벨 루마니안 데드리프트","덤벨 스티프 레그 데드리프트","핵 스쿼트","브이 스쿼트","벨트 스쿼트","파워 스쿼트","펜듈럼 스쿼트","리버스 핵 스쿼트","힙 쓰러스트 머신","힙 어브덕션","힙 어덕션","어시스트 풀업","어시스트 딥스","트라이셉스 딥 머신","앱도미널 크런치 머신","시티드 백 익스텐션 머신","머신 슈러그","리버스 하이퍼","글루트 햄 레이즈","체스트 서포티드 T바 로우","풀오버 머신","케이블 크런치","케이블 풀스루","케이블 업라이트 로우","비하인드 넥 풀다운","클로즈그립 랫풀다운","언더그립 랫풀다운","와이드 그립 시티드 로우","로프 해머 컬","로프 푸시다운"]);
const YES_SINGLE = new Set(["케틀벨 스윙","오버헤드 트라이셉스 익스텐션"]);
/* 5.13.15 대표님: 페이스 풀처럼 두 손으로 한 손잡이(로프·바)를 당기는 운동은 기구가 양쪽 케이블이어도 '한쪽씩'이 없다 */
const BOTH_GRIP = /페이스\s?풀|로프|스트레이트\s?바|이지\s?바|ez\s?바|와이드\s?풀다운|케이블\s?크런치|풀\s?스루|업라이트\s?로우/i;
export const noSingle = ex => !!ex && (NO_SINGLE.has(ex.name) || (BOTH_GRIP.test(ex.name || '') && !/원암|원 암|싱글|한쪽|한 손/.test(ex.name || '')));
export function canSingle(ex, machine){
  if (noSingle(ex)) return false;
  if (sideOptions(machine).length) return true;
  if (!ex || ex.kind === "cardio" || ex.repBasis === "per-side") return false;
  if (YES_SINGLE.has(ex.name)) return true;
  return /^(머신|케이블|덤벨|덤벨\/케틀벨|케틀벨)$/.test(ex.equipment || "") && !/원암|원 암|싱글|한쪽|한 손|원레그|원 레그|얼터네이트|교대/.test(ex.name || "");
}
// 2026-11-27 대표님: 같은 무게라도 양쪽 함께·한쪽씩·번갈아 — 양팔이 따로 움직이는 머신과 양손 덤벨은 '번갈아'까지
export function sideModes(ex, machine){
  if (!canSingle(ex, machine)) return [];
  return armsIso(machine) || (ex?.weightBasis === 'per-hand' && ex?.handCount === 2) ? ['both', 'single', 'alt'] : ['both', 'single'];
}
/* 6.13.1 대표님: 한쪽씩이 안 되는 운동(페이스 풀 등)에 예전 '한쪽씩'이 따라오던 것 — 고를 수 없는 방식은 양쪽 함께로. 이름부터 한쪽인 종목은 그대로 */
export function keepSide(side, ex, machine){
  const m = sideModes(ex, machine);
  if (m.includes(side)) return side;
  return !m.length && ex && !noSingle(ex) && (ex.repBasis === 'per-side' || /원암|원 암|싱글|한쪽|한 손|원레그|원 레그|얼터네이트|교대/.test(ex.name || '')) ? side || 'both' : 'both';
}
/* 이미 '한쪽씩'으로 저장된 세트를 고칠 때는 양쪽 함께로 되돌릴 수 있게 그 두 칸을 보인다 */
export const editModes = (side, ex, machine) => { const m = sideModes(ex, machine); return keepSide(side || 'both', ex, machine) === (side || 'both') ? m : m.length ? [...m, side] : ['both', side]; };
/* 끝낸 세트를 고치던 값(칸에 적은 무게·횟수·웜업·한쪽씩·단위, 고른 방식)을 다시 그려도 남게 담아 둔다 */
export function keepFix(q){
  const $ = x => document.querySelector(x), rw = document.getElementById('rest-w'), rr = document.getElementById('rest-r');
  if (q.restPanel !== 'fix' || !rw) return null;
  const here = (q.sets || []).filter(x => x.exerciseId === q.exerciseId && (x.machineId || '') === (q.machineId || '')), last = here[q.fixIdx] || here.at(-1);
  if (!last) return null;
  const old = q.fixDraft?.rowId === last.id ? q.fixDraft : {};
  return q.fixDraft = {...old, rowId: last.id, weight: rw.value === '' ? last.weight : Number(rw.value), reps: Number(rr?.value) || last.reps, warm: !!$('[data-rest-fix-warm]')?.classList.contains('on'), side: $('[data-rest-fix-side].on')?.dataset.restFixSide || last.side || 'both', unit: $('[data-rest-fix-unit].on')?.dataset.restFixUnit || last.unit || 'kg', note: document.getElementById('rest-memo')?.value ?? last.note ?? ''};
}
export function sideSegHTML(modes, cur = 'both', attr = 'data-q-side'){
  if (!modes.length) return '';
  const on = modes.includes(cur) ? cur : 'both';
  return `<div class="qs-side"><span class="qs-label">방식</span><span class="qs-unitseg" role="group" aria-label="방식">${modes.map(k => `<button type="button" class="${on === k ? 'on' : ''}" ${attr}="${k}" aria-pressed="${on === k}">${SIDE_LABEL[k]}</button>`).join('')}</span></div>`;
}
// 세트를 저장한 직후 다음 세트(기본: 같은 종목, 웜업이면 웜업 다음은 메인)
export function defaultNext(s, {lastSession, db}){
  // 5.1.0 다음 세트 = 방금 한 세트 그대로. 방금이 웜업이었으면 일반 세트 갈래(오늘 마지막 일반 세트 → 지난 기록의 마지막 일반 세트)
  const done = s.sets.filter(x => x.exerciseId === s.exerciseId && x.machineId === s.machineId), last = done[done.length - 1] || {};
  let v = last;
  if (last.type === '웜업') { const m = prefillFor(s, db, {warm: false, lastSession}); if (m.weight != null) v = m; }
  return {exerciseId: s.exerciseId, machineId: s.machineId, weight: v.weight ?? s.weight, reps: v.reps ?? s.reps, unit: v.unit || last.unit || s.unit, kind: 'main', side: s.side || 'both', changed: false};
}

/* 2026-12-15 대표님(추천안 v4): 쉬는 화면 칸을 바꾸면 그게 곧 다음 세트 값('확인' 없음) — 아래 완료 버튼 글자도 바로 */export const restSync=s=>{const n=s?.next;if(!n||document.querySelector('[data-rest-fix-unit]'))return;const w=document.getElementById('rest-w'),r=document.getElementById('rest-r');if(w&&w.value!==''&&Number(w.value)>=0&&(n.weight==null||Number(w.value)!==Number(n.weight))){n.weight=Number(w.value);n.changed=true}if(r&&Number(r.value)>=1&&Number(r.value)!==Number(n.reps)){n.reps=Number(r.value);n.changed=true}const g=document.getElementById('rest-go-v');if(g)g.textContent=restGoText(n.weight,n.unit,n.reps)};
export const restGoText = (w, u, r) => w == null ? `무게 적기 · ${r}회` : `${fmt(Number(w) || 0)}${u === 'level' ? '단계' : unitText(u) || 'kg'} × ${r}회`;
function miniDialHTML(s, mode){
  return `<div class="rt-mini" id="rt-dial" data-at="${s.rest.at}" data-target="${mode === 'alarm' ? s.rest.target : 0}" data-mode="${mode}"><svg viewBox="0 0 260 260" aria-hidden="true"><circle class="rt-track" cx="130" cy="130" r="${R}"/><circle class="rt-prog" id="rt-prog" cx="130" cy="130" r="${R}" transform="rotate(-90 130 130)" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${C.toFixed(1)}"/></svg><b class="rt-digits" id="rt-digits" role="timer">0:00</b></div>`;
}
function dialHTML(s, mode){
  const ticks = Array.from({length: 60}, (_, i) => { const a = i * 6 * Math.PI / 180, big = i % 5 === 0, r1 = big ? 118 : 121; return `<line class="${big ? 'big' : ''}" x1="${(130 + r1 * Math.sin(a)).toFixed(1)}" y1="${(130 - r1 * Math.cos(a)).toFixed(1)}" x2="${(130 + 126 * Math.sin(a)).toFixed(1)}" y2="${(130 - 126 * Math.cos(a)).toFixed(1)}"/>`; }).join('');
  const target = s.rest.target;
  return `<div class="rt-dial" id="rt-dial" data-at="${s.rest.at}" data-target="${mode === 'alarm' ? target : 0}" data-mode="${mode}">
    <svg viewBox="0 0 260 260" aria-hidden="true"><defs><linearGradient id="rt-aurora" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ce4e0"/><stop offset=".55" stop-color="#b8aaf2"/><stop offset="1" stop-color="#f2b49b"/></linearGradient></defs>
    <g class="rt-ticks">${ticks}</g><circle class="rt-track" cx="130" cy="130" r="${R}"/><circle class="rt-prog" id="rt-prog" cx="130" cy="130" r="${R}" transform="rotate(-90 130 130)" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${C.toFixed(1)}"/>
    <g class="rt-hand" id="rt-hand"><line x1="130" y1="44" x2="130" y2="8"/><circle cx="130" cy="26" r="5"/></g></svg>
    ${mode === 'alarm' ? restSoundButton() : ''}<div class="rt-center" role="timer"><span class="rt-lbl">쉬는 중</span><span class="rt-digits" id="rt-digits">0:00</span><span class="rt-goal" id="rt-goal">${mode === 'alarm' ? `${clock(target)} 남음` : '시간만 재는 중'}</span></div>
  </div>`;
}

// 2026-11-27 대표님: 횟수 칩처럼 무게도 지금 무게 근처만(덤벨·케틀벨 2kg, 그 밖은 5kg, lb는 5·10, 단계는 1)
export function nearWeights(w, unit = "kg", equipment = "", learned = 0){
  /* 2026-11-28 덤벨은 −/+와 같게 1kg 간격 */let dumb = /덤벨/.test(equipment), db = dumb || /케틀벨/.test(equipment), step = unit === "level" ? 1 : unit === "lb" ? (db ? 5 : 10) : dumb ? 1 : db ? 2 : 5, v = Number(w) || 0, out = [];
  /* 2026-12-15 기록에서 정한 간격이 있으면 칩도 그 간격 */if (learned && unit !== "level") step = learned;
  for (let k = -2; out.length < 6 && k < 12; k++){ const x = Math.round((v + k * step) * 100) / 100; if (x > 0) out.push(x); }
  return out;
}
// 5.15.0 세트 입력에서도 같은 칩을 쓴다(attr만 다름)
export const weightChipsHTML = (w, unit, eq, attr = "data-rest-wpick", learned = 0) => `<div class="chip-row qs-reps" role="group" aria-label="근처 무게">${nearWeights(w, unit, eq, learned).map(x => `<button type="button" class="chip small ${Number(w) === x ? "active" : ""}" ${attr}="${x}">${fmt(x)}${unit === "level" ? "단계" : unitText(unit) || "kg"}</button>`).join("")}</div>`;
/* 5.18.15 대표님: 쉬는 화면 '바꾸기'와 세트 입력 화면이 달랐다 — 무게 이름(한쪽 기준 등)을 한 곳에서 */
export const weightLabel = (machine, ex) => perSideFor(machine, ex) ? '무게 · 한쪽 기준' : ex?.weightBasis === 'per-hand' ? '무게 · 한 손 기준' : machine?.load === 'body' ? '보조 무게' : (machine?.load === 'smith' || ex?.equipment === '스미스') ? '무게 · 원판만(스미스 바 제외)' : '무게';
const secLabel = t => { t = Math.max(0, Math.round(Number(t) || 0)); const m = Math.floor(t / 60), x = t % 60; return `${m ? `${m}분` : ''}${x ? `${x}초` : ''}` || '0초'; };
export function restTimerHTML(s, mode, cfg, tip = null){
  const sw = tip == null ? '' : tipChipHTML(tip); /* 6.17.0 마일로 훈수 켜고 끄기 */
  const PRE = [[-10, '−10초', 'add'], [60, '1분'], [90, '1분30초'], [120, '2분'], [180, '3분'], [10, '+10초', 'add']];
  const timeBtn = `<button type="button" class="rt-cfg-btn${cfg === 'time' ? ' open' : ''}" data-rest-cfg="time" aria-expanded="${cfg === 'time'}">${mode === 'off' ? '켜기' : mode === 'alarm' ? secLabel(s.rest.target) : '설정'} ${cfg === 'time' ? '▴' : '▾'}</button>`;
  const timeCfg = cfg === 'time' ? `<div class="rt-cfg">${mode === 'alarm' ? `<div class="rt-cfg-r"><span class="qs-label">시간</span><div class="rt-presets one" role="group" aria-label="휴식 시간">${PRE.filter(x => !x[2]).map(([v, l]) => `<button type="button" class="chip small ${s.rest.target === v ? 'active' : ''}" data-rest-set="${v}">${l}</button>`).join('')}</div></div><div class="rt-cfg-r"><span class="qs-label">소리</span>${restSoundButton()}</div>` : ''}<div class="rt-cfg-r"><span class="qs-label">타이머</span><span class="qs-unitseg" role="group" aria-label="휴식 타이머">${REST_MODES.map(([k, l]) => `<button type="button" class="${mode === k ? 'on' : ''}" data-rest-mode="${k}" aria-pressed="${mode === k}">${({alarm: '켜기', track: '시간만 재기', off: '끄기'})[k] || l}</button>`).join('')}</span></div></div>` : '';
  const bar = mode === 'off' ? `<div class="rt-bar rt-bar-off"><div class="rt-bar-t"><b>쉬는 시간 타이머 꺼짐</b>${sw}</div>${timeBtn}</div>` : `<div class="rt-bar rt-fillbar${s.rest.stop ? ' stopped' : ''}" id="rt-dial" data-at="${s.rest.at}"${s.rest.stop ? ` data-stop="${s.rest.stop}"` : ''} data-target="${mode === 'alarm' ? s.rest.target : 0}" data-mode="${mode}"><i class="rt-fill" id="rt-fill" aria-hidden="true"></i><div class="rt-fb-t"><span class="rt-fb-h"><small>${s.rest.stop ? '멈춤' : '쉬는 중'}</small>${sw}</span><span class="rt-fb-n"><b class="rt-digits" id="rt-digits" role="timer">0:00</b><span id="rt-goal">${mode === 'alarm' ? `/ ${clock(s.rest.target)}` : '시간만 재는 중'}</span></span></div><div class="rt-fb-r">${timeBtn}${mode === 'alarm' ? `<div class="rt-bar-b"><button type="button" class="chip small" data-rest-add="-10">−10초</button><button type="button" class="chip small" data-rest-add="10">+10초</button></div>` : ''}</div></div>`;
  return {bar, timeCfg};
}
export function restScreenHTML(db, s, {selected, machine, catalog = [], recent = [], lastSession, exKeyOf, machOpts = null, machName = null, ssBar = '', pills = '', famSheet = '', ssChip = '', wayTag = '', fixWay = null, machSheet = '', conv = () => '', cmp = ''}){
  const opts0 = x => machOpts ? machOpts(x.exerciseId) : [];
  /* 2026-12-15 대표님(추천안 v4): 다음 세트 칸은 쉬는 화면에 바로(따로 '바꾸기 → 확인' 단계 없음) */const mode = restMode(db), n = s.next, panel = !s.restPanel || s.restPanel === 'weight' ? 'main' : s.restPanel;
  const exOf = id => catalog.find(x => (x.id || x.name) === id) || recent.find(x => x.exerciseId === id) || null;
  const nextEx = exOf(n.exerciseId) || selected, same = n.exerciseId === s.exerciseId;
  /* 5.13.65 대표님: 같은 운동이라도 기구(제조사·머신)를 바꾸면 세트 번호는 1부터 */const here = s.sets.filter(x => x.exerciseId === s.exerciseId && (x.machineId || '') === (s.machineId || '')), doneHere = here.length;
  const last = here.at(-1);
  const sides = sideOptions(machine);
  /* 2026-11-27 원판 양쪽 머신은 '40kg씩 (총 80kg)'처럼 — 기록 화면과 같은 글자 */const exL = {...(selected || {}), machineId: s.machineId, ...(perSideFor(machine, selected) ? {weightBasis: 'per-hand', handCount: 2, ...(pairLever(machine) ? {oneLever: true} : {})} : {})}, lt = x => esc(setLoadText(exL, x, fmt)), rt = x => isBlankSet(x) ? blankText(x, fmt) : `${lt(x)} × ${x.reps}회`;
  /* 2026-12-15 대표님(쉬는 화면 2안): 한 번 정하면 되는 방식·단위·머신·웜업은 종목 이름 옆 구석 글자 하나(누르면 펼침), 쉬는 시간 설정은 '1분30초 ▾' 안 */
  const cfg = s.restCfg || '', nModes = sideModes(nextEx, same ? machine : null), unitL = n.unit === 'level' ? '단계' : (n.unit || 'kg');
  /* 5.22.2 대표님: 방식은 매 세트 칸 제목 옆에서 바로 바꿈 → 구석 글자·⚙ 안에서는 뺌(중복) */const cornerT = [unitL, opts0(n).length || n.machineId ? (n.machineId ? esc(machName ? machName(n.machineId) : '') || '머신' : '머신 없음') : '', n.kind === 'warm' ? '웜업' : ''].filter(Boolean).join(' · ');
  const head = `<div class="rt-head"><div><b>${esc(selected?.name || '')}</b></div>${panel === 'main' ? `${ssChip}<button type="button" class="rt-corner${cfg === 'set' ? ' open' : ''}" data-rest-cfg="set" aria-expanded="${cfg === 'set'}" aria-label="방식·단위·머신·웜업 바꾸기"><span>${cornerT}</span><i aria-hidden="true">${cfg === 'set' ? '▴' : '⚙'}</i></button>` : ''}</div>`;
  /* top은 아래(칸 두 개를 만든 뒤)에서 그린다 */
  /* 2026-11-28 대표님: 바꾼 다음 세트를 처음 값(방금 한 세트 그대로)으로 되돌리기 */const tag = `${n.changed ? '<button type="button" class="rt-reset" id="rest-reset">초기화</button>' : ''}<span class="rt-tag${n.changed ? ' changed' : ''}">${n.changed ? '바꿈' : '그대로'}</span>`;
  /* 2026-11-28 대표님: 다음 세트의 머신(소분류)을 맨 위에 보이고 작은 버튼으로 바꾸기 — 자동 지정(마지막에 쓴 머신)은 그대로 */const opts = machOpts ? machOpts(n.exerciseId) : [], mName = machName ? machName(n.machineId) : '';
  const machLine = (back) => opts.length || n.machineId ? `<div class="q-pills"><button type="button" class="q-pill${n.machineId ? '' : ' off'}" data-rest-mach-open="${back}">머신 <b>${esc(mName || '미지정')}</b> ▾</button></div>`/* 2026-12 화면 통일(큰 변경 2): 세트 입력과 같은 알약 */ : '';
  const kindTag = n.kind === 'warm' ? '<em class="q-wm-tag warm">웜업</em>' : '';
  /* 5.13.54 다른 종목으로 넘어갈 때도 그 종목을 오늘 한 만큼 다음 번호(슈퍼세트 2라운드 = 2세트) */const nextNo = s.sets.filter(x => x.exerciseId === n.exerciseId && (x.machineId || '') === (n.machineId || '') && !x.timed).length + 1;
  /* 5.1.0 방금 한 세트(고치기) — 다음 세트 준비와 완전히 따로 */const lastCard = last ? `<div class="rt-last"><span><small>방금 한 세트</small><b>${doneHere}세트 · ${rt(last)}${setSideTag(last)}${last.type === '웜업' ? ' <em class="q-wm-tag warm">웜업</em>' : ''}</b></span><button type="button" class="button small secondary" data-rest-panel="fix">고치기</button></div>` : '';
  const summary = `<div class="rt-summary"><div><b>${same ? `${esc(nextEx?.name || '')} · ${nextNo}세트` : `다음 운동 · ${esc(nextEx?.name || '')}`} ${kindTag}</b><small>${same ? lt(n) : `${fmt(n.weight)}${unitText(n.unit)}`} × ${n.reps}회${setSideTag(n)}</small></div>${tag}</div>`;
  /* 2026-11-27 대표님(목업 승인): 휴식 화면 설명 줄·같은 말 반복 뺌 */
  /* 2026-12-15 대표님: '휴식 끝, 다음 세트 시작' + '세트 완료' 두 번 누르던 것을 하나로 — 누르면 바로 이 세트가 기록됨. 버튼에 기록될 값이 적힘 */
  /* 5.21.5 대표님(목업 B): 완료 왼쪽 크게 · '다른 운동'은 오른쪽 작게 한 줄(실수로 안 눌리게) */const other = '<button type="button" class="rt-other2" data-rest-panel="ex"><span aria-hidden="true">🔄</span>다른 운동</button>';
  const fire = `<button type="button" class="rt-fire rt-done" id="rest-go"><b><span aria-hidden="true">💪</span> ${same ? '' : `${esc(nextEx?.name || '')} `}${nextNo}세트 완료</b><span id="rest-go-v">${restGoText(n.weight, n.unit, n.reps)}</span></button>`;
  /* 5.13.31 대표님(목업 확정): 초시계 양옆에 같은 모양 두 칸 — 왼쪽 실선 '방금 한 세트'(누르면 고치기), 오른쪽 점선 '다음 세트'(누르면 무게·횟수·다른 운동).
     시간 설정은 한 줄(−10초·1분·1분30초·2분·3분·+10초). 아래 따로 있던 방금 세트·다음 세트·바꾸기 줄은 칸 안으로 */
  const capL = last ? `<button type="button" class="rt-cap" data-rest-panel="fix" aria-label="방금 한 ${doneHere}세트 고치기"><small>방금 한 세트</small><b>${doneHere}세트</b><span>${prCheck(db, s.date || '9999', {exerciseId: last.exerciseId, machineId: last.machineId || ''})(last) ? PR_STAR : ''}${rt(last)}${setSideTag(last)}</span>${last.type === '웜업' ? '<em class="q-wm-tag warm">웜업</em>' : ''}<i>고치기 ›</i></button>` : '<span class="rt-cap empty"></span>';
  const capR = `<button type="button" class="rt-cap next" data-rest-panel="weight" aria-label="다음 세트 바꾸기"><small>다음 세트</small>${same ? '' : `<span class="ex">${esc(nextEx?.name || '')}</span>`}<b>${nextNo}세트</b><span>${same ? lt(n) : `${fmt(n.weight)}${unitText(n.unit)}`} × ${n.reps}회${setSideTag(n)}</span>${n.kind === 'warm' ? '<em class="q-wm-tag warm">웜업</em>' : ''}<i>${n.changed ? '바꿈 · ' : ''}바꾸기 ›</i></button>`;
  const fixAt = panel === 'fix' ? (Number.isInteger(s.fixIdx) && here[s.fixIdx] ? s.fixIdx : doneHere - 1) : -1;
  const chips = here.length ? `<div class="rt-sets" role="group" aria-label="오늘 한 세트 · 누르면 고치기">${here.map((x, i) => `<button type="button" class="rt-set${i === doneHere - 1 ? ' new' : ''}${i === fixAt ? ' sel' : ''}" data-rest-fix-n="${i}" aria-pressed="${i === fixAt}" aria-label="${i + 1}세트 ${isBlankSet(x)?blankText(x,fmt):`${lt(x)} ${x.reps}회`} 고치기·지우기"><small>${i + 1}세트${i === fixAt ? ' · 고치는 중' : i === doneHere - 1 ? ' ✓' : ''}${x.type === '웜업' ? ' · 웜업' : ''}</small><b>${isBlankSet(x)?blankText(x,fmt):`${lt(x)} × ${x.reps}`}${setSideTag(x)}</b></button>`).join('')}</div>` : '';
  const {bar, timeCfg} = restTimerHTML(s, mode, cfg, tipOn(db));
  const top = `<section class="rt-top rt-top2${mode === 'off' ? ' off' : ''}">${bar}${timeCfg}${/* 5.21.5 대표님: 아래 비교표 '오늘' 줄과 겹쳐서 위 세트 줄은 고칠 때만(비교표 오늘 칸을 누르면 고치기) */panel === 'fix' ? chips : ''}</section>${panel === 'main' ? setTipHTML(db, s, {same: same && (n.machineId || '') === (s.machineId || ''), cur: n.weight, mode, canW: (n.unit || 'kg') === (last?.unit || 'kg') && n.kind !== 'warm'}) : ''}`;
  /* 2026-12 화면 통일(큰 변경 1): 쉬는 화면의 무게·횟수 칸도 세트 입력과 같은 부품(.qs-steppers) — 근처 무게 칩은 세트 입력에 없어서 뺌 */
  /* 2026-12-08 대표님: 근처 무게 칩은 자주 쓰던 것 → 다음 세트·방금 세트 고치기 두 곳에 같은 모양으로 */const wChips = weightChipsHTML;
  const setCard = (wLabel, who, w, r, step, chips = '', head = '', {unit = 'kg', mid = '', rLabel = '횟수', under = ''} = {}) => `<div class="quick-overlay q-cur">${head}<div class="qs-steppers"><div class="qs-field"><span class="qs-label">${wLabel}</span><div class="qs-row"><button type="button" class="qs-btn" data-rest-w="-${step}" aria-label="${step} 줄이기">−</button><input id="rest-w" type="number" inputmode="decimal" min="0" step="any" value="${esc(w)}" aria-label="${who} 무게"><button type="button" class="qs-btn" data-rest-w="${step}" aria-label="${step} 늘리기">+</button></div><small class="q-conv" id="rest-conv" data-unit="${esc(unit)}">${esc(conv(w, unit, mid))}</small></div><div class="qs-field"><span class="qs-label">${rLabel}</span><div class="qs-row"><button type="button" class="qs-btn" data-rest-r="-1" aria-label="1회 줄이기">−</button><input id="rest-r" type="number" inputmode="numeric" min="1" step="1" value="${esc(r)}" aria-label="${who} 횟수"><button type="button" class="qs-btn" data-rest-r="1" aria-label="1회 늘리기">+</button></div></div></div>${under}${chips}</div>`;
  let body = '';
  if (panel === 'main') {
    const warm = n.kind === 'warm', reps = warm ? [10, 15, 20, 30] : [1, 5, 8, 10, 12, 15];
    const step = historyStep(db, {exerciseId: n.exerciseId, machineId: n.machineId, unit: n.unit || 'kg', equipment: `${nextEx?.equipment || ''} ${nextEx?.name || ''}`, extra: s.sets});
    body = `${same ? '' : `<h3 class="rt-h">다음 운동 · ${esc(nextEx?.name || '')}</h3>`}${famSheet}${machSheet}
        ${setCard(`${weightLabel(same ? machine : null, nextEx)} <span class="qs-unit-t">${unitL}</span>`, '다음 세트', n.weight, n.reps, step, `${wChips(n.weight, n.unit, `${nextEx?.equipment || ""} ${nextEx?.name || ""}`, undefined, step)}<div class="chip-row qs-reps">${reps.map(x => `<button type="button" class="chip small ${Number(n.reps) === x ? 'active' : ''}" data-rest-reps="${x}">${x}회</button>`).join('')}</div>`, `<div class="quick-overlay-head"><h3>${nextNo}세트${wayTag}${warm ? ' <em class="q-wm-tag warm">웜업</em>' : ''}</h3>${sideSegHTML(nModes, n.side || 'both', 'data-rest-nside')}</div>`, {unit: n.unit || 'kg', mid: n.machineId || '', rLabel: nextEx?.repBasis === 'per-side' ? '횟수 · 한쪽 기준' : '횟수', under: cmp /* 2026-12-14 대표님(목업 2안): 입력칸 바로 아래 세트별 기록표 */})}
    ${n.changed ? '<button type="button" class="text-button rt-reset2" id="rest-reset">방금 세트 값으로 되돌리기</button>' : ''}${planBoxHTML(s, planGroups(db, s), {other: 'hidden'})}`;
  } else if (panel === 'fix' && here[fixAt]) {
    const last = here[fixAt], doneHere = fixAt + 1;
    const step = historyStep(db, {exerciseId: last.exerciseId, machineId: last.machineId, unit: last.unit || 'kg', equipment: `${selected?.equipment || ''} ${selected?.name || ''}`, extra: s.sets});
    /* 2026-11-27 고치던 값은 다른 앱에 다녀오거나 앱이 다시 열려도 그대로 */const fd = s.fixDraft?.rowId === last.id ? s.fixDraft : null, fw = fd?.weight ?? last.weight, fr = fd?.reps ?? last.reps, fWarm = fd ? fd.warm : last.type === '웜업', fSide = fd?.side ?? (last.side || 'both'), fU = fd?.unit || last.unit || 'kg', way = fixWay?.(last, fd) || {tag: '', sheet: '', ex: selected};
    body = `
    ${setCard(`${weightLabel(machine, selected)} <span class="qs-unitseg" role="group" aria-label="무게 단위">${['kg','lb','level'].map(u=>`<button type="button" class="${fU===u?'on':''}" data-rest-fix-unit="${u}" aria-pressed="${fU===u}">${u==='level'?'단계':u}</button>`).join('')}</span>`, '방금 세트', fw, fr, step, `${wChips(fw, fU, `${selected?.equipment || ''} ${selected?.name || ''}`, undefined, step)}<div class="chip-row qs-reps">${(fWarm ? [10, 15, 20, 30] : [1, 5, 8, 10, 12, 15]).map(x => `<button type="button" class="chip small ${Number(fr) === x ? 'active' : ''}" data-rest-reps="${x}">${x}회</button>`).join('')}</div>`, `<div class="quick-overlay-head"><h3>${doneHere}세트 고치기${way.tag}</h3><button type="button" class="q-warm${fWarm ? ' on' : ''}" data-rest-fix-warm aria-pressed="${fWarm}"><s aria-hidden="true"></s>웜업</button><button type="button" class="rt-fix-cancel" data-rest-panel="main">취소</button></div>${sideSegHTML(editModes(last.side, way.ex, machine), fSide, 'data-rest-fix-side')}`, {unit: fU, mid: s.machineId || '', rLabel: selected?.repBasis === 'per-side' ? '횟수 · 한쪽 기준' : '횟수'})}
    <input id="rest-memo" class="xs-input q-memo-in" maxlength="60" autocomplete="off" aria-label="이 세트 메모" placeholder="이 세트 메모" value="${esc(fd?.note ?? last.note ?? '')}">${way.sheet}<div class="rt-fix-foot"><button type="button" class="rt-fix-del" id="rest-fix-del">지우기</button><button type="button" class="rt-fire rt-done" id="rest-fix-ok"><b>✓ ${doneHere}세트 고치기</b></button></div>`;
  } else if (panel === 'mach') {
    body = `<button type="button" class="q-back" data-rest-panel="${s.restMachBack === 'weight' ? 'weight' : 'main'}"><span aria-hidden="true">‹</span> 돌아가기</button><h3 class="rt-h">${esc(nextEx?.name || '')} · 머신 바꾸기</h3><div class="rt-exlist">${[{id: '', label: '미지정 / 프리웨이트'}, ...opts].filter((o, i, a) => a.findIndex(x => x.id === o.id) === i).map(o => `<button type="button" class="rt-exopt${o.id === (n.machineId || '') ? ' on' : ''}" data-rest-mach="${esc(o.id)}" aria-pressed="${o.id === (n.machineId || '')}"><b>${esc(o.label)}</b><span aria-hidden="true">${o.id === (n.machineId || '') ? '✓' : '›'}</span></button>`).join('')}</div>`;
  } else if (panel === 'mode') {
    body = `<button type="button" class="q-back" data-rest-panel="main"><span aria-hidden="true">‹</span> 쉬는 화면으로</button><h3 class="rt-h">방식 바꾸기</h3><p class="hint">이 머신에서 할 수 있는 방식만 보여요. 한쪽씩이면 한쪽 무게·한쪽 횟수로 적어요.</p>
    <div class="rt-sides">${(sides.length ? sides : ['both', 'single']).map(k => `<button type="button" class="rt-side ${n.side === k ? 'on' : ''}" data-rest-side="${k}" aria-pressed="${n.side === k}"><b>${SIDE_LABEL[k]}</b><small>${k === 'single' ? '한쪽 무게 · 한쪽 횟수' : k === 'alt' ? '번갈아 · 한쪽 횟수' : '양쪽을 함께'}</small></button>`).join('')}</div>
    <button type="button" class="button rt-ok" id="rest-m-ok">확인</button>`;
  } else if (panel === 'ex' || panel === 'search') {
    const seen = new Set([s.exerciseId]), list = [], parts = (s.targets || []).filter(t => t.startsWith('웨이트:')).map(t => t.slice(4));
    const okPart = x => !parts.length || parts.includes('전신') || parts.includes(x?.part) || (x?.part === '팔' && (parts.includes('이두') || parts.includes('삼두') || parts.includes('전완'))) || (x?.alsoParts || []).some(p => parts.includes(p));
    const add = (key, name) => { if (key && !seen.has(key) && name) { seen.add(key); list.push({key, name}); } };
    for (const q of s.queue || []) add(q, exOf(q)?.name);
    for (const p of planFor(db, s.targets || [], s.date, {workoutId: s.workoutId, keyOf: exKeyOf})) if (okPart(exOf(p.key) || p)) add(p.key, p.name);
    /* 5.1.0 오늘 고른 부위의 운동 먼저(예전엔 하체 날 기록이 가슴·삼두 날에도 섞여 나왔음) */for (const r of recent) if (okPart(exOf(r.exerciseId) || r)) add(r.exerciseId || r.name, r.name);
    if (!parts.length) for (const r of recent) add(r.exerciseId || r.name, r.name);
    const q = String(s.restQuery || '').trim(), sc = x => exSearchScore(q, x), found = q ? catalog.filter(x => sc(x) > 0).sort((a, b) => sc(b) - sc(a)).slice(0, 12) : [];
    body = `<button type="button" class="q-back" data-rest-panel="main"><span aria-hidden="true">‹</span> 쉬는 화면으로</button><h3 class="rt-h">${mode === 'off' ? '다음 운동 고르기' : '다른 운동으로'}</h3><p class="hint">${parts.length ? `오늘 고른 <b>${esc(parts.join('·'))}</b> 운동부터 보여요. ` : ''}고르면 그 운동의 무게·횟수를 정해요.</p>
    ${panel === 'search' ? `<input id="rest-ex-search" type="search" aria-label="다른 운동 찾기" placeholder="운동 검색" value="${esc(q)}" autocomplete="off"><div class="rt-exlist">${found.map((x, i) => `<button type="button" class="rt-exopt" data-rest-ex="${esc(x.id || x.name)}"><span class="rt-num">${i + 1}</span><b>${esc(x.name)}</b><span aria-hidden="true">›</span></button>`).join('') || (q ? '<p class="hint">찾는 운동이 없어요.</p>' : '')}</div>` : `<div class="rt-exlist">${list.slice(0, 10).map((x, i) => `<button type="button" class="rt-exopt" data-rest-ex="${esc(x.key)}"><span class="rt-num">${i + 1}</span><b>${esc(x.name)}</b><span aria-hidden="true">›</span></button>`).join('') || '<p class="hint">최근에 한 운동이 없어요. 아래에서 찾아 주세요.</p>'}<button type="button" class="rt-exopt rt-find" data-rest-panel="search"><span class="rt-num">＋</span><b>다른 운동 찾기</b><span aria-hidden="true">›</span></button></div>`}`;
  } else {
    body = planBoxHTML(s, planGroups(db, s), {other: 'data-rest-panel="ex"'}); /* 2026-11-27 '종목 다시 고르기'는 뺌 → 5.18.16 오늘 계획이 있으면 목록 + [다른 운동][넘어가기] */
  }
  const setCfg = panel === 'main' && cfg === 'set' ? `<div class="rt-cfg rt-cfg-set"><div class="qs-side"><span class="qs-label">단위</span><span class="qs-unitseg" role="group" aria-label="무게 단위">${['kg', 'lb', 'level'].map(u => `<button type="button" class="${(n.unit || 'kg') === u ? 'on' : ''}" data-rest-unit="${u}" aria-pressed="${(n.unit || 'kg') === u}">${u === 'level' ? '단계' : u}</button>`).join('')}</span></div>${pills || machLine('weight')}<div class="qs-side"><span class="qs-label">웜업</span><button type="button" class="q-warm${n.kind === 'warm' ? ' on' : ''}" data-rest-warm aria-pressed="${n.kind === 'warm'}"><s aria-hidden="true"></s>이번 세트 웜업</button></div></div>` : '';
  return `<div class="rest-screen mode-${mode}">${/* 5.22.2 대표님: 타이머만 붙어 있으면 붕 떠 보임 → 종목 이름 줄까지 함께 위에 고정 */''}<div class="rt-stick">${head}${setCfg}${ssBar}${top}</div><section class="rt-bottom">${body}</section>${panel === 'main' ? `<div class="rt-go-row">${mode === 'off' ? '' : `<button type="button" class="rt-stop" data-rest-stop aria-label="${s.rest.stop ? '휴식 재개' : '휴식 종료'}"><span aria-hidden="true">${s.rest.stop ? '▶' : '⏹'}</span>${s.rest.stop ? '휴식 재개' : '휴식 종료'}</button>`}${fire}${other}</div>` : ''}</div>`;
}

// 1초에 4번: 숫자·초침·진행 고리를 다시 그리고, 지정한 시간이 되면 한 번 알린다(다시 그리지 않음)
export function restTick(onAlarm){
  /* 2026-12-15 오늘 세트 칩이 많으면 새로 그릴 때 최근(또는 고치는) 세트가 보이게 */const cs = typeof document !== 'undefined' && document.querySelector?.('.rt-sets:not([data-sc])'); if (cs) { cs.dataset.sc = '1'; const t = cs.querySelector('.sel') || cs.lastElementChild; if (t) cs.scrollLeft = t.offsetLeft + t.offsetWidth - cs.clientWidth + 4; }
  const el = typeof document !== 'undefined' && document.getElementById('rt-dial'); if (!el) return;
  const at = Number(el.dataset.at), stop = Number(el.dataset.stop) || 0, target = stop ? 0 : Number(el.dataset.target), sec = Math.max(0, ((stop || Date.now()) - at) / 1000), s = Math.floor(sec);
  const d = document.getElementById('rt-digits'); if (d) d.textContent = clock(s);
  const frac = target ? Math.min(1, sec / target) : (sec % 60) / 60;
  /* 5.1.0 초침과 고리를 같은 기준으로(예전: 초침은 1분 한 바퀴, 고리는 목표까지라 따로 놀았음). 목표를 넘기면 초침은 숨기고 고리 색만 바뀐다 */const hand = document.getElementById('rt-hand'); if (hand) { hand.style.transform = `rotate(${frac * 360}deg)`; hand.style.opacity = target && sec >= target ? '0' : '1'; }
  /* 5.21.5 타이머 C: 칸이 왼쪽부터 차오름 */const fill = document.getElementById('rt-fill'); if (fill) fill.style.width = `${(frac * 100).toFixed(1)}%`;
  const prog = document.getElementById('rt-prog'); if (prog) prog.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);
  const g = document.getElementById('rt-goal'), over = target > 0 && sec >= target;
  el.classList.toggle('over', over);
  if (g && target) g.textContent = el.classList.contains('rt-fillbar') ? (over ? `+${clock(s - target)}` : `/ ${clock(target)}`) : over ? `목표보다 +${clock(s - target)}` : `${clock(target - s)} 남음`;/* 2026-11-27: 목표는 아래 칩에 이미 켜져 있음 */
  if (over && !el.dataset.alerted) { el.dataset.alerted = '1'; onAlarm?.(); }
}
// 2026-11-27 대표님: 휴식이 끝나면 트레이너가 박수 쳐 주듯 '짝짝짝' 세 번(남은 초 알림 없음). 소리는 타이머 오른쪽 위 버튼으로 켜고 끔(이 기기에 기억), 진동은 그대로.
const SND_KEY = 'mylogue.restSound';
export const restSoundOn = () => { try { return globalThis.localStorage?.getItem(SND_KEY) !== 'off'; } catch { return true; } };
export const setRestSound = on => { try { globalThis.localStorage?.setItem(SND_KEY, on ? 'on' : 'off'); } catch {} };
export const restSoundButton = () => { const on = restSoundOn(); return `<button type="button" class="rt-snd${on ? '' : ' off'}" data-rest-sound aria-pressed="${on}" aria-label="휴식 끝 소리 ${on ? '끄기' : '켜기'}" title="휴식 끝 박수 소리">${on ? '🔊' : '🔇'}</button>`; };
export function clapSound(){
  const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
  const ctx = new A(), len = Math.floor(ctx.sampleRate * 0.2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const clap = t0 => { [0, 0.011, 0.022].forEach((o, k) => { const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), t = t0 + o, tail = k === 2 ? 0.14 : 0.01;
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.9; hp.type = 'highpass'; hp.frequency.value = 500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.008 + tail);
    src.connect(bp).connect(hp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + 0.2); }); };
  const now = ctx.currentTime + 0.03; [0, 0.3, 0.6].forEach(x => clap(now + x));
  setTimeout(() => ctx.close?.(), 1500);
}
export function restAlarm(){
  try { navigator.vibrate?.([220, 120, 220, 120, 320]); } catch {}
  try { if (restSoundOn()) clapSound(); } catch {}
}

// 4.23.0 화면이 꺼지거나 다른 앱에 있어도 휴식 끝을 알린다.
//  - 안드로이드 앱: 끝나는 시각에 기기 알림을 예약(화면이 꺼져도 울림). 휴식이 바뀌거나 끝나면 취소.
//  - 웹: 탭이 뒤에 있을 때 시간이 되면 알림(브라우저가 허락한 경우만).
const REST_NOTI_ID = 5102;
let notif = null;
function nativeNotif(){
  if (!globalThis.Capacitor?.isNativePlatform?.()) return null;
  try { notif = notif || globalThis.Capacitor.registerPlugin?.('LocalNotifications') || null; } catch { notif = null; }
  return notif;
}
export async function askRestNoticePermission(){
  const n = nativeNotif();
  if (n) { try { const p = await n.checkPermissions(); if (p.display !== 'granted') await n.requestPermissions(); } catch {} return; }
  try { if (globalThis.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch {}
  try { (await import('./push.js')).ensurePush(); } catch {} /* 5.13.34 허용했으면 이 기기를 서버 알림에 등록 */
}
// 4.27.0 전수검사 AA-04: 정확 알람('알람 및 리마인더')이 허용되지 않았으면 예약할 때마다 설정 화면이 떠 세트 기록이 끊겼다.
// 허용돼 있을 때만 정확 알람으로, 아니면 일반 알람(화면이 꺼져 있으면 조금 늦을 수 있음)으로 예약한다.
export async function exactAllowed(n){ try { const r = await n.checkExactNotificationSetting?.(); return r ? r.exact_alarm === 'granted' : true; } catch { return false; } }
export async function scheduleRestNotice(atMs, body){
  const n = nativeNotif(); if (!n) { /* 5.13.34 웹: 서버에 예약(폰이 꺼져 있어도 제시간) */ import('./push.js').then(m => m.pushRest(atMs, body)).catch(() => {}); return; }
  try { await n.cancel({notifications: [{id: REST_NOTI_ID}]}); if (atMs > Date.now() + 1000) await n.schedule({notifications: [{id: REST_NOTI_ID, title: '휴식 끝 · 마이로그', body, schedule: {at: new Date(atMs), allowWhileIdle: true}, isExactNotification: await exactAllowed(n)}]}); } catch {}
}
export async function cancelRestNotice(){ const n = nativeNotif(); if (!n) { import('./push.js').then(m => m.cancelPushRest()).catch(() => {}); return; } try { await n.cancel({notifications: [{id: REST_NOTI_ID}]}); } catch {} }
/* 5.13.34 대표님: 앱으로 들어오면 마이로그 알림(휴식 끝·메이트)은 알림센터에서 지운다 */
export async function clearDeliveredNotices(){
  try { const n = nativeNotif(); if (n?.removeAllDeliveredNotifications) await n.removeAllDeliveredNotifications(); } catch {}
  try { const r = await navigator.serviceWorker?.getRegistration?.(); const list = await r?.getNotifications?.() || []; for (const x of list) if (!x.tag || /^mylogue-/.test(x.tag)) x.close(); } catch {}
}
// 웹: 탭이 뒤에 있을 때만(앞에 있으면 화면 안 알림으로 충분)
export function webRestNotice(body){
  try {
    if (nativeNotif() || typeof document === 'undefined' || document.visibilityState !== 'hidden') return;
    try { if (JSON.parse(localStorage.getItem('mylogue.push') || '{}').hash) return; } catch {} /* 서버 알림이 오니 두 번 띄우지 않음 */
    if (!globalThis.Notification || Notification.permission !== 'granted') return;
    const show = r => r?.showNotification ? r.showNotification('휴식 끝 · 마이로그', {body, tag: 'mylogue-rest', renotify: true, silent: true, icon: './icon-192.png', badge: './badge-96.png'/* 5.13.52: 앱이 직접 띄우는 휴식 알림도 작은 아이콘을 실루엣으로 */}) : new Notification('휴식 끝 · 마이로그', {body, silent: true});
    if (navigator.serviceWorker?.ready) navigator.serviceWorker.ready.then(show).catch(() => show(null)); else show(null);
  } catch {}
}
// 알림 문구: 다음 세트
export function restNoticeBody(name, n){ if (n?.easy) return `${name || '다음 세트'} 준비됐어요`; return `${name || '다음 세트'} 준비됐어요 · ${fmt(n?.weight)}${unitText(n?.unit) || 'kg'} × ${n?.reps ?? ''}회. 🔥 버튼을 눌러 시작해요`; }
