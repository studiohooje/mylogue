// 5.13.41 대표님: 체중계 사진 → 숫자 하나 → '이 숫자 맞나요?'(체중 기록 창) / 메이트에서 음식으로 찍은 체중계 알아보기
import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeReply} from '../ai-client.js';
import {scaleQuota, useScale, SCALE_PER_DAY} from '../input-sources.js';
import {scaleAskHTML} from '../mate-ui.js';

test('예시 답: 체중계 읽기는 72.4kg, 알아보기(detect)는 예시에서 늘 아님', () => {
  assert.equal(fakeReply('scale', {images: [{}]}).scale.kg, 72.4);
  assert.equal(fakeReply('scale', {images: [{}], detect: true}).scale.isScale, false);
});

test('하루 횟수: 무료 2번·플러스 10번, 서버가 알려 준 남은 수에 맞춤', () => {
  globalThis.localStorage = {m: {}, getItem(k){ return this.m[k] ?? null; }, setItem(k, v){ this.m[k] = String(v); }, removeItem(k){ delete this.m[k]; }};
  assert.deepEqual(SCALE_PER_DAY, {free: 2, plus: 10});
  assert.equal(scaleQuota(false).left, 2);
  useScale(1); assert.equal(scaleQuota(false).left, 1);
  useScale(); assert.equal(scaleQuota(false).left, 0);
});

test('메이트: 음식으로 찍은 체중계면 "체중계로 · 72.4kg 기록 / 음식 그대로"', () => {
  assert.equal(scaleAskHTML({mode: 'food'}), '');
  const html = scaleAskHTML({mode: 'food', url: 'blob:x', detect: {kg: 72.4}});
  assert.match(html, /체중계 사진 같아요/); assert.match(html, /data-mate-scaleyes>체중계로 · 72\.4kg 기록/); assert.match(html, /data-mate-scaleno>음식 그대로/);
  assert.equal(scaleAskHTML({mode: 'scale', detect: {kg: 72.4}}), '');
});

test('5.13.63 숫자를 못 읽었어도 체중계면 묻고, 숫자는 직접', () => {
  const html = scaleAskHTML({mode: 'food', url: 'blob:x', detect: {kg: null}});
  assert.match(html, /숫자를 못 읽었어요/); assert.match(html, /data-mate-scaleyes>체중계로 · 숫자는 직접/); assert.doesNotMatch(html, /NaN/);
});
test('5.13.63 알아보는 동안 올리기는 최대 3초 잡아 둠', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../mate-ui.js', import.meta.url), 'utf8');
  assert.match(src, /setTimeout\(release, 3000\)/);
  assert.match(src, /c\.detecting \? '체중계인지 보는 중…'/);
  assert.match(src, /if\(s\.cap\?\.detecting\) return true;/);
});
