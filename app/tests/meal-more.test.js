// 2026-12-21 식사 ⋯ 메뉴: 메뉴 항목과 '다른 날로 복사'
import test from 'node:test';
import assert from 'node:assert/strict';
import {$s} from '../app-state.js';
import {copyMealGroup, mealMenuHTML} from '../meal-more.js';

const T = '2026-11-21';
const db = () => ({meals:[
 {id:'a', date:T, name:'밥', servingQty:1, servingUnit:'공기', calories:300, loggedAt:`${T}T12:30:00`, mealGroupId:'g1'},
 {id:'b', date:T, name:'김치', servingQty:1, servingUnit:'접시', calories:20, loggedAt:`${T}T12:30:00`, mealGroupId:'g1'},
 {id:'c', date:T, name:'사과', servingQty:1, servingUnit:'개', calories:90, loggedAt:`${T}T15:00:00`, mealGroupId:'g2'},
], workouts:[], body:[], settings:{}, dayStates:{}});

test('다른 날로 복사: 그 끼니만 새 묶음으로, 같은 시각, 원본은 그대로', () => {
 const d0 = db(), out = copyMealGroup(d0, T, 'g1', '2099-01-02');
 const added = out.meals.filter(m => m.date === '2099-01-02');
 assert.equal(added.length, 2);
 assert.deepEqual(added.map(m => m.name), ['밥', '김치']);
 assert.equal(new Set(added.map(m => m.mealGroupId)).size, 1);
 assert.notEqual(added[0].mealGroupId, 'g1');
 assert.ok(added.every(m => m.planned === true)); // 앞날이면 예정
 assert.equal(new Date(added[0].loggedAt).getHours(), 12);
 assert.equal(out.meals.filter(m => m.date === T).length, 3);
 assert.throws(() => copyMealGroup(d0, T, 'g1', T));
 assert.throws(() => copyMealGroup(d0, T, 'g1', ''));
 const past = copyMealGroup(d0, T, 'g1', '2020-01-01').meals.filter(m => m.date === '2020-01-01');
 assert.ok(past.every(m => !m.planned));
});

test('⋯ 메뉴: 닫혀 있으면 단추만, 열면 항목들(예정일 때만 후보 추가, 메이트 방 없으면 회색+이유)', () => {
 const g = {key:'g1', planned:false};
 $s.mmenu = null;
 assert.doesNotMatch(mealMenuHTML(g, T, '점심'), /role="menu"/);
 $s.mmenu = `${T}|g1`; $s.mmCopy = false; $s.mate = null;
 const h = mealMenuHTML(g, T, '점심');
 for (const w of ['음식 수정', '마일로 코치가 수정', '음식 추가', '다른 날로 복사', '메이트에게 보내기', '이 식사 통째로 지우기']) assert.match(h, new RegExp(w));
 assert.match(h, /data-qm="g1" data-qm-date="2026-11-21"/);
 assert.doesNotMatch(h, /예정 식사 후보 추가/);
 assert.match(h, /disabled>메이트에게 보내기<small>메이트 방이 없어요/);
 assert.match(mealMenuHTML({key:'g1', planned:true}, T, '점심'), /data-plan-alt-add="g1"/);
 assert.match(mealMenuHTML({key:'g1', planned:true}, T, '점심'), /data-milo-fix/); /* 6.7.1 예정 식사도 마일로 코치가 수정 */
 $s.mmCopy = true;
 assert.match(mealMenuHTML(g, T, '점심'), /type="date" value="2026-11-22"/);
 $s.mmenu = null; $s.mmCopy = false;
});
