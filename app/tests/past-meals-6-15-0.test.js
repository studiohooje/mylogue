import test from 'node:test';
import assert from 'node:assert/strict';
import {pastMeals, foodUsage, isTimeHabit} from '../meal-rank.js';
const day = n => { const d = new Date('2026-12-29T12:00:00'); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const meal = (n, names, h = '12') => names.map(name => ({date: day(n), slot: '점심', mealGroupId: `g${n}-${h}`, loggedAt: `${day(n)}T${h}:00:00`, name, servingUnit: '회', servingQty: 1, calories: 300}));
const T = '2026-12-29';
test('6.15.0 한 번 먹은 것보다 자주 먹던 것이 앞, 일주일 넘게 안 먹었어도 나온다', () => {
  const db = [...[10, 13, 16, 20].flatMap(n => meal(n, ['닭가슴살', '현미밥'])), ...[1, 2, 3, 4, 5, 6].flatMap(n => meal(n, [`행사 음식${n}`])), ...meal(7, ['외식A'], '18'), ...meal(6, ['외식B'], '18')];
  const r = pastMeals(db, T, '12:00');
  assert.deepEqual(r[0].items.map(x => x.name), ['닭가슴살', '현미밥']); assert.equal(r.length, 8);
});
test('6.15.0 하루만 먹은 끼니는 7일까지만, 뒤에', () => {
  const r = pastMeals([...meal(20, ['옛 외식']), ...meal(2, ['어제 외식'])], T);
  assert.deepEqual(r.map(g => g.items[0].name), ['어제 외식']);
});
test('6.15.0 비슷한 구성이 자리를 다 차지하지 않고 다른 단골 음식이 먼저 보인다', () => {
  const db = [...[1, 2, 3, 4, 5].flatMap(n => meal(n, ['닭가슴살', '현미밥', ...(n > 1 ? [`반찬${n}`] : [])])), ...[8, 15].flatMap(n => meal(n, ['김치찌개']))];
  assert.ok(pastMeals(db, T).findIndex(g => g.items[0].name === '김치찌개') <= 1);
});
test('6.15.0 개수를 줄여 불러도 순서가 같다(누를 때 같은 끼니를 찾는다)', () => {
  const db = [1, 2, 3, 4, 9, 12, 15, 30].flatMap(n => meal(n, [n % 2 ? '김밥' : '라면', `곁들임${n % 3}`]));
  assert.deepEqual(pastMeals(db, T, '12:00', {limit: 3}).map(g => g.key), pastMeals(db, T, '12:00', {limit: 20}).map(g => g.key).slice(0, 3));
});
test('6.15.0 하루에 두 번 적은 음식은 이 시간 습관이 아니다', () => {
  assert.equal(isTimeHabit([...foodUsage([...meal(1, ['케이크']), ...meal(1, ['케이크'])], T, '12:00').values()][0]), false);
});
