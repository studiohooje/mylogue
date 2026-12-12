import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanMeal} from '../domain.js';
import {mealItemsFor, mealSendId, groupOf} from '../mate-meal.js';
import {renderAIInbox} from '../ai-inbox.js';

// 5.18.25 같이 먹은 식사 보내기
const mate = {roomId: 'roomMEALMEALMEAL', postId: 'p1', photoKey: 'rooms/r/u/a.webp', room: '불금 메이트', at: 1765454000000};
const meal = (extra = {}) => cleanMeal({date: '2026-12-11', slot: '저녁', mealGroupId: 'g1', loggedAt: '2026-12-11T12:12:00.000Z', name: '감자탕', servingQty: 0.25, servingUnit: '그릇', calories: 520, carbs: 22, protein: 38, fat: 30, source: 'ai-reviewed', note: '내 메모', mate, ...extra});

test('식사는 메이트 사진 출처와 보낸 사람을 기억한다(다시 정리해도 남음)', () => {
 const m = meal({mate: {...mate, sent: ['b', 'b', 'c']}});
 assert.equal(m.mate.roomId, mate.roomId);
 assert.deepEqual(m.mate.sent, ['b', 'c']);
 assert.deepEqual(cleanMeal(m).mate, m.mate);
 assert.equal(meal({mate: null}).mate, undefined);
});

test('보내는 음식에는 내 기록 id·출처·메모가 없고 양·영양·시각만 간다', () => {
 const [it] = mealItemsFor([meal()]);
 for (const k of ['id', 'mealGroupId', 'mate', 'note', 'source', 'createdAt']) assert.equal(k in it, false, k);
 assert.equal(it.servingQty, 0.25); assert.equal(it.calories, 520); assert.equal(it.date, '2026-12-11'); assert.equal(it.loggedAt, '2026-12-11T12:12:00.000Z');
});

test('같은 식사를 같은 사람에게 두 번 보내도 초안은 하나(같은 id)', () => {
 assert.equal(groupOf([meal()]), 'g1');
 assert.equal(mealSendId('a', 'g1', 'b'), mealSendId('a', 'g1', 'b'));
 assert.notEqual(mealSendId('a', 'g1', 'b'), mealSendId('a', 'g1', 'c'));
});

test('받는 사람 검토함: 메이트 이름표와 사진·방이 보인다', () => {
 const d = {id: 'm-x', type: 'meal', status: 'pending', sourceModel: 'mate', originalUtterance: '우진님이 보낸 식사', createdAt: {toMillis: () => Date.now(), toDate: () => new Date()}, parsedData: {items: mealItemsFor([meal()])}, evidence: {fromUid: 'a', fromName: '우진', roomId: mate.roomId, room: '불금 메이트', photoKey: mate.photoKey, at: mate.at}};
 const html = renderAIInbox([d], {meals: [], workouts: [], settings: {}});
 assert.match(html, /mate-tag">메이트 우진</);
 assert.match(html, /data-mate-key="rooms\/r\/u\/a\.webp"/);
 assert.match(html, /불금 메이트 · 12월 11일/);
 assert.doesNotMatch(html, /“우진님이 보낸 식사”/);
});

test('5.18.26 예전 식사: 시각 앞뒤 30분 안의 가장 가까운 음식 사진을 찾는다(체중계·글은 빼고)', async () => {
 const {nearPost} = await import('../mate-meal.js');
 const at = Date.parse('2026-12-11T20:46:00+09:00'), min = 60000;
 const posts = [{id: 'w', kind: 'photo', photoKind: 'scale', photoKey: 'k0', takenAt: at}, {id: 't', kind: 'text', takenAt: at}, {id: 'a', kind: 'photo', photoKind: 'food', photoKey: 'k1', takenAt: at - 20 * min}, {id: 'b', kind: 'photo', photoKind: 'food', photoKey: 'k2', takenAt: at + 5 * min}, {id: 'c', kind: 'photo', photoKind: 'food', photoKey: 'k3', takenAt: at + 40 * min}];
 assert.equal(nearPost(posts, at).p.id, 'b');
 assert.equal(nearPost(posts.filter(p => p.id === 'c'), at), null);
});
