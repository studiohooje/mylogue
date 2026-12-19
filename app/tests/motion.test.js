// 5.22.0 아이폰식 전환 방향
import test from 'node:test';
import assert from 'node:assert/strict';
import {pageDir, motionBefore} from '../motion.js';
test('탭 순서대로 오른쪽 이동은 들어가기, 반대는 뒤로', () => {
  assert.equal(pageDir('home', 'mate'), 'fwd'); assert.equal(pageDir('settings', 'home'), 'back');
  assert.equal(pageDir('analysis', 'ai-inbox'), 'fwd'); assert.equal(pageDir('ai-inbox', 'home'), 'back');
});
test('문서가 없으면(서버·시험) 아무것도 안 함', () => assert.equal(motionBefore({pageChanged: true, from: 'home', to: 'mate'}), ''));
