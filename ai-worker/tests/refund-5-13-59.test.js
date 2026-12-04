// 5.13.59 F-09: AI가 실패하면 오늘 횟수를 돌려주고, 끊긴 답(max_tokens)은 쓰지 않는다 — 코드 계약 확인
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src = readFileSync(new URL('../src/routes.js', import.meta.url), 'utf8');
test('AI 실패 때 횟수·월 상한·전체 예산 환불, 끊긴 답 거절', () => {
  assert.match(src, /try \{ out = await callAI\(messages, opts\); \}\s*catch \(e\) \{/);
  assert.match(src, /refundGlobal\(env\.DB, day, month, won/);
  assert.match(src, /stopReason === 'max_tokens' && opts\.feature !== 'parse'/);
});
