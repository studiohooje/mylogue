// 5.22.0 아이폰식 전환 방향
import test from 'node:test';
import assert from 'node:assert/strict';
import {pageDir, motionBefore} from '../motion.js';
test('탭 순서대로 오른쪽 이동은 들어가기, 반대는 뒤로', () => {
  assert.equal(pageDir('home', 'mate'), 'fwd'); assert.equal(pageDir('settings', 'home'), 'back');
  assert.equal(pageDir('analysis', 'ai-inbox'), 'fwd'); assert.equal(pageDir('ai-inbox', 'home'), 'back');
});
test('문서가 없으면(서버·시험) 아무것도 안 함', () => assert.equal(motionBefore({pageChanged: true, from: 'home', to: 'mate'}), ''));
import {closeCommit, sinkScale, scrolledAbove} from '../gesture.js';
test('창 끌어 닫기: 30%(최대 220px) 또는 빠르게, 위로 놓으면 취소', () => {
  assert.equal(closeCommit(100, 600, 0.1), false); assert.equal(closeCommit(200, 600, 0.1), true); assert.equal(closeCommit(40, 600, 0.8), true);
  assert.equal(closeCommit(10, 600, 2), false); assert.equal(closeCommit(300, 600, -0.5), false); assert.equal(closeCommit(230, 1000, 0), true);
});
test('뒤 화면은 좌우 13px씩 작아짐(0.9~0.97)', () => { assert.equal(sinkScale(412).toFixed(3), '0.937'); assert.equal(sinkScale(860).toFixed(2), '0.97'); assert.equal(sinkScale(200), 0.9); });
test('손가락 아래 스크롤 상자가 내려가 있으면 끌지 않음', () => {
  const sheet = {scrollTop: 0, parentElement: null}, box = {scrollTop: 40, parentElement: sheet}, el = {scrollTop: 0, parentElement: box};
  assert.equal(scrolledAbove(el, sheet), true); box.scrollTop = 0; assert.equal(scrolledAbove(el, sheet), false);
});
test('6.19.1 떠나는 화면 복사본: 흐려지지 않고, 여백·바탕이 그대로이고, 밝은 화면 색 뒤집기에서 빠진다', async () => {
  const {readFileSync} = await import('node:fs'), rd = f => readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.match(rd('../motion.js'), /g\.style\.padding = getComputedStyle\(el\)\.padding; g\.style\.opacity = ''/);
  assert.match(rd('../swipe-motion.js'), /handoff \? 1 :/);
  const li = rd('../light-inline.js');
  assert.match(li, /root\.matches\('\.mlg-ghost'\)\) return/);
  assert.match(li, /e\.closest\('\.mlg-ghost'\)\) continue/);
});
test('6.19.2 넘어가는 중에 다시 그려져도 새 화면이 지난 만큼 이어서 움직인다', async () => {
  const mk = () => { const c = new Set(), v = {}; return {c, style: {setProperty: (k, x) => { v[k] = x; }}, classList: {add: (...a) => a.forEach(x => c.add(x)), remove: (...a) => a.forEach(x => c.delete(x))}, getBoundingClientRect: () => ({left: 16, top: 0, width: 380, height: 800}), addEventListener(){}}; };
  const ghost = {isConnected: true, getAnimations: () => [{currentTime: 120}]}; let main = mk(); const old = {d: globalThis.document, g: globalThis.getComputedStyle};
  globalThis.document = {body: mk(), querySelector: q => q === 'main' ? main : q.startsWith('.mlg-ghost') ? ghost : null}; globalThis.getComputedStyle = () => ({});
  try{
    const {motionAfter} = await import('../motion.js');
    motionAfter('fwd', 0); assert.ok(main.c.has('mlg-in-fwd')); assert.equal(main.style.animationDelay, undefined);
    main = mk(); motionAfter('', 0); assert.ok(main.c.has('mlg-in-fwd')); assert.equal(main.style.animationDelay, '-120ms');
    ghost.isConnected = false; main = mk(); motionAfter('', 0); assert.equal(main.c.size, 0); // 다 넘어간 뒤에는 다시 움직이지 않음
  }finally{ globalThis.document = old.d; globalThis.getComputedStyle = old.g; }
});
