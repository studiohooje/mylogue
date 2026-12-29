// 6.16.0 다른 코치에게 인계: 회원 한 명의 코치 기록을 파일로 넘기고 받는다. 서버를 거치지 않고, 마이로그 연결은 회원이 새 코치의 초대 코드를 넣어야 이어진다.
// 넘기지 않는 것: 금액, 연결 정보, 회원이 공유한 마이로그 기록, 함께 수업한 다른 회원. app.js를 import하지 않는다.
import * as D from './coach2-data.js';

export const HO_ITEMS = [['info', '목표·프로그램'], ['injury', '부상·통증'], ['pass', '수강권·남은 회차'], ['log', '수업 기록'], ['memo', '내 메모']];
const TYPE = 'mylogue.handover', SES = 5000;
let seq = 0;
const nid = k => D.cid(k) + (seq++).toString(36); // 한꺼번에 수천 개를 만들어도 겹치지 않게 순번을 붙인다
const str = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, n);
const num = (v, lo, hi) => v !== '' && v != null && Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : null;
const day = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v ? v : '';
const time = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
const arr = (v, n) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object').slice(0, n);
const cleanSet = s => ({weight: num(s.weight, 0, 2000) ?? 0, unit: ['kg', 'lb', 'level'].includes(s.unit) ? s.unit : 'kg', reps: num(s.reps, 0, 1000) ?? 0});
const cleanEx = e => ({name: str(e.name, 60), kind: e.kind === 'cardio' ? 'cardio' : 'strength', ...(num(e.durationMin, 0, 600) ? {durationMin: num(e.durationMin, 0, 600)} : {}), sets: arr(e.sets, 40).map(cleanSet)});
const cleanMove = m => ({name: str(m.name, 60), apparatus: str(m.apparatus, 20) || '리포머', on: m.on !== false, obs: str(m.obs, 200), reps: str(m.reps, 20), springs: arr(m.springs, 6).map(x => ({id: str(x.id, 2), n: num(x.n, 0, 9) ?? 0}))});

export function handoverFile(data, c, keys, now = new Date()){
  const on = new Set(keys), out = {type: TYPE, version: 1, id: D.cid('h'), at: now.toISOString(), from: D.prefs2(data).coachName, client: {name: c.name}};
  if(on.has('info')) Object.assign(out.client, {goal: c.goal || '', level: c.level || '', birthday: c.birthday || '', program: c.program || null, setup: c.setup || null});
  if(on.has('injury')) out.client.injuries = c.injuries || [];
  if(on.has('memo')) out.client.memo = c.memo || '';
  if(on.has('pass')) out.passes = D.passesOf(c).map(p => ({id: p.id, name: p.name, kind: p.kind, format: p.format, total: p.total, start: p.start || '', expiresAt: p.expiresAt || '', ...(p.closed ? {closed: true} : {}),
    log: (p.log || []).map(e => ({id: e.id, at: e.at, delta: e.delta, reason: e.reason, sessionId: e.sessionId || '', ...(e.refId ? {refId: e.refId} : {}), ...(on.has('memo') && e.note ? {note: e.note} : {})}))}));
  if(on.has('log')) out.sessions = D.sessionsOf(data, c.id).map(s => { const t = s.targets.find(x => x.clientId === c.id), solo = s.targets.length === 1, mine = s.by?.[c.id];
    return {id: s.id, date: s.date, time: s.time, title: solo ? s.title : '', format: s.format, status: t.status, deducted: t.deducted, passId: t.passId, note: t.note || '',
      exercises: (s.exercises || []).map(e => { const w = mine?.[e.name]; return w ? {...e, sets: (e.sets || []).map(x => ({...x, ...(w.weight != null ? {weight: w.weight} : {}), ...(w.reps != null ? {reps: w.reps} : {})}))} : e; }), moves: s.moves || [], nextFocus: solo ? s.nextFocus || '' : '', ...(on.has('memo') && solo ? {memo: s.memo || ''} : {})}; });
  return out;
}
// 장부: 줄끼리의 연결(고침·되돌림)을 새 번호로 이어야 되돌리기가 두 번 되지 않는다
function logOf(list, sid){
  const log = arr(list, 5000), ids = new Map(log.filter(e => str(e.id, 60)).map(e => [str(e.id, 60), nid('l')]));
  return log.map(e => ({id: ids.get(str(e.id, 60)) || nid('l'), at: day(String(e.at || '').slice(0, 10)) ? str(e.at, 30) : '', by: 'coach', delta: num(e.delta, -1000, 1000) ?? 0, reason: str(e.reason, 20), note: str(e.note, 100), sessionId: sid.get(str(e.sessionId, 60)) || '', ...(e.refId ? {refId: ids.get(str(e.refId, 60)) || 'old'} : {})}));
}
// 받은 파일은 믿지 않는다: 아는 칸만, 길이·범위를 자르고, 번호는 모두 새로 매긴다
export function readHandover(text){
  let f; try{ f = JSON.parse(text); }catch{ throw Error('인계 파일이 아니에요.'); }
  if(f?.type !== TYPE || f.version !== 1 || !str(f.client?.name, 30)) throw Error('인계 파일이 아니에요.');
  const c = f.client, sid = new Map(), pid = new Map();
  const put = (m, id, k) => { const key = str(id, 60); if(!key || m.has(key)) throw Error('인계 파일의 번호가 겹치거나 비어 있어요. 보낸 코치에게 다시 받아 주세요.'); m.set(key, nid(k)); };
  for(const s of arr(f.sessions, SES)) if(day(s.date)) put(sid, s.id, 's');
  for(const p of arr(f.passes, 100)) put(pid, p.id, 'p');
  const id = nid('c'), split = (Array.isArray(c.program?.split) ? c.program.split : []).map(x => str(x, 12)).filter(Boolean).slice(0, 7);
  const passes = arr(f.passes, 100).map(p => ({id: pid.get(String(p.id)), name: str(p.name, 40) || '수강권', kind: p.kind === 'period' ? 'period' : 'count', format: ['1:1', '듀엣', '그룹'].includes(p.format) ? p.format : '1:1', total: num(p.total, 0, 1000) ?? 0, start: day(p.start), expiresAt: day(p.expiresAt), price: null, ...(p.closed ? {closed: true} : {}),
    log: logOf(p.log, sid)}));
  const sessions = arr(f.sessions, SES).filter(s => day(s.date)).map(s => ({id: sid.get(String(s.id)), date: s.date, time: time(s.time), title: str(s.title, 40), placeId: '', format: ['1:1', '듀엣', '그룹'].includes(s.format) ? s.format : '1:1', scheduleId: '',
    targets: [{clientId: id, passId: pid.get(String(s.passId)) || '', status: D.STATUS.some(x => x[0] === s.status) ? s.status : 'attended', deducted: num(s.deducted, -10, 10) ?? 0, note: str(s.note, 500)}],
    exercises: arr(s.exercises, 40).map(cleanEx).filter(e => e.name), moves: arr(s.moves, 60).map(cleanMove).filter(m => m.name), exceptions: {}, condition: {}, memo: str(s.memo, 1000), type: 'class', nextFocus: str(s.nextFocus, 300), finishedAt: `${s.date}T${time(s.time) || '12:00'}:00`, v2: true}));
  const foot = str(c.setup?.footbar, 10), head = str(c.setup?.headrest, 10), stop = str(c.setup?.stopper, 10);
  const client = {id, name: str(c.name, 30), stage: 'active', linked: false, goal: str(c.goal, 200), birthday: day(c.birthday), ...(str(c.level, 20) ? {level: str(c.level, 20)} : {}), ...(split.length ? {program: {split, week: num(c.program.week, 1, 200) ?? 1}} : {}), ...(foot || head || stop ? {setup: {...(foot && {footbar: foot}), ...(head && {headrest: head}), ...(stop && {stopper: stop})}} : {}),
    injuries: arr(c.injuries, 200).map(i => ({date: day(i.date), text: str(i.text, 200)})).filter(i => i.text), memo: str(c.memo, 1000), passes, handoverId: str(f.id, 40), handoverFrom: str(f.from, 20)};
  return {client, sessions};
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const handoverHTML = c => `<form id="c2-handover">${HO_ITEMS.map(([k, t]) => `<label class="check-row"><input type="checkbox" name="k" value="${k}"${k === 'memo' ? '' : ' checked'}> ${t}</label>`).join('')}
 <p class="c2-grey">금액은 넘기지 않아요. 마이로그 연결은 ${esc(c.name)} 님이 새 코치의 초대 코드를 넣으면 이어져요.</p>
 <label class="check-row"><input type="checkbox" name="agree" required> ${esc(c.name)} 님에게 알리고 동의를 받았어요</label><button type="submit" class="cl-go c2-wide">인계 파일 받기</button></form>`;
export const handinHTML = h => { const c = h.client, p = D.passState(c).pass; return `<div class="c2-info"><small>회원</small><p>${esc(c.name)}</p></div>${c.handoverFrom ? `<div class="c2-info"><small>보낸 코치</small><p>${esc(c.handoverFrom)}</p></div>` : ''}${p ? `<div class="c2-info"><small>수강권</small><p>${esc(p.name)}${p.kind === 'period' ? '' : ` · 남은 ${D.passLeft(p)}회`}</p></div>` : ''}<div class="c2-info"><small>수업 기록</small><p>${h.sessions.length}번</p></div><button type="button" class="cl-go c2-wide" data-c2-handin>내 회원으로 추가</button>`; };
