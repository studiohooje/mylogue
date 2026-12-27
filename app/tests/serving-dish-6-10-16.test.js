import test from 'node:test';
import assert from 'node:assert/strict';
import {servingChips, firstServing} from '../serving-size.js';
import {swapItem} from '../ai-chat.js';
import {nickQuery} from '../food-rank.js';
const f = (brand, menu, o = {}) => servingChips({brand, name: `${brand} ${menu}`, servingUnit: 'g', servingQty: 100, calories: 100, dbTag: 'x', ...o})[0];
const is = (x, label, qty) => assert.deepEqual([x?.label, x?.qty], [label, qty]);
test('양이 없던 외식 메뉴는 한 그릇·한 잔으로 시작', () => {
  is(f('본죽', '전복죽'), '1그릇', 500); is(f('홍콩반점0410', '짜장면'), '1그릇', 600); is(f('청년다방', '경양식돈가스'), '1인분', 250);
  is(f('쥬씨', '딸기우유라떼 XL'), '1잔 XL', 900); is(f('카페봄봄', '유자레이드'), '1잔', 450); is(f('카페띠아모', '딸기 젤라또'), '1컵', 115);
  is(f('교촌치킨', '꽈배기(3ea)', {calories: 375}), '3개', 240);
});
test('가게 이름이나 곁들임 말에 끌려가지 않음', () => {
  is(f('고봉민김밥', '우동'), '1그릇', 700); is(f('고봉민김밥', '새우김밥 1줄'), '1줄', 240); is(f('역전우동0410', '새우튀김우동'), '1그릇', 700);
  is(f('네네치킨', '미트소스 스파게티'), '1접시', 400); is(f('노랑통닭', '부산 어묵탕'), '1그릇', 600);
});
test('피자·치킨·마트 제품은 예전 그대로', () => {
  is(f('피자헛', '치즈 러버 L'), '1조각', 140); assert.match(f('BBQ', '황금올리브 치킨').label, /1마리/);
  assert.deepEqual(servingChips({brand: 'BARILLA', name: 'BARILLA 통밀 스파게티', servingUnit: 'g', calories: 350, dbTag: 'm'}), []);
});
test('다른 이름과 흔한 오타로 가게 찾기', () => {
  assert.equal(nickQuery('비비큐 황금올리브'), 'BBQ 황금올리브'); assert.equal(nickQuery('써브웨이'), '서브웨이'); assert.equal(nickQuery('파리바게트소금빵'), '파리바게뜨 소금빵');
  assert.equal(nickQuery('배라'), '배스킨라빈스'); assert.equal(nickQuery('배라면'), ''); assert.equal(nickQuery('닭가슴살'), '');
});
test('검색 목록 열량은 누르면 들어갈 양으로(외식만)', () => {
  const r = {brand: '본죽', name: '본죽 전복죽', servingUnit: 'g', servingQty: 100, calories: 81, dbTag: 'x'};
  assert.deepEqual(firstServing(r), {kcal: 405, label: '1그릇'});
  assert.equal(firstServing({...r, dbTag: 'm'}), null); assert.equal(firstServing({...r, calories: null}), null); assert.equal(firstServing({...r, servingUnit: '개'}), null);
});
test('간편·대화에서 다른 음식으로 바꾸면 100g이 아니라 한 그릇', () => {
  const jj = {id: 'db', brand: '홍콩반점0410', name: '홍콩반점0410 짜장면', servingUnit: 'g', servingQty: 100, calories: 130, carbs: 20.5, protein: 4.2, fat: 3.5, dbTag: 'x'};
  const to = (it, f = jj) => { const o = swapItem({name: 'a', ...it}, f); return [o.servingQty, o.calories]; };
  assert.deepEqual(to({servingQty: 1, servingUnit: '그릇'}), [600, 780]); assert.deepEqual(to({servingQty: 2, servingUnit: '그릇'}), [1200, 1560]);
  assert.deepEqual(to({servingQty: 3, servingUnit: '개'}), [600, 780]); assert.deepEqual(to({servingQty: 250, servingUnit: 'g'}), [250, 325]);
  assert.deepEqual(to({servingQty: 1, servingUnit: '개'}, {...jj, brand: '', name: '닭가슴살', dbTag: 'd'}), [100, 130]);
});
