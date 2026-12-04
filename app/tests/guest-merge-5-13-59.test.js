import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDB} from '../domain.js';
import {mergeGuestInto, guestPending, guestDone} from '../guest-merge.js';

const meal = (id, name) => ({id, date: '2026-12-01', time: '12:00', name, calories: 300, amount: 1, unit: '인분'});
const mem = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };

test('가입 전 기록 합치기: 계정에 없는 것만 더하고 계정 기록·설정은 그대로', () => {
  const acc = {...emptyDB(), meals: [meal('a', '계정 밥')]};
  const guest = {...emptyDB(), meals: [meal('a', '게스트가 같은 id'), meal('g1', '게스트 라면')]};
  const {db, added} = mergeGuestInto(acc, guest);
  assert.equal(added, 1);
  assert.deepEqual(db.meals.map(m => m.name).sort(), ['게스트 라면', '계정 밥']);
});
test('가입 전 기록: 물어볼 건수와 한 번 답하면 다시 안 물음', () => {
  const st = mem(); st.setItem('mylogue.v1', JSON.stringify({...emptyDB(), meals: [meal('g1', '라면'), meal('g2', '김밥')]}));
  const acc = {...emptyDB(), meals: [meal('g1', '라면')]};
  assert.equal(guestPending('u1', acc, st), 1);
  guestDone('u1', st);
  assert.equal(guestPending('u1', acc, st), 0);
  assert.equal(guestPending('', acc, st), 0);
});
