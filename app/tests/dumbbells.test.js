import test from 'node:test';
import assert from 'node:assert/strict';
import {DUMBBELL_PRESETS, tickMove, ticksFrom, isHomeDumbbell, defaultDumbbell, HOME} from '../dumbbells.js';
import {rangeText} from '../dumbbell-ui.js';
import {cleanMachine} from '../domain.js';

test('덤벨 눈금: −/+는 켜 둔 눈금으로만, 끝에서는 멈춤', () => {
 const m = {ticks: DUMBBELL_PRESETS.find(p => p.id === 'powerblock-sport-exp').ticks, ticksOff: [75, 80]};
 assert.equal(tickMove(m, 0, 1), 5);
 assert.equal(tickMove(m, 70, 1), 85);
 assert.equal(tickMove(m, 27, -1), 25);
 assert.equal(tickMove(m, 90, 1), 90);
 assert.equal(tickMove(m, 5, -1), 5);
 assert.equal(tickMove({ticks: []}, 10, 1), null);
});
test('직접 등록 눈금은 최댓값까지, 범위 글자', () => {
 assert.deepEqual(ticksFrom(2.5, 24, 2.5).slice(-2), [22.5, 24]);
 assert.deepEqual(ticksFrom(10, 5, 1), []);
 assert.equal(rangeText([5, 7.5, 10, 15, 20], 'lb'), '5–20lb · 2.5·5lb');
 assert.equal(rangeText([2, 4, 6], 'kg'), '2–6kg · 2kg씩');
});
test('홈트에서 덤벨 종목일 때만, 저장해도 눈금 유지', () => {
 const x = {name: '덤벨 컬', equipment: '덤벨', kind: 'strength'};
 assert.equal(isHomeDumbbell({gymName: HOME}, x), true);
 assert.equal(isHomeDumbbell({gymName: '헬스플러스'}, x), false);
 assert.equal(isHomeDumbbell({gymName: HOME}, {name: '랫풀다운', equipment: '머신'}), false);
 const m = cleanMachine({id: 'db:a', name: '스포트 EXP', manufacturer: '파워블럭', unit: 'lb', resistance: '덤벨', location: HOME, ticks: [10, 5, 5, 15], ticksOff: [15]});
 assert.deepEqual([m.ticks, m.ticksOff], [[5, 10, 15], [15]]);
 assert.equal('ticks' in cleanMachine({name: '레그 프레스'}), false);
 const db = {machines: [m, {...m, id: 'db:b'}], workouts: [{date: '2026-12-20', gymName: HOME, exercises: [{machineId: 'db:b'}]}]};
 assert.equal(defaultDumbbell(db).id, 'db:b');
});
