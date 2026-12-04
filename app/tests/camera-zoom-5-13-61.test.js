import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ZOOM, MAX_EDGE} from '../mate-camera.js';
test('5.13.61 바로 찍기는 1배 렌즈 화면의 가운데 1.5배(하드웨어 줌 없이), 잘라도 저장 크기 720은 그대로', () => {
  assert.equal(ZOOM, 1.5);
  assert.match(readFileSync(new URL('../mate-camera.js', import.meta.url), 'utf8'), /digitalZoom = ZOOM;/);
  assert.ok(1920 / ZOOM >= MAX_EDGE); // 1920px 영상을 1.5배로 잘라도 1280px → 720으로 줄여 저장
});
