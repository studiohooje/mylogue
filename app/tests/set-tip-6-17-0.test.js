// 6.17.0 마일로 코칭: 기록만 보고 고르는 한마디. 규칙이 모두 쓰이는지, 위험한 권유가 없는지
import test from 'node:test';
import assert from 'node:assert/strict';
import {WHAT, NEXT, setTip, setTipHTML} from '../set-tip.js';

const D = '2026-12-30', st = (weight, reps, o = {}) => ({exerciseId: 'e', machineId: '', weight, reps, unit: 'kg', type: '본세트', ...o});
const db = (past = [], o = {}) => ({settings: {}, checkins: {}, workouts: past.map((sets, i) => ({id: `p${i}`, date: ['2026-12-23', '2026-12-16', '2026-12-09'][i], exercises: [{exerciseId: 'e', machineId: '', sets}]})), ...o});
const ses = (sets, o = {}) => ({date: D, exerciseId: 'e', machineId: '', sets, rest: {at: 0, target: 90}, ...o});
const P = [st(40, 15), st(45, 12), st(45, 10)];

test('목업 세 장면: 올리기 · 새 무게 · 줄었을 때 쉬기', () => {
  const a = setTip(db([P]), ses([st(45, 15)])); assert.match(a.what.id, /^rep|^f-|^top|^e1/); assert.deepEqual(a.next.act, {k: 'w', v: 50});
  const b = setTip(db([P]), ses([st(45, 15), st(50, 11)])); assert.equal(b.what.id, 'top-11');
  const c = setTip(db([[...P, st(45, 10), st(45, 10)]]), ses([st(45, 15), st(50, 12), st(50, 8)])); assert.equal(c.what.id, 's-m4'); assert.deepEqual(c.next.act, {k: 'rest'});
});
test('무게를 올리라고 하지 않는 때: 통증·무겁다·크게 줄어듦·낮춘 세트·11회 이하·웜업', () => {
  const no = (sets, d = db([P])) => { const n = setTip(d, ses(sets)).next; assert.ok(!(n.act?.k === 'w' && n.act.v > sets.at(-1).weight), n.id); assert.doesNotMatch(n.text, /한 칸 올려 볼까요|한 칸 올려 10회/); };
  no([st(45, 15)], db([P], {checkins: {[D]: {pain: true}}})); no([st(45, 15, {rpe: 9})]); no([st(45, 20), st(45, 14)]); no([st(50, 8), st(40, 15)]); no([st(45, 11)]); no([st(20, 15, {type: '웜업'})]);
});
test('어시스트는 반대로: 보조를 줄이는 게 올리기', () => {
  const o = {exercise: {name: '어시스트 풀업'}}, d = db([[st(50, 12, o), st(45, 10, o), st(45, 10, o)]]), t = setTip(d, ses([st(50, 12, o)]));
  assert.deepEqual(t.next.act, {k: 'w', v: 45}); assert.match(t.next.text, /보조를 한 칸 줄/);
});
test('다른 기구·방식·단위·한쪽씩 기록과는 비교하지 않는다', () => {
  const d = {settings: {}, workouts: [{id: 'a', date: '2026-12-23', exercises: [{exerciseId: 'e', machineId: 'other', sets: P}, {exerciseId: 'e', machineId: '', variant: 'v', sets: P}, {exerciseId: 'e', machineId: '', sets: [st(5, 10, {unit: 'level'}), st(20, 10, {side: 'single'})]}]}]};
  assert.equal(setTip(d, ses([st(20, 10)])).f.first, true);
});
test('무게를 적다가 느낌만 남겨도 세트 번호가 이어진다', () => {
  const t = setTip(db([P]), ses([st(45, 15), st(45, 12), st(null, null, {easy: true, rpe: 9})])); assert.equal(t.f.n, 3); assert.equal(t.what.id, 'b-heavy-3');
});
test('끄면 아무것도 없고, 이미 그 무게면 버튼이 없고, 다른 종목 차례면 무게를 권하지 않는다', () => {
  const s = ses([st(45, 15)]), d = db([P]);
  assert.equal(setTipHTML({...d, settings: {miloTip: false}}, s), ''); assert.match(setTipHTML(d, s, {cur: 45}), /data-tip-w="50"/);
  assert.doesNotMatch(setTipHTML(d, s, {cur: 50}), /data-tip-w/); assert.doesNotMatch(setTipHTML(d, s, {cur: 45, same: false}), /data-tip-w/);
  const c = ses([st(50, 12), st(50, 8)]), e = db([[...P, ...P]]); assert.match(setTipHTML(e, c), /data-tip-rest/); assert.doesNotMatch(setTipHTML(e, c, {mode: 'track'}), /data-tip-rest/);
});
test('무작위 운동 6만 세트: 안 쓰이는 규칙이 없고, 빈 값이 새지 않고, 문장이 짧다', () => {
  let z = 7; const rnd = () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = a => a[Math.floor(rnd() * a.length)];
  const what = new Set(), next = new Set(), pair = new Set();
  for(let i = 0; i < 12000; i++){
    const ex = pick(['스쿼트', '스쿼트', '어시스트 풀업']), blank = rnd() < .2, body = rnd() < .1, unit = pick(['kg', 'kg', 'level', 'lb']), b = pick([5, 20, 40, 60]), o = {unit, exercise: {name: ex}, ...(rnd() < .15 ? {side: 'single'} : {})};
    let w = b, r = pick([1, 3, 6, 9, 11, 12, 15, 20]); const mk = () => { if(rnd() < .45) w = Math.max(5, w + pick([-10, -5, 5, 5, 10])); if(rnd() < .7) r = Math.max(1, r + pick([-9, -6, -4, -3, -2, -1, -1, 1, 1, 2, 3, 5, 8])); return blank ? st(null, null, {...o, easy: true, rpe: pick([5, 7, 9])}) : st(body ? 0 : w, r, {...o, restSec: pick([20, 40, 90, 200]), ...(rnd() < .15 ? {rpe: pick([5, 9])} : {})}); };
    const run = n => { w = b + pick([0, 0, 5, 10]); r = pick([6, 9, 12, 15]); return Array.from({length: n}, mk); }, past = pick([0, 1, 1, 2]) ? [run(pick([1, 2, 3, 4, 5])), run(3)] : [], d = db(past, rnd() < .04 ? {checkins: {[D]: {pain: true}}} : {});
    if(past.length && rnd() < .3) d.workouts.forEach((x, k) => { x.date = pick(['2026-12-10', '2026-11-20', '2026-08-01']); });
    w = b; r = pick([1, 3, 6, 9, 11, 12, 15, 20]); const sets = [];
    if(rnd() < .15 && !blank) for(let k = pick([1, 2, 3]); k--;) sets.push(st(10, pick([10, 20]), {...o, type: '웜업'}));
    if(rnd() < .05) for(let k = pick([7, 8, 9]); k--;) sets.push(st(30, 10, {exerciseId: 'z'}));
    for(let k = sets.length ? -1 : 0; k < 6; k++){
      if(k >= 0){ const y = mk(); if(rnd() < .06) y.ss = true; sets.push(y); }
      const t = setTip(d, ses(sets), {same: rnd() > .08, left: rnd() < .3 ? pick([0, 1, 2, 3, 4]) : null, target: pick([90, 90, 180])}), all = `${t.what.text} ${t.next.text} ${t.next.act?.v ?? ''}`;
      what.add(t.what.id); next.add(t.next.id); pair.add(`${t.what.id}|${t.next.id}`);
      assert.doesNotMatch(all, /undefined|NaN|null|Infinity|--/, `${t.what.id}/${t.next.id}: ${all}`); assert.ok(t.what.text.length <= 27 && t.next.text.length <= 27, `${t.what.id}/${t.next.id}: ${all}`);
      if(t.next.act?.k === 'w') assert.ok(t.next.act.v >= 0);
    }
  }
  assert.deepEqual(WHAT.map(x => x[0]).filter(x => x !== 'any' && !what.has(x)), []); assert.deepEqual(NEXT.map(x => x[0]).filter(x => !next.has(x)), []);
  assert.equal(new Set(WHAT.map(x => x[0])).size, WHAT.length); assert.ok(pair.size > 800, `섞임 ${pair.size}`);
  if(process.env.SHOW) console.log(WHAT.length, NEXT.length, pair.size);
});
