import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {convDecl, lightCss, parseColor} from '../light-color.js';
import {makeLight} from '../tools/make-light.mjs';

test('밝은 테마 CSS가 최신이다(어두운 CSS를 고쳤으면 npm run light)', () => {
  assert.equal(fs.readFileSync(new URL('../light-theme.css', import.meta.url), 'utf8'), makeLight());
});
test('브랜드 색 바탕은 그대로, 어두운 바탕은 밝게, 밝은 글자는 어둡게', () => {
  assert.equal(convDecl('background', '#ffd84d'), null);           // 아일로그 노랑
  assert.equal(convDecl('background', 'linear-gradient(135deg,#ffb36b,#ff7a59)'), null);   // 코치 주황
  assert.match(convDecl('background', '#101625'), /hsl\(.* 9[0-9]\.\d%\)/);
  assert.match(convDecl('color', '#ffffff'), /hsl\(.* 10\.0%\)/);
  assert.equal(convDecl('color', '#17161d'), null);                 // 노란 버튼 위 진한 글자는 그대로
  assert.equal(convDecl('text-shadow', '0 0 8px #000'), 'none');
  assert.equal(convDecl('fill', 'url(#abc)'), null);
  assert.match(convDecl('color', 'var(--t-a)'), /color-mix/);
});
test('색 읽기·CSS 변환', () => {
  assert.deepEqual(parseColor('#fff'), [255, 255, 255, 1]);
  assert.deepEqual(parseColor('rgba(0, 0, 0, .5)'), [0, 0, 0, .5]);
  assert.equal(parseColor('#12345'), null);
  const out = lightCss('html.t-dial{--t-bg:#17171c}.a,.b:not(.c,.d){color:#fff}@media (max-width:380px){.x{background:#000}}@keyframes k{to{color:#fff}}[data-theme="light"] .z{color:#fff}');
  assert.match(out, /^html\[data-theme="light"\]\.t-dial\{--t-bg:/m);
  assert.match(out, /html\[data-theme="light"\] \.a,html\[data-theme="light"\] \.b:not\(\.c,\.d\)\{color:/);
  assert.match(out, /@media \(max-width:380px\)\{\nhtml\[data-theme="light"\] \.x\{/);
  assert.doesNotMatch(out, /keyframes|\.z/);
});
test('흰 알약은 그대로, 불투명 그림자 채움은 밝게', () => {
  assert.equal(convDecl('background', '#ffffff'), null);
  assert.match(convDecl('background', 'rgba(255,255,255,.06)'), /hsl/);
  assert.match(convDecl('box-shadow', '0 0 0 10px #1b2943'), /hsl/);
  assert.equal(convDecl('box-shadow', '0 8px 20px rgba(0,0,0,.4)'), null);
});
test('고른 칸(흰 알약+진한 글자)은 진한 알약+흰 글자로', () => {
  const out = lightCss('.seg .on{background:#fff;color:#111}.card{background:#fff}');
  assert.match(out, /\.seg \.on\{background:hsl\(222 22% 20%\);color:#fff;\}/);
  assert.doesNotMatch(out, /\.card/);
});
