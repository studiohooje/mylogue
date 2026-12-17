// 5.19.8 세트 입력 상자의 닫는 div가 하나 더 있어 '이 운동 마무리하기'가 창 밖으로 빠지고 창이 좁아졌음
import test from 'node:test';
import assert from 'node:assert/strict';
import {quickWorkoutHTML, emptyQuickWorkout} from '../quick-entry.js';

const db = {workouts: [], settings: {gyms: []}, meals: [], body: []};
const cat = [{id: 'hack-squat', name: '핵 스쿼트', part: '하체', equipment: '머신'}];
const set = {id: 'a', exerciseId: 'hack-squat', machineId: '', weight: 10, reps: 15, unit: 'kg', completedAt: '2026-12-16T09:54', exercise: {name: '핵 스쿼트'}};
const bal = h => (h.match(/<div\b/g) || []).length - (h.match(/<\/div>/g) || []).length;

for(const editIndex of [-1, 0]) test(`세트 입력 상자 div 짝 맞음(editIndex ${editIndex})`, () => {
 const s = {...emptyQuickWorkout('2026-12-16', [], db), exerciseId: 'hack-squat', editing: true, editIndex, sets: [set], completedAt: '2026-12-16T09:54'};
 const h = quickWorkoutHTML(db, s, cat);
 assert.match(h, /quick-overlay/);
 assert.equal(bal(h), 0);
});
