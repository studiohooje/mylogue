// 6.0.4 새 로고(m + 말줄임표): 옛 아치 로고가 앱 어디에도 남지 않게 지킨다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {markHTML} from '../log-nav.js';
const M = 'M18 60V37A16 16 0 0 1 50 37V60V37A16 16 0 0 1 82 37V60';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('로고를 그리는 곳은 모두 같은 m', () => { for (const f of ['icon.svg', 'index.html', 'landing.js', 'story.html', 'log-nav.js']) assert.ok(read(f).includes(M), f); });
test('옛 아치 로고 없음', () => { for (const f of fs.readdirSync(new URL('..', import.meta.url)).filter(f => /\.(js|html|svg|mjs|css)$/.test(f)).concat('tools/make-icons.mjs')) assert.doesNotMatch(read(f), /A ?156 156|A ?120 120 0 0 1 280|A ?76 76 0 0 1 166/, f); });
test('로그마다 같은 로고, 다른 색', () => { for (const k of ['coach', 'mate', 'dial']) { const h = markHTML(k); assert.ok(h.includes(M), k); assert.equal((h.match(/r="6\.8"/g) || []).length, 3, k); } });
test('홈 마크: 남긴 종류만큼 차고, 순서는 상관없고, 켜 둔 종류 수로 나눈다', async () => {
  const {markSVG} = await import('../halo-mark.js'), {HALO_COLORS: colors} = await import('../halo.js');
  const at = (kinds, on, o = {}) => markSVG({id: 't', kinds, has: k => on.includes(k), colors, ...o}), top = h => Number(h.match(/d="M0\.00 ([\d.]+)L/)?.[1] ?? 99);
  const K = ['body', 'meal', 'workout'];
  assert.doesNotMatch(at(K, []), /mask="/);
  const lv = [[], ['workout'], ['workout', 'meal'], K].map(on => top(at(K, on)));
  assert.ok(lv[0] > lv[1] && lv[1] > lv[2] && lv[2] > lv[3], String(lv)); assert.ok(lv[3] < 15 - 2.2, '가득이면 m 꼭대기 위');
  assert.equal(top(at(K, ['body'])), lv[1]); assert.equal(top(at(['meal'], ['meal'])), lv[3]);
  assert.equal((at(['meal', 'workout'], []).match(/<circle/g) || []).length, 2);
  assert.match(at(K, K, {from: 2 / 3}), /hm-rise/); assert.doesNotMatch(at(K, K, {from: 1}), /hm-rise/);
});
