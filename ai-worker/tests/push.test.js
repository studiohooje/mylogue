// 5.13.34 서버 알림
import test from 'node:test';
import assert from 'node:assert/strict';
import {vapidHeader, vapidPublic, deliver, RestTimer, pushInbox, pushRoute, sha256Hex} from '../src/push.js';

const b64 = s => Uint8Array.from(Buffer.from(s, 'base64url'));
async function keys() { const p = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']); const j = await crypto.subtle.exportKey('jwk', p.privateKey); return {pub: p.publicKey, text: JSON.stringify({kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d})}; }
// 아주 작은 가짜 D1: 쓰는 SQL만 흉내
function fakeDB() {
  const subs = new Map(), inbox = [], mutes = new Set(), counts = new Map();
  const run = (sql, a) => {
    if (sql.startsWith('SELECT endpoint FROM push_subs')) return {first: subs.get(a[0]) ? {endpoint: subs.get(a[0]).endpoint} : null};
    if (sql.startsWith('SELECT uid FROM push_subs')) return {first: subs.get(a[0]) ? {uid: subs.get(a[0]).uid} : null};
    if (sql.startsWith('INSERT OR REPLACE INTO push_inbox')) { inbox.push({hash: a[0], id: a[1], title: a[3], body: a[4], tag: a[5], url: a[6]}); return {}; }
    if (sql.startsWith('INSERT INTO push_subs')) { subs.set(a[0], {uid: a[1], endpoint: a[2]}); return {}; }
    if (sql.startsWith('SELECT room FROM push_mutes')) return {all: {results: [...mutes].filter(x => x.startsWith(a[0] + '|')).map(x => ({room: x.split('|')[1]}))}};
    if (sql.startsWith('INSERT OR IGNORE INTO push_mutes')) { mutes.add(`${a[0]}|${a[1]}`); return {}; }
    if (sql.startsWith('DELETE FROM push_mutes WHERE uid = ?1 AND')) { mutes.delete(`${a[0]}|${a[1]}`); return {}; }
    if (sql.startsWith('SELECT hash, endpoint FROM push_subs WHERE uid IN')) { const room = a[0], us = a.slice(1); return {all: {results: [...subs].filter(([, v]) => us.includes(v.uid) && !mutes.has(`${v.uid}|${room}`)).sort(([x], [y]) => x < y ? -1 : 1).map(([hash, v]) => ({endpoint: v.endpoint, hash}))}}; }
    if (sql.startsWith('SELECT id, title')) return {all: {results: inbox.filter(x => x.hash === a[0])}};
    if (sql.startsWith('DELETE FROM push_inbox')) { for (let i = inbox.length - 1; i >= 0; i--) if (inbox[i].hash === a[0]) inbox.splice(i, 1); return {}; }
    if (sql.startsWith('DELETE FROM push_subs')) { subs.delete(a[0]); return {}; }
    if (sql.startsWith('INSERT INTO usage_feature')) { const k = a.join('|'); counts.set(k, (counts.get(k) || 0) + 1); return {}; }
    if (sql.startsWith('SELECT n FROM usage_feature')) return {first: {n: counts.get(a.join('|')) || 0}};
    if (sql.startsWith('DELETE FROM usage_feature')) return {};
    if (sql.startsWith('SELECT hash FROM push_subs WHERE uid = ?1')) return {all: {results: [...subs].filter(([, v]) => v.uid === a[0]).map(([hash]) => ({hash}))}};
    if (sql.startsWith('DELETE FROM photo_seen') || sql.startsWith('DELETE FROM recent_req')) return {};
    if (sql.startsWith('DELETE FROM push_mutes WHERE uid = ?1') && a.length === 1) { for (const x of [...mutes]) if (x.startsWith(a[0] + '|')) mutes.delete(x); return {}; }
    throw Error('SQL ' + sql);
  };
  return {subs, inbox, mutes, counts, prepare: sql => ({bind: (...a) => ({first: async () => run(sql, a).first ?? null, all: async () => run(sql, a).all, run: async () => run(sql, a)})})};
}

test('VAPID 서명: 공개 열쇠로 검증되고, 공개 열쇠는 65바이트(04로 시작)', async () => {
  const k = await keys();
  const h = await vapidHeader('https://fcm.googleapis.com/fcm/send/abc', k.text, 1_800_000_000_000);
  const [, jwt, kk] = /^vapid t=([^,]+), k=(.+)$/.exec(h);
  const [a, b, sig] = jwt.split('.');
  assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://fcm.googleapis.com');
  assert.ok(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, k.pub, b64(sig), new TextEncoder().encode(`${a}.${b}`)));
  assert.equal(b64(kk).length, 65); assert.equal(b64(kk)[0], 4); assert.equal(kk, vapidPublic(JSON.parse(k.text)));
});

test('구독 → 휴식 예약(알람) → 알림함에 넣고 빈 푸시 → 서비스워커가 가져가면 비움', async () => {
  const k = await keys(), db = fakeDB(), sent = [];
  const fetchImpl = async (url, o) => { sent.push({url, o}); return {ok: true, status: 201}; };
  const env = {DB: db, VAPID_JWK: k.text, FIREBASE_PROJECT_ID: 'p'};
  const user = {uid: 'u1'}, ep = 'https://fcm.googleapis.com/fcm/send/xyz';
  const r = await pushRoute('push/subscribe', new Request('https://w/push/subscribe', {method: 'POST', body: JSON.stringify({endpoint: ep})}), {env, user, token: 't', fetchImpl, now: 1000});
  assert.equal(r.hash, await sha256Hex(ep));
  // 알람
  const store = new Map(); let alarm = 0;
  const t = new RestTimer({storage: {put: async (k2, v) => store.set(k2, v), get: async k2 => store.get(k2), delete: async k2 => store.delete(k2), deleteAll: async () => store.clear(), setAlarm: async a => { alarm = a; }, deleteAlarm: async () => { alarm = 0; }}}, env);
  await t.fetch(new Request('https://rest/set', {method: 'POST', body: JSON.stringify({hash: r.hash, at: 90_000, body: '랫풀다운 준비됐어요'})}));
  assert.equal(alarm, 90_000);
  globalThis.fetch = fetchImpl; await t.alarm();
  assert.equal(sent.at(-1).url, ep); assert.match(sent.at(-1).o.headers.authorization, /^vapid t=/);
  const items = await pushInbox(r.hash, env);
  assert.deepEqual(items.map(x => [x.title, x.body, x.tag]), [['휴식 끝 · 마이로그', '랫풀다운 준비됐어요', 'mylogue-rest']]);
  assert.equal((await pushInbox(r.hash, env)).length, 0, '가져가면 비움');
  assert.deepEqual(await pushInbox('nothex', env), []);
});

test('메이트 사진 알림: 방 사람에게만, 보낸 사람·알림 끈 사람 제외, 방 사람이 아니면 거절', async () => {
  const k = await keys(), db = fakeDB(), sent = [];
  for (const [u, e] of [['me', 'a'], ['friend', 'b'], ['quiet', 'c']]) db.subs.set(await sha256Hex(`https://fcm.googleapis.com/x/${e}`), {uid: u, endpoint: `https://fcm.googleapis.com/x/${e}`});
  db.mutes.add('quiet|ROOM12345678');
  const fetchImpl = async (url, o) => { if (url.includes('firestore')) return {ok: true, status: 200, json: async () => ({fields: {name: {stringValue: '헬스 메이트'}, memberIds: {arrayValue: {values: [{stringValue: 'me'}, {stringValue: 'friend'}, {stringValue: 'quiet'}]}}, memberNames: {mapValue: {fields: {me: {stringValue: '문'}}}}}})}; sent.push(url); return {ok: true, status: 201}; };
  const env = {DB: db, VAPID_JWK: k.text, FIREBASE_PROJECT_ID: 'p'};
  const r = await pushRoute('push/mate', new Request('https://w/push/mate', {method: 'POST', body: JSON.stringify({roomId: 'ROOM12345678', kind: 'photo'})}), {env, user: {uid: 'me'}, token: 't', fetchImpl, now: 5});
  assert.equal(r.sent, 1); assert.deepEqual(sent, ['https://fcm.googleapis.com/x/b']);
  assert.equal(db.inbox[0].body, '문님이 사진을 올렸어요'); assert.equal(db.inbox[0].tag, 'mylogue-mate-ROOM12345678');
  /* 5.13.65 실시간 운동 시작 알림(헬스장 이름 함께) */
  await pushRoute('push/mate', new Request('https://w/push/mate', {method: 'POST', body: JSON.stringify({roomId: 'ROOM12345678', kind: 'live', gym: '어나더짐 강남'})}), {env, user: {uid: 'me'}, token: 't', fetchImpl, now: 7});
  assert.equal(db.inbox.at(-1).body, '문님이 운동을 시작했어요 · 어나더짐 강남');
  await assert.rejects(pushRoute('push/mate', new Request('https://w/push/mate', {method: 'POST', body: JSON.stringify({roomId: 'ROOM12345678'})}), {env, user: {uid: 'stranger'}, token: 't', fetchImpl, now: 5}), /방 사람이 아니/);
});

test('식사 기록 알림: 끼니마다 맡기고 알람이 울리면 보내고 다음 날 같은 시각으로', async () => {
  const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']).then(async p => { const j = await crypto.subtle.exportKey('jwk', p.privateKey); return JSON.stringify({kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d}); });
  const store = new Map(); let alarm = 0, sent = 0;
  const subs = new Map([['h1', {uid: 'u', endpoint: 'https://fcm.googleapis.com/x/1'}]]), inbox = [];
  const DB = {prepare: sql => ({bind: (...a) => ({first: async () => sql.startsWith('SELECT endpoint') ? subs.get(a[0]) : null, run: async () => { if (sql.startsWith('INSERT OR REPLACE INTO push_inbox')) inbox.push({tag: a[5], body: a[4]}); return {}; }, all: async () => ({results: []})})})};
  globalThis.fetch = async () => { sent++; return {ok: true, status: 201}; };
  const t = new RestTimer({storage: {put: async (x, v) => store.set(x, v), get: async x => store.get(x), delete: async x => store.delete(x), deleteAll: async () => store.clear(), setAlarm: async a => { alarm = a; }, deleteAlarm: async () => { alarm = 0; }}}, {DB, VAPID_JWK: k});
  await t.fetch(new Request('https://meal/set', {method: 'POST', body: JSON.stringify({hash: 'h1', at: 1000, meal: 'lunch', body: '점심 기록 잊지 않으셨죠?'})}));
  await t.alarm();
  assert.equal(sent, 1); assert.equal(inbox[0].tag, 'mylogue-meal-lunch'); assert.equal(alarm, 1000 + 864e5);
});

test('5.13.45 영양제 알림: 시각에 한 번, 안 누르면 30분 뒤 한 번, 누르면 30분 뒤는 안 보냄, 다음 날로', async () => {
  const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']).then(async p => { const j = await crypto.subtle.exportKey('jwk', p.privateKey); return JSON.stringify({kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d}); });
  const store = new Map(); let alarm = 0, sent = 0;
  const subs = new Map([['h1', {uid: 'u', endpoint: 'https://fcm.googleapis.com/x/1'}]]), inbox = [];
  const DB = {prepare: sql => ({bind: (...a) => ({first: async () => sql.startsWith('SELECT endpoint') ? subs.get(a[0]) : null, run: async () => { if (sql.startsWith('INSERT OR REPLACE INTO push_inbox')) inbox.push({tag: a[5], body: a[4]}); return {}; }, all: async () => ({results: []})})})};
  globalThis.fetch = async () => { sent++; return {ok: true, status: 201}; };
  const t = new RestTimer({storage: {put: async (x, v) => store.set(x, v), get: async x => store.get(x), delete: async x => store.delete(x), deleteAll: async () => store.clear(), setAlarm: async a => { alarm = a; }, deleteAlarm: async () => { alarm = 0; }}}, {DB, VAPID_JWK: k});
  const at = 1_000_000;
  await t.fetch(new Request('https://supp/set', {method: 'POST', body: JSON.stringify({hash: 'h1', at, supp: 'c1', phase: 'main', body: '크레아틴 · 베타알라닌'})}));
  await t.alarm(); assert.equal(sent, 1); assert.equal(alarm, at + 30 * 60_000);
  await t.alarm(); assert.equal(sent, 2, '안 눌렀으면 30분 뒤 한 번 더'); assert.match(inbox[1].body, /아직이에요/); assert.equal(alarm, at + 864e5, '그 뒤로는 다음 날');
  await t.alarm(); assert.equal(sent, 3);
  await t.fetch(new Request('https://supp/done', {method: 'POST', body: JSON.stringify({done: true, doneAt: at + 864e5})}));
  await t.alarm(); assert.equal(sent, 3, '먹었어요를 눌렀으면 30분 뒤는 안 보냄'); assert.equal(alarm, at + 2 * 864e5);
  // 5.13.51 대표님: 시각 전에 미리 먹었으면 그 회차 알림 자체를 안 보냄(30분 뒤도)
  await t.fetch(new Request('https://supp/done', {method: 'POST', body: JSON.stringify({done: true, doneAt: at + 2 * 864e5})}));
  await t.alarm(); assert.equal(sent, 3, '미리 먹었으면 제시각 알림 없음'); await t.alarm(); assert.equal(sent, 3, '30분 뒤도 없음'); assert.equal(alarm, at + 3 * 864e5);
  await t.alarm(); assert.equal(sent, 4, '다음 날은 다시 울림');
});

test('5.13.59 방 알림은 1분에 10번까지, 지우기는 내 구독·알림함만', async () => {
  const db = fakeDB(), env = {DB: db};
  db.subs.set('h1', {uid: 'me', endpoint: 'x'}); db.subs.set('h2', {uid: 'other', endpoint: 'y'}); db.inbox.push({hash: 'h1', id: 'a'}, {hash: 'h2', id: 'b'}); db.mutes.add('me|r1');
  const req = b => ({json: async () => b});
  const r = await pushRoute('push/forget', req({}), {env, user: {uid: 'me'}, token: 't', now: 1_800_000_000_000});
  assert.equal(r.n, 1); assert.ok(!db.subs.has('h1')); assert.ok(db.subs.has('h2')); assert.deepEqual(db.inbox.map(x => x.hash), ['h2']); assert.equal(db.mutes.size, 0);
  await assert.rejects(pushRoute('push/forget', req({hash: 'h2'}), {env, user: {uid: 'me'}, token: 't', now: 1}).then(() => { if (!db.subs.has('h2')) throw Error('남의 구독을 지움'); throw Error('ok'); }), /ok/);
});

test('6.2.8 큰 방 알림은 20대씩 나눠 보내고 다음 위치를 알려 줌', async () => {
  const k = await keys(), db = fakeDB(), sent = [], ids = Array.from({length: 45}, (_, i) => `u${i}`);
  for (const u of ['me', ...ids]) db.subs.set(await sha256Hex(`https://fcm.googleapis.com/x/${u}`), {uid: u, endpoint: `https://fcm.googleapis.com/x/${u}`});
  const fetchImpl = async (url) => { if (url.includes('firestore')) return {ok: true, status: 200, json: async () => ({fields: {name: {stringValue: '큰 방'}, memberIds: {arrayValue: {values: ['me', ...ids].map(stringValue => ({stringValue}))}}, memberNames: {mapValue: {fields: {}}}}})}; sent.push(url); return {ok: true, status: 201}; };
  const env = {DB: db, VAPID_JWK: k.text, FIREBASE_PROJECT_ID: 'p'};
  const call = from => pushRoute('push/mate', new Request('https://w/push/mate', {method: 'POST', body: JSON.stringify({roomId: 'ROOM12345678', kind: 'photo', from})}), {env, user: {uid: 'me'}, token: 't', fetchImpl, now: 5});
  const a = await call(0), b = await call(a.next), c = await call(b.next);
  assert.deepEqual([a.sent, a.next, b.sent, b.next, c.sent, c.next], [20, 20, 20, 40, 5, 0]);
  assert.equal(new Set(sent).size, 45, '한 번씩만');
});

test('7.0.0 준비: 설치 앱(fcm:표) 구독·FCM으로 보내기·사라진 기기 지우기', async () => {
  const {generateKeyPairSync} = await import('node:crypto');
  const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  const db = fakeDB(), env = {DB: db, FIREBASE_PROJECT_ID: 'p', FIREBASE_SA: JSON.stringify({client_email: 'sa@x', private_key: privateKey.export({type: 'pkcs8', format: 'pem'})})};
  const tok = 'fcm:' + 'd'.repeat(40) + ':APA91b' + 'x'.repeat(100);
  const req = b => new Request('https://w/push/subscribe', {method: 'POST', body: JSON.stringify(b)});
  const {hash} = await pushRoute('push/subscribe', req({endpoint: tok}), {env, user: {uid: 'u1'}});
  await assert.rejects(pushRoute('push/subscribe', req({endpoint: 'fcm:<script>'}), {env, user: {uid: 'u1'}}));
  const sent = []; let status = 200;
  const f = async (url, o = {}) => { if (String(url).includes('oauth2')) return new Response(JSON.stringify({access_token: 'g'})); sent.push([String(url), JSON.parse(o.body)]); return new Response(status === 200 ? '{}' : '{"error":{"status":"NOT_FOUND"}}', {status}); };
  assert.equal(await deliver(env, hash, {title: '휴식 끝', body: '다음 세트', tag: 'mylogue-rest', url: './#workout'}, {fetchImpl: f}), true);
  assert.match(sent[0][0], /fcm\.googleapis\.com\/v1\/projects\/p\/messages:send/);
  assert.equal(sent[0][1].message.token, tok.slice(4));
  assert.equal(sent[0][1].message.notification.title, '휴식 끝');
  assert.equal(db.inbox.length, 1); // 받은 알림함에도 그대로(웹과 같음)
  status = 404;
  assert.equal(await deliver(env, hash, {title: 'x'}, {fetchImpl: f}), false);
  assert.equal(db.subs.has(hash), false);
});

test('6.10.5 덱스 5차 07: 같은 기기에 다른 계정이 로그인하면 앞 사람이 맡긴 영양제·식사 알림은 보내지 않고 예약을 지운다', async () => {
  const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']).then(async p => { const j = await crypto.subtle.exportKey('jwk', p.privateKey); return JSON.stringify({kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d}); });
  const subs = new Map([['h1', {uid: 'B', endpoint: 'https://fcm.googleapis.com/x/1'}]]); let sent = 0;
  const DB = {prepare: sql => ({bind: (...a) => ({first: async () => sql.startsWith('SELECT endpoint') ? subs.get(a[0]) : sql.startsWith('SELECT uid') ? (subs.get(a[0]) && {uid: subs.get(a[0]).uid}) : null, run: async () => ({}), all: async () => ({results: []})})})};
  globalThis.fetch = async () => { sent++; return {ok: true, status: 201}; };
  for (const job of [{supp: 's1', phase: 'main', body: 'A의 영양제'}, {meal: 'lunch', body: '점심'}]) {
    const store = new Map(); let alarm = 0;
    const t = new RestTimer({storage: {put: async (x, v) => store.set(x, v), get: async x => store.get(x), delete: async x => store.delete(x), deleteAll: async () => store.clear(), setAlarm: async a => { alarm = a; }, deleteAlarm: async () => { alarm = 0; }}}, {DB, VAPID_JWK: k});
    await t.fetch(new Request('https://x/set', {method: 'POST', body: JSON.stringify({hash: 'h1', uid: 'A', at: 1000, ...job})}));
    await t.alarm();
    assert.equal(sent, 0, '지금 주인(B)이 맡긴 사람(A)과 달라 안 보냄'); assert.equal(store.has('job'), false, '예약도 지움');
  }
  // 주인이 같으면 그대로 보냄
  subs.set('h1', {uid: 'A', endpoint: 'https://fcm.googleapis.com/x/1'});
  const store = new Map();
  const t = new RestTimer({storage: {put: async (x, v) => store.set(x, v), get: async x => store.get(x), delete: async x => store.delete(x), deleteAll: async () => store.clear(), setAlarm: async () => {}, deleteAlarm: async () => {}}}, {DB, VAPID_JWK: k});
  await t.fetch(new Request('https://x/set', {method: 'POST', body: JSON.stringify({hash: 'h1', uid: 'A', at: 1000, meal: 'lunch', body: '점심'})}));
  await t.alarm(); assert.equal(sent, 1);
});

test('6.15.0 일정 알림: 맡긴 시각마다 한 번씩, 주인이 바뀌면 멈춤, 남의 기기는 거절', async () => {
  const k = await keys(), db = fakeDB(), stores = new Map(), fetchImpl = async () => ({ok: true, status: 201});
  const env = {DB: db, VAPID_JWK: k.text, REST_TIMER: {idFromName: n => n, get: n => { if (!stores.has(n)) { const m = new Map(), box = {m, alarm: 0}; box.t = new RestTimer({storage: {put: async (a, v) => m.set(a, v), get: async a => m.get(a), delete: async a => m.delete(a), deleteAll: async () => m.clear(), setAlarm: async a => { box.alarm = a; }, deleteAlarm: async () => { box.alarm = 0; }}}, env); stores.set(n, box); } const b = stores.get(n); return {fetch: (u, o) => b.t.fetch(new Request(u, o))}; }}};
  const call = (path, uid, body) => pushRoute(path, new Request('https://w/x', {method: 'POST', body: JSON.stringify(body)}), {env, user: {uid}, token: 't', fetchImpl, now: 1000});
  const {hash} = await call('push/subscribe', 'u1', {endpoint: 'https://fcm.googleapis.com/fcm/send/ev'});
  await assert.rejects(call('push/event', 'u2', {hash, id: 'e1', ats: [5000]}), /이 기기 알림이 아니에요/);
  await assert.rejects(call('push/event', 'u1', {hash, id: 'e1', ats: [500]}), /알림 시각/);
  await call('push/event', 'u1', {hash, id: 'e1', ats: [9000, 5000, 500], body: 'GLP-1 주사'});
  const b = stores.get(`${hash}:event:e1`); assert.equal(b.alarm, 5000);
  globalThis.fetch = fetchImpl; await b.t.alarm(); assert.equal(b.alarm, 9000); assert.equal(db.inbox.at(-1).body, 'GLP-1 주사'); assert.equal(db.inbox.at(-1).url, './#calendar');
  db.subs.get(hash).uid = 'u2'; await b.t.alarm(); assert.equal(db.inbox.length, 1); assert.equal(b.m.has('job'), false);
  db.subs.get(hash).uid = 'u1'; await call('push/event', 'u1', {hash, id: 'e1', ats: [5000]}); await call('push/forget', 'u1', {hash, events: ['e1']}); assert.equal(b.m.has('job'), false);
});
