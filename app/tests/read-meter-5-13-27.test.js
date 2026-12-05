// 5.13.27 서버 읽기 계수기
import test from 'node:test';
import assert from 'node:assert/strict';

test('읽기 계수: 문서 수만큼(빈 결과는 1), 날짜가 바뀌면 새로, 10분에 한 번 올림', async () => {
  const mem = new Map();
  globalThis.localStorage = {getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k)};
  const M = await import('../read-meter.js');
  const d1 = new Date(2026, 10, 30, 10);
  M.meterSnap({size: 357}, 'syncFull'); M.meterSnap({size: 0}, 'sync'); M.meterDoc({}, 'account');
  const m = M.readMeter();
  assert.equal(m.c.syncFull, 357); assert.equal(m.c.sync, 1); assert.equal(M.meterTotal(m.c), 359);
  assert.ok(M.meterDue(false, Date.now()), '처음은 바로 올림');
  M.meterSent(M.meterDue(true)); assert.equal(M.meterDue(false), null, '안 늘었으면 안 올림');
  M.meter('mate', 3); assert.equal(M.meterDue(false), null, '10분 안 지남'); assert.ok(M.meterDue(true));
  assert.deepEqual(M.readMeter(new Date(2020, 0, 1)) /* 오늘과 절대 겹치지 않는 날(예전엔 12/5에 오늘과 겹쳐 실패) */.c, {}, '다른 날은 0부터');
  assert.equal(M.deviceId(), M.deviceId());
  assert.equal(M.deviceLabel('Mozilla/5.0 (Linux; Android 15; SM-F966N; wv)'), 'Android 앱');
  const {readMeterHTML} = await import('../read-meter-ui.js');
  assert.match(readMeterHTML({rows: [{email: 'a@b.c', label: 'iPhone 웹', total: 40, c: {sync: 30, mate: 10}}]}, M.readMeter()), /40건.*기록 맞추기\(바뀐 것\) 30 · 메이트 10/s);
});
