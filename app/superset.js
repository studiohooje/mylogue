// 5.13.54 대표님(목업 v2 확정): 슈퍼세트 — 2~4종목을 묶어 A→B→(C→D)→다시 A로 돈다.
// 화면 상태는 s.ss = {members:[{exerciseId,machineId}], round, done:[], skip:[], ended:[], gap:0|15|30, stop:몇 라운드까지(없으면 계속)}
// done: 이번 라운드에 한 종목, skip: 이번 라운드만 건너뛴 종목, ended: '여기서 끝'(남은 라운드에서 빠짐)
// 기록에는 s.ssGroups = {exerciseId: 'A'} 로 남겨 운동 기록의 supersetGroup이 된다.
export const SS_MAX = 4;
export function ssStart(members, gap = 0){
  const list = [];
  for(const m of members) if(m?.exerciseId && !list.some(x => x.exerciseId === m.exerciseId)) list.push({exerciseId: m.exerciseId, machineId: m.machineId || ''});
  if(list.length < 2) return null;
  return {members: list.slice(0, SS_MAX), round: 1, done: [], skip: [], ended: [], gap: [0, 15, 30].includes(gap) ? gap : 0};
}
export const ssActive = ss => (ss?.members || []).filter(m => !ss.ended.includes(m.exerciseId));
const pendingOf = ss => ssActive(ss).filter(m => !ss.done.includes(m.exerciseId) && !ss.skip.includes(m.exerciseId));
// 지금 종목(cur) 다음에 할 종목: 이번 라운드에 남은 것 중 cur 뒤 순서 먼저, 없으면 앞쪽. 다 했으면 라운드 끝 → 다음 라운드 첫 종목
function advance(ss, cur){
  const pend = pendingOf(ss);
  if(pend.length){
    const order = ss.members.map(m => m.exerciseId), at = order.indexOf(cur);
    const after = pend.find(m => order.indexOf(m.exerciseId) > at) || pend[0];
    return {ss, next: after.exerciseId, roundEnd: false};
  }
  const act = ssActive(ss);
  if(ss.stop && ss.round >= ss.stop) return {ss: null, next: act[0]?.exerciseId || '', roundEnd: true}; // 고른 세트까지 다 함
  const ns = {...ss, round: ss.round + 1, done: [], skip: []};
  return {ss: ns, next: act[0]?.exerciseId || '', roundEnd: true};
}
const mark = (ss, key, id) => ({...ss, [key]: ss[key].includes(id) ? ss[key] : [...ss[key], id]});
export const ssAfterSet = (ss, cur) => advance(mark(ss, 'done', cur), cur);
export const ssSkip = (ss, cur) => advance(mark(ss, 'skip', cur), cur);
// 여기서 끝: 남은 종목이 하나뿐이면 슈퍼세트를 끝내고(ss=null) 그 종목만 이어서
export function ssEnd(ss, cur){
  const ns = mark(mark(ss, 'ended', cur), 'done', cur), act = ssActive(ns);
  if(act.length <= 1) return {ss: null, next: act[0]?.exerciseId || '', roundEnd: false, single: true};
  return advance(ns, cur);
}
export function ssAdd(ss, m){
  if(!ss || !m?.exerciseId || ss.members.some(x => x.exerciseId === m.exerciseId) || ss.members.length >= SS_MAX) return ss;
  return {...ss, members: [...ss.members, {exerciseId: m.exerciseId, machineId: m.machineId || ''}]};
}
// 기록용 묶음 글자: 이 운동에서 몇 번째 슈퍼세트인지(A, B, …)
export function ssGroupsWith(groups = {}, ss){
  if(!ss) return groups;
  const used = new Set(Object.values(groups)), mine = ss.members.map(m => groups[m.exerciseId]).find(Boolean);
  let g = mine; if(!g){ let c = 65; while(used.has(String.fromCharCode(c))) c++; g = String.fromCharCode(c); }
  const out = {...groups}; for(const m of ss.members) out[m.exerciseId] = g; return out;
}
const escS = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// [2,3,4] → '3~5세트', [2,4] → '3·5세트'
export function ssRange(idx = []){
  const out = []; for(const i of [...idx].sort((a, b) => a - b)){ const l = out.at(-1); if(l && l[1] === i - 1) l[1] = i; else out.push([i, i]); }
  return out.map(([a, b]) => a === b ? a + 1 : `${a + 1}~${b + 1}`).join('·') + '세트';
}
/* 6.14.0 대표님(목업 확정): 몇 번째 세트부터 같이 했는지 고르기. 간편·자세히가 같이 쓴다.
   o = {total 칸 수, done 한 세트 수, live 실시간, rest 방금 한 세트 뒤 쉬는 중, more 마지막 칸이 '계속'}
   p = {sel 칸마다 고름, did 짝 종목이 마지막 한 세트의 짝도 이미 했는지} */
export const ssSpan = o => ({sel: Array.from({length: o.total}, (_, i) => !o.live || i >= Math.max(0, Math.min(o.total - 1, o.rest ? o.done - 1 : o.done))), did: {}});
// 누르기: 처음엔 거기부터 끝까지, 그다음부터 하나씩. 아직 차례가 안 온 세트(다음 세트를 건너뛴 곳)는 null
export function ssSpanTap(p, i, o){
  if(i > o.done && (!p.touched || !p.sel[o.done])) return null;
  const first = p.sel.indexOf(true), on = p.sel[i];
  const sel = p.sel.map((v, k) => !p.touched ? k >= i : !on && i < first ? v || k >= i && k < first : i < o.done ? (k === i ? !v : v) : on ? v && k < i : v || k >= o.done && k <= i);
  return {...p, touched: true, sel};
}
export const ssDid = (p, id, o) => p.did[id] ?? !o.rest;
export function ssPlan(p, ids, o){
  const on = p.sel.map((v, k) => v ? k : -1).filter(k => k >= 0), last = !!(o.live && o.done > 0 && p.sel[o.done - 1]), future = on.filter(k => k >= o.done);
  return {on, past: on.filter(k => k < o.done), future, last, stop: future.length && p.sel.at(-1) ? 0 : (last ? 1 : 0) + future.length, now: last ? ids.filter(id => !ssDid(p, id, o)) : []};
}
export const ssPlanLabel = (p, o) => { const on = p.sel.map((v, k) => v ? k : -1).filter(k => k >= 0); return !on.length ? '세트를 골라 주세요' : o.more && p.sel.at(-1) ? on.length > 1 ? `${on[0] + 1}세트부터 묶기` : '다음 세트부터 묶기' : `${ssRange(on)} 묶기`; };
export function ssGridHTML(p, o, base, pairs){
  const row = (name, sub, cells) => `<div><div class="ss-gn"><b>${escS(name)}</b><small>${sub}</small></div><div class="ss-gc" style="--n:${Math.min(7, o.total)}">${cells.join('')}</div></div>`;
  const more = k => o.more && k === o.total - 1, {last} = ssPlan(p, [], o);
  return `<div class="ss-grid">${row(base, o.live ? '같이 할 세트' : '같이 한 세트', p.sel.map((v, k) => `<button type="button" class="${v ? 'on' : ''}" data-ss-cell="${k}" aria-pressed="${v}">${more(k) ? '계속' : k + 1}${o.live && k < o.done ? ' ✓' : ''}</button>`))}${pairs.map(x => { let n = 0; const did = ssDid(p, x.id, o);
    return row(x.name, last ? '누르면 했음 · 할 차례' : `${p.sel.filter((v, k) => v && !more(k)).length}세트`, p.sel.map((v, k) => { if(!v) return '<i></i>'; n++; if(last && k === o.done - 1) return `<button type="button" class="${did ? 'on' : 'now'}" data-ss-did="${escS(x.id)}" aria-pressed="${did}">${did ? `${n} ✓` : '지금'}</button>`; return `<span class="${k < o.done ? 'on' : 'now'}">${more(k) ? '계속' : n}${o.live && k < o.done ? ' ✓' : ''}</span>`; })); }).join('')}</div>`;
}
// 묶기로 정한 뒤 시작할 라운드: 방금 한 세트(와 이미 한 짝)는 이번 라운드에 한 것으로
export function ssBegin(members, plan){
  let ss = ssStart(members); if(!ss) return null; if(plan.stop) ss.stop = plan.stop;
  let r = {ss, next: members[0].exerciseId, roundEnd: false};
  if(plan.last) for(const m of members) if(r.ss && !plan.now.includes(m.exerciseId)) r = ssAfterSet(r.ss, m.exerciseId);
  return r;
}
export const LETTERS = ['A', 'B', 'C', 'D'];
// 기록 보기: 같은 슈퍼세트 글자로 이어진 종목을 한 테두리로(글자 순서대로 A 3세트 · B 5세트 · 번갈아 함)
export function ssWrap(exercises = [], htmlOf){
  const out = []; let i = 0;
  while(i < exercises.length){
    const g = exercises[i].supersetGroup;
    if(!g){ out.push(htmlOf(exercises[i], i)); i++; continue; }
    const grp = []; for(let j = 0; j < exercises.length; j++) if(exercises[j].supersetGroup === g && !grp.includes(j)) grp.push(j);
    if(grp.length < 2 || grp[0] !== i){ if(grp[0] === i || grp.length < 2) out.push(htmlOf(exercises[i], i)); i++; continue; }
    const part = grp.map(j => { const l = (exercises[j].sets || []), k = l.map((x, q) => x.ss ? q : -1).filter(q => q >= 0); return k.length && k.length < l.length ? `${exercises[j].name} ${ssRange(k)}` : ''; }).find(Boolean);
    const n = part ? '' : grp.map((j, k) => `${LETTERS[k] || ''} ${(exercises[j].sets || []).filter(s => s.completed !== false && s.type !== '웜업').length}세트`).join(' · ');
    out.push(`<div class="ss-grp"><div class="ss-gh">⇄ 슈퍼세트 <small>${part ? `${escS(part)}와 번갈아 함` : `${n} · 번갈아 함`}</small></div>${grp.map(j => htmlOf(exercises[j], j)).join('')}</div>`);
    i++;
  }
  return out.join('');
}
// 타임라인 요약 줄: 묶인 종목은 '+'로 잇고 앞에 슈퍼세트 표시
export function ssPreview(exercises = [], esc = x => x){
  const named = exercises.filter(e => e.name), seen = new Set(), parts = []; let tag = false;
  for(const e of named){
    const g = e.supersetGroup; if(g && seen.has(g)) continue;
    const grp = g ? named.filter(x => x.supersetGroup === g) : [e];
    if(grp.length > 1){ seen.add(g); tag = true; parts.push(grp.map(x => esc(x.name)).join(' + ')); } else parts.push(esc(e.name));
  }
  return (tag ? '<span class="ss-tag">슈퍼세트</span>' : '') + parts.slice(0, 3).join(' · ');
}
