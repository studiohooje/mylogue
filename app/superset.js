// 5.13.54 대표님(목업 v2 확정): 슈퍼세트 — 2~4종목을 묶어 A→B→(C→D)→다시 A로 돈다.
// 화면 상태는 s.ss = {members:[{exerciseId,machineId}], round, done:[], skip:[], ended:[], gap:0|15|30}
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
export const LETTERS = ['A', 'B', 'C', 'D'];
// 기록 보기: 같은 슈퍼세트 글자로 이어진 종목을 한 테두리로(글자 순서대로 A 3세트 · B 5세트 · 번갈아 함)
export function ssWrap(exercises = [], htmlOf){
  const out = []; let i = 0;
  while(i < exercises.length){
    const g = exercises[i].supersetGroup;
    if(!g){ out.push(htmlOf(exercises[i], i)); i++; continue; }
    const grp = []; for(let j = 0; j < exercises.length; j++) if(exercises[j].supersetGroup === g && !grp.includes(j)) grp.push(j);
    if(grp.length < 2 || grp[0] !== i){ if(grp[0] === i || grp.length < 2) out.push(htmlOf(exercises[i], i)); i++; continue; }
    const n = grp.map((j, k) => `${LETTERS[k] || ''} ${(exercises[j].sets || []).filter(s => s.completed !== false && s.type !== '웜업').length}세트`).join(' · ');
    out.push(`<div class="ss-grp"><div class="ss-gh">⇄ 슈퍼세트 <small>${n} · 번갈아 함</small></div>${grp.map(j => htmlOf(exercises[j], j)).join('')}</div>`);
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
