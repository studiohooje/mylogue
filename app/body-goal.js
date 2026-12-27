// 6.10.12 몸 목표(대표님 목업 확정 2026-12-27): '체중만'과 '체성분까지' 중 하나. 저장한 쪽이 목표가 된다.
// 체성분까지: 체중·체지방률·골격근량은 서로 맞물린다(뼈·수분 등은 골격근에 비례한다고 봄) — 둘을 정하면 '자동 맞춤'인 하나가 따라온다.
// 저장: settings.goalWeight(늘), settings.bodyGoal {weight,fatPct,muscle}(체성분까지일 때만). 이 파일은 app.js를 import하지 않는다.
import {inbodyRecords, scaleRecords} from './body-series.js';
import {typeOf} from './phase.js';

const r1 = x => Math.round(x * 10) / 10, f1 = x => Number(x).toFixed(1), pos = v => Number(v) > 0 ? Number(v) : null;
const byDate = rows => [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
const LIMIT = {w: [30, 250], f: [4, 60], m: [10, 70]};

// 목표 체중: 진행 중인 페이즈 목표 > 설정 목표(홈 페이즈 카드와 같은 숫자)
export function phaseGoalWeight(db = {}){
  /* 5.13.69 출시 검사: 체중을 적기 전에 페이즈를 정하면 시작 체중이 없어 목표 체중을 또 물었다 — 시작 뒤 첫 체중으로 */
  const ph = db.settings?.phase, tg = ph?.target || {}, sw = Number(ph?.startWeight) || Number(byDate((db.body || []).filter(b => ph && b.date >= ph.start && Number(b.weight) > 0))[0]?.weight) || 0;
  return Number(tg.weight) || (sw && tg.loseKg ? r1(sw - tg.loseKg) : sw && tg.gainKg ? r1(sw + Number(tg.gainKg)) : null) || null;
}
export const goalKg = db => phaseGoalWeight(db) || Number(db.settings?.goalWeight) || null;
// 지금 쓰는 체성분 목표. 새 페이즈로 목표 체중이 달라졌으면 예전 체성분 목표는 쓰지 않는다
export function compGoal(db = {}){
  const g = db.settings?.bodyGoal, w = goalKg(db);
  return g && pos(g.weight) && pos(g.fatPct) && pos(g.muscle) && w && Math.abs(w - g.weight) < 0.05 ? {weight: Number(g.weight), fatPct: Number(g.fatPct), muscle: Number(g.muscle)} : null;
}

// 기준 몸: 체중·체지방률·골격근량이 다 있는 가장 최근 인바디
export function compNow(db = {}){
  const x = byDate(inbodyRecords(db)).reverse().map(b => { const w = pos(b.weight), m = pos(b.skeletalMuscle), f = pos(b.bodyFatPct) ?? (w && pos(b.bodyFatMass) ? r1(b.bodyFatMass / w * 100) : null); return {date: b.date, w, f, m}; }).find(b => b.w && b.f && b.m && b.w * (1 - b.f / 100) > b.m);
  return x ? {...x, R: (x.w * (1 - x.f / 100) - x.m) / x.m} : null; // R: 골격근 1kg에 딸린 뼈·장기·수분
}
// 셋 중 하나(auto)를 나머지 둘로 맞춘다. 있을 수 없는 몸이면 null
export function solveGoal(v, auto, R){
  const o = {w: v.w, f: v.f, m: v.m};
  if(auto === 'f') o.f = 100 * (1 - o.m * (1 + R) / o.w);
  else if(auto === 'w') o.w = o.m * (1 + R) / (1 - o.f / 100);
  else o.m = o.w * (1 - o.f / 100) / (1 + R);
  for(const k of ['w', 'f', 'm']){ o[k] = r1(o[k]); if(!(o[k] >= LIMIT[k][0] && o[k] <= LIMIT[k][1])) return null; }
  return o;
}
const cutOf = st => st.g0 && st.g0 < st.now.w ? st.g0 : r1(st.now.m * (1 + st.now.R) / (1 - Math.max(st.lowFat, st.now.f - 5) / 100));

export function newBodyGoal(db = {}){
  const now = compNow(db), last = pos(byDate(scaleRecords(db).filter(b => pos(b.weight))).at(-1)?.weight) ?? pos(byDate((db.body || []).filter(b => pos(b.weight))).at(-1)?.weight), g0 = goalKg(db), cur = compGoal(db), pf = db.settings?.nutritionProfile || {};
  const st = {mode: cur && now ? 'comp' : 'weight', auto: 'f', now, last, g0, h: Number(pf.heightCm) / 100 || 0, lowFat: pf.sex === 'female' ? 16 : 8, w: g0 ?? last ?? 60, f: null, m: null};
  if(now) Object.assign(st, cur ? {f: cur.fatPct, m: cur.muscle} : toComp(st));
  return st;
}
// 체중만 → 체성분까지: 정한 체중을 이어받고 근육은 지금 그대로. 그 체중이 안 되면 지금 몸에서 시작
function toComp(st){ const n = st.now; return solveGoal({w: st.w, m: n.m}, 'f', n.R) || {w: n.w, f: n.f, m: n.m}; }

export function setGoalValue(st, k, v){
  v = r1(Number(v)); if(!(v >= LIMIT[k][0] && v <= LIMIT[k][1])) return;
  if(st.mode === 'weight'){ st.w = v; return; }
  if(st.auto === k) st.auto = k === 'w' ? 'f' : 'w'; // 자동이던 것을 직접 움직이면 다른 하나가 자동
  const o = solveGoal({w: st.w, f: st.f, m: st.m, [k]: v}, st.auto, st.now.R); if(o) Object.assign(st, o);
}
export function setGoalMode(st, mode){ if(mode === 'comp' && !st.now) return; if(mode === 'comp' && st.mode !== 'comp'){ const o = solveGoal({w: st.w, f: st.f, m: st.m}, 'f', st.now.R); Object.assign(st, o || toComp(st)); st.auto = 'f'; } st.mode = mode; }
export function presetGoal(st, id){
  const n = st.now, c = cutOf(st), v = id === 'cut' ? {w: c, m: n.m} : id === 'up' ? {w: r1(c + 1 + n.R), m: r1(n.m + 1)} : {w: n.w, m: r1(n.m + 1)};
  const o = solveGoal(v, 'f', n.R); if(o){ st.auto = 'f'; Object.assign(st, o); }
}

const nowW = st => st.mode === 'comp' ? st.now.w : st.last;
const tooThin = st => st.h > 1 && st.w / (st.h * st.h) < 18.5 && !(nowW(st) && st.w >= nowW(st));
// 저장할 설정. 진행 중인 페이즈가 목표 체중을 갖고 있으면 같이 바꿔 두 목표가 엇갈리지 않게 한다
export function saveBodyGoal(settings = {}, st){
  if(tooThin(st)) throw Error(`키 ${r1(st.h * 100)}cm에는 저체중이라 저장할 수 없어요.`);
  const pf = settings.nutritionProfile || {}, comp = st.mode === 'comp', out = {...settings, goalWeight: st.w, bodyGoal: comp ? {weight: st.w, fatPct: st.f, muscle: st.m} : null};
  if(nowW(st) && st.w < nowW(st) && ((pf.cautions || []).some(c => c === 'pregnant' || c === 'breastfeeding') || pf.age != null && Number(pf.age) <= 18)) throw Error('임신·수유 중이거나 18세 이하는 체중을 줄이는 목표를 저장하지 않아요.');
  const ph = settings.phase, tg = ph?.target, dir = tg?.loseKg ? -1 : tg?.gainKg ? 1 : 0;
  if(!dir) return out;
  const base = Number(ph.startWeight) || nowW(st); if(!base) return {...out, phase: {...ph, target: {...tg, weight: st.w}}};
  const diff = r1((st.w - base) * dir), name = typeOf(ph.type)?.name || '지금', per = diff / ph.weeks;
  if(!(diff > 0)) throw Error(`지금 ${name} 페이즈와 방향이 달라요. 목표 페이즈를 먼저 바꿔 주세요.`);
  if(per > base * (dir < 0 ? 0.015 : 0.01) + 1e-9) throw Error(`${ph.weeks}주 페이즈로는 너무 빨라요(주 ${per.toFixed(2)}kg). 목표를 줄이거나 페이즈 기간을 늘려 주세요.`);
  const target = {...tg, weight: st.w, [dir < 0 ? 'loseKg' : 'gainKg']: diff}; if(comp && dir < 0) target.fatPct = st.f;
  return {...out, phase: {...ph, target, perWeek: per * dir}};
}

const bar = (v, label, max) => { const fat = v.w * v.f / 100, p = x => Math.round(x / v.w * 100), a = p(fat), b = p(v.m), seg = (c, n, w) => `<i class="${c}" style="width:${w.toFixed(1)}%">${n}%</i>`;
  return `<small>${label}<b>${f1(v.w)}kg</b></small><div class="bg-bar" style="width:${(v.w / max * 100).toFixed(1)}%">${seg('a', a, v.f)}${seg('b', b, v.m / v.w * 100)}${seg('c', 100 - a - b, 100 - v.f - v.m / v.w * 100)}</div>`; };
const FIELD = {w: ['체중', 'kg', 'wt', 20], f: ['체지방률', '%', 'fat', 12], m: ['골격근량', 'kg', 'mus', 8]};
export function bodyGoalHTML(st){
  const comp = st.mode === 'comp', base = comp ? {w: st.now.w, f: st.now.f, m: st.now.m} : {w: st.last}, md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`, when = comp ? md(st.now.date) : '지금';
  const row = k => { const [name, unit, color, span] = FIELD[k], n = base[k], v = st[k], a = comp && st.auto === k, d = n ? r1(v - n) : 0, mid = n ?? v, lo = Math.max(LIMIT[k][0], Math.min(r1(mid - span), v)), hi = Math.min(LIMIT[k][1], Math.max(r1(mid + span), v));
    return `<div class="bg-row${a ? ' auto' : ''}" data-bg-row="${k}" style="--c:var(--bg-${color})"><h4>${name}${n ? `<small>${when} ${f1(n)}${d ? ` · ${d > 0 ? '+' : '−'}${f1(Math.abs(d))}` : ' 그대로'}</small>` : ''}</h4><div class="bg-step"><button type="button" data-bg-step="${k}:-0.1" aria-label="${name} 줄이기">−</button><label><input type="text" inputmode="decimal" data-bg-num="${k}" value="${f1(v)}" aria-label="목표 ${name}"><i>${unit}</i></label><button type="button" data-bg-step="${k}:0.1" aria-label="${name} 늘리기">+</button></div><input type="range" data-bg-range="${k}" min="${lo}" max="${hi}" step="0.1" value="${v}" aria-label="목표 ${name} 막대">${comp ? `<button type="button" class="bg-auto${a ? ' on' : ''}" data-bg-auto="${k}" aria-pressed="${a}">자동 맞춤${a ? ' ✓' : ''}</button>` : ''}</div>`; };
  const max = comp ? Math.max(base.w, st.w) : 0;
  return `<form id="body-goal-form" class="bg-form"><div class="bg-modes"><div class="seg" role="group" aria-label="목표 방식">${[['weight', '체중만'], ['comp', '체성분까지']].map(([k, l]) => `<button type="button" class="${st.mode === k ? 'active' : ''}" data-bg-mode="${k}" aria-pressed="${st.mode === k}"${k === 'comp' && !st.now ? ' disabled' : ''}>${l}</button>`).join('')}</div>${st.now ? '' : '<p class="hint">체성분까지는 인바디(체지방률·골격근량)를 한 번 적으면 쓸 수 있어요.</p>'}</div>
${comp ? `<div class="bg-bars">${bar(base, when, max)}${bar(st, '목표', max)}<div class="bg-key"><span class="a">지방</span><span class="b">골격근</span><span class="c">뼈·수분 등</span></div></div><div class="bg-pre">${[['cut', '지방만 빼기'], ['up', '근육도 늘리기'], ['keep', '체중 그대로']].map(([k, l]) => `<button type="button" class="chip" data-bg-preset="${k}">${l}</button>`).join('')}</div>` : ''}
${(comp ? ['w', 'f', 'm'] : ['w']).map(row).join('')}
<div class="bg-warns">${comp && st.f < st.lowFat ? `<p>체지방률 ${st.lowFat}% 아래는 오래 유지하기 어려운 몸이에요.</p>` : ''}${tooThin(st) ? `<p>키 ${r1(st.h * 100)}cm에는 저체중이라 저장할 수 없어요.</p>` : ''}</div>
<div class="actions"><button class="button" type="submit"${tooThin(st) ? ' disabled' : ''}>이 목표로 저장</button></div>${st.g0 ? '<button type="button" class="text-button bg-clear" data-bg-clear>목표 지우기</button>' : ''}</form>`;
}
// 막대를 끄는 동안: 잡고 있는 막대는 그대로 두고 나머지만 바꾼다
export function bodyGoalDrag(input, st){
  const k = input.dataset.bgRange; setGoalValue(st, k, input.value);
  const form = input.closest('form'), tmp = document.createElement('div'); tmp.innerHTML = bodyGoalHTML(st);
  for(const s of ['.bg-bars', '.bg-warns', '.actions']){ const o = form.querySelector(s), n = tmp.querySelector(s); if(o && n) o.replaceWith(n); }
  form.querySelectorAll('[data-bg-row]').forEach(o => { const n = tmp.querySelector(`[data-bg-row="${o.dataset.bgRow}"]`); if(o.dataset.bgRow !== k){ o.replaceWith(n); return; } o.className = n.className; for(const s of ['h4', '.bg-step', '.bg-auto']){ const x = o.querySelector(s), y = n.querySelector(s); if(x && y) x.replaceWith(y); } });
}
export function bodyGoalClick(d, st){
  if(d.bgMode) setGoalMode(st, d.bgMode); else if(d.bgAuto) st.auto = d.bgAuto; else if(d.bgPreset) presetGoal(st, d.bgPreset);
  else if(d.bgStep){ const [k, n] = d.bgStep.split(':'); setGoalValue(st, k, st[k] + Number(n)); } else return false;
  return true;
}
