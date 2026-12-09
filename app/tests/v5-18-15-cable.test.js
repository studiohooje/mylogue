import test from 'node:test';
import assert from 'node:assert/strict';
import {brandMachinesAt} from '../machines-catalog.js';
import {EXERCISE_CATALOG} from '../catalog.js';

test('5.18.15 케이블 종목이면 헬스장의 케이블 기구(크로스오버·스테이션)가 모두 나온다', () => {
  const gym = '우리 헬스장', shared = {gymMachines: [
    {gymName: gym, modelId: 'bm:cybex:ft360'}, {gymName: gym, modelId: 'bm:newtech-wellness:cable-motion:multi-pulley'},
    {gymName: gym, modelId: 'bm:newtech-wellness:on-him:multi-low-cable'}, {gymName: gym, modelId: 'gm:leg-press-45'}]};
  const id = n => EXERCISE_CATALOG.find(x => x.name === n).id;
  const cross = brandMachinesAt(shared, gym, id('케이블 크로스오버')).map(m => m.id);
  assert.ok(cross.includes('bm:newtech-wellness:cable-motion:multi-pulley'));
  assert.ok(cross.includes('bm:newtech-wellness:on-him:multi-low-cable'));
  assert.ok(!cross.includes('gm:leg-press-45'));
  const squat = brandMachinesAt(shared, gym, id('스쿼트')).map(m => m.id);
  assert.ok(!squat.includes('bm:newtech-wellness:cable-motion:multi-pulley'));
});
