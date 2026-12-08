import test from 'node:test';import assert from 'node:assert/strict';
import {emptyDB,cleanMeal,dietState} from '../domain.js';
import {periodReport} from '../reports.js';
import {muscleMapHTML,anatomySvg} from '../exercise-ui.js';
test('5.17.0 근육 그림: 종목 타깃(흰색 계열)과 기록 부하(주황)를 따로 칠한다',()=>{
 const target=muscleMapHTML(['chest'],['triceps'],{key:'test'});
 assert.match(target,/가슴 주 타깃/);assert.match(target,/삼두 보조 타깃/);
 const load=muscleMapHTML([],[],{mode:'load',loads:[{muscleId:'chest',score:7,sets:12}],key:'load'});
 assert.match(load,/가슴 오늘 많이 씀/);assert.doesNotMatch(load,/가슴 주 타깃/);assert.doesNotMatch(load,/추정/,'추정이라는 글자는 내지 않는다');
 assert.match(muscleMapHTML(['back'],[],{key:'old'}),/광배 주 타깃/,'옛 등(back)은 광배·상부 등으로');
 assert.match(anatomySvg(['chest'],[],{side:'front'}),/xmlns="http:\/\/www.w3.org\/2000\/svg"/);
});
test('completed days cannot turn missing nutrients or removed records into zero intake',()=>{
 const db=emptyDB();db.meals=[cleanMeal({date:'2026-11-01',name:'열량만 확인',calories:500})];db.dayStates={'2026-11-01':'complete','2026-11-02':'complete'};
 assert.equal(dietState(db,'2026-11-02'),'unrecorded');const r=periodReport(db,2,new Date('2026-11-02T12:00:00'));
 assert.equal(r.averageCalories,500);assert.equal(r.averageProtein,null);assert.equal(r.averageDays.calories,1);assert.equal(r.averageDays.protein,0);
 db.dayStates['2026-11-02']='fasting';const f=periodReport(db,2,new Date('2026-11-02T12:00:00'));assert.equal(f.averageCalories,250);assert.equal(f.averageProtein,0);assert.equal(f.averageDays.protein,1);
});
