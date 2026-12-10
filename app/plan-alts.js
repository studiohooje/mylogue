// 5.18.2 대표님(목업 3안): 예정 식사 한 끼에 후보 여러 개를 넣어 두고 골라 본다.
// 고른 후보만 db.meals(예정)에 있고, 나머지는 settings.planAlts에 보관한다 → 합계·타임라인·분석 등 기존 계산은 그대로.
// planAlts: {[setId]: {date, opts:[{g, meals}]}} — g는 mealGroupId, meals:null이면 지금 고른 후보(db.meals에 있음)
// 이 파일은 app.js를 import하지 않는다.
const KEY = 'planAlts';
const setsOf = db => { const v = db?.settings?.[KEY]; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
const withSets = (db, next) => { const settings = {...db.settings}; if (Object.keys(next).length) settings[KEY] = next; else delete settings[KEY]; return {...db, settings}; };
const groupMeals = (db, g) => (db.meals || []).filter(m => m.mealGroupId === g);
const curOf = set => (set.opts || []).find(o => !o.meals);
// 지금 고른 후보가 예정으로 남아 있지 않으면(먹고 확정·지움) 그 묶음은 버린다. 후보가 하나뿐이어도 버린다.
export function cleanPlanAlts(db) {
 const sets = setsOf(db), next = {}; let changed = false;
 for (const [id, set] of Object.entries(sets)) {
  const cur = set && Array.isArray(set.opts) ? curOf(set) : null, meals = cur ? groupMeals(db, cur.g) : [];
  if (cur && !meals.length) { // 고른 후보를 지웠으면(되돌리기 등) 남은 후보 하나를 되살린다
   const rest = set.opts.filter(o => o !== cur && Array.isArray(o.meals) && o.meals.length);
   changed = true; if (!rest.length) continue;
   db = {...db, meals: [...(db.meals || []), ...rest[0].meals]};
   if (rest.length > 1) next[id] = {...set, opts: rest.map((o, i) => i ? o : {g: o.g, meals: null})};
   continue;
  }
  if (!cur || meals.some(m => !m.planned) || set.opts.length < 2) { changed = true; continue; }
  next[id] = set;
 }
 return changed ? withSets(db, next) : db;
}
export const planAltSetOf = (db, g) => Object.entries(setsOf(db)).find(([, s]) => (s.opts || []).some(o => o.g === g)) || null;
// 새 후보(newG, 이미 db.meals에 예정으로 저장됨)를 oldG 끼니의 후보로 묶고 새 후보를 고른 상태로 둔다.
export function addPlanAlt(db, oldG, newG) {
 if (!oldG || !newG || oldG === newG) return db;
 db = cleanPlanAlts(db);
 const old = groupMeals(db, oldG); if (!old.length || old.some(m => !m.planned)) return db;
 const found = planAltSetOf(db, oldG), id = found?.[0] || `alt-${oldG}`, set = found?.[1] || {date: old[0].date, opts: [{g: oldG, meals: null}]};
 const cur = curOf(set), curMeals = groupMeals(db, cur.g);
 const opts = [...set.opts.map(o => o === cur ? {g: o.g, meals: curMeals} : o), {g: newG, meals: null}];
 return withSets({...db, meals: (db.meals || []).filter(m => m.mealGroupId !== cur.g)}, {...setsOf(db), [id]: {...set, opts}});
}
// 후보 g를 고른다: 지금 후보는 보관함으로, g의 음식은 db.meals(예정)로.
export function pickPlanAlt(db, id, g) {
 db = cleanPlanAlts(db);
 const set = setsOf(db)[id], cur = set && curOf(set), to = set?.opts.find(o => o.g === g);
 if (!cur || !to || to === cur || !Array.isArray(to.meals)) return db;
 const curMeals = groupMeals(db, cur.g);
 const opts = set.opts.map(o => o === cur ? {g: o.g, meals: curMeals} : o === to ? {g: o.g, meals: null} : o);
 return withSets({...db, meals: [...(db.meals || []).filter(m => m.mealGroupId !== cur.g), ...to.meals]}, {...setsOf(db), [id]: {...set, opts}});
}
export const planAltTime = m => { const d = new Date(m?.loggedAt || ''); return Number.isFinite(d.getTime()) ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };
const label = meals => { const n = String(meals[0]?.name || '식사').trim(), s = n.length > 8 ? `${n.slice(0, 8)}…` : n; return meals.length > 1 ? `${s} 외 ${meals.length - 1}` : s; };
const kcal = ms => Math.round(ms.reduce((n, m) => n + (Number(m.calories) || 0), 0));
const slotOf = m => m?.slot || '식사';/* 5.18.6 끼니 이름이 없으면 '식사'(옆에 '예정' 표시가 있어 겹침) */
const plannedGroups = (db, date) => { const groups = new Map(); for (const m of db.meals || []) if (m.planned && m.date === date) { const g = m.mealGroupId || m.id; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(m); } return [...groups.entries()].sort((a, b) => String(a[1][0].loggedAt).localeCompare(String(b[1][0].loggedAt))); };
const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>';

/* 5.18.6 대표님(컴팩트 3안): 막대 밑엔 한 줄만. 누르면 아래에서 반쯤 올라오는 창(위 그래프가 보인 채로 바뀜).
   끼니 탭 → ○/● 목록(다른 후보=고르기, 고른 후보 한 번 더=식사 고치기) → '＋ 선택지 추가' · '먹었어요' */
export function planAltRowsHTML(db, date, esc, open = false, pickG = '') {
 const list = plannedGroups(db, date); if (!list.length) return '';
 const many = list.map(([g, ms]) => { const f = planAltSetOf(db, g); return f ? `${slotOf(ms[0])} 후보 ${f[1].opts.length}개` : ''; }).filter(Boolean);
 const txt = many.length ? `선택지 고르기 · <b>${esc(many.join(', '))}</b>` : '다른 선택지로 비교해 보기';
 const toggle = `<button type="button" class="pa-toggle${open ? ' open' : ''}" data-plan-alts-open aria-expanded="${open}">${SWAP}<span>${txt}</span><span class="pa-chev" aria-hidden="true">›</span></button>`;
 if (!open) return `<div class="plan-alts">${toggle}</div>`;
 const sel = list.find(([g]) => g === pickG) || list.find(([g]) => planAltSetOf(db, g)) || list[0], [g, meals] = sel;
 const found = planAltSetOf(db, g), opts = found ? found[1].opts : [{g, meals: null}], n = opts.length;
 const tabs = list.length > 1 ? `<div class="pa-tabs" role="tablist">${list.map(([k, ms]) => { const f = planAltSetOf(db, k); return `<button type="button" role="tab" class="${k === g ? 'on' : ''}" aria-selected="${k === g}" data-plan-alt-tab="${esc(k)}">${esc(planAltTime(ms[0]))} ${esc(slotOf(ms[0]))}${f ? ` · ${f[1].opts.length}` : ''}</button>`; }).join('')}</div>` : `<p class="pa-one">${esc(planAltTime(meals[0]))} ${esc(slotOf(meals[0]))} <span class="plan-badge">예정</span></p>`;
 const rows = opts.map(o => { const on = o.g === g, ms = on ? meals : o.meals || []; if (!ms.length) return ''; const nm = ms.map(m => m.name).join(' · ');
  const act = on ? `data-qm="${esc(g)}" data-qm-date="${esc(date)}" aria-label="${esc(nm)} 고치기"` : `data-plan-alt-pick="${esc(found[0])}|${esc(o.g)}" aria-label="${esc(nm)} 고르기"`;
  return `<button type="button" class="pa-opt${on ? ' on' : ''}" ${act} aria-pressed="${on}">${n > 1 ? '<span class="pa-rd" aria-hidden="true"></span>' : ''}<span class="pa-nm">${esc(nm)}</span><span class="pa-kc">${kcal(ms).toLocaleString()}<small>kcal</small></span></button>`; }).join('');
 const sheet = `<div class="pa-sheet" role="dialog" aria-label="예정 식사 선택지"><div class="pa-sheet-top"><span class="pa-grab" aria-hidden="true"></span><button type="button" class="pa-x" data-plan-alts-open aria-label="닫기">✕</button></div>${tabs}<div class="pa-opts">${rows}</div><div class="pa-ft"><button type="button" class="pa-add" data-plan-alt-add="${esc(g)}">＋ 선택지 추가</button><button type="button" class="pa-eat" data-plan-confirm="${esc('meal:' + g)}">먹었어요</button></div></div>`;
 return `<div class="plan-alts">${toggle}${sheet}</div>`;
}

/* 5.18.5 홈 예정 카드: 후보가 있을 때만 '⇄ 후보 N개'(누르면 식단 화면에서 펼쳐 열림) */
export function planAltChipsHTML(db, g, esc) {
 const found = planAltSetOf(db, g); if (!found) return '';
 return `<button type="button" class="pa-home" data-page="food" data-plan-alts-go>${SWAP}후보 ${found[1].opts.length}개 중 고르기</button>`;
}
/* 5.18.20 대표님: 선택지 없이 하나뿐이면 확인 창 없이 바로 '먹었어요'(예전처럼). 후보가 2개 이상일 때만 묻는다 */
export const planNeedsConfirm = (db, g) => (planAltSetOf(db, g)?.[1].opts || []).length > 1;
// '먹었어요' 확인 문구
export function planConfirmText(db, g) {
 const ms = groupMeals(db, g).filter(m => m.planned), found = planAltSetOf(db, g), left = found ? found[1].opts.length - 1 : 0;
 const nm = ms.map(m => m.name).join(' · ');
 return `${planAltTime(ms[0])} ${slotOf(ms[0])}${nm ? `(${nm})` : ''}을 먹은 걸로 확정할까요?${left ? ` 고르지 않은 후보 ${left}개는 지워져요.` : ''}`;
}

/* 5.18.3 선택지 등록: 오늘부터 앞으로의 예정 끼니 [{g,date,time,slot,label}] */
export function upcomingPlanGroups(db, today) {
 const groups = new Map();
 for (const m of db.meals || []) if (m.planned && m.date >= today) { const g = m.mealGroupId || m.id; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(m); }
 return [...groups.entries()].map(([g, ms]) => ({g, date: ms[0].date, time: planAltTime(ms[0]) || '12:00', slot: ms[0].slot, label: ms.map(m => m.name).join(" · ")})).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export function startPlanAlt(s, p) { Object.assign(s, {when: 'plan', date: p.date, time: p.time, slot: p.slot, altOf: p.g, altPick: false, hourOpen: null}); return s; }

export function planAltPickHTML(ups, esc, today) {
 return `<div class="quick-flow q-alt-pick"><section class="q-plan q-when-bar"><div class="q-live-line"><span class="q-live-badge">선택지 등록 · 어느 예정에?</span><button type="button" class="text-button" data-q-when-reset>입력 방식 바꾸기</button></div><div class="q-alt-list">${ups.map(p => `<button type="button" class="q-live-card" data-q-alt-of="${esc(p.g)}"><span><b>${p.date === today ? '' : esc(p.date.slice(5).replace('-', '/')) + ' '}${esc(p.time)} ${esc(p.slot && p.slot !== '식사' ? p.slot : '예정')}</b><small>${esc(p.label)}</small></span></button>`).join('')}</div></section></div>`;
}
