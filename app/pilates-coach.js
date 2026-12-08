// 5.18.0 필라테스 강사 기능(대표님 2026-12-08): 다음 수업 제안 · 수업 직후 말로 남기기 · 시퀀스 짜기.
// 전부 규칙으로 계산한다(AI 서버를 쓰지 않는다 — 비용 0, 기기 안에서만). 화면은 coach2-sheets.js, 처리는 coach2.js.
// 이 파일은 app.js를 import하지 않는다.
import * as D from './coach2-data.js';
import {moveInfo} from './pilates.js';

const key = n => String(n || '').replace(/\s/g, '');
const canon = n => key(moveInfo(n)?.name || n);
const same = (a, b) => key(a) === key(b) || canon(a) === canon(b);
export const SECS = ['웜업', '메인', '마무리'];
const secOf = m => SECS.includes(m.sec) ? m.sec : '메인';
const clean = (m, brand) => ({name: m.name, apparatus: m.apparatus || moveInfo(m.name)?.apparatus || '리포머', springs: D.normSprings(m.springs, brand), on: true, obs: '', ...(m.sec ? {sec: m.sec} : {})});

// 스프링을 바꿔야 하는 횟수(리포머 동작만, 바로 앞 동작과 다르면 1번)
export function springChanges(moves, brand) {
  let n = 0, prev = null;
  for (const m of (moves || []).filter(m => m.on !== false && (m.apparatus || '리포머') === '리포머')) { const s = D.springText(m.springs, brand); if (prev !== null && s !== prev) n++; prev = s; }
  return n;
}
// 바로 앞 리포머 동작과 스프링이 다른 줄(● 표시)
export function changeMarks(moves, brand) {
  let prev = null;
  return (moves || []).map(m => { if (m.on === false || (m.apparatus || '리포머') !== '리포머') return false; const s = D.springText(m.springs, brand), ch = prev !== null && s !== prev; prev = s; return ch; });
}
// 순서 다듬기: 웜업·메인·마무리 칸 안에서만 같은 스프링끼리 붙인다(처음 나온 순서 유지). 자리가 바뀐 줄에 moved.
export function tidyOrder(moves, brand) {
  const out = [];
  for (const sec of SECS) {
    const part = (moves || []).filter(m => secOf(m) === sec), order = [];
    for (const m of part) { const s = (m.apparatus || '리포머') === '리포머' ? D.springText(m.springs, brand) : `·${m.apparatus}`; if (!order.includes(s)) order.push(s); }
    for (const s of order) out.push(...part.filter(m => ((m.apparatus || '리포머') === '리포머' ? D.springText(m.springs, brand) : `·${m.apparatus}`) === s));
  }
  const before = SECS.flatMap(sec => (moves || []).filter(m => secOf(m) === sec));
  return out.map((m, i) => ({...m, moved: before[i] !== m}));
}

// ── ② 다음 수업 제안 ───────────────────────────────────────────────────────
// 재료: 이 회원(들)의 지난 수업 3회 + 강사의 시퀀스. variant를 올리면 다른 재료로 다시 뽑는다('다른 안').
// 이유 표시(why)는 코치만 본다 — 회원에게 가는 계획(items)에는 넣지 않는다. 스프링은 앱이 바꾸지 않는다.
export function suggestMoves(data, x, variant = 0) {
  const ids = x.clientIds || [], brand = D.placeOf(data, x.placeId)?.apparatus?.brand;
  const ss = (data.sessions || []).filter(s => !s.undone && s.moves?.length && (s.targets || []).some(t => ids.includes(t.clientId)))
    .sort((a, b) => (b.placeId === x.placeId) - (a.placeId === x.placeId) || `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const bases = [...ss.slice(0, 3).map(s => ({moves: s.moves.filter(m => m.on !== false), from: `지난 ${D.md(s.date)}`})), ...(data.templates || []).filter(t => t.moves?.length).map(t => ({moves: t.moves, from: t.title}))];
  if (!bases.length) return {moves: [], from: '', variants: 0, group: ids.length > 2};
  const b = bases[variant % bases.length], last = ss[0], group = ids.length > 2;
  const moves = b.moves.map(m => clean(m, brand));
  if (!group && last) {
    for (const m of moves) { const o = last.moves.find(l => same(l.name, m.name))?.obs; if (o) m.why = o === '어려워함' ? '한 번 더' : o === '좋아짐' ? '좋아짐' : '지난번 불편감'; }
    const has = n => moves.some(m => same(m.name, n));
    const old = ss.slice(1, 3).flatMap(s => s.moves.filter(m => m.on !== false)).find(m => !has(m.name) && !last.moves.some(l => same(l.name, m.name)));
    if (old) moves.push({...clean(old, brand), why: '오랜만'});
    const c = data.clients.find(y => y.id === ids[0]);
    for (const w of String(c?.goal || '').split(/[\s,·]+/)) { const info = w.length > 1 && moveInfo(w); if (info && !has(info.name)) { moves.push({...clean({name: w, apparatus: info.apparatus, springs: []}, brand), why: '목표'}); break; } }
  }
  return {moves, from: b.from, variants: bases.length, group};
}
// 회원에게 보이는 계획 줄(동작 이름과 스프링만)
export const planItemsFromMoves = (moves, brand) => (moves || []).filter(m => m.on !== false).map(m => { const sp = (m.apparatus || '리포머') === '리포머' ? D.springText(m.springs, brand) : m.apparatus; return {name: m.name, kind: '필라테스', memo: sp === '—' ? '' : sp}; });

// ── ① 수업 직후 말로 남기기 ────────────────────────────────────────────────
// 말한(적은) 글을 문장으로 나눠 레슨 노트의 달라진 곳만 고친다. 알아듣지 못한 말은 버리지 않고 수업 메모에 그대로 둔다.
const NUM = {'하나': 1, '한': 1, '일': 1, '둘': 2, '두': 2, '이': 2, '셋': 3, '세': 3, '삼': 3, '넷': 4, '네': 4, '사': 4};
const num = t => /^\d+$/.test(t) ? Number(t) : NUM[t];
const NUM_RE = '(\\d+|하나|한|둘|두|셋|세|넷|네)';
function springsIn(text, brand) {
  const sp = D.springsOf(brand);
  if (brand === '그라츠') { const m = text.match(new RegExp(`스프링\\s*${NUM_RE}|${NUM_RE}\\s*개`)); const n = m && num(m[1] || m[2]); return n ? [{id: 's', n}] : null; }
  const ALIAS = {'빨강': '빨강|빨간|레드', '파랑': '파랑|파란|블루', '노랑': '노랑|노란|옐로', '초록': '초록|그린', '흰색': '흰색|흰|하양|화이트', '검정': '검정|검은|블랙'};
  const out = [];
  // 색 이름은 숫자가 없어도(=1개), 한 글자 줄임('빨2 파1')은 숫자가 붙어 있을 때만
  for (const s of sp) { const m = text.match(new RegExp(`(?:${ALIAS[s.name] || s.name})(?:색)?\\s*${NUM_RE}?`)) || text.match(new RegExp(`${s.name[0]}\\s*(\\d)`)); if (m) out.push({id: s.id, n: num(m[1]) || 1}); }
  return out.length ? out : null;
}
const obsIn = t => /불편|아파|아프|통증|저리/.test(t) ? '불편감' : /어려워|힘들어|버거|못\s*버/.test(t) ? '어려워함' : /좋아졌|잘\s*(했|됐|됨|함|돼)|수월|안정/.test(t) ? '좋아짐' : '';
export function parseSpoken(text, f, {brand = '', names = {}} = {}) {
  const moves = (f.moves || []).map(m => ({...m, chg: false}));
  const memo = [], exceptions = {...(f.exceptions || {})};
  let nextFocus = f.nextFocus || '', n = 0;
  // '올렸고 …', '했는데 …'처럼 지난 일 뒤의 이음말에서 문장을 나눈다(받침 ㅆ으로 끝나는 글자 뒤)
  const cut = String(text || '').replace(/([가-힣])(고|는데|지만)\s+/g, (all, ch) => (ch.charCodeAt(0) - 0xAC00) % 28 === 20 ? `${ch}${all.trim().slice(1)}\n` : all);
  const clauses = cut.split(/[.!?\n]+|,\s*/).map(s => s.trim()).filter(Boolean);
  for (const c of clauses) {
    const ck = key(c);
    const who = Object.entries(names).find(([, nm]) => nm && (ck.includes(key(nm)) || (nm.length > 2 && ck.includes(key(nm.slice(1))))));
    if (who && Object.keys(names).length > 1) { exceptions[who[0]] = [exceptions[who[0]], c].filter(Boolean).join(' · ').slice(0, 120); n++; continue; }
    if (/다음(엔|에는|에|번|\s*수업|\s*시간)/.test(c)) { nextFocus = [nextFocus, c].filter(Boolean).join(' · ').slice(0, 120); n++; continue; }
    let m = moves.slice().sort((a, b) => key(b.name).length - key(a.name).length).find(x => ck.includes(key(x.name)) || ck.includes(canon(x.name)));
    if (!m && /새로|추가|넣었|더했/.test(c)) {
      const ws = c.split(/\s+/).map(w => w.replace(/(은|는|이|가|을|를|도)$/, ''));
      const cand = [...ws.slice(0, -1).map((w, i) => `${w}${ws[i + 1]}`), ...ws].map(w => w.length > 1 && moveInfo(w) && w).find(Boolean);
      if (cand) { const info = moveInfo(cand); m = {name: info.name, apparatus: info.apparatus || '리포머', springs: [], on: true, obs: '', isNew: true, chg: false}; moves.push(m); }
    }
    if (!m) { memo.push(c); continue; }
    const sp = springsIn(c.replace(m.name, ''), brand), obs = obsIn(c), off = /못\s*했|안\s*했|뺐|빼고|뺄|생략|건너/.test(c);
    if (!sp && !obs && !off && !m.isNew) { memo.push(c); continue; }
    if (off) m.on = false; else if (m.on === false) m.on = true;
    if (sp) m.springs = sp;
    if (obs) m.obs = obs;
    m.chg = true; n++;
  }
  const add = memo.join('. ');
  return {moves, memo: [f.memo, add].filter(Boolean).join(f.memo ? '\n' : '').slice(0, 300), nextFocus, exceptions, n: n + (add ? 1 : 0)};
}
