import test from 'node:test';
import assert from 'node:assert/strict';
import {monthCalendarHTML, calFilterHTML} from '../schedule-plan.js';

test('5.18.14 일정 필터: 인바디 잰 날 표시, 끈 항목은 달력에서 빠짐, 영양제·생리(남성)는 필터에 없음', () => {
  const db = {body: [{date: '2026-12-03', weight: 70, measure: 'inbody'}], workouts: [{date: '2026-12-03', title: '등 데이', exercises: [{}]}], settings: {}};
  const on = monthCalendarHTML(db, '2026-12-09', '2026-12-09', '2026-12-09');
  assert.match(on, /인바디/); assert.match(on, /등 데이/);
  const off = monthCalendarHTML({...db, settings: {schedule: {calOff: ['inbody', 'done']}}}, '2026-12-09', '2026-12-09', '2026-12-09');
  assert.doesNotMatch(off, />인바디</); assert.doesNotMatch(off, /등 데이/);
  const f = calFilterHTML(db);
  assert.match(f, /인바디/); assert.doesNotMatch(f, /영양제|생리/);
});
