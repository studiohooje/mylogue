import test from 'node:test';
import assert from 'node:assert/strict';
import {fixTarget, fixCode, markChanges, guessTarget, keepPlace, fixCards} from '../meal-fix.js';
import {extractCode, parsePaste} from '../ai-paste.js';

const D = '2026-12-23', at = '2026-12-23T03:07:00.000Z';
const m = (id, name, calories, extra = {}) => ({id, date: D, slot: '점심', mealGroupId: 'g1', loggedAt: at, name, servingQty: 1, servingUnit: '그릇', calories, carbs: 10, protein: 5, fat: 3, ...extra});
const db = {meals: [m('a', '치즈 돈까스 토마토 스튜밥', 800), m('b', '버섯 수프', 120), m('c', '피클', 15, {servingUnit: '접시'}), m('z', '아메리카노', 10, {slot: '아침', mealGroupId: 'g0', loggedAt: '2026-12-22T23:00:00.000Z'})]};
const card = (items, pdb = null) => parsePaste(`\`\`\`json\n${JSON.stringify({mylogue: 1, records: [{type: 'meal', date: D, time: '12:07', slot: '점심', items}]})}\n\`\`\``, {db: pdb})[0];

test('저장된 끼니를 고칠 대상으로 찾고, 지금 기록을 마이로그 코드로 대화에 넣는다', () => {
 const t = fixTarget(db, D, 'g1');
 assert.deepEqual(t.ids, ['a', 'b', 'c']);
 assert.equal(t.kcal, 935); assert.equal(t.slot, '점심'); assert.equal(t.groupId, 'g1');
 const code = extractCode(fixCode(db, t));
 assert.equal(code.records[0].items.length, 3);
 assert.equal(code.records[0].items[0].kcal, 800);
 assert.equal(fixTarget(db, D, 'nope'), null);
});

test('바뀐 음식만 옛 열량을 남긴다(800 → 460)', () => {
 const c = markChanges(card([{name: '치즈 돈까스 토마토 스튜밥', qty: 1, unit: '그릇', kcal: 460}, {name: '버섯 수프', qty: 1, unit: '그릇', kcal: 120}]), db, fixTarget(db, D, 'g1'));
 assert.equal(c.parsedData.items[0].was, 800);
 assert.equal(c.parsedData.items[1].was, undefined);
});

test('버튼 없이 말해도 같은 날·같은 끼니에 이름이 겹치면 그 식사로 짐작, 아니면 새 기록', () => {
 const t = guessTarget(db, card([{name: '치즈 돈까스 토마토 스튜밥', kcal: 460}, {name: '버섯 수프', kcal: 120}, {name: '피클', kcal: 15}]));
 assert.equal(t.key, 'g1'); assert.equal(t.guessed, true);
 assert.equal(guessTarget(db, card([{name: '김치찌개', kcal: 500}])), null);
});

test('바꾼 기록은 원래 끼니 자리·시각에 둔다', () => {
 const r = keepPlace({name: 'x', date: D, slot: '점심', loggedAt: '2026-12-23T03:30:00.000Z', mealGroupId: ''}, fixTarget(db, D, 'g1'));
 assert.equal(r.mealGroupId, 'g1'); assert.equal(r.loggedAt, at);
});

test('내 지난 값으로 맞춘 열량(800)도 AI가 고친 값(460)을 aiVals로 남겨 되돌릴 수 있다', () => {
 const it = card([{name: '치즈 돈까스 토마토 스튜밥', qty: 1, unit: '그릇', kcal: 460}], db).parsedData.items[0];
 assert.equal(it.calories, 800); assert.equal(it.aiVals.calories, 460);
});

test('원래 기록에만 있던 정보는 이어 받고, 열량이 바뀐 음식의 나트륨은 버린다', () => {
 const before = [m('a', '치즈 돈까스 토마토 스튜밥', 800, {sodium: 1500, note: '회사 앞', mate: {roomId: 'r1'}}), m('b', '버섯 수프', 120, {sodium: 600})];
 const t = fixTarget({meals: before}, D, 'g1');
 const a = keepPlace({name: '치즈 돈까스 토마토 스튜밥', servingQty: 1, calories: 460, carbs: 10, protein: 5, fat: 3}, t, before);
 assert.equal(a.note, '회사 앞'); assert.equal(a.mate.roomId, 'r1'); assert.equal(a.sodium, undefined);
 const b = keepPlace({name: '버섯 수프', servingQty: 1, calories: 120, carbs: 10, protein: 5, fat: 3}, t, before);
 assert.equal(b.sodium, 600);
});

test('같은 끼니에 비슷한 식사가 둘이면 짐작하지 않는다', () => {
 const two = {meals: [m('d1', '치즈 돈까스 토마토 스튜밥', 800), m('d2', '치즈 돈까스 토마토 스튜밥', 800, {mealGroupId: 'g2'})]};
 assert.equal(guessTarget({meals: two.meals.slice(0, 1)}, card([{name: '치즈 돈까스 토마토 스튜밥', kcal: 460}])).key, 'g1');
 assert.equal(guessTarget(two, card([{name: '치즈 돈까스 토마토 스튜밥', kcal: 460}])), null);
});

test('AI 답 카드: 고치는 끼니 카드만 대상, 고친 값(460) 유지, 다른 끼니·추천 카드는 그대로', () => {
 const t = fixTarget(db, D, 'g1');
 const lunch = card([{name: '치즈 돈까스 토마토 스튜밥', qty: 1, unit: '그릇', kcal: 460}, {name: '버섯 수프', qty: 1, unit: '그릇', kcal: 120}], db);
 const dinner = parsePaste(`\`\`\`json\n${JSON.stringify({mylogue: 1, records: [{type: 'meal', date: D, time: '19:00', slot: '저녁', items: [{name: '치즈 돈까스 토마토 스튜밥', qty: 1, unit: '그릇', kcal: 460}]}]})}\n\`\`\``, {db})[0];
 const sug = {...card([{name: '샐러드', kcal: 300}]), suggest: true};
 fixCards([lunch, dinner, sug], db, t);
 assert.equal(lunch.fixOf, t); assert.equal(lunch.parsedData.items[0].calories, 460); assert.equal(lunch.parsedData.items[0].was, 800);
 assert.equal(dinner.fixOf, undefined); assert.equal(dinner.parsedData.items[0].calories, 800); assert.equal(dinner.parsedData.items[0].aiVals, undefined);
 assert.equal(sug.fixOf, undefined);
});

test('6.7.1 예정 식사도 고칠 수 있고, 고친 뒤에도 예정 그대로', () => {
 const pdb = {meals: [m('p1', '콩 현미밥', 165, {planned: true, mealGroupId: 'gp'}), m('p2', '닭다리살', 350, {planned: true, mealGroupId: 'gp'})]};
 const t = fixTarget(pdb, D, 'gp');
 assert.equal(t.planned, true); assert.deepEqual(t.ids, ['p1', 'p2']);
 assert.match(fixCode(pdb, t), /먹을 예정/);
 assert.equal(keepPlace({name: '현미밥 반 공기', calories: 90}, t, pdb.meals.filter(x => t.ids.includes(x.id))).planned, true);
 assert.equal(fixTarget(db, D, 'g1').planned, undefined); /* 먹은 식사는 예정이 붙지 않음 */
 assert.equal(keepPlace({name: '버섯 수프', calories: 90}, fixTarget(db, D, 'g1'), db.meals).planned, undefined);
});
