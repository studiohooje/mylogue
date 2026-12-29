// 5.13.45 대표님(목업 확정): 선택 기록(음주·약·영양제)과 실험실(테스터: 비우기), 타임라인 필터.
// - 저장은 모두 설정(settings) 안에 둔다: 예전 버전 앱도 모르는 설정 칸은 그대로 받아서, 업데이트 안 된 기기에서도 동기화가 멈추지 않는다.
//   · settings.extraTracks: ['drink','meds'] (기본 꺼짐)  · settings.labs: {bowel:true} (테스터만 보임)
//   · settings.supps: {items:[{id,name}], combos:[{id,time,items:[id],remind}]}  · settings.timelineFilter
//   · settings['xlog:YYYY-MM-DD']: {supp:{묶음id:{at,taken:[id]}}, drink:[…], bowel:[…]}  — 날짜마다 한 칸
// - 식단 점수·합계·분석에는 넣지 않는다. 메이트·코치·AI로 보내지 않는다.
// 이 파일은 app.js를 import하지 않는다.
import {usesShots, shotsOn, shotName} from './shots.js';
import {eatDecide, eatSheetHTML, eatTitle, openEat} from './eat-when.js';
import {$s, $f} from './app-state.js';
import {cloudState} from './cloud-sync.js';
import {isAdminUser} from './admin.js';
import {PG_ICON} from './page-more.js';
import {ensurePush, syncSuppPush, suppDonePush} from './push.js';
import {kg1} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const p2 = n => String(n).padStart(2, '0');
const nowHM = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${PG_ICON[k] || ''}</svg>`;
const OCHRE = '#c9a265', SUP = '#9fd8b2', DRINK = '#e8a3c0';

// ── 누가 무엇을 쓰나 ──
export const isTester = () => isAdminUser(cloudState.user) || cloudState.tester === true;
export const extraOn = (db, k) => (db?.settings?.extraTracks || []).includes(k);
export const labOn = (db, k) => isTester() && !!db?.settings?.labs?.[k];
const setSettings = patch => { $s.db = $f.save({...$s.db, settings: {...$s.db.settings, ...patch}}); };

// ── 날짜별 기록 ──
const DK = d => `xlog:${d}`;
export function dayLog(db, d){ const v = db?.settings?.[DK(d)] || {}; return {supp: {...(v.supp || {})}, drink: [...(v.drink || [])], bowel: [...(v.bowel || [])]}; }
function putDay(d, log){ const s = {...$s.db.settings}; if(!Object.keys(log.supp).length && !log.drink.length && !log.bowel.length) delete s[DK(d)]; else s[DK(d)] = log; $s.db = $f.save({...$s.db, settings: s}); }

/* 6.15.0 작은 기록도 지운 뒤 되돌리기 */
function undoLog(kind, date, old){ $f.toastUndo('지웠어요.', () => { const log = dayLog($s.db, date); if(old) log[kind] = [...log[kind], old].sort((a, b) => a.time.localeCompare(b.time)); putDay(date, log); $f.render(); }); }

// ── 약·영양제 묶음 ──
export function supps(db){ const s = db?.settings?.supps || {}; return {items: Array.isArray(s.items) ? s.items : [], combos: (Array.isArray(s.combos) ? s.combos : []).slice().sort((a, b) => String(a.time).localeCompare(String(b.time)))}; }
const itemName = (sp, id) => sp.items.find(x => x.id === id)?.name || '';
const comboNames = (sp, c, ids = c.items) => (ids || []).map(id => itemName(sp, id)).filter(Boolean);
// 다음 알림 시각(ms): 오늘 그 시각이 지났으면 내일
export function nextAt(time, now = new Date()){ const [h, m] = String(time).split(':').map(Number); const d = new Date(now); d.setHours(h || 0, m || 0, 0, 0); if(d <= now) d.setDate(d.getDate() + 1); return d.getTime(); }
export function syncSupps(db = $s.db){ const sp = supps(db); if(!extraOn(db, 'meds')) return syncSuppPush([]).catch(() => {}); return syncSuppPush(sp.combos.filter(c => c.remind).map(c => ({id: c.id, at: nextAt(c.time), sig: `${c.time}|${comboNames(sp, c).join(',')}`, body: comboNames(sp, c).join(' · ') || '영양제'}))).catch(() => {}); }

// ── 타임라인 필터 ──
export const SCHED_SUBS = [['dday', 'D-day'], ['measure', '인바디 예정'], ['closed', '센터 휴관'], ['meal', '외식·회식'], ['med', '약'], ['period', '생리 주기'], ['etc', '기타']];
export function tlFilter(db){ const f = db?.settings?.timelineFilter || {}; return {workout: f.workout ?? true, meal: f.meal ?? true, body: !!f.body, meds: !!f.meds, drink: !!f.drink, bowel: !!f.bowel, coach: !!f.coach, schedAll: !!f.schedAll, sched: {...(usesShots(db) ? {med: true} : {})/* 주사 일정이 있으면 처음부터 보이게 */, ...(f.sched || {})}}; }
const schedKey = e => e.kind === 'dday' ? 'dday' : e.kind === 'measure' ? 'measure' : e.kind === 'closed' ? 'closed' : e.kind === 'meal' ? 'meal' : e.kind === 'med' ? 'med' : e.kind === 'period' ? 'period' : 'etc';
export const schedShown = (db, e) => { const f = tlFilter(db); return f.schedAll || !!f.sched[schedKey(e)]; };
export const tlCount = db => { const f = tlFilter(db); return ['workout', 'meal', 'body', 'meds', 'drink', 'bowel', 'coach'].filter(k => f[k]).length + (f.schedAll ? 1 : Object.values(f.sched).filter(Boolean).length); };

// ── 타임라인 얇은 줄 ──
// 대표님: 식단·운동이 주인공 — 나머지는 얇은 한 줄(위아래 여유, 가운데 정렬), 모든 줄에 ⋯, 예정이면 같은 '예정' 표시 + 시각 바로 앞 같은 버튼
export function slimRow({cls = '', ico = '', color = '#9aa7b8', title, sub = '', time = '', planned = false, confirm = '', confirmText = '먹었어요', more = ''}){
  return `<div class="tl3-step tl3-ev tl3-slim ${cls}${planned ? ' is-plan' : ''}" style="--mc:${color}"><span class="tl3-axis"><span class="tl3-ico">${ico}</span></span><div class="tl3-body"><div class="tl-ev"><b>${esc(title)}${planned ? '<span class="plan-badge">예정</span>' : ''}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${confirm ? `<button type="button" class="tl-confirm tl-ok" ${confirm}>${confirmText}</button>` : ''}<time>${esc(time)}</time>${more ? `<button type="button" class="tl-more" ${more} aria-label="${esc(title)} 고치기">⋯</button>` : ''}</div></div></div>`;
}
// 그날 타임라인에 끼울 줄: [{at, html}]
export function extraRows(db, date, today, events = []){
  const f = tlFilter(db), log = dayLog(db, date), out = [], at = t => `${date}T${t}:00`;
  if(extraOn(db, 'meds') && f.meds){
    const sp = supps(db);
    for(const c of sp.combos){ const done = log.supp[c.id]; if(!done && date < today) continue; const names = comboNames(sp, c, done?.taken || c.items); if(!names.length) continue;
      out.push({at: at(done?.at || c.time), html: slimRow({cls: 'tl3-supp', ico: svg('pill'), color: SUP, title: '영양제', sub: names.join(' · '), time: done?.at || c.time, planned: !done, confirm: !done ? `data-xs-take="${esc(c.id)}" data-xs-date="${esc(date)}"` : '', more: `data-xs-open="take" data-xs-id="${esc(c.id)}" data-xs-date="${esc(date)}"`})}); }
  }
  if(f.schedAll || f.sched.med) for(const x of shotsOn(db, date, events)) out.push({at: x.time ? at(x.time) : '', html: slimRow({cls: 'tl3-shot', ico: svg('pill'), color: SUP, title: shotName(x), time: x.time || '종일', planned: !x.done, confirm: !x.done && date <= today ? `data-shot-done="${esc(x.ev)}" data-shot-date="${esc(date)}"` : '', confirmText: '맞았어요', more: `data-shot-more="${esc(x.ev)}" data-shot-date="${esc(date)}"`})});
  if(extraOn(db, 'drink') && f.drink) for(const x of log.drink) out.push({at: at(x.time), html: slimRow({cls: 'tl3-drink', ico: svg('drink'), color: DRINK, title: '음주', sub: `${x.kind} ${x.amount}${x.unit}`, time: x.time, more: `data-xs-open="drink" data-xs-id="${esc(x.id)}" data-xs-date="${esc(date)}"`})});
  if(labOn(db, 'bowel') && f.bowel) for(const x of log.bowel) out.push({at: at(x.time), html: slimRow({cls: 'tl3-gut', ico: svg('gut'), color: OCHRE, title: '비우기', time: x.time, more: `data-xs-open="bowel" data-xs-id="${esc(x.id)}" data-xs-date="${esc(date)}"`})});
  if(f.body) for(const b of (db.body || []).filter(x => x.date === date && Number(x.weight) > 0)){ const t = String(b.loggedAt || '').slice(11, 16) || '07:00'; out.push({at: at(t), html: slimRow({cls: 'tl3-body-w', ico: svg('scale'), color: '#8ce4e0', title: '수치', sub: `${kg1(b.weight)}kg${b.bodyFat != null ? ` · 체지방 ${kg1(b.bodyFat)}%` : ''}`, time: t, more: `data-body-edit="${esc(b.id)}"`})}); }
  return out;
}
// 타임라인 머리 오른쪽: 필터 · (일정 ›) · 비우기 ›
/* 5.13.46 대표님: 캡슐 없이 글자로, 순서는 +비우기 · 필터 · 일정 › */
export const headerExtrasHTML = db => `<button type="button" class="tl-filter" data-xs-open="filter" aria-label="타임라인에 보일 것 고르기">${svg('filter')}필터</button>`; /* 5.13.53 대표님: 캡슐만 없애고 필터 아이콘은 남김 */
/* 6.0.1 대표님: 홈 위쪽 상자는 빼고, 켜 둔 음주·영양제도 비우기처럼 이 줄의 글자로 */
export const headerAddHTML = db => inputMenuItems(db).map(([id, label]) => `<button type="button" class="tl-gut-link xa-${id}" data-xs-open="${id}" aria-label="${label} 남기기">+${label}</button>`).join('');

// ── 입력 메뉴에 더할 항목 ──
export const inputMenuItems = db => [...(extraOn(db, 'drink') ? [['drink', '음주', 'drink']] : []), ...(extraOn(db, 'meds') ? [['supps', '영양제', 'pill']] : []), ...(labOn(db, 'bowel') ? [['bowel', '비우기', 'gut']] : [])];
export const iconSVG = k => `<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true">${PG_ICON[k] || ''}</svg>`;

// ── 설정 칸 ──
export const extraPrefHTML = db => `<div class="pref-item" id="pref-extra"><div><b>더 기록하기 · 선택<i class="i-tip" tabindex="0" title="켠 것만 입력 메뉴와 타임라인 필터에 나와요. 식단 점수·분석에는 넣지 않고, 메이트·코치에게 보내지 않아요">ⓘ</i></b></div><div class="pref-chips">${[['drink', '음주'], ['meds', '약·영양제'], ['water', '물'], ['fast', '단식']].map(([k, t]) => `<button type="button" class="${extraOn(db, k) ? 'on' : ''}" data-xs-extra="${k}" aria-pressed="${extraOn(db, k)}">${t}</button>`).join('')}</div>${extraOn(db, 'fast') ? `<div class="pref-chips xs-fastgoal"><span>단식 목표</span>${[12, 14, 16, 18].map(h => `<button type="button" class="${fastGoal(db) === h ? 'on' : ''}" data-xs-fastgoal="${h}" aria-pressed="${fastGoal(db) === h}">${h}시간</button>`).join('')}</div>` : ''}</div>`;
export const testerRowHTML = () => isTester() ? '<button type="button" class="xs-row xs-tester" data-xs-open="lab"><span><b>테스터 계정</b><small>실험실</small></span><span class="xs-go">›</span></button>' : '';

// ── 창 ──
const chips = (list, cur, attr, multi = false) => `<div class="xs-chips">${list.map(([v, t]) => { const on = multi ? (cur || []).includes(v) : cur === v; return `<button type="button" class="${on ? 'on' : ''}" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(t)}</button>`; }).join('')}</div>`;
const whenChips = (x, minus = [30, 60]) => `<div class="xs-chips">${[['now', '지금'], ...minus.map(m => [`-${m}`, m >= 60 ? `−${m / 60}시간` : `−${m}분`])].map(([v, t]) => `<button type="button" class="${x.when === v ? 'on' : ''}" data-xs-when="${v}">${t}</button>`).join('')}<label class="xs-time"><input type="time" id="xs-time" data-no-when value="${esc(x.time)}" aria-label="시각 고르기"></label></div>`;
const DRINK_KINDS = ['소주', '맥주', '와인', '막걸리', '하이볼', '기타'];
export function extrasModal(wrap){
  const x = $s.xs || {}, db = $s.db, today = $f.today();
  if(x.kind === 'filter'){ const f = tlFilter(db), on = k => f[k] ? 'on' : '';
    const rec = [['workout', '운동'], ['meal', '식단'], ['body', '수치'], ['meds', '약·영양제'], ['drink', '음주'], ...(isTester() ? [['bowel', '비우기']] : [])]; /* 5.13.46 대표님: 필터에서 늘 보이게 — 아직 안 켠 기록이면 누를 때 같이 켬 */
    const shown = k => !!f[k] && (k === 'meds' || k === 'drink' ? extraOn(db, k) : k === 'bowel' ? labOn(db, 'bowel') : true);
    return wrap('타임라인에 보일 것', `<div class="xs-body"><h4>기록</h4><div class="xs-chips">${rec.map(([k, t]) => `<button type="button" class="${shown(k) ? 'on' : ''}" data-xs-tf="${k}" aria-pressed="${shown(k)}">${t}</button>`).join('')}</div><h4>일정</h4><div class="xs-chips"><button type="button" class="${f.schedAll ? 'on' : ''}" data-xs-tf="schedAll" aria-pressed="${f.schedAll}">일정 전체</button><button type="button" class="more" data-xs-schedmore aria-expanded="${!!x.more}">더 보기 ${x.more ? '⌃' : '⌄'}</button></div>${x.more ? `<div class="xs-sub">${SCHED_SUBS.map(([k, t]) => { const v = f.schedAll || !!f.sched[k]; return `<button type="button" class="${v ? 'on' : ''}" data-xs-tfs="${k}" aria-pressed="${v}">${t}</button>`; }).join('')}</div>` : ''}<h4>그 밖에</h4><div class="xs-chips"><button type="button" class="${on('coach')}" data-xs-tf="coach" aria-pressed="${f.coach}">코치 수업</button></div><p class="hint xs-note">고른 것은 계정에 저장돼요. 다른 기기에서도 같아요.</p></div>`, 'xs-sheet');
  }
  if(x.kind === 'supps'){ const sp = supps(db);
    return wrap('약·영양제', `<div class="xs-body">${sp.combos.map(c => `<button type="button" class="xs-combo" data-xs-combo="${esc(c.id)}"><time>${esc(c.time)}</time><span>${esc(comboNames(sp, c).join(' · ') || '비어 있어요')}</span><i class="${c.remind ? 'on' : ''}" aria-label="${c.remind ? '알림 켜짐' : '알림 꺼짐'}">${svg('bell')}</i></button>`).join('') || '<p class="hint">먹는 시각마다 묶음을 만들어 두면, 그 시각에 한 번에 먹었어요를 누를 수 있어요.</p>'}<button type="button" class="xs-add" data-xs-combo="new">＋ 묶음 더하기</button><p class="hint xs-note">종이 켜진 묶음은 그 시각에 알려 드려요. 안 누르면 30분 뒤 한 번 더.</p></div>`, 'xs-sheet');
  }
  if(x.kind === 'combo'){ const sp = supps(db), sel = x.items || [], rest = sp.items.filter(i => !sel.includes(i.id));
    const [h, m] = String(x.time || '09:00').split(':').map(Number), follow = `${p2(((h * 60 + m + 30) / 60 | 0) % 24)}:${p2((m + 30) % 60)}`;
    return wrap(x.id ? '묶음 고치기' : '새 묶음', `<div class="xs-body"><h4>언제</h4><input type="time" id="xs-ctime" class="xs-input" data-no-when value="${esc(x.time || '09:00')}"><h4>들어갈 것 <small>누르면 빠져요</small></h4><div class="xs-chips">${sel.map(id => `<button type="button" class="tag" data-xs-rm="${esc(id)}">${esc(itemName(sp, id))} <em>×</em></button>`).join('') || '<p class="hint">아래에서 골라 주세요.</p>'}</div><h4>내 목록에서 더하기</h4><div class="xs-chips">${rest.map(i => `<button type="button" data-xs-add="${esc(i.id)}">${esc(i.name)}</button>`).join('')}</div><div class="xs-newrow"><input id="xs-newitem" class="xs-input" maxlength="30" placeholder="새로 더하기 · 예: 오메가3" autocomplete="off"><button type="button" class="xs-mini" data-xs-newitem>더하기</button></div><button type="button" class="xs-row" data-xs-remind aria-pressed="${!!x.remind}"><span><b>알림</b><small>${esc(x.time || '09:00')}에 한 번, 안 누르면 ${follow}에 한 번 더</small></span><i class="xs-sw${x.remind ? ' on' : ''}"></i></button><button type="button" class="xs-save" data-xs-csave>저장</button>${x.id ? '<button type="button" class="text-button xs-del" data-xs-cdel>이 묶음 지우기</button>' : ''}</div>`, 'xs-sheet');
  }
  if(x.kind === 'take'){ const sp = supps(db), c = sp.combos.find(k => k.id === x.id); if(!c) return wrap('영양제', '<p class="hint">이 묶음을 찾지 못했어요.</p>');
    const done = dayLog(db, x.date).supp[c.id], taken = x.taken || done?.taken || c.items;
    return wrap(`${c.time} 영양제`, `<div class="xs-body">${c.items.map(id => { const on = taken.includes(id); return `<button type="button" class="xs-chk${on ? ' on' : ''}" data-xs-tick="${esc(id)}" aria-pressed="${on}"><i>${on ? '✓' : ''}</i>${esc(itemName(sp, id))}</button>`; }).join('')}<button type="button" class="xs-save" data-xs-takesave>${done ? '고친 대로 저장' : `먹었어요 · ${taken.length}개`}</button>${done ? '<button type="button" class="text-button xs-del" data-xs-untake>먹은 걸로 하지 않기</button>' : ''}<button type="button" class="text-button xs-link" data-xs-open="supps">묶음 관리</button></div>`, 'xs-sheet');
  }
  if(x.kind === 'drink') return wrap(x.id ? '음주 고치기' : '음주', `<div class="xs-body"><h4>무엇을</h4>${chips(DRINK_KINDS.map(k => [k, k]), x.dk, 'data-xs-dk')}<h4>얼마나</h4><div class="xs-step"><button type="button" data-xs-da="-1" aria-label="줄이기">−</button><b>${x.amount}<small>${esc(x.unit)}</small></b><button type="button" data-xs-da="1" aria-label="늘리기">+</button></div>${chips([['잔', '잔'], ['병', '병']], x.unit, 'data-xs-du')}<h4>언제</h4>${whenChips(x, [60, 120])}<button type="button" class="xs-save" data-xs-dsave>저장</button>${x.id ? '<button type="button" class="text-button xs-del" data-xs-ddel>지우기</button>' : ''}</div>`, 'xs-sheet');
  if(x.kind === 'bowel') return wrap(x.id ? '비우기 고치기' : '비우기', `<div class="xs-body xs-gut"><h4>언제</h4>${whenChips(x)}<h4>양</h4>${chips([['적음', '적음'], ['보통', '보통'], ['많음', '많음']], x.amount, 'data-xs-ba')}<h4>도움받았나요 <small>선택</small></h4>${chips([['아니요', '아니요'], ['마시는 것', '마시는 것'], ['약', '약'], ['관장', '관장']], x.help, 'data-xs-bh')}<h4>특이사항 <small>여러 개 · 선택</small></h4>${chips(['시원함', '설사', '잔변감', '힘줌', '배 아픔', '가스 많음', '피가 보임'].map(k => [k, k]), x.notes, 'data-xs-bn', true)}${(x.notes || []).includes('피가 보임') ? '<p class="hint xs-warn">여러 번 보이면 진료를 받아 보세요.</p>' : ''}<button type="button" class="xs-save" data-xs-bsave>${x.id ? '고친 대로 저장' : '남기기'}</button>${x.id ? '<button type="button" class="text-button xs-del" data-xs-bdel>지우기</button>' : ''}</div>`, 'xs-sheet');
  if(x.kind === 'eatwhen') return wrap(eatTitle(x), eatSheetHTML(x, today));
  if(x.kind === 'fastall') return wrap('단식 기록', fastAllHTML(db, today, x.n || 30));
  if(x.kind === 'lab') return wrap('실험실', `<div class="xs-body"><button type="button" class="xs-row" data-xs-lab="bowel" aria-pressed="${!!db.settings?.labs?.bowel}"><span><b>비우기</b><small>켜면 입력 메뉴·타임라인에서 남길 수 있어요</small></span><i class="xs-sw${db.settings?.labs?.bowel ? ' on' : ''}"></i></button><p class="hint xs-note">실험실 기록은 메이트·코치·AI로 보내지 않아요.</p></div>`, 'xs-sheet');
  return '';
}

// ── 창 열기 ──
const whenTime = (when, minus = 0) => when === 'now' ? nowHM() : nowHM(new Date(Date.now() + Number(when) * 60e3));
export function openXs(kind, {id = '', date = ''} = {}){
  const db = $s.db, d = date || $s.selectedDate || $f.today(), log = dayLog(db, d);
  if(kind === 'drink'){ const r = id ? log.drink.find(x => x.id === id) : null; $s.xs = {kind, id: r ? id : '', date: d, dk: r?.kind || '소주', amount: r?.amount ?? 1, unit: r?.unit || '잔', time: r?.time || nowHM(), when: r ? '' : 'now'}; }
  else if(kind === 'bowel'){ const r = id ? log.bowel.find(x => x.id === id) : null; $s.xs = {kind, id: r ? id : '', date: d, amount: r?.amount || '보통', help: r?.help || '아니요', notes: r?.notes || [], time: r?.time || nowHM(), when: r ? '' : 'now'}; }
  else if(kind === 'take') $s.xs = {kind, id, date: d};
  else if(kind === 'combo'){ const c = supps(db).combos.find(k => k.id === id); $s.xs = c ? {kind, id, time: c.time, items: [...c.items], remind: !!c.remind} : {kind, id: '', time: nowHM().slice(0, 3) + '00', items: [], remind: true}; }
  else $s.xs = {kind};
  $s.modal = 'xs'; $f.render();
}

function takeSupp(c, day, at, taken, today){ const log = dayLog($s.db, day); log.supp[c.id] = {at, taken}; putDay(day, log); if(day === today) suppDonePush(c.id, nextAt(c.time, new Date(new Date().setHours(0, 0, 0, 0)))).catch(() => {}); $f.render(); $f.toast(`${at}에 먹은 걸로 적었어요 ✓`); }
// ── 누르기 ──
const readTime = () => { const v = document.getElementById('xs-time')?.value; return /^\d\d:\d\d$/.test(v || '') ? v : ''; };
export async function extrasClick(t){
  const d = t.dataset || {}, x = $s.xs || {}, db = $s.db, today = $f.today();
  if(d.xsOpen !== undefined){ openXs(d.xsOpen, {id: d.xsId || '', date: d.xsDate || ''}); return true; }
  if(d.xsExtra){ const cur = db.settings?.extraTracks || [], on = !cur.includes(d.xsExtra); setSettings({extraTracks: on ? [...cur, d.xsExtra] : cur.filter(k => k !== d.xsExtra), ...(on ? {timelineFilter: {...(db.settings?.timelineFilter || {}), [d.xsExtra]: true}} : {})})/* 5.13.46 켜면 타임라인에도 바로 보이게 */; if(d.xsExtra === 'meds') syncSupps(); $f.render(); $f.toast(on ? (d.xsExtra === 'water' || d.xsExtra === 'fast' ? `${d.xsExtra === 'water' ? '물' : '단식'}을 켰어요. 홈 기록 버튼 아래에 생겨요.` : `${d.xsExtra === 'meds' ? '약·영양제' : '음주'}를 켰어요. 입력 메뉴에서 남길 수 있어요.`) : '껐어요. 남긴 기록은 그대로 있어요.'); return true; }
  /* 5.20.0 물 한 번 누르기 · 단식 시작/끝 */
  if(d.xsWater){ const day = d.xsDate || today, w = {...(db.settings?.water || {})}; w[day] = Math.max(0, (Number(w[day]) || 0) + Number(d.xsWater)); if(!w[day]) delete w[day]; setSettings({water: w}); $f.render(); return true; }
  if(d.xsFastToggle !== undefined){ $s.fastOpen = !$s.fastOpen; $s.fastGoalOpen = false; $f.render(); return true; }
  if(d.xsFastAll !== undefined){ openXs('fastall'); return true; }
  if(d.xsFastMore !== undefined){ $s.xs = {...x, n: (x.n || 30) + 30}; $f.render(); return true; }
  if(d.xsFastgoalOpen !== undefined){ $s.fastGoalOpen = !$s.fastGoalOpen; $f.render(); return true; }
  if(d.xsFastgoal){ setSettings({fastGoal: Number(d.xsFastgoal)}); $s.fastGoalOpen = false; $f.render(); $f.toast(`단식 목표를 ${d.xsFastgoal}시간으로 바꿨어요.`); return true; }
  if(d.xsLab){ const labs = {...(db.settings?.labs || {})}; labs[d.xsLab] = !labs[d.xsLab]; setSettings({labs, ...(labs[d.xsLab] ? {timelineFilter: {...(db.settings?.timelineFilter || {}), [d.xsLab]: true}} : {})}); $f.render(); return true; }
  // 필터
  if(d.xsTf){ const f = {...(db.settings?.timelineFilter || {})}, cur = tlFilter(db), k = d.xsTf;
    if((k === 'meds' || k === 'drink') && !extraOn(db, k)){ f[k] = true; setSettings({timelineFilter: f, extraTracks: [...(db.settings?.extraTracks || []), k]}); if(k === 'meds') syncSupps(); $f.render(); $f.toast(k === 'meds' ? '약·영양제 기록을 켰어요. 입력 메뉴 › 영양제에서 묶음을 만들어요.' : '음주 기록을 켰어요. 입력 메뉴 › 음주에서 남겨요.'); return true; }
    if(k === 'bowel' && !labOn(db, 'bowel')){ f[k] = true; setSettings({timelineFilter: f, labs: {...(db.settings?.labs || {}), bowel: true}}); $f.render(); return true; }
    f[k] = !cur[k]; setSettings({timelineFilter: f}); $f.render(); return true; }
  if(d.xsTfs){ const f = {...(db.settings?.timelineFilter || {})}, cur = tlFilter(db), sched = {...cur.sched}; if(cur.schedAll){ for(const [k] of SCHED_SUBS) sched[k] = true; f.schedAll = false; } sched[d.xsTfs] = !sched[d.xsTfs]; f.sched = sched; setSettings({timelineFilter: f}); $f.render(); return true; }
  if(d.xsSchedmore !== undefined){ $s.xs = {...x, more: !x.more}; $f.render(); return true; }
  // 먹었어요(묶음 통째로)
  if(d.xsTake){ const sp = supps(db), c = sp.combos.find(k => k.id === d.xsTake); if(!c) return true; const day = d.xsDate || today, dec = eatDecide(day, c.time, today);
    /* 5.21.0 대표님: 예정보다 늦게(30분 넘게) 눌렀거나 지난 날이면 언제 먹었는지 묻는다 */
    if(dec.ask){ openEat({what: 'supp', id: c.id, date: day, planned: c.time, label: `${c.time} 영양제`, taken: x.kind === 'take' && x.taken ? x.taken : [...c.items]}); return true; }
    takeSupp(c, day, dec.at || c.time, [...c.items], today); return true; }
  if(d.xsEat !== undefined || d.xsEatCustom !== undefined){ const at = d.xsEat || document.getElementById('xs-eat-time')?.value || ''; if(!/^\d\d:\d\d$/.test(at)){ $f.toast('시각을 골라 주세요.'); return true; }
    if(x.date === today && at > nowHM()){ $f.toast('아직 오지 않은 시각이에요.'); return true; }
    $s.modal = null; $s.xs = null;
    if(x.what === 'meal'){ $f.confirmPlanned(x.ref, at); return true; }
    const c = supps(db).combos.find(k => k.id === x.id); if(c) takeSupp(c, x.date, at, x.taken || [...c.items], today); else $f.render(); return true; }
  // 묶음 목록·편집
  if(d.xsCombo){ openXs('combo', {id: d.xsCombo === 'new' ? '' : d.xsCombo}); return true; }
  if(d.xsRm){ $s.xs = {...x, time: document.getElementById('xs-ctime')?.value || x.time, items: (x.items || []).filter(i => i !== d.xsRm)}; $f.render(); return true; }
  if(d.xsAdd){ $s.xs = {...x, time: document.getElementById('xs-ctime')?.value || x.time, items: [...(x.items || []), d.xsAdd]}; $f.render(); return true; }
  if(d.xsNewitem !== undefined){ const name = String(document.getElementById('xs-newitem')?.value || '').trim().slice(0, 30); if(!name){ $f.toast('이름을 적어 주세요.'); return true; } const sp = supps(db); let it = sp.items.find(i => i.name === name); const items = it ? sp.items : [...sp.items, it = {id: uid('i'), name}]; setSettings({supps: {...sp, items}}); $s.xs = {...x, time: document.getElementById('xs-ctime')?.value || x.time, items: [...new Set([...(x.items || []), it.id])]}; $f.render(); return true; }
  if(d.xsRemind !== undefined){ const on = !x.remind; if(on){ try{ const h = await ensurePush({ask: true}); if(!h){ $f.toast('알림을 허용해야 받을 수 있어요. 휴대폰 설정 › 크롬 › 알림을 켜 주세요.'); return true; } }catch(e){ $f.toast(e.message || '알림을 켜지 못했어요.'); return true; } } $s.xs = {...x, time: document.getElementById('xs-ctime')?.value || x.time, remind: on}; $f.render(); return true; }
  if(d.xsCsave !== undefined){ const time = document.getElementById('xs-ctime')?.value || x.time; if(!/^\d\d:\d\d$/.test(time || '')){ $f.toast('시각을 골라 주세요.'); return true; } if(!(x.items || []).length){ $f.toast('들어갈 것을 하나 이상 골라 주세요.'); return true; } const sp = supps(db), c = {id: x.id || uid('c'), time, items: x.items, remind: !!x.remind}; setSettings({supps: {...sp, combos: [...sp.combos.filter(k => k.id !== c.id), c]}}); syncSupps(); $s.xs = {kind: 'supps'}; $f.render(); $f.toast('묶음을 저장했어요.'); return true; }
  if(d.xsCdel !== undefined){ const sp = supps(db); setSettings({supps: {...sp, combos: sp.combos.filter(k => k.id !== x.id)}}); syncSupps(); $s.xs = {kind: 'supps'}; $f.render(); $f.toastUndo('묶음을 지웠어요.', () => { const c = sp.combos.find(k => k.id === x.id), now = supps($s.db); if(c) setSettings({supps: {...now, combos: [...now.combos, c]}}); syncSupps(); $f.render(); }); return true; }
  // 일부만 먹었을 때(⋯에서)
  if(d.xsTick){ const sp = supps(db), c = sp.combos.find(k => k.id === x.id), done = dayLog(db, x.date).supp[x.id], cur = x.taken || done?.taken || c?.items || []; $s.xs = {...x, taken: cur.includes(d.xsTick) ? cur.filter(i => i !== d.xsTick) : [...cur, d.xsTick]}; $f.render(); return true; }
  if(d.xsTakesave !== undefined){ const sp = supps(db), c = sp.combos.find(k => k.id === x.id); if(!c) return true; const log = dayLog(db, x.date), prev = log.supp[c.id], taken = x.taken || prev?.taken || c.items; if(!taken.length){ delete log.supp[c.id]; } else { const dec = prev ? null : eatDecide(x.date, c.time, today); if(dec?.ask){ openEat({what: 'supp', id: c.id, date: x.date, planned: c.time, label: `${c.time} 영양제`, taken: [...taken]}); return true; } log.supp[c.id] = {at: prev?.at || dec?.at || c.time, taken}; } putDay(x.date, log); if(x.date === today && taken.length) suppDonePush(c.id, nextAt(c.time, new Date(new Date().setHours(0, 0, 0, 0)))).catch(() => {}); $s.modal = null; $s.xs = null; $f.render(); $f.toast(taken.length ? '저장했어요.' : '먹은 걸로 하지 않았어요.'); return true; }
  if(d.xsUntake !== undefined){ const log = dayLog(db, x.date); delete log.supp[x.id]; putDay(x.date, log); $s.modal = null; $s.xs = null; $f.render(); return true; }
  // 시각
  if(d.xsWhen){ $s.xs = {...x, when: d.xsWhen, time: whenTime(d.xsWhen)}; $f.render(); return true; }
  // 음주
  if(d.xsDk){ $s.xs = {...x, dk: d.xsDk, time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsDa){ $s.xs = {...x, amount: Math.max(0.5, Math.min(30, Math.round(((x.amount || 1) + Number(d.xsDa) * (x.unit === '병' ? 0.5 : 1)) * 2) / 2)), time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsDu){ $s.xs = {...x, unit: d.xsDu, time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsDsave !== undefined){ const time = readTime() || x.time, log = dayLog(db, x.date), r = {id: x.id || uid('d'), time, kind: x.dk, amount: x.amount, unit: x.unit}; log.drink = [...log.drink.filter(k => k.id !== r.id), r].sort((a, b) => a.time.localeCompare(b.time)); putDay(x.date, log); $s.modal = null; $s.xs = null; $f.render(); $f.toast('남겼어요.'); return true; }
  if(d.xsDdel !== undefined){ const log = dayLog(db, x.date); const old = log.drink.find(k => k.id === x.id); log.drink = log.drink.filter(k => k.id !== x.id); putDay(x.date, log); $s.modal = null; $s.xs = null; $f.render(); undoLog('drink', x.date, old); return true; }
  // 비우기
  if(d.xsBa){ $s.xs = {...x, amount: d.xsBa, time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsBh){ $s.xs = {...x, help: d.xsBh, time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsBn){ const n = x.notes || []; $s.xs = {...x, notes: n.includes(d.xsBn) ? n.filter(k => k !== d.xsBn) : [...n, d.xsBn], time: readTime() || x.time}; $f.render(); return true; }
  if(d.xsBsave !== undefined){ const time = readTime() || x.time, log = dayLog(db, x.date), r = {id: x.id || uid('b'), time, amount: x.amount, help: x.help, notes: x.notes || []}; log.bowel = [...log.bowel.filter(k => k.id !== r.id), r].sort((a, b) => a.time.localeCompare(b.time)); putDay(x.date, log); $s.modal = null; $s.xs = null; $f.render(); $f.toast('남겼어요.'); return true; }
  if(d.xsBdel !== undefined){ const log = dayLog(db, x.date); const old = log.bowel.find(k => k.id === x.id); log.bowel = log.bowel.filter(k => k.id !== x.id); putDay(x.date, log); $s.modal = null; $s.xs = null; $f.render(); undoLog('bowel', x.date, old); return true; }
  return false;
}
// 시각 칸을 직접 바꾸면 '지금' 표시를 풀기
export function extrasChange(t){ if(t.id === 'xs-time' && $s.xs){ $s.xs = {...$s.xs, time: t.value, when: ''}; return true; } return false; }
// 알림을 누르고 들어오면(#supp-묶음id) 그 묶음 먹었어요 창
export function extrasBootHash(){ const m = /^#supp-([A-Za-z0-9_-]+)$/.exec(globalThis.location?.hash || ''); if(!m) return false; try{ history.replaceState(history.state, '', location.pathname + location.search); }catch{} openXs('take', {id: m[1], date: $f.today()}); return true; }

// 5.20.0 대표님: 물·단식은 선택(기본 꺼짐) — 켠 사람에게만 홈 기록 버튼 아래 한 줄
const fastText = h => h >= 1 ? `${Math.floor(h)}시간${Math.floor((h % 1) * 60) ? ` ${Math.floor((h % 1) * 60)}분` : ''}` : `${Math.max(1, Math.round(h * 60))}분`;
/* 5.20.3 대표님: 단식은 버튼이 아니라 식사 기록으로 — 전날 마지막 식사 → 그날 첫 식사. 계획만 한 식사는 빼고, 어느 하루라도 기록이 없으면 모름(null) */
const shiftDay = (d, o) => { const t = new Date(`${d}T12:00:00`); t.setDate(t.getDate() + o); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
export const fastGoal = db => [12, 14, 16, 18].includes(Number(db.settings?.fastGoal)) ? Number(db.settings.fastGoal) : 16;
export function fastDays(db, end, n = 7){
  const by = {};
  for(const m of db.meals || []){ if(m.planned) continue; const t = Date.parse(m.loggedAt); if(!Number.isFinite(t)) continue; const b = by[m.date] || (by[m.date] = {first: t, last: t}); b.first = Math.min(b.first, t); b.last = Math.max(b.last, t); }
  return Array.from({length: n}, (_, i) => { const d = shiftDay(end, i - n + 1), p = by[shiftDay(d, -1)], c = by[d]; const h = p && c ? (c.first - p.last) / 36e5 : null; return {date: d, h: h != null && h > 0 && h <= 48 ? h : null, from: p?.last, to: c?.first}; });
}
const hm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/* 5.21.0 대표님: '20:00→09:00'은 어제·오늘인지 안 읽힘 → "어제 저녁 8:00 → 오늘 오전 9:00"처럼 날과 때를 붙인다 */
const dayWord = (d, today) => d === today ? '오늘' : d === shiftDay(today, -1) ? '어제' : '일월화수목금토'[new Date(`${d}T12:00:00`).getDay()];
export function fastWhen(t, today){ const d = new Date(t), h = d.getHours(), ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${dayWord(ymd, today)} ${h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'} ${h < 6 ? h : h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; }
const fastRowHTML = (x, goal, today) => { const dt = new Date(`${x.date}T12:00:00`);
  return `<div class="fc-day"><span class="fd-d">${dt.getMonth() + 1}/${dt.getDate()} ${'일월화수목금토'[dt.getDay()]}</span><span class="fd-t">${x.h == null ? '앞뒤 식사 기록이 없어요' : `${fastWhen(x.from, today)} → ${fastWhen(x.to, today)}`}</span><b class="fd-h ${x.h == null ? 'na' : x.h >= goal ? 'ok' : 'no'}">${x.h == null ? '—' : fastText(x.h)}</b></div>`; };
/* 5.20.4 대표님: 단식은 체중·식단·운동 한눈에 아래, 타임라인 바로 위 */
export function fastCardHTML(db, date, today){
  if(!extraOn(db, 'fast')) return '';
  /* 5.21.0 대표님: 줄을 누르면 펼쳐져 지난 7일 단식 시간이 날짜별로, '전체 보기'로 지난 날 모두 */
  const goal = fastGoal(db), days = fastDays(db, date), last = days[days.length - 1], kept = days.filter(x => x.h != null && x.h >= goal).length, open = !!$s.fastOpen;
  const head = `<button type="button" class="fc-head" data-xs-fast-toggle aria-expanded="${open}"><b>단식</b><span class="fc-big">${last.h == null ? '—' : fastText(last.h)}</span>${last.h == null ? '' : `<span class="fc-sub">${fastWhen(last.from, today)} → ${fastWhen(last.to, today)}</span>`}${open ? '' : `<span class="fc-kept">${kept}/7</span>`}<i class="fc-chev${open ? ' up' : ''}" aria-hidden="true"></i></button>`;
  const body = open ? `<div class="fc-list">${days.slice().reverse().map(x => fastRowHTML(x, goal, today)).join('')}</div><div class="fc-foot"><span>7일 중 ${kept}일 목표 지킴</span><button type="button" class="fc-goal" data-xs-fastgoal-open aria-expanded="${!!$s.fastGoalOpen}">목표 ${goal}시간 ▾</button><button type="button" class="fc-more" data-xs-fast-all>전체 보기 ›</button></div>${$s.fastGoalOpen ? `<div class="fc-goals">${[12, 14, 16, 18].map(h => `<button type="button" class="${goal === h ? 'on' : ''}" data-xs-fastgoal="${h}" aria-pressed="${goal === h}">${h}시간</button>`).join('')}</div>` : ''}` : '';
  return `<div class="fast-card${open ? ' open' : ''}" role="group" aria-label="단식 · 최근 7일 중 ${kept}일 목표 ${goal}시간 지킴">${head}${body}</div>`;
}
export const fastAllHTML = (db, today, n = 30) => { const goal = fastGoal(db), days = fastDays(db, today, n).reverse(), seen = days.filter(x => x.h != null), kept = seen.filter(x => x.h >= goal).length;
  return `<div class="xs-body fast-all"><p class="hint">${n}일 중 ${kept}일 목표 ${goal}시간 지킴${seen.length ? ` · 평균 ${fastText(seen.reduce((a, x) => a + x.h, 0) / seen.length)}` : ''}</p><div class="fc-list">${days.map(x => fastRowHTML(x, goal, today)).join('')}</div>${n < 180 ? `<button type="button" class="button secondary" data-xs-fast-more>지난 30일 더 보기</button>` : ''}</div>`; };

export function homeTracksHTML(db, date, today){
  const water = extraOn(db, 'water'); if(!water) return '';
  const n = Number(db.settings?.water?.[date]) || 0;
  const w = water ? `<div class="home-tracks"><span class="ht-water"><span class="ht-lab">물</span><b>${n}</b><span class="ht-unit">잔</span>${n ? `<button type="button" class="ht-b ht-minus" data-xs-water="-1" data-xs-date="${esc(date)}" aria-label="물 한 잔 빼기">−</button>` : ''}<button type="button" class="ht-b" data-xs-water="1" data-xs-date="${esc(date)}" aria-label="물 한 잔 더하기">＋1잔</button></span></div>` : '';
  return w;
}
