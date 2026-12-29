// 코치로그 v2 컨트롤러: 화면 상태·클릭·제출. coach-controller.js가 v2를 켜면 오늘·회원·일정·코치 설정을 여기로 넘긴다.
import * as D from './coach2-data.js';
import {todayHTML, clientsHTML, detailHTML, scheduleHTML, settingsHTML} from './coach2-ui.js';
import {dateBarClick} from './date-bar.js';
import * as S from './coach2-sheets.js';
import {handoverFile, handoverHTML, readHandover, handinHTML} from './coach2-handover.js';
import {demoPT, demoPilates} from './coach2-demo.js';
import * as P from './pilates-coach.js';
import {moveInfo} from './pilates.js';

// 5.13.59 F-17: 코치 설정 폼을 읽어 prefs로(저장할 때와 '+ 장소'·'장소 빼기' 전에 — 고치던 값이 원래대로 돌아가지 않게)
// 5.13.62 대표님: 정해진 곳 없이(원격·출장·프리랜서) 하는 코치 — 장소 하나로 두되 remote 표시(회원에게 장소 이름은 보내지 않음은 그대로)
const REMOTE_NAME = '정해진 곳 없음(원격·출장)';
const newPlace = (name, remote = false) => ({id: D.cid('pl'), name, ...(remote ? {remote: true} : {}), ledger: 'mine', showLeft: true, directMsg: true, rule: {...D.DEFAULT_RULE}, apparatus: {brand: '밸런스드 바디'}});
function readPrefs(form, d) {
  const fd = new FormData(form), v = n => fd.get(n);
  const places = [...form.querySelectorAll('.c2-place')].map((el, i) => { const old = D.prefs2(d).places[i] || {}; const q = n => el.querySelector(`[name="${n}"]`);
        return {...old, name: q('pl-name').value.trim() || old.name, ledger: el.querySelector(`input[name="pl-ledger-${i}"]:checked`)?.value || 'mine', showLeft: q('pl-showLeft').checked && el.querySelector(`input[name="pl-ledger-${i}"]:checked`)?.value !== 'center', directMsg: q('pl-directMsg').checked,
          rule: {...D.DEFAULT_RULE, ...(old.rule || {}), cutoffH: Number(q('pl-cutoff').value) || 0, late: q('pl-late').checked, noshow: q('pl-noshow').checked, ...(q('pl-duet') ? {duetAbsent: q('pl-duet').value} : {})},
          ...(q('pl-brand') ? {apparatus: {brand: q('pl-brand').value}} : {})}; });
  return {...(d.prefs || {}), role: v('role') || 'pt', coachName: String(v('coachName') || ''), places, watch: {left: Number(v('w-left')), expireDays: Number(v('w-exp')), idleDays: Number(v('w-idle'))}, askDayBefore: !!v('ask'), quickNotes: String(v('quick') || '').split(',').map(s => s.trim()).filter(Boolean)};
}
export const V2_NAV = [['coach-dash', '메인', 'home'], ['coach-clients', '회원', 'mate'], ['coach-schedule', '일정', 'calendar']];

export function createV2({data: rawData, put: rawPut, render, toast, setPage, getPage, demo, startLive, links = () => [], cloud = null, download = () => {}, trainerName = () => '코치'}) {
  // 본 앱: 연동 문서(회원이 동의한 요약·출석 응답)를 화면용으로만 덧붙이고, 저장할 때는 떼어 낸다.
  const linkOf = c => c?.linkId ? links().find(l => l.id === c.linkId && l.status === 'active') || null : null;
  const ATT = {yes: 'yes', change: 'change', no: 'no'};
  function data() {
    const d = rawData(); if (demo()) return d;
    const ls = links(); if (!ls.length) return {...d, clients: d.clients.map(c => ({...c, linked: false}))};
    const clients = d.clients.map(c => { const l = linkOf(c); return l ? {...c, linked: true, shared: D.sharedOf(l)} : {...c, linked: false}; });
    const schedules = (d.schedules || []).map(x => { /* 6.7.1 여러 명 수업: 회원마다 응답 */const replies = {}; for (const id of x.clientIds || []) { const v = linkOf(clients.find(c => c.id === id))?.attend?.[x.id]; if (ATT[v]) replies[id] = ATT[v]; } const y = Object.keys(replies).length ? {...x, replies} : x; if (x.reply?.state) return y; const first = Object.values(replies)[0]; return first ? {...y, reply: {state: first, at: ''}} : y; });
    return {...d, clients, schedules};
  }
  const strip = ({linked, shared, ...c}) => c;
  const lastPt = new Map();
  function put(patch) {
    if (demo()) return rawPut(patch);
    rawPut(patch.clients ? {...patch, clients: patch.clients.map(strip)} : patch);
    if (!cloud) return;
    if (patch.clients) { const d = data(); for (const c of d.clients) { const l = linkOf(c); if (!l) continue; const pt = D.linkPassSummary(d, c); const key = JSON.stringify(pt); if (lastPt.get(l.id) === key) continue; lastPt.set(l.id, key); cloud.updateLink(l.id, {pt}).catch(() => {}); } }
    if (patch.schedules) Promise.resolve(cloud.syncSchedule?.()).catch(() => {});
  }
  const postTo = (c, txt) => { const l = linkOf(c); if (!l) return Promise.reject(Error('연동된 회원이 아니에요')); return cloud.postToRoom(l, txt); };
  const st = {open: '', tab: 'flow', filter: 'all', q: '', view: 'week', day: '', month: '', sheet: null, f: null, repNote: ''};
  const now = () => new Date();
  const today = () => D.ymd(now());
  const role = () => D.prefs2(data()).role;
  const seeded = () => !!data().prefs?.persona;
  function seed(r) {
    const s = (r === 'pilates' ? demoPilates : demoPT)(now());
    put({clients: s.clients, sessions: s.sessions, schedules: s.schedules, templates: s.templates, prefs: {...(data().prefs || {}), ...s.prefs}});
  }

  // ---------- 창 열기 ----------
  const sched = id => (data().schedules || []).find(x => x.id === id);
  function draftFrom(x) {
    const d = data(), f = {type: x.type || 'class', scheduleId: x.id, date: String(x.startAt).slice(0, 10), time: String(x.startAt).slice(11, 16), title: x.title || '', placeId: x.placeId || '', format: x.format || ((x.clientIds || []).length > 1 ? ((x.clientIds || []).length === 2 ? '듀엣' : '그룹') : '1:1'), clientIds: [...(x.clientIds || [])], statuses: {}, condition: {}, note: '', nextFocus: '', exceptions: {}, cancelReqAt: x.cancelReqAt || ''};
    if (role() === 'pilates') { const pm = D.prefillMoves(d, x); f.moves = pm.moves; f.from = pm.from; f.exceptions = {...(pm.exceptions || {})}; }
    else { f.exercises = D.prefillExercises(d, x); f.from = x.plan?.items?.length ? '수업 계획' : '지난 같은 수업'; }
    return f;
  }
  /* 5.18.0 레슨 노트·수업 계획·시퀀스가 같은 동작 줄을 쓴다 */ const cur = () => st.sheet?.kind === 'pplan' ? st.p : st.sheet?.kind === 'seq' ? st.sq : st.f;
  const bare = ({chg, isNew, moved, why, ...m}) => m;
  const open = (kind, extra = {}) => { st.bookForce = false; st.sheet = {kind, ...extra}; render(); };
  const close = () => { st.bookForce = false; st.sheet = null; render(); };
  function syncInputs() {
    const g = id => document.getElementById(id);
    if (st.sheet?.kind === 'pplan' && st.p) { if (g('c2-pnote')) st.p.note = g('c2-pnote').value; if (g('c2-psend')) st.p.send = g('c2-psend').value; return; }
    if (st.sheet?.kind === 'seq' && st.sq) { if (g('c2-seqname')) st.sq.title = g('c2-seqname').value; st.sq.mins = {...(st.sq.mins || {})}; document.querySelectorAll('[data-c2-secmin]').forEach(i => { const n = parseInt(i.value, 10); st.sq.mins[i.dataset.c2Secmin] = Number.isFinite(n) ? Math.min(99, Math.max(0, n)) : ''; }); st.sq.len = Number(document.querySelector('input[name="seqlen"]:checked')?.value) || st.sq.len || 50; st.sq.addSec = document.querySelector('input[name="seqsec"]:checked')?.value || st.sq.addSec || '메인'; return; }
    if (!st.f) return;
    if (g('c2-say')) st.f.sayText = g('c2-say').value;
    if (g('c2-note')) st.f.note = g('c2-note').value;
    if (g('c2-focus')) st.f.nextFocus = g('c2-focus').value;
    if (g('c2-memo')) st.f.memo = g('c2-memo').value;
    document.querySelectorAll('[data-c2-exc]').forEach(i => { st.f.exceptions[i.dataset.c2Exc] = i.value; });
    /* 5.13.59 F-19: 무게·횟수 직접 입력 칸 */document.querySelectorAll('[data-c2-wv],[data-c2-rv]').forEach(i => { const e = st.f.exercises?.[+(i.dataset.c2Wv ?? i.dataset.c2Rv)]; const n = Number(String(i.value).replace(',', '.')); if(!e || !Number.isFinite(n) || n < 0) return; const k = i.dataset.c2Wv !== undefined ? 'weight' : 'reps'; e.sets = (e.sets || []).map(x => ({...x, [k]: k === 'weight' ? Math.min(500, Math.round(n * 10) / 10) : Math.min(100, Math.round(n))})); });
    /* 6.7.1 그룹 PT 사람별 무게·횟수(종목 이름으로 묶어 종목을 빼도 안 어긋나게) */document.querySelectorAll('[data-c2-mw],[data-c2-mr]').forEach(i => { const w = i.dataset.c2Mw !== undefined, [ex, id] = (w ? i.dataset.c2Mw : i.dataset.c2Mr).split('|'); const n = Number(String(i.value).replace(',', '.')); if (!ex || !id || !Number.isFinite(n) || n < 0) return; st.f.by = {...(st.f.by || {})}; st.f.by[id] = {...(st.f.by[id] || {})}; st.f.by[id][ex] = {...(st.f.by[id][ex] || {}), [w ? 'weight' : 'reps']: w ? Math.min(500, Math.round(n * 10) / 10) : Math.min(100, Math.round(n))}; });
    if (st.sheet?.kind === 'cond') for (const id of st.f.clientIds) { const v = document.querySelector(`input[name="feel-${id}"]:checked`)?.value; if (v) st.f.condition[id] = {...(st.f.condition[id] || {}), feel: v}; }
    const rn = g('c2-repnote'); if (rn) st.repNote = rn.value;
    const det = document.querySelector('.c2-more'); if (det) st.f.open = det.open;
  }

  // ---------- 화면 ----------
  function pageHTML(page) {
    if (demo() && !seeded()) seed('pt');
    const d = data(), n = now();
    let html = '';
    if (page === 'coach-clients') { const c = st.open && d.clients.find(x => x.id === st.open); html = c ? detailHTML(d, c, st, n, linkOf(c) || (demo() ? c.demoLink : null)) : clientsHTML(d, st, n); }
    else if (page === 'coach-schedule') html = scheduleHTML(d, st, n);
    else html = todayHTML(d, st, n);
    return html + sheetHTML();
  }
  function sheetHTML() {
    const s = st.sheet; if (!s) return '';
    const d = data(), n = now(), c = s.clientId ? d.clients.find(x => x.id === s.clientId) : null;
    if (s.kind === 'fin') return S.finishSheet(d, st.f, today());
    if (s.kind === 'rec') return role() === 'pilates' ? S.recordPilates(d, st.f) : S.recordPT(st.f, d);
    if (s.kind === 'cond') return S.condSheet(d, st.f, role());
    if (s.kind === 'pplan' && st.p) return S.planPilates(d, st.p);
    if (s.kind === 'seq' && st.sq) return S.seqSheet(d, st.sq);
    if (s.kind === 'slot') { const x = sched(s.id); return x ? S.slotSheet(d, x, n) : ''; }
    if (s.kind === 'book') return S.bookSheet(d, s, role());
    if (s.kind === 'client') return S.clientSheet(d, c, role());
    if (s.kind === 'pass' && c) return S.passSheet(d, c, s);
    if (s.kind === 'report' && c) return S.reportSheet(d, c, D.changeReport(d, c, {today: today()}), st, role());
    if (s.kind === 'react' && c) return S.reactSheet(d, c, s.date);
    if (s.kind === 'more' && c) return S.moreSheet(c);
    if (s.kind === 'handover' && c) return S.sheet(`${c.name} 님 인계`, handoverHTML(c));
    if (s.kind === 'handin' && s.h) return S.sheet('인계 받기', handinHTML(s.h));
    if (s.kind === 'invite' && c && c.inviteCode) return S.inviteSheet(c, s);
    if (s.kind === 'preview' && c) return S.memberPreview(d, c, n);
    return '';
  }
  const settingsTop = () => settingsHTML(data());

  // ---------- 끝내기 ----------
  function done() {
    syncInputs();
    const d = data(), f = st.f; if (!f) return;
    const r = D.finishClass(d, {...f, ...(f.moves ? {moves: f.moves.map(bare)} : {}), note: f.note, nextFocus: f.nextFocus, condition: f.condition}, today());
    if (r.skipped) { toast('이미 끝낸 수업이에요.'); close(); return; }
    put({clients: r.data.clients, schedules: r.data.schedules, sessions: r.data.sessions});
    if (!demo() && cloud) { const s = r.data.sessions.find(x => x.id === r.sessionId), pl = D.placeOf(d, f.placeId);
      if (s && pl?.directMsg !== false) for (const t of s.targets.filter(t => t.status === 'attended')) { const cl = d.clients.find(x => x.id === t.clientId); if (!cl?.linked || !cl.memberUid) continue;
        cloud.sendSessionTo(D.sessionForMember(d, s, t), cl, {trainerName: trainerName()}).catch(e => toast(`${cl.name} 님에게 수업 기록을 보내지 못했어요: ${e.message || e}`)); } }
    const c = r.data.clients.find(x => x.id === f.clientIds[0]), p = c && D.activePass(c, f.format, today());
    const empty = f.clientIds.filter(id => { const cc = r.data.clients.find(x => x.id === id); return cc && f.type !== 'ot' && !D.activePass(cc, '', today()); }).length;
    st.f = null; st.sheet = null; toast(empty ? `끝냈어요 · 수강권이 끝난 회원 ${empty}명 — 새 수강권을 만들어 주세요` : '끝냈어요'); render();
  }

  // 장소 설정에서 센터 장부를 고르면 '남은 회차 보이기'를 바로 회색으로(저장 전에도)
  if (!globalThis.__c2LedgerWatch && globalThis.document?.addEventListener) { globalThis.__c2LedgerWatch = true; document.addEventListener('change', e => { const r = e.target; if (!r?.name?.startsWith?.('pl-ledger-')) return; const f = r.closest('fieldset'), box = f?.querySelector('[name=pl-showLeft]'); if (!box) return; const center = r.value === 'center'; box.disabled = center; if (center) box.checked = false; box.closest('label')?.classList.toggle('off', center); const why = f.querySelector('.c2-why'); if (why) why.hidden = !center; }); }
  // ---------- 클릭 ----------
  async function click(t) {
    const ds = t.dataset || {}, d = data();
    const has = k => ds[k] !== undefined;
    if (st.sheet) syncInputs();
    if (has('c2Close') || (has('c2Bg') && t.classList.contains('c2-sheet'))) { if (st.sheet?.kind === 'rec' && st.f) { st.sheet = {kind: 'fin'}; render(); return true; } if (st.sheet?.kind === 'seq' && st.sq?.back) { st.sheet = {kind: st.sq.back}; st.sq = null; render(); return true; } close(); return true; }
    if (has('c2Start')) { const x = sched(ds.c2Start); if (!x) return true; /* 5.13.69 출시 검사: 내일 수업도 오늘 '수업 시작'으로 끝낼 수 있었다 — 다른 날이면 한 번 묻기 */ const xd = String(x.startAt || '').slice(0, 10); if (xd && xd !== today() && st.startAsk !== x.id) { st.startAsk = x.id; toast(`${D.md(xd)} 수업이에요. 오늘 하려면 한 번 더 눌러요.`); return true; } st.startAsk = ''; st.f = draftFrom(x); open('cond'); return true; }
    if (has('c2Condok')) { st.f.condition = {}; open('rec'); return true; }
    if (has('c2Condgo')) { open('rec'); return true; }
    if (has('c2Pain')) { const [id, a] = ds.c2Pain.split(':'); const c = st.f.condition[id] || {}; const p = new Set(c.pain || []); p.has(a) ? p.delete(a) : p.add(a); st.f.condition[id] = {...c, pain: [...p]}; render(); return true; }
    if (has('c2Period')) { const id = ds.c2Period, c = st.f.condition[id] || {}; st.f.condition[id] = {...c, period: !c.period}; render(); return true; }
    if (has('c2Finish')) { const x = sched(ds.c2Finish); if (!x) return true; st.f = draftFrom(x); open('fin'); return true; }
    if (has('c2Record')) { open('rec'); return true; }
    if (has('c2Recdone')) { open('fin'); return true; }
    if (has('c2Live')) { const f = st.f; st.sheet = null; render(); startLive?.({clientIds: f.clientIds, names: f.clientIds.map(id => d.clients.find(c => c.id === id)?.name || ''), title: f.title, scheduleId: f.scheduleId, date: f.date, time: f.time}); return true; }
    if (has('c2Status')) { const [id, v] = ds.c2Status.split(':'); st.f.statuses[id] = v; render(); return true; }
    if (has('c2Cycle')) { const id = ds.c2Cycle, order = ['attended', 'noshow', 'late']; st.f.statuses[id] = order[(order.indexOf(st.f.statuses[id] || 'attended') + 1) % 3]; render(); return true; }
    if (has('c2Qn')) { st.f.note = [st.f.note, ds.c2Qn].filter(Boolean).join(' · '); st.f.open = true; render(); return true; }
    if (has('c2Nb')) { st.f.nextBook = st.f.nextBook?.date === ds.c2Nb ? null : {date: ds.c2Nb, time: st.f.time}; st.f.open = true; render(); return true; }
    if (has('c2Done')) { done(); return true; }
    if (has('c2Undo')) { const r = D.undoClass(d, ds.c2Undo); put({clients: r.clients, sessions: r.sessions, schedules: r.schedules}); st.sheet = null; toast('되돌렸어요. 장부에 되돌림 줄을 더했어요.'); render(); return true; }
    // 기록(PT)
    if (has('c2W')) { const [i, v] = ds.c2W.split(':'); const e = st.f.exercises[+i]; e.sets = e.sets.map(s => ({...s, weight: Math.max(0, Math.round(((Number(s.weight) || 0) + Number(v)) * 10) / 10)})); render(); return true; }
    if (has('c2S')) { const [i, v] = ds.c2S.split(':'); const e = st.f.exercises[+i]; if (+v > 0) e.sets.push({...(e.sets.at(-1) || {weight: 0, reps: 10, unit: 'kg'})}); else if (e.sets.length > 1) e.sets.pop(); render(); return true; }
    if (has('c2Rm')) { st.f.exercises.splice(+ds.c2Rm, 1); render(); return true; }
    if (has('c2Exadd')) { const n = document.getElementById('c2-exname')?.value.trim(); if (!n) { document.getElementById('c2-exname')?.focus(); return true; } st.f.exercises.push({name: n, kind: 'strength', sets: [{weight: 0, unit: 'kg', reps: 10}, {weight: 0, unit: 'kg', reps: 10}, {weight: 0, unit: 'kg', reps: 10}]}); render(); return true; }
    // 레슨 노트(필라)
    if (has('c2Mv')) { const m = cur().moves[+ds.c2Mv]; m.on = m.on === false; render(); return true; }
    if (has('c2Spedit')) { const f = cur(); f.spEdit = f.spEdit === +ds.c2Spedit ? -1 : +ds.c2Spedit; render(); return true; }
    if (has('c2Sp')) { const [i, id, v] = ds.c2Sp.split(':'); const m = cur().moves[+i]; const sp = [...(m.springs || [])]; const k = sp.findIndex(x => x.id === id); if (k < 0) sp.push({id, n: Math.max(0, +v)}); else sp[k] = {...sp[k], n: Math.max(0, sp[k].n + +v)}; m.springs = sp.filter(x => x.n > 0); render(); return true; }
    if (has('c2Obs')) { const m = st.f.moves[+ds.c2Obs], o = ['', '좋아짐', '어려워함', '불편감']; m.obs = o[(o.indexOf(m.obs || '') + 1) % o.length]; render(); return true; }
    if (has('c2Mvadd')) { const n = document.getElementById('c2-mvname')?.value.trim(); if (!n) { document.getElementById('c2-mvname')?.focus(); return true; } const f = cur(); f.moves.push({name: n, apparatus: moveInfo(n)?.apparatus || '리포머', springs: [], on: true, obs: '', ...(st.sheet?.kind === 'seq' ? {sec: f.addSec || '메인'} : {})}); render(); return true; }
    // 5.18.0 필라테스: 수업 계획(다음 레슨 노트 미리 채우기) · 시퀀스 짜기 · 말로 남기기
    if (has('c2Pplan')) { const x = sched(ds.c2Pplan); if (!x) return true; const sg = P.suggestMoves(d, x, 0), saved = x.plan?.moves?.length;
      st.p = {scheduleId: x.id, clientIds: [...(x.clientIds || [])], placeId: x.placeId || '', date: String(x.startAt).slice(0, 10), time: String(x.startAt).slice(11, 16), title: x.title || '', variant: 0, variants: sg.variants, group: sg.group, moves: saved ? x.plan.moves.map(m => ({...m, on: true, obs: ''})) : sg.moves, from: saved ? '저장한 계획' : sg.from, note: x.plan?.note || '', send: x.plan?.send || d.prefs?.planSend || 'dayBefore', spEdit: -1};
      open('pplan'); return true; }
    if (has('c2Pvar')) { const x = sched(st.p?.scheduleId); if (!x) return true; const v = (st.p.variant || 0) + (st.p.from === '저장한 계획' ? 0 : 1), sg = P.suggestMoves(d, x, v); st.p = {...st.p, undoMoves: st.p.moves.map(m => ({...m})), variant: v, moves: sg.moves, from: sg.from, spEdit: -1}; render(); return true; }
    if (has('c2Mvup')) { const f = cur(), i = +ds.c2Mvup, sec = m => P.SECS.includes(m.sec) ? m.sec : '메인'; let j = i - 1; if (st.sheet?.kind === 'seq') while (j >= 0 && sec(f.moves[j]) !== sec(f.moves[i])) j--; if (j >= 0) { [f.moves[j], f.moves[i]] = [f.moves[i], f.moves[j]]; f.spEdit = -1; } render(); return true; }
    if (has('c2Mvsec')) { const m = st.sq.moves[+ds.c2Mvsec]; m.sec = P.SECS[(P.SECS.indexOf(P.SECS.includes(m.sec) ? m.sec : '메인') + 1) % 3]; st.sq.spEdit = -1; render(); return true; }
    if (has('c2Psave')) { const p = st.p, br = D.placeOf(d, p.placeId)?.apparatus?.brand, on = p.moves.filter(m => m.on !== false).map(bare); if (!on.length) { toast('동작을 하나 이상 넣어 주세요.'); return true; }
      const t = new Date().toISOString(), plan = {moves: on.map(({on: _o, obs, ...m}) => m), items: P.planItemsFromMoves(on, br), note: p.note || '', send: p.send, savedAt: t, ...(p.send === 'now' ? {sentAt: t} : {})};
      put({schedules: d.schedules.map(x => x.id === p.scheduleId ? {...x, plan: {...(x.plan || {}), ...plan}} : x)}); st.p = null; st.sheet = null; toast('계획을 저장했어요. 그날 레슨 노트에 미리 채워져요.'); render(); return true; }
    if (has('c2Seqsave')) { const f = cur(), on = (f.moves || []).filter(m => m.on !== false); if (!on.length) { toast('동작을 하나 이상 넣어 주세요.'); return true; } st.sq = {id: '', title: '', moves: on.map(m => ({...bare(m), on: true, obs: ''})), mins: {}, len: 50, brand: D.placeOf(d, f.placeId)?.apparatus?.brand || '', back: st.sheet.kind, spEdit: -1}; f.spEdit = -1; open('seq'); return true; }
    if (has('c2Seqedit')) { const tp = (d.templates || []).find(x => x.id === ds.c2Seqedit); st.sq = tp ? {id: tp.id, title: tp.title, moves: tp.moves.map(m => ({...m, on: true, obs: ''})), mins: {...(tp.mins || {})}, len: tp.len || 50, back: '', spEdit: -1} : {id: '', title: '', moves: [], mins: {}, len: 50, back: '', spEdit: -1}; open('seq'); return true; }
    if (has('c2Seqtidy')) { const q = st.sq, br = q.brand || D.prefs2(d).places[0]?.apparatus?.brand; q.tidyFrom = P.springChanges(q.moves, br); q.tidyUndo = q.moves.map(m => ({...m})); q.moves = P.tidyOrder(q.moves.map(bare), br); q.spEdit = -1; render(); return true; }
    if (has('c2Sequndo')) { if (st.sq?.tidyUndo) { st.sq.moves = st.sq.tidyUndo; st.sq.tidyUndo = null; render(); } return true; }
    if (has('c2Seqdone')) { const q = st.sq, title = String(q.title || '').trim(), on = q.moves.filter(m => m.on !== false); if (!title) { document.getElementById('c2-seqname')?.focus(); toast('시퀀스 이름을 적어 주세요.'); return true; } if (!on.length) { toast('동작을 하나 이상 넣어 주세요.'); return true; }
      const tp = {id: q.id || D.cid('t'), title, moves: on.map(({on: _o, obs, ...m}) => bare(m)), mins: q.mins || {}, len: q.len || 50};
      put({templates: q.id ? (d.templates || []).map(x => x.id === q.id ? tp : x) : [...(d.templates || []), tp]}); st.sheet = q.back ? {kind: q.back} : null; st.sq = null; toast('시퀀스를 저장했어요.'); render(); return true; }
    if (has('c2Seqdel')) { if (!st.sq.delArm) { st.sq.delArm = true; render(); return true; } put({templates: (d.templates || []).filter(x => x.id !== st.sq.id)}); st.sq = null; st.sheet = null; toast('시퀀스를 지웠어요.'); render(); return true; }
    if (has('c2Say')) { st.f.say = !st.f.say; render(); if (st.f.say) setTimeout(() => { const el = document.getElementById('c2-say'); el?.scrollIntoView?.({block: 'center'}); el?.focus(); }, 60); return true; }
    if (has('c2Saygo')) { const f = st.f, txt = String(f.sayText || '').trim(); if (!txt) { document.getElementById('c2-say')?.focus(); return true; }
      const r = P.parseSpoken(txt, f, {brand: D.placeOf(d, f.placeId)?.apparatus?.brand || '', names: Object.fromEntries(f.clientIds.map(id => [id, d.clients.find(c => c.id === id)?.name || '']))});
      f.sayUndo = {moves: f.moves.map(m => ({...m})), memo: f.memo || '', nextFocus: f.nextFocus || '', exceptions: {...f.exceptions}}; f.moves = r.moves; f.memo = r.memo; f.nextFocus = r.nextFocus; f.exceptions = r.exceptions; f.sayN = r.n; f.say = false; f.sayText = ''; f.spEdit = -1; render(); return true; }
    if (has('c2Sayundo')) { const u = st.f?.sayUndo; if (u) { Object.assign(st.f, u, {sayUndo: null}); render(); } return true; }
    // 오늘·할 일
    if (has('c2Snooze')) { const p = d.prefs || {}; put({prefs: {...p, snooze: {...(p.snooze || {}), [ds.c2Snooze]: D.weekKey(today())}}}); toast('이번 주에는 숨겨요.'); render(); return true; }
    if (has('c2Todo')) { const [act, id, sid] = ds.c2Todo.split(':');
      if (act === 'finish' && sid) { st.f = draftFrom(sched(sid)); open('fin'); return true; }
      if (act === 'reschedule' && sid) { open('slot', {id: sid}); return true; }
      if (act === 'report') { st.repNote = ''; open('report', {clientId: id}); return true; }
      if (act === 'book') { open('book', {clientIds: [id], date: D.addDays(today(), 1), placeId: d.clients.find(c => c.id === id)?.placeId}); return true; }
      if (act === 'msg') { const c = d.clients.find(x => x.id === id); if (!c?.linked) { toast('마이로그 연동 전이라 카톡으로 축하해 주세요.'); return true; } open('react', {clientId: id, date: today()}); return true; }
      if (act === 'open') { open('client', {clientId: id}); return true; }
      st.open = id; st.tab = act === 'pass' ? 'pass' : 'flow'; setPage('coach-clients'); return true; }
    if (has('c2Slot')) { open('slot', {id: ds.c2Slot}); return true; }
    if (has('c2Book')) { const cidv = ds.c2Book; open('book', {clientIds: cidv ? [cidv] : [], date: ds.c2Date || st.day || today(), placeId: cidv ? d.clients.find(c => c.id === cidv)?.placeId : D.prefs2(d).places[0]?.id}); return true; }
    // 회원
    if (has('c2Open')) { st.open = ds.c2Open; st.tab = 'flow'; st.sheet = null; if (getPage() !== 'coach-clients') setPage('coach-clients'); else { render(); globalThis.scrollTo?.(0, 0); } return true; }
    if (has('c2Tab')) { st.tab = ds.c2Tab; st.more = false; render(); return true; }
    if (has('c2Moreflow')) { st.more = true; render(); return true; }
    if (has('c2Ledgerall')) { st.ledgerAll = true; render(); return true; }
    if (has('c2Tplundo')) { const f = cur(); if (f?.undoMoves) { f.moves = f.undoMoves; f.undoMoves = null; render(); } return true; }
    if (has('c2Resolve')) { const [cId, pId, eId] = ds.c2Resolve.split(':'); put({clients: d.clients.map(c => c.id !== cId ? c : {...c, passes: D.passesOf(c).map(p => p.id !== pId ? p : {...p, log: p.log.map(e => e.id === eId ? {...e, resolvedAt: new Date().toISOString()} : e)})})}); toast('이의를 처리했어요. 차감을 바꾸려면 그 줄의 고치기를 눌러요.'); render(); return true; }
    if (has('c2Filter')) { st.filter = ds.c2Filter; render(); return true; }
    if (has('c2Newclient')) { open('client', {clientId: ''}); return true; }
    if (has('c2Editclient')) { open('client', {clientId: ds.c2Editclient}); return true; }
    if (has('c2More')) { open('more', {clientId: ds.c2More}); return true; }
    /* 5.13.44 회원 초대: 살아 있는 코드가 있으면 그대로, 없으면 새로(7일) */
    if (has('c2Newinvite')) { /* 5.13.62 초대로 새 회원: 이름은 회원이 연결하면 들어옴 */
      const p = D.prefs2(d), c = {id: D.cid('c'), name: '초대 중', invitePending: true, stage: 'active', linked: false, placeId: p.places[0]?.id || '', injuries: [], passes: []};
      let r; try { r = demo() || !cloud?.createInvite ? {code: 'DEMO2345', expiresAt: new Date(Date.now() + 7 * 864e5).toISOString()} : await cloud.createInvite({clientId: c.id, trainerName: trainerName()}); } catch (e) { toast(`초대 코드를 만들지 못했어요. ${e.message || ''}`); return true; }
      put({clients: [...d.clients, {...c, inviteCode: r.code, inviteExpires: r.expiresAt}]}); open('invite', {clientId: c.id}); return true; }
    if (has('c2Invite')) { const c = d.clients.find(x => x.id === ds.c2Invite); if (!c) return true;
      const alive = c.inviteCode && c.inviteExpires && new Date(c.inviteExpires) > new Date();
      if (!alive) { let r; try { r = demo() || !cloud?.createInvite ? {code: 'DEMO2345', expiresAt: new Date(Date.now() + 7 * 864e5).toISOString()} : await cloud.createInvite({clientId: c.id, trainerName: trainerName()}); } catch (e) { toast(`초대 코드를 만들지 못했어요. ${e.message || ''}`); return true; }
        put({clients: d.clients.map(x => x.id === c.id ? {...x, inviteCode: r.code, inviteExpires: r.expiresAt} : x)}); }
      open('invite', {clientId: c.id}); return true; }
    if (has('c2Qr')) { st.sheet = {...st.sheet, qr: !st.sheet?.qr}; render(); return true; }
    if (has('c2Copy')) { try { await navigator.clipboard.writeText(ds.c2Copy); toast('링크를 복사했어요.'); } catch { toast(ds.c2Copy); } return true; }
    if (has('c2Share')) { const text = `${trainerName()} 코치예요. 마이로그에서 이 링크를 열면 저와 연결돼요.`; try { if (navigator.share) { await navigator.share({title: '마이로그 코치 연결', text, url: ds.c2Share}); return true; } } catch { return true; } try { await navigator.clipboard.writeText(`${text} ${ds.c2Share}`); toast('보낼 글을 복사했어요. 카톡에 붙여 넣어 주세요.'); } catch { toast(ds.c2Share); } return true; }
    if (has('c2Preview')) { open('preview', {clientId: ds.c2Preview}); return true; }
    if (has('c2Handover')) { open('handover', {clientId: ds.c2Handover}); return true; }
    if (has('c2Handin')) { const h = st.sheet?.h; if (!h) return true; if (h.client.handoverId && d.clients.some(c => c.handoverId === h.client.handoverId)) { toast('이미 받은 인계예요.'); return true; }
      const c = {...h.client, placeId: D.prefs2(d).places[0]?.id || ''}; put({clients: [...d.clients, c], sessions: [...(d.sessions || []), ...h.sessions]}); st.open = c.id; st.tab = 'flow'; st.sheet = null; toast(`${c.name} 님을 인계받았어요.`); setPage('coach-clients'); return true; }
    if (has('c2End')) { const id = ds.c2End; put({clients: d.clients.map(c => c.id === id ? {...c, stage: c.stage === 'ended' ? 'active' : 'ended'} : c)}); close(); return true; }
    if (has('c2Report')) { st.repNote = ''; open('report', {clientId: ds.c2Report}); return true; }
    if (has('c2Repsend')) { syncInputs(); if (!st.repNote.trim()) { toast('코치 코멘트를 먼저 써 주세요.'); return true; } const id = ds.c2Repsend; put({clients: d.clients.map(c => c.id === id ? {...c, reports: [...(c.reports || []), {date: today(), note: st.repNote}]} : c)}); const cc = d.clients.find(x => x.id === id), rr = D.changeReport(d, cc, {today: today()});
      if (!demo() && cloud) postTo(cc, `[${cc.name} 님 변화 리포트] ${D.md(rr.start)}부터\n출석 ${rr.attended}회${rr.body ? ` · 체중 ${Math.round(rr.body.from.weight * 10) / 10}→${Math.round(rr.body.to.weight * 10) / 10}kg` : ''}${rr.lifts.length ? ` · ${rr.lifts.map(([n, v]) => `${n} ${v.first}→${v.last}kg`).join(', ')}` : ''}\n${st.repNote}`.slice(0, 500)).then(() => toast('코치방으로 보냈어요.')).catch(e => toast(`보내지 못했어요: ${e.message || e}`));
      else toast('변화 리포트를 저장했어요.');
      close(); return true; }
    if (has('c2React')) { const [id, date] = ds.c2React.split(':'); open('react', {clientId: id, date}); return true; }
    if (has('c2Rq')) { const i = document.querySelector('#c2-react input[name=t]'); if (i) i.value = [i.value, ds.c2Rq].filter(Boolean).join(' · '); return true; }
    if (has('c2Fix')) { const [c, p, e] = ds.c2Fix.split(':'); open('pass', {sub: 'fix', clientId: c, passId: p, entryId: e}); return true; }
    if (has('c2Adjust')) { const [c, p] = ds.c2Adjust.split(':'); open('pass', {sub: 'adjust', clientId: c, passId: p}); return true; }
    if (has('c2Hold')) { const [c, p] = ds.c2Hold.split(':'); open('pass', {sub: 'hold', clientId: c, passId: p}); return true; }
    if (has('c2Newpass')) { open('pass', {sub: 'new', clientId: ds.c2Newpass}); return true; }
    // 회원 화면 미리보기에서 회원 쪽 동작 흉내
    /* 5.16.0 본 앱에서는 코치가 회원 확인·이의·출석 답을 대신 만들 수 없게 */if (!demo() && (has('c2Mreply') || has('c2Mconf') || has('c2Mdisp'))) { toast('미리보기예요. 회원이 직접 누를 때만 바뀌어요.'); return true; }
    if (has('c2Mreply')) { const [id, v] = ds.c2Mreply.split(':'); put({schedules: d.schedules.map(x => x.id === id ? {...x, reply: {state: v, at: new Date().toISOString(), wish: v === 'change' ? '다른 시간 원함' : ''}} : x)}); render(); return true; }
    if (has('c2Mconf') || has('c2Mdisp')) { const sid = ds.c2Mconf || ds.c2Mdisp, cId = st.sheet?.clientId, key = has('c2Mconf') ? 'confirmedAt' : 'disputedAt', ts = new Date().toISOString();
      put({sessions: d.sessions.map(s => s.id !== sid ? s : {...s, targets: s.targets.map(x => x.clientId === cId ? {...x, [key]: ts} : x)}), clients: d.clients.map(c => c.id !== cId ? c : {...c, passes: D.passesOf(c).map(p => ({...p, log: (p.log || []).map(e => e.sessionId === sid ? {...e, [key]: ts} : e)}))})});
      toast(key === 'disputedAt' ? '이의가 코치 할 일에 올라가요.' : '확인했어요.'); render(); return true; }
    // 날짜 줄(메인·일정) — 오늘로 돌아오면 비워 둬 자정이 지나도 오늘을 본다
    const db = t.closest?.('.c2') && dateBarClick(t, {date: st.day || today(), today: today(), open: st.dbOpen, month: st.dbMonth});
    if (db) { if (db.date) st.day = db.date === today() ? '' : db.date; if (has('dbToday')) st.month = ''; st.dbOpen = !!db.open; st.dbMonth = db.month ?? null; render(); return true; }
    // 일정
    if (has('c2View')) { st.view = ds.c2View; render(); return true; }
    if (has('c2Week')) { st.day = D.addDays(st.day || today(), 7 * +ds.c2Week); render(); return true; }
    if (has('c2Month')) { const m = D.at(`${(st.month || today()).slice(0, 7)}-01`, '12:00'); m.setMonth(m.getMonth() + +ds.c2Month); st.month = D.ymd(m); render(); return true; }
    if (has('c2Day')) { st.day = ds.c2Day; st.view = 'week'; render(); return true; }
    if (has('c2Move')) { const [id, to] = ds.c2Move.split('|'); put({schedules: d.schedules.map(x => x.id === id ? {...x, startAt: to, reply: null} : x)}); toast(`${D.md(to.slice(0, 10))} ${to.slice(11, 16)}로 옮겼어요.`); close(); return true; }
    if (has('c2Kakao')) { put({schedules: d.schedules.map(x => x.id === ds.c2Kakao ? {...x, reply: {state: 'kakao', at: new Date().toISOString()}} : x)}); render(); return true; }
    if (has('c2Cancel')) { const x = sched(ds.c2Cancel); if (!x) return true;
      if (x.type === 'block' || x.type === 'ot') { put({schedules: d.schedules.map(y => y.id === x.id ? {...y, status: 'canceled'} : y)}); close(); return true; }
      const c = d.clients.find(y => y.id === x.clientIds?.[0]), rule = D.ruleOf(d, c && D.activePass(c, x.format || '', today()), x.placeId);
      const late = (D.startOf(x) - now()) / 36e5 < rule.cutoffH;
      if (late) { st.f = {...draftFrom(x), cancelReqAt: `${today()}T${D.hm(now())}`}; for (const id of st.f.clientIds) st.f.statuses[id] = 'late'; open('fin'); toast(`취소 마감(${rule.cutoffH}시간) 안이라 늦은 취소로 끝내요. 규정에 따라 바꿀 수 있어요.`); return true; }
      put({schedules: d.schedules.map(y => y.id === x.id ? {...y, status: 'canceled', cancelReqAt: new Date().toISOString()} : y)}); toast('차감 없이 취소했어요.'); close(); return true; }
    // 설정
    if (has('c2Addremote')) { const sf = document.getElementById('c2-settings'), p = sf ? readPrefs(sf, d) : (d.prefs || {}); if ((p.places || []).some(x => x.remote)) return true; put({prefs: {...p, places: [...(p.places || []), newPlace(REMOTE_NAME, true)]}}); render(); return true; }
    if (has('c2Addplace')) { const sf = document.getElementById('c2-settings'), p = sf ? readPrefs(sf, d) : (d.prefs || {}); put({prefs: {...p, places: [...(p.places || []), {id: D.cid('pl'), name: '새 장소', ledger: 'mine', showLeft: true, directMsg: true, rule: {...D.DEFAULT_RULE}, apparatus: {brand: '밸런스드 바디'}}]}}); render(); return true; }
    if (has('c2Delplace')) { const sf = document.getElementById('c2-settings'), p = sf ? readPrefs(sf, d) : (d.prefs || {}); put({prefs: {...p, places: (p.places || []).filter((_, i) => i !== +ds.c2Delplace)}}); render(); return true; }
    if (has('c2Reseed')) { seed(role()); st.open = ''; toast('샘플을 다시 넣었어요.'); render(); return true; }
    return false;
  }

  // ---------- 입력·바꿈 ----------
  function input(t) {
    if (t?.matches?.('[data-c2-handfile]')) { const file = t.files?.[0]; if (!file) return true; if (file.size > 3e6) { toast('인계 파일이 아니에요.'); return true; } file.text().then(x => { st.sheet = {kind: 'handin', h: readHandover(x)}; setPage('coach-clients'); }).catch(e => toast(e.message)); return true; }
    if (t?.matches?.('[data-c2-q]')) { st.q = t.value; const pos = t.selectionStart; render(); const n = document.querySelector('[data-c2-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } return true; }
    if (t?.matches?.('[data-c2-tpl]') && t.value) { const tp = (data().templates || []).find(x => x.id === t.value), f = cur(); if (tp?.moves && f) { syncInputs(); f.undoMoves = f.moves.map(m => ({...m})); const br = D.placeOf(data(), f.placeId)?.apparatus?.brand; f.moves = tp.moves.map(m => ({...m, on: true, obs: '', springs: D.normSprings(m.springs, br)})); f.from = tp.title; f.spEdit = -1; render(); } return true; }
    if (t?.matches?.('input[name="seqlen"],input[name="seqsec"],[data-c2-secmin]') && st.sq) { syncInputs(); if (!t.matches('[data-c2-secmin]')) render(); else { const el = document.querySelector('.c2-seq .c2-stat span'); if (el) el.textContent = `합계 ${P.SECS.reduce((a, k) => a + (Number(st.sq.mins?.[k]) || 0), 0)}분 / ${st.sq.len || 50}분`; } return true; }
    if (t?.matches?.('select[name="pl-brand"]')) { const box = t.closest('.c2-rule')?.querySelector('[data-c2-brandprev]'); if (box) box.innerHTML = D.springsOf(t.value).map(s => `<i style="background:${s.color}"></i>${s.name}`).join(' '); return true; }
    if (t?.matches?.('input[name="role"]') && demo()) { seed(t.value); st.open = ''; toast(t.value === 'pilates' ? '필라테스 강사 샘플로 바꿨어요.' : 'PT 트레이너 샘플로 바꿨어요.'); render(); return true; }
    return false;
  }

  // ---------- 제출 ----------
  function submit(form) {
    const d = data(), fd = new FormData(form), v = k => fd.get(k), sheetC = st.sheet?.clientId;
    if (form.id === 'c2-first') { const p = d.prefs || {}, remote = v('where') === 'remote', name = remote ? REMOTE_NAME : String(v('place') || '').trim().slice(0, 30), places = p.places?.length ? p.places : name ? [newPlace(name, remote)] : [];
      put({prefs: {...p, role: v('role') || 'pt', places}}); toast('준비됐어요. 첫 회원을 등록해 볼까요?'); render(); return true; }
    if (form.id === 'c2-settings') {
      put({prefs: readPrefs(form, d)});
      toast('코치 설정을 저장했어요.'); render(); return true; }
    if (form.id === 'c2-book') {
      const type = v('type') || 'class', who = fd.getAll('who'), rep = fd.getAll('rep').map(Number), date = v('date'), time = v('time') || '19:00';
      if (type !== 'block' && !who.length) { /* 5.13.69 출시 검사: 회원을 안 고르고 예약하면 반응이 없어 보였다 — 회원 칸 바로 아래에 */ const fs0 = form.querySelector('.c2-who'); if (fs0 && !fs0.querySelector('.c2-warnline')) fs0.insertAdjacentHTML('beforeend', '<p class="c2-warnline" role="alert">회원을 골라 주세요</p>'); fs0?.scrollIntoView?.({block: 'center', behavior: 'smooth'}); toast('회원을 골라 주세요.'); return true; }
      const cPlace = d.clients.find(c => c.id === who[0])?.placeId || '';
      const base = {type, clientIds: type === 'block' ? [] : who, title: String(v('title') || (type === 'block' ? '막음' : type === 'ot' ? '체험 수업' : '')), durationMin: Number(v('dur')) || 50, placeId: v('place') || (type === 'block' ? '' : cPlace), format: v('format') || (who.length > 2 ? '그룹' : who.length === 2 ? '듀엣' : '1:1'), capacity: Number(v('cap')) || null, status: 'planned', repeat: rep.length ? {days: rep} : null};
      const dates = rep.length ? Array.from({length: 28}, (_, i) => D.addDays(date, i)).filter(x => rep.includes(D.at(x, '12:00').getDay())) : [date];
      const clash = dates.filter(x => (d.schedules || []).some(y => y.status === 'planned' && String(y.startAt) === `${x}T${time}` && (y.type === 'block' || (y.clientIds || []).some(id => who.includes(id)))));
      if (clash.length && !st.bookForce) { st.bookForce = true; toast(`${D.md(clash[0])} ${time}에 이미 예약·막음이 있어요. 그래도 넣으려면 한 번 더 눌러요.`); return true; }
      st.bookForce = false;
      const fut = rep.length ? dates.filter(x => `${x}T${time}` >= `${today()}T${D.hm(now())}`) : dates;
      put({schedules: [...(d.schedules || []), ...fut.map(x => ({...base, id: D.cid('b'), startAt: `${x}T${time}`}))]});
      toast(`${date}T${time}` < `${today()}T${D.hm(now())}` && !rep.length ? '지난 시각에 넣었어요 · 끝내기 전 수업으로 보여요' : rep.length ? `4주 동안 ${fut.length}번 예약했어요.` : '예약했어요.'); st.sheet = null; st.day = date; render(); return true; }
    if (form.id === 'c2-client') {
      const id = form.dataset.id, inj = String(v('injury') || '').trim();
      const patch = {name: String(v('name')).trim(), placeId: v('place'), goal: String(v('goal') || ''), birthday: v('birthday') || '', ...(v('stage') ? {stage: v('stage'), stageNote: String(v('stageNote') || '')} : {}), ...(v('level') ? {level: v('level')} : {}), ...(v('split') ? {program: {split: String(v('split')).split(/\s+/).filter(Boolean), week: 1}} : {}), ...(v('footbar') ? {setup: {footbar: v('footbar')}} : {})};
      if (id) { put({clients: d.clients.map(c => c.id !== id ? c : {...c, ...patch, injuries: inj ? [...(c.injuries || []), {date: today(), text: `${inj}(회원 진술)`}] : c.injuries})}); toast('저장했어요.'); }
      else { const total = Number(v('total')) || 0, months = Number(v('months')) || 3;
        const c = {id: D.cid('c'), stage: 'active', linked: false, ...patch, injuries: inj ? [{date: today(), text: `${inj}(회원 진술)`}] : [], passes: total ? [{id: D.cid('p'), name: `${role() === 'pt' ? 'PT' : ({'1:1': '개인', 듀엣: '듀엣', 그룹: '그룹'})[v('format') || '1:1']} ${total}회권`, kind: 'count', format: v('format') || '1:1', total, start: today(), expiresAt: D.addMonths(today(), months), price: Number(v('price')) || null, paidAt: today(), log: []}] : []};
        put({clients: [...d.clients, c]}); st.open = c.id; toast(`${c.name} 님을 추가했어요.`); }
      st.sheet = null; render(); return true; }
    if (form.id === 'c2-handover') { const c = d.clients.find(x => x.id === sheetC); if (!c || !v('agree')) return true; download(`마이로그_인계_${c.name.replace(/[\\/:*?"<>|]/g, '')}_${today()}.json`, new Blob([JSON.stringify(handoverFile(d, c, fd.getAll('k')))], {type: 'application/json'})); toast('인계 파일을 만들었어요. 새 코치에게 보내 주세요.'); st.sheet = null; render(); return true; }
    if (form.id === 'c2-newpass') { const total = Number(v('total')) || 10, months = Number(v('months')) || 3; const fmt = v('format') || '1:1';
      const p = {id: D.cid('p'), name: `${role() === 'pt' ? 'PT' : ({'1:1': '개인', 듀엣: '듀엣', 그룹: '그룹'})[fmt]} ${total}회권`, kind: 'count', format: fmt, total, start: today(), expiresAt: D.addMonths(today(), months), price: Number(v('price')) || null, discount: Number(v('discount')) || null, paidAt: today(), ruleFrom: v('own') ? 'own' : 'place', log: []};
      put({clients: d.clients.map(c => c.id === sheetC ? {...c, passes: [...D.passesOf(c), p]} : c)}); toast('새 수강권을 만들었어요.'); st.sheet = null; render(); return true; }
    if (form.id === 'c2-fix') { const s = st.sheet, c = d.clients.find(x => x.id === s.clientId), e = D.passesOf(c).find(p => p.id === s.passId)?.log.find(x => x.id === s.entryId);
      if (!e) return true; put({clients: d.clients.map(x => x.id !== c.id ? x : D.addLog({...x, passes: D.passesOf(x)}, s.passId, {delta: -e.delta, reason: '고침', note: String(v('why') || ''), refId: e.id, sessionId: ''}))}); toast('고침 줄을 더했어요. 원래 줄은 남아요.'); st.sheet = null; render(); return true; }
    if (form.id === 'c2-adj') { const s = st.sheet, t = v('t'), delta = t === '조정-' ? -1 : 1, reason = t === '서비스' ? '서비스' : '조정';
      put({clients: d.clients.map(x => x.id !== s.clientId ? x : D.addLog({...x, passes: D.passesOf(x)}, s.passId, {delta, reason, note: String(v('why') || ''), sessionId: ''}))}); toast('장부에 더했어요.'); st.sheet = null; render(); return true; }
    if (form.id === 'c2-hold') { const s = st.sheet, days = Number(v('days')) || 7;
      put({clients: d.clients.map(x => x.id !== s.clientId ? x : D.addLog({...x, passes: D.passesOf(x).map(p => p.id !== s.passId ? p : {...p, expiresAt: p.expiresAt ? D.addDays(p.expiresAt, days) : p.expiresAt})}, s.passId, {delta: 0, reason: `홀딩 ${days}일`, sessionId: ''}))}); toast(`${days}일 홀딩했어요. 만료일이 늘었어요.`); st.sheet = null; render(); return true; }
    if (form.id === 'c2-react') { const id = form.dataset.c, date = form.dataset.d, txt = String(v('t') || '').trim(); if (!txt) return true;
      put({clients: d.clients.map(c => c.id === id ? {...c, reactions: {...(c.reactions || {}), [date]: txt}, seenLog: date} : c)}); const cc = d.clients.find(x => x.id === id);
      if (!demo() && cloud) postTo(cc, txt).then(() => toast('코치방으로 보냈어요.')).catch(e => toast(`보내지 못했어요: ${e.message || e}`)); else toast('보냈어요.');
      st.sheet = null; render(); return true; }
    return false;
  }

  // 수업 중 실시간 기록(기존 마이로그 입력)을 끝내면 끝내기 창으로
  function fromLive(v) {
    const x = sched(v.scheduleId) || {id: '', startAt: `${v.date}T${v.time || '19:00'}`, clientIds: v.clientIds, title: v.title};
    st.f = draftFrom(x);
    st.f.exercises = (v.rows || []).map(r => r.kind === 'timed' ? {name: r.name, kind: 'cardio', durationMin: Number(r.min) || null, sets: []} : ({name: r.name, kind: 'strength', sets: r.exSets?.length ? r.exSets.map(s => ({...s})) : Array.from({length: Number(r.sets) || 1}, () => ({weight: Number(r.weight) || 0, unit: 'kg', reps: Number(r.reps) || 0}))}));
    st.f.note = v.memberNote || ''; st.sheet = {kind: 'fin'}; setPage('coach-dash');
  }
  return {pageHTML, settingsTop, click, input, submit, fromLive, get st() { return st; }};
}
