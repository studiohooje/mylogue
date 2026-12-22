import test from 'node:test';
import assert from 'node:assert/strict';
import {route} from '../src/routes.js';
import {resetKeyCache} from '../src/handler.js';

// 7.0.0 준비: PC의 AI 도구에는 내 로그인 열쇠 대신 '초안 전용(bridge)' 표만. 그 표로는 워커 기능을 못 쓴다.
const PROJECT = 'mylogue-1eedb', NOW = Date.UTC(2026, 11, 22, 3);
const kp = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
const jwk = {...await crypto.subtle.exportKey('jwk', kp.publicKey), kid: 'k1'};
const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
const SA = {client_email: 'sa@x.iam.gserviceaccount.com', private_key: `-----BEGIN PRIVATE KEY-----\n${pkcs8}\n-----END PRIVATE KEY-----\n`};
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function idToken(extra = {}) { const h = enc({alg: 'RS256', kid: 'k1'}), b = enc({aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'u1', email: 'u1@x.test', email_verified: true, iat: NOW / 1000 - 60, exp: NOW / 1000 + 3000, ...extra}); const s = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${h}.${b}`)); return `${h}.${b}.${Buffer.from(s).toString('base64url')}`; }
const deps = (status = 'approved', sa = SA) => ({now: () => NOW, env: {FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: 'https://mylogue.fit', FIREBASE_SA: sa ? JSON.stringify(sa) : ''}, fetchImpl: async url => {
  url = String(url); if (url.includes('service_accounts')) return new Response(JSON.stringify({keys: [jwk]}));
  if (url.includes('firestore.googleapis.com')) return new Response(JSON.stringify({fields: {status: {stringValue: status}}}));
  throw Error('unexpected ' + url); }});
const call = async (tok, d, origin = 'https://mylogue.fit') => { const r = await route(new Request('https://ai.example/bridge/token', {method: 'POST', headers: {origin, authorization: `Bearer ${tok}`}}), d); return {status: r.status, body: await r.json()}; };

test('7.0.0 준비 AI 도구 표: 승인된 본인에게만 bridge 표시 표를 만든다', async () => {
  resetKeyCache();
  const ok = await call(await idToken(), deps());
  assert.equal(ok.status, 200);
  const body = JSON.parse(Buffer.from(ok.body.customToken.split('.')[1], 'base64url'));
  assert.equal(body.uid, 'u1'); assert.deepEqual(body.claims, {bridge: true});
  assert.equal((await call(await idToken(), deps('pending'))).status, 403);
  assert.equal((await call(await idToken(), deps(), 'https://evil.test')).status, 403);
  assert.equal((await call(await idToken({bridge: true}), deps())).status, 403, 'AI 도구 표로 새 표를 못 만든다');
  assert.equal((await call(await idToken(), deps('approved', null))).status, 503);
  assert.equal((await call('bad', deps())).status, 401);
});
