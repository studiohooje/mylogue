import test from 'node:test';
import assert from 'node:assert/strict';
import {briefLines, briefListHTML} from '../briefing.js';

test('브리핑: 목업과 같은 문장', () => {
  const l = briefLines({weight: {now: 78.2, trend: 78.5}, kcal: 2173, goal: 2000, protein: 170, pgoal: 160, meals: 3, workout: {title: '가슴·어깨', sets: 12}, week: 4, tomorrow: '하체', suppLeft: ['마그네슘']});
  assert.deepEqual(l.map(x => `${x.label}|${x.main}|${x.sub}`), [
    '체중|78.2kg|7일 평균보다 0.3kg 가벼워요',
    '식단|2,173kcal · 목표보다 173kcal 많아요|단백질은 채웠어요',
    '운동|가슴·어깨 12세트|이번 주 4번째',
    '내일|하체 날이에요|영양제 마그네슘 남았어요']);
  assert.match(briefListHTML(l), /hb-w/);
});
test('브리핑: 기록이 적으면 있는 것만', () => {
  const l = briefLines({});
  assert.deepEqual(l.map(x => x.main), ['아직 식사 기록이 없어요']);
  const l2 = briefLines({weight: {now: 80, trend: 80.04}, meals: 1, kcal: 500, goal: 2000, pgoal: 120, protein: 30, week: 2});
  assert.deepEqual(l2.map(x => x.sub), ['7일 평균과 같아요', '단백질 90g 남았어요', '오늘은 쉬어 가도 괜찮아요']);
});
