// 6.17.2 운동 이름: 많이 한 두 부위가 원칙, 세 번째는 그만큼 많이 했을 때만. 종목은 가리지 않는다
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickParts, titleOptions, nameSuggestion, partOfExercise} from '../workout-name.js';
import {moveOwnMachines} from '../domain.js';
import {daySummary, dayParts} from '../timeline-view.js';
import {workSummary} from '../mate-share.js';
const P = s => pickParts(s.split(' ').map(x => [x.replace(/\d+/, ''), +x.match(/\d+/)[0]])).join('·');
test('세 번째 부위는 충분히 했을 때만', () => {
  for(const [by, want] of [
    ['등27 이두7 어깨4', '등·이두'], ['가슴26 삼두10 어깨4', '가슴·삼두'], ['가슴33 삼두10 어깨7', '가슴·삼두'],
    ['등28 어깨17 이두9', '등·어깨·이두'], ['등22 이두10 어깨9', '등·이두·어깨'], ['가슴17 어깨12 삼두9', '가슴·어깨·삼두'],
    ['하체25 삼두4', '하체·삼두'], ['등23', '등'], ['등20 이두2', '등'],
    ['가슴5 등5 하체5', '가슴·등·하체'], ['가슴4 어깨3 삼두3', '가슴·어깨·삼두'], ['하체6 등4 어깨2', '하체·등'],
    ['등25 어깨4 이두4', '등·이두'], ['가슴1', '가슴'], ['등5 가슴5 어깨4 이두4', '등·가슴·어깨'], ['등12 이두6 어깨4', '등·이두'],
  ]) assert.equal(P(by), want, by);
  assert.deepEqual(pickParts([]), []);
});
const ex = (name, part, m, n) => ({name, part, primaryMuscleIds: [m], sets: Array.from({length: n}, () => ({weight: 20, unit: 'kg', reps: 12, completed: true}))});
const day = [ex('ㄱ', '어깨', 'shoulders', 4), ex('ㄴ', '등', 'back', 23), ex('ㄷ', '이두', 'biceps', 7)], w = {id: 'a', date: '2026-12-30', exercises: day};
test('이름·오늘 요약·메잇로그가 같은 답을 낸다', () => {
  assert.equal(titleOptions({workouts: []}, w).parts, '등·이두');
  assert.equal(nameSuggestion(day, []).title, '등·이두');
  assert.equal(nameSuggestion(day, ['웨이트', '웨이트:어깨', '웨이트:등', '웨이트:이두']).title, '등·이두');
  assert.equal(daySummary([w]), '웨이트(등·이두)');
  assert.equal(dayParts([w]).head, '웨이트 등·이두');
  assert.equal(workSummary({workouts: [w]}, '2026-12-30').days.at(-1).parts, '등·이두');
});
test('덤벨 풀오버: 부위만 옮겨진 기록도 주 근육까지 등으로, 예전 날짜는 그대로, 한 번만', () => {
  const e = part => ({exerciseId: 'exercise:덤벨 풀오버', name: '덤벨 풀오버', part, primaryMuscleIds: ['chest', 'back'], sets: []});
  const d = moveOwnMachines({workouts: [{date: '2026-12-30', exercises: [e('등')]}, {date: '2026-12-30', exercises: [e('가슴')]}, {date: '2026-12-29', exercises: [e('가슴')]}]});
  assert.deepEqual(d.workouts.map(x => partOfExercise(x.exercises[0])), ['등', '등', '가슴']);
  assert.equal(moveOwnMachines(d), d);
});
