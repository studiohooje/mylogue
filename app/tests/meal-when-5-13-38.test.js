// 5.13.38 대표님: 내일 날짜를 보다가 식사를 열면 '전에 먹은 것'(오늘·어제·그제)으로 열려 내일이 사라짐
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyQuickMeal} from '../quick-entry.js';
import {mealWhenBarHTML, applyWhen, addDays, todayStr} from '../meal-when.js';
test('앞날이면 먹을 것 미리·12시로 열리고, 날짜 칸에 그 날이 늘 있다', () => {
  const t = todayStr(), tm = addDays(t, 1), far = addDays(t, 4);
  const s = emptyQuickMeal(tm, '17:30');
  assert.equal(s.when, 'plan'); assert.equal(s.time, '12:00');
  assert.match(mealWhenBarHTML(s), /data-q-when-date="[^"]+">내일/);
  const f = emptyQuickMeal(far, '09:00');
  assert.ok(mealWhenBarHTML(f).includes(`data-q-when-date="${far}"`), '나흘 뒤도 칸이 있음');
  assert.equal(emptyQuickMeal(addDays(t, -1), '09:00').when, 'past');
  const p = applyWhen({date: tm, time: '15:00'}, 'plan'); assert.equal(p.date, tm, '미리로 바꿔도 보던 앞날 그대로');
});
test('D: 미리(예정)인데 오늘 지난 시각이면 다음 10분 칸으로, 전에 먹은 것인데 아직 안 온 시각이면 지금 칸으로', async () => {
  const {fitTimeToDate} = await import('../meal-when.js');
  const now = new Date('2026-12-01T17:23:00'), t = '2026-12-01';
  assert.equal(fitTimeToDate({when: 'plan', date: t, time: '12:00'}, now).time, '17:30');
  assert.equal(fitTimeToDate({when: 'plan', date: t, time: '19:00'}, now).time, '19:00');
  assert.equal(fitTimeToDate({when: 'past', date: t, time: '20:00'}, now).time, '17:20');
  assert.equal(fitTimeToDate({when: 'plan', date: '2026-12-02', time: '12:00'}, now).time, '12:00');
});
