import test from 'node:test';
import assert from 'node:assert/strict';
import {newerVersion} from '../net-status.js';
test('새 버전 확인: 서버 install.js 버전이 다르면 그 버전', () => {
  assert.equal(newerVersion("export const APP_VERSION = '5.14.0';", '5.13.59'), '5.14.0');
  assert.equal(newerVersion("export const APP_VERSION = '5.13.59';", '5.13.59'), '');
  assert.equal(newerVersion('<html>오류</html>', '5.13.59'), '');
});
