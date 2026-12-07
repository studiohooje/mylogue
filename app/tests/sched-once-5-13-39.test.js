// 5.13.39 대표님: 일정에서 루틴에 없는 부위를 그날만(일회성) 넣기 + 한쪽씩 판단
import test from 'node:test';
import assert from 'node:assert/strict';
import {forecast} from '../workout-rotation.js';
import {daySheetHTML} from '../schedule-plan.js';
import {canSingle} from '../rest-screen.js';

const rot = days => ({settings: {schedule: {rot: {on: true, mode: 'order', slots: [{id: 'a', parts: ['가슴', '삼두']}, {id: 'b', parts: ['등', '이두']}], fixed: {}, off: [], restMust: false, start: '2026-12-01', startIdx: 0, days}}}, workouts: []});

test('그날만 넣은 부위는 그날 묶음이 되고 차례는 하루씩 밀린다', () => {
  const plain = forecast(rot({}), '2026-12-03', 3), once = forecast(rot({'2026-12-03': 'x:이두·삼두'}), '2026-12-03', 3);
  assert.deepEqual(once['2026-12-03'].slot.parts, ['이두', '삼두']);
  assert.equal(once['2026-12-03'].slot.once, true);
  assert.equal(once['2026-12-04'].slot.id, plain['2026-12-03'].slot.id);
});

test('날짜 칸: ＋를 누르면 부위 칩, 고른 부위는 그날만 넣기 값으로', () => {
  const db = rot({});
  assert.match(daySheetHTML(db, '2026-12-05', '2026-12-03'), /data-once-open="2026-12-05"/);
  const html = daySheetHTML(db, '2026-12-05', '2026-12-03', {onceDate: '2026-12-05', onceParts: ['삼두', '이두']});
  assert.match(html, /data-dayplan="2026-12-05\|x:이두·삼두"/);
  assert.match(daySheetHTML(rot({'2026-12-05': 'x:전신'}), '2026-12-05', '2026-12-03'), /data-dayplan="2026-12-05\|x:전신"[^>]*>(<i class="fx-pin">고정<\/i>)?전신/);
});

test('힙 어덕션은 머신을 골라도 한쪽씩 없음, 라잉 레그 컬은 있음', () => {
  assert.equal(canSingle({name: '힙 어덕션', equipment: '머신', kind: 'strength'}, {id: 'm1', load: 'stack', name: 'Hip Adduction'}), false);
  assert.equal(canSingle({name: '라잉 레그 컬', equipment: '머신', kind: 'strength'}, null), true);
});
