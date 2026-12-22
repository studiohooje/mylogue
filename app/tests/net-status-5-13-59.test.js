import test from 'node:test';
import assert from 'node:assert/strict';
import {newerVersion} from '../net-status.js';
test('새 버전 확인: 서버 install.js 버전이 다르면 그 버전', () => {
  assert.equal(newerVersion("export const APP_VERSION = '5.14.0';", '5.13.59'), '5.14.0');
  assert.equal(newerVersion("export const APP_VERSION = '5.13.59';", '5.13.59'), '');
  assert.equal(newerVersion('<html>오류</html>', '5.13.59'), '');
});
test('6.2.15 강제 업데이트: 설치 앱이 minApp보다 낮을 때만', async () => {
  const {forceUpdate, loadNotice} = await import('../error-log.js');
  const raw = {minApp: '7.0.0', storeUrl: 'https://play.google.com/store/apps/details?id=pro.hooje.mylogue'};
  assert.ok(forceUpdate(raw, '6.0.0', true)?.block);
  assert.equal(forceUpdate(raw, '7.0.0', true), null);
  assert.equal(forceUpdate(raw, '7.0.10', true), null);
  assert.equal(forceUpdate(raw, '6.0.0', false), null); // 웹은 늘 최신
  assert.equal(forceUpdate({minApp: ''}, '6.0.0', true), null);
  assert.equal(forceUpdate({minApp: '7.0.0', storeUrl: 'javascript:x'}, '6.0.0', true).link, 'https://mylogue.fit/');
  let url = ''; const f = async u => { url = u; return {ok: true, json: async () => raw}; };
  assert.ok((await loadNotice(f, '2026-12-22', {native: true, version: '6.0.0'})).block);
  assert.match(url, /^https:\/\/mylogue\.fit\/notice\.json/);
});
test('7.0.0 준비 결제: 스토어 플러스 기한, 웹 안내, 취소 판별', async () => {
  const {planFrom, isActive, isCancel} = await import('../billing.js');
  const {buyHTML} = await import('../plus-hub.js');
  const now = Date.parse('2026-12-22T00:00:00Z');
  assert.equal(planFrom({plan: 'plus', planBy: 'adminUid'}, now), 'plus');
  assert.equal(planFrom({plan: 'plus', planBy: 'store', planUntil: '2026-12-21T00:00:00Z'}, now), 'plus'); // 사흘 여유
  assert.equal(planFrom({plan: 'plus', planBy: 'store', planUntil: '2026-12-10T00:00:00Z'}, now), 'free');
  assert.equal(planFrom({plan: 'plus', planBy: 'store', planUntil: {toMillis: () => now + 1e9}}, now), 'plus');
  assert.equal(planFrom({plan: 'free'}, now), 'free');
  assert.equal(isActive({entitlements: {active: {plus: {}}}}), true);
  assert.equal(isActive({entitlements: {active: {}}}), false);
  assert.equal(isCancel({userCancelled: true}), true);
  assert.equal(isCancel({code: 'PURCHASE_CANCELLED'}), true);
  assert.equal(isCancel({code: 'NETWORK_ERROR'}), false);
  assert.match(buyHTML('web'), /앱\(플레이스토어·앱스토어\)에서/);
  assert.match(buyHTML('app'), /data-plus-buy/); assert.match(buyHTML('app'), /data-plus-restore/); assert.match(buyHTML('app'), /해지/);
  assert.match(buyHTML('soon'), /곧 열려요/);
});
test('7.0.0 준비 앱 알림: 누르면 웹 알림과 같은 화면으로', async () => {
  const {tapHash} = await import('../push.js');
  assert.equal(tapHash({tag: 'mylogue-mate-room1'}), '#mate-room-room1');
  assert.equal(tapHash({tag: 'mylogue-meal-lunch'}), '#meal-lunch');
  assert.equal(tapHash({tag: 'mylogue-rest'}), '#live');
  assert.equal(tapHash({url: './#food'}), '#go-food');
  assert.equal(tapHash({url: './#supp-a1'}), '#supp-a1');
  assert.equal(tapHash({}), '');
});
