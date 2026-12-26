import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {rcWebhook, entitlementOf} from '../src/billing.js';
const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
const SA = JSON.stringify({client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({type: 'pkcs8', format: 'pem'})});
const env = {RC_WEBHOOK_AUTH: 'Bearer hook-secret', RC_SECRET_KEY: 'sk_test', FIREBASE_SA: SA, FIREBASE_PROJECT_ID: 'p'};
const now = Date.parse('2026-12-22T00:00:00Z'), UID = 'A'.repeat(28);
const req = (body, auth = 'Bearer hook-secret') => new Request('https://w/rc-webhook', {method: 'POST', headers: {authorization: auth}, body: JSON.stringify(body)});
function fakeFetch({expires = '2027-01-22T00:00:00Z', doc = {fields: {status: {stringValue: 'approved'}}}, docStatus = 200} = {}) {
  const calls = [];
  const f = async (url, o = {}) => {
    calls.push([o.method || 'GET', String(url), o.body]);
    if (String(url).includes('revenuecat')) return new Response(JSON.stringify({subscriber: {entitlements: expires === 'none' ? {} : {plus: {expires_date: expires}}}}));
    if (String(url).includes('oauth2')) return new Response(JSON.stringify({access_token: 'g'}));
    if (o.method === 'PATCH') return new Response('{}');
    return new Response(JSON.stringify(doc), {status: docStatus});
  };
  f.calls = calls; return f;
}
test('결제 확인: 기한 안이면 플러스, 지나면 무료', () => {
  assert.deepEqual(entitlementOf({entitlements: {plus: {expires_date: '2027-01-01T00:00:00Z'}}}, now), {plus: true, until: Date.parse('2027-01-01T00:00:00Z')});
  assert.equal(entitlementOf({entitlements: {plus: {expires_date: '2026-12-01T00:00:00Z'}}}, now).plus, false);
  assert.equal(entitlementOf({entitlements: {plus: {expires_date: null}}}, now).plus, true);
  assert.equal(entitlementOf({}, now).plus, false);
});
test('웹훅: 비밀값이 틀리면 401, 설정 없으면 503', async () => {
  assert.equal((await rcWebhook(req({event: {app_user_id: UID}}, 'Bearer nope'), {env, fetchImpl: fakeFetch(), now})).status, 401);
  assert.equal((await rcWebhook(req({event: {app_user_id: UID}}), {env: {}, fetchImpl: fakeFetch(), now})).status, 503);
});
test('웹훅: 결제한 계정을 store 플러스로, 익명·없는 계정은 건너뜀', async () => {
  const f = fakeFetch();
  const r = await rcWebhook(req({event: {type: 'INITIAL_PURCHASE', app_user_id: UID}}), {env, fetchImpl: f, now});
  assert.equal(r.status, 200); assert.equal(r.body.plus, true);
  const patch = f.calls.find(c => c[0] === 'PATCH');
  assert.match(patch[1], /currentDocument\.exists=true/);
  assert.equal(JSON.parse(patch[2]).fields.planBy.stringValue, 'store');
  assert.equal((await rcWebhook(req({event: {app_user_id: '$RCAnonymousID:abc'}}), {env, fetchImpl: fakeFetch(), now})).body.skipped, true);
  assert.equal((await rcWebhook(req({event: {app_user_id: UID}}), {env, fetchImpl: fakeFetch({docStatus: 404}), now})).body.skipped, 'no account');
});
test('웹훅: 끝난 구독은 무료로, 운영자가 준 플러스는 그대로', async () => {
  const f = fakeFetch({expires: 'none', doc: {fields: {plan: {stringValue: 'plus'}, planBy: {stringValue: 'store'}}}});
  assert.equal((await rcWebhook(req({event: {type: 'EXPIRATION', app_user_id: UID}}), {env, fetchImpl: f, now})).body.plus, false);
  assert.equal(JSON.parse(f.calls.find(c => c[0] === 'PATCH')[2]).fields.plan.stringValue, 'free');
  const g = fakeFetch({expires: 'none', doc: {fields: {plan: {stringValue: 'plus'}, planBy: {stringValue: 'adminUid'}}}});
  assert.equal((await rcWebhook(req({event: {app_user_id: UID}}), {env, fetchImpl: g, now})).body.kept, 'admin');
  assert.equal(g.calls.some(c => c[0] === 'PATCH'), false);
});
test('6.10.5 덱스 5차 09: 운영자가 준 플러스 계정이 스토어 구독을 시작해도 운영자 지급을 덮지 않는다', async () => {
  const h = fakeFetch({doc: {fields: {plan: {stringValue: 'plus'}, planBy: {stringValue: 'adminUid'}}}});
  assert.equal((await rcWebhook(req({event: {type: 'INITIAL_PURCHASE', app_user_id: UID}}), {env, fetchImpl: h, now})).body.kept, 'admin');
  assert.equal(h.calls.some(c => c[0] === 'PATCH'), false);
});
