import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {COVERS, coverOf} from '../mate-ui.js';
test('6.10.11 방 아이콘 32개: 키가 겹치지 않고 그림 파일이 모두 있다', () => {
  assert.equal(COVERS.length, 32); assert.equal(new Set(COVERS.map(c => c[0])).size, 32);
  for(const [k] of COVERS) assert.ok(fs.existsSync(new URL(`../art/cover-${k}.webp`, import.meta.url)), k);
});
test('6.10.11 안 고른 방은 이름으로 짐작한다', () => {
  for(const [name, k] of [['주말 테니스', 'tennis'], ['등산 모임', 'hike'], ['헬스 메이트', 'gym'], ['우리 가족', 'family'], ['호구로그', 'basic'], ['필라테스', 'yoga']]) assert.equal(coverOf({id: 'x', name}), k, name);
});
