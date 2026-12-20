// 코치 메인 날짜 줄: 마이로그와 같은 부품, 다른 날은 그날 수업만
import test from 'node:test';
import assert from 'node:assert/strict';
import {todayHTML, scheduleHTML} from '../coach2-ui.js';
import {demoPT} from '../coach2-demo.js';
import * as D from '../coach2-data.js';

const now = new Date(2026, 11, 20, 20, 0), today = D.ymd(now);
const data = demoPT(now);
test('오늘은 날짜 줄 + 할 일, 다른 날은 그날 수업만', () => {
  const t = todayHTML(data, {day: ''}, now);
  assert.match(t, /data-datebar/); assert.match(t, /12월 20일 \(일\)/); assert.doesNotMatch(t, /data-db-today/);
  const x = data.schedules.find(s => s.status !== 'canceled' && s.type !== 'block' && String(s.startAt).slice(0, 10) !== today);
  const h = todayHTML(data, {day: String(x.startAt).slice(0, 10)}, now);
  assert.match(h, new RegExp(`data-c2-slot="${x.id}"`)); assert.match(h, /data-db-today/); assert.doesNotMatch(h, /할 일/);
});
test('일정 머리줄은 마이로그 일정과 같은 부품', () => {
  for (const view of ['week', 'month']) assert.match(scheduleHTML(data, {view, day: '', month: ''}, now), /section-title mc-head.*sc-seg/s);
});
