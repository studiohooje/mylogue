// 5.13.40 대표님: 타임라인 안 일정 줄(얇게) — 한 것은 빠지고, 누르면 일정 화면
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderHomeTimeline, schedRows} from '../timeline-view.js';

const D = '2026-12-02';
const ev = (kind, title, time = '', extra = {}) => ({id: kind + time, kind, date: D, title, time, repeat: 'none', color: '#8fc9f2', note: '', ...extra});
const meal = (time, planned = false) => ({id: 'm' + time, date: D, name: '제육볶음', servingQty: 1, servingUnit: '인분', calories: 600, loggedAt: `${D}T${time}:00`, mealGroupId: 'g' + time, planned});

test('식사 약속은 그 무렵 식사를 기록하면 빠지고, 예정 식사만 있으면 남는다', () => {
  const events = [ev('meal', '팀 점심', '12:30'), ev('meal', '회식', '19:00')];
  const g = at => [{key: 'g', at: `${D}T${at}:00`, planned: false, items: []}];
  assert.deepEqual(schedRows({}, D, events, g('12:40'), []).map(e => e.title), ['회식']);
  assert.equal(schedRows({}, D, events, [{key: 'g', at: `${D}T12:40:00`, planned: true, items: []}], []).length, 2);
});

test('운동 계획은 운동을 기록하면, 인바디는 그날 몸 기록이 있으면 빠진다. 약·D-day는 남는다', () => {
  const events = [ev('workout', 'PT 수업', '18:00'), ev('measure', '인바디 측정'), ev('med', '위고비 주사', '08:00')];
  assert.deepEqual(schedRows({body: [{date: D, weight: 70}]}, D, events, [], [{date: D, exercises: []}]).map(e => e.title), ['위고비 주사']);
});

test('타임라인: 일정 줄은 시간 순서로 끼고, 시간 없는 건 맨 위, 누르면 일정 화면', () => {
  const db = {meals: [meal('12:00')], workouts: [], body: [], settings: {timelineFilter: {schedAll: true}}}; // 5.13.45 일정은 기본 꺼짐 → 필터에서 켠 상태
  const html = renderHomeTimeline(db, D, {events: [ev('meal', '회식', '19:00', {note: '강남'}), ev('measure', '인바디 측정')]});
  assert.match(html, /data-page="calendar">일정 ›/);
  const a = html.indexOf('인바디 측정'), b = html.indexOf('제육볶음'), c = html.indexOf('회식');
  assert.ok(a > 0 && a < b && b < c);
  assert.match(html, /tl3-ev" data-page="calendar"/);
  assert.match(html, /<b>회식<\/b><small>강남<\/small><time>19:00<\/time>/);
});

test('D-day는 날짜가 남아 있으면 매일 맨 위 가장 가까운 1개, 인바디·휴관은 전날 맨 아래, 휴관 당일은 맨 위, 눈바디는 미리 안 보임', () => {
  const far = {...ev('dday', '바디프로필'), date: '2026-12-30'}, near = {...ev('dday', '대회'), date: '2026-12-10'}, past = {...ev('dday', '지난 촬영'), date: '2026-11-01'};
  const next = [{...ev('measure', '인바디 측정'), date: '2026-12-03'}, {...ev('measure', '눈바디'), date: '2026-12-03'}, {...ev('closed', '센터 휴관'), date: '2026-12-03'}, {...ev('meal', '회식', '19:00'), date: '2026-12-03'}];
  const rows = schedRows({}, D, [ev('closed', '센터 휴관(오늘)'), ev('etc', '택배 받기', '15:00')], [], [], {next, ddays: [far, near, past]});
  assert.deepEqual(rows.map(e => `${e.title}|${e.pos}|${e.right}`), ['대회|top|D-8', '센터 휴관(오늘)|top|종일', '택배 받기|time|15:00', '인바디 측정|bottom|내일', '센터 휴관|bottom|내일']);
});

test('생리 주기: 숨기기 버튼, 설정에서 숨기면 안 보임', () => {
  const p = {...ev('period', '생리'), day: 2};
  assert.match(renderHomeTimeline({meals: [], workouts: [], settings: {timelineFilter: {sched: {period: true}}}}, D, {events: [p]}), /data-period-hide/);
  assert.doesNotMatch(renderHomeTimeline({meals: [], workouts: [], settings: {}}, D, {events: [p]}), /data-period-hide/, '5.13.45 기본은 일정 꺼짐');
  assert.equal(schedRows({settings: {schedule: {hidePeriod: true}}}, D, [p]).length, 0);
});
