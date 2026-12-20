// 마일로 그림: 화면에서 부르는 자세가 모두 파일로 있어야 한다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('마일로 자세 그림 9장', () => {
  const root = new URL('../', import.meta.url);
  for (const p of ['hi', 'food', 'lift', 'look', 'photo', 'sorry', 'tell', 'think', 'yay']) assert.ok(fs.existsSync(new URL(`art/milo-${p}.webp`, root)), p);
  for (const f of ['ai-chat.js', 'log-intro.js']) assert.doesNotMatch(fs.readFileSync(new URL(f, root), 'utf8'), /art\/dial-/);
});
