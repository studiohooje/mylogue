import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceRows, setCompareHTML} from '../quick-entry.js';
import {exerciseTags} from '../tags.js';

const G = '헬스장', S = (w, side) => [{weight: w, reps: 10, unit: 'kg', completed: true, ...(side ? {side} : {})}];
const db = {workouts: [
 {id: 'a', date: '2026-12-12', gymName: G, exercises: [{exerciseId: 'exercise:케이블 플라이', machineId: 'nt', sets: S(20)}]},
 {id: 'b', date: '2026-12-16', gymName: G, exercises: [{exerciseId: 'exercise:케이블 플라이', machineId: 'cy', sets: S(10, 'single')}]},
 {id: 'c', date: '2026-12-20', gymName: G, exercises: [{exerciseId: 'exercise:케이블 플라이', machineId: 'nt', sets: S(22.5)}]},
]};
const fly = {id: 'exercise:케이블 플라이', name: '케이블 플라이'}, row = {id: 'exercise:스쿼트', name: '스쿼트'};

test('6.9.4 같은 운동이라도 기구·한쪽씩이 다르면 따로 줄 — 검색해도, 최근 것부터', () => {
 for(const query of ['', '케이블']){
  const r = choiceRows(db, {gymName: G}, [fly, row], query);
  assert.deepEqual(r.map(x => [x.x.name, x.mid, x.side ?? null, !!x.split]), [['케이블 플라이', 'nt', 'both', true], ['케이블 플라이', 'cy', 'single', true], ['스쿼트', null, null, false]]);
 }
 assert.equal(choiceRows(db, {gymName: ''}, [fly], '').length, 1);
});

test('6.9.4 나뉜 줄 태그는 제조사·방식만, 지난번 표는 기구가 섞이면 날짜 밑 기구 태그', () => {
 assert.deepEqual(exerciseTags({part: '가슴', equipment: '케이블'}, {side: 'single', split: true, often: true}).filter(Boolean).map(t => t.l || t), ['케이블', '한쪽씩']);
 const tag = mid => `<em class="tg">${mid}</em>`;
 const mixed = setCompareHTML([{date: '2026-12-16', mid: 'cy', sets: S(10)}, {date: '2026-12-12', mid: 'nt', sets: S(20)}], [], {machineId: 'nt', machTag: tag, date: '2026-12-25'});
 assert.match(mixed, /sc2-g mk/); assert.match(mixed, /12\/16<em class="tg">cy/);
 const one = setCompareHTML([{date: '2026-12-12', mid: 'nt', sets: S(20)}], [], {machineId: 'nt', machTag: tag, date: '2026-12-25'});
 assert.doesNotMatch(one, /class="tg"/);
});
