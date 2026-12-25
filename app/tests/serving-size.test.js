import test from 'node:test';
import assert from 'node:assert/strict';
import {servingChips, chipLabel} from '../serving-size.js';
const f = (name, brand, servingUnit) => ({name, brand, servingUnit});
test('카페: 아이스·핫·빅 사이즈', () => {
  assert.equal(servingChips(f('컴포즈커피 I-카페라떼', '컴포즈커피', 'ml'))[0].qty, 591);
  assert.equal(servingChips(f('컴포즈커피 I-빅포즈 카페라떼', '컴포즈커피', 'ml')).length, 1);
  assert.match(servingChips(f('컴포즈커피 I-빅포즈 카페라떼', '', 'ml'))[0].label, /빅포즈/, '브랜드가 빠져도 이름 앞에서 찾음');
  assert.equal(servingChips(f('빽다방 콜드브루(HOT)', '빽다방', 'ml'))[0].qty, 510);
  assert.equal(servingChips(f('메가MGC커피 카라멜마끼아또 ICE', '메가MGC커피', 'ml'))[0].qty, 591, '메가 아이스 라떼류는 591');
  assert.equal(servingChips(f('메가MGC커피 아이스 아메리카노', '메가MGC커피', 'ml'))[0].qty, 710);
  assert.deepEqual(servingChips(f('폴바셋 아이스 플랫화이트', '폴바셋', 'ml')), [{label: '1잔', qty: 230}]);
});
test('이름에 양이 있으면 1개', () => {
  assert.deepEqual(servingChips(f('스타벅스 딸기주스 190ML 과일 과채', '스타벅스', 'ml')), [{label: '1개', qty: 190}]);
});
test('치킨·분식', () => {
  assert.deepEqual(servingChips(f('교촌치킨 허니순살[S]', '교촌치킨', 'g'))[0], {label: '1마리(S)', qty: 231, est: true});
  assert.deepEqual(servingChips(f('교촌치킨 레드콤보', '교촌치킨', 'g'))[0], {label: '1마리', qty: 695, est: false});
  assert.equal(servingChips(f('또래오래 두마리치킨(뼈) 핫양념+핫양념', '또래오래', 'g'))[0].label, '2마리');
  assert.equal(servingChips(f('신전떡볶이 로제떡볶이 순한맛', '신전떡볶이', 'g'))[0].label, '1인분');
  assert.deepEqual(servingChips(f('우유', '', 'ml')), []);
  assert.deepEqual(servingChips(f('구운란', '', '개')), []);
  assert.equal(chipLabel({label: '1마리', qty: 900, est: true}, 'g'), '1마리 약 900g');
});

test('2026-12-25 치킨: 순살·윙봉 칩, 반마리 메뉴는 반 마리부터', () => {
  const f = (name, brand) => ({name, brand, servingUnit: 'g'});
  const c = servingChips(f('BBQ 황금올리브 치킨', 'BBQ'));
  assert.deepEqual(c.map(x => x.label), ['1마리', '반 마리', '순살 1마리', '윙봉 1마리', '1조각']);
  assert.equal(c.find(x => x.label === '순살 1마리').qty, 847);
  assert.equal(servingChips(f('BBQ 쏘이뿜', 'BBQ'))[0].label, '1마리', '간장 → 치킨');
  assert.deepEqual(servingChips(f('BBQ 스모크 치킨 반마리', 'BBQ'))[0], {label: '반 마리', qty: 435, est: false});
  assert.equal(servingChips(f('교촌치킨 허니순살', '교촌치킨'))[0].label, '1마리', '순살 메뉴는 그대로');
});
