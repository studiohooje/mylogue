import {googleToken} from './billing.js';
// 5.13.34 대표님: 서버가 보내는 알림(웹 푸시).
// - 휴식 끝: 앱이 휴식을 시작할 때 '몇 시에 보내 줘'를 맡기면(RestTimer 알람) 폰이 꺼져 있어도 제시간에.
// - 메이트: 방에 사진을 올리면 그 방 다른 사람들에게(방마다 끌 수 있음).
// 알림 내용은 푸시에 싣지 않고(암호화 생략) 이 서버의 '받은 알림함'에 두었다가 앱의 서비스워커가 받자마자 가져간다.
// 열쇠: VAPID_JWK(비밀, 대표님이 tools/push-keys.mjs로 넣음). 공개 열쇠는 JWK의 x·y에서 만든다.
import {HttpError} from './handler.js';

const enc = s => new TextEncoder().encode(s);
export const b64u = buf => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const ub64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
export async function sha256Hex(s) { const d = await crypto.subtle.digest('SHA-256', enc(String(s))); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }
export function vapidPublic(jwk) { const out = new Uint8Array(65); out[0] = 4; out.set(ub64(jwk.x), 1); out.set(ub64(jwk.y), 33); return b64u(out); }
export async function vapidHeader(endpoint, jwkText, now = Date.now()) {
  const jwk = JSON.parse(jwkText);
  const head = b64u(enc(JSON.stringify({typ: 'JWT', alg: 'ES256'})));
  const body = b64u(enc(JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://mylogue.fit'})));
  const key = await crypto.subtle.importKey('jwk', {kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d, ext: true}, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, enc(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapidPublic(jwk)}`;
}
const PUSH_PAGE = 20;
const OK_PUSH = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|mozaws\.net|notify\.windows\.com)\//i;
// 7.0.0 준비: 설치 앱(안드로이드·아이폰)은 FCM 기기 표를 'fcm:표'로 같은 표에 저장하고 FCM HTTP v1로 보낸다(서비스 계정 FIREBASE_SA)
const OK_FCM = /^fcm:[A-Za-z0-9_:-]{20,800}$/;
const okEndpoint = e => OK_PUSH.test(e) || OK_FCM.test(e);

// 받은 알림함에 넣고 그 기기로 빈 푸시를 보낸다. 기기가 사라졌으면(404·410) 구독을 지운다.
export async function deliver(env, hash, msg, {fetchImpl = fetch, now = Date.now(), endpoint = ''} = {}) {
  const db = env.DB; if (!db) return false;
  const sub = endpoint ? {endpoint} : await db.prepare('SELECT endpoint FROM push_subs WHERE hash = ?1').bind(hash).first();
  if (!sub?.endpoint) return false;
  await db.prepare('INSERT OR REPLACE INTO push_inbox (hash, id, at, title, body, tag, url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)').bind(hash, msg.id || String(now), now, String(msg.title || '마이로그').slice(0, 80), String(msg.body || '').slice(0, 240), String(msg.tag || 'mylogue-misc').slice(0, 60), String(msg.url || './').slice(0, 120)).run();
  if (sub.endpoint.startsWith('fcm:')) return sendFcm(env, hash, sub.endpoint.slice(4), msg, {fetchImpl, now});
  if (!env.VAPID_JWK) return false;
  const r = await fetchImpl(sub.endpoint, {method: 'POST', headers: {authorization: await vapidHeader(sub.endpoint, env.VAPID_JWK, now), ttl: String(msg.ttl || 600), urgency: 'high', 'content-length': '0'}});
  if (r.status === 404 || r.status === 410) { await db.prepare('DELETE FROM push_subs WHERE hash = ?1').bind(hash).run(); return false; }
  return r.ok;
}
let fcmTok = null; // {tok, until} — 한 시간짜리 표를 50분 동안 다시 씀
async function sendFcm(env, hash, deviceToken, msg, {fetchImpl, now}) {
  let sa; try { sa = JSON.parse(env.FIREBASE_SA || ''); } catch { return false; }
  if (!sa?.client_email) return false;
  if (!fcmTok || fcmTok.until < now) fcmTok = {tok: await googleToken(sa, fetchImpl, now, 'https://www.googleapis.com/auth/firebase.messaging'), until: now + 50 * 60_000};
  const r = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`, {method: 'POST', headers: {authorization: `Bearer ${fcmTok.tok}`, 'content-type': 'application/json'}, body: JSON.stringify({message: {token: deviceToken,
    notification: {title: String(msg.title || '마이로그').slice(0, 80), body: String(msg.body || '').slice(0, 240)},
    data: {url: String(msg.url || './'), tag: String(msg.tag || '')},
    android: {priority: 'high', ttl: `${msg.ttl || 600}s`, notification: {tag: String(msg.tag || 'mylogue')}},
    apns: {headers: {'apns-priority': '10', 'apns-collapse-id': String(msg.tag || 'mylogue').slice(0, 64)}}}})});
  if (r.status === 404 || (r.status === 400 && /UNREGISTERED|INVALID_ARGUMENT/.test(await r.clone().text().catch(() => '')))) { await env.DB.prepare('DELETE FROM push_subs WHERE hash = ?1').bind(hash).run(); return false; }
  return r.ok;
}

// 휴식 끝 알림: 기기 하나에 하나(같은 기기에서 다시 맡기면 덮어씀)
export class RestTimer {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(request) {
    const j = await request.json();
    if (j.cancel) { await this.state.storage.deleteAll(); await this.state.storage.deleteAlarm(); return new Response('ok'); }
    /* 5.13.45 영양제: '먹었어요'를 누르면 그 회차의 30분 뒤 알림은 보내지 않음(알람은 그대로) */
    if (j.done) { const cur = await this.state.storage.get('job'); if (cur) { cur.doneAt = Number(j.doneAt) || 0; await this.state.storage.put('job', cur); } return new Response('ok'); }
    await this.state.storage.put('job', j); await this.state.storage.setAlarm(j.at);
    return new Response('ok');
  }
  async alarm() {
    const j = await this.state.storage.get('job'); if (!j) return;
    if (j.test) { await this.state.storage.delete('job'); await deliver(this.env, j.hash, {id: `test-${j.at}`, title: '알림 시험 · 마이로그', body: j.body, tag: 'mylogue-test', url: './#settings', ttl: 300}); return; }
    /* 6.10.5 덱스 5차 07: 같은 폰에 다른 계정이 로그인하면(앱 알림 표가 그대로라 같은 기기 표시) 앞 사람의 영양제·식사 알림이 가지 않게 — 맡긴 사람과 지금 주인이 다르면 예약을 지운다 */
    if (j.uid && (j.supp || j.meal || j.event)) { const r = await this.env.DB?.prepare('SELECT uid FROM push_subs WHERE hash = ?1').bind(j.hash).first(); if (r?.uid !== j.uid) { await this.state.storage.delete('job'); return; } }
    if (j.supp) { /* 5.13.45 대표님: 영양제 묶음 — 그 시각에 한 번, '먹었어요'를 안 눌렀으면 30분 뒤 한 번 더, 그 뒤로는 울리지 않음. 매일 반복 */
      if (j.phase !== 'follow') {
        /* 5.13.51 대표님: 그 시각 전에 이미 '먹었어요'를 눌렀으면(doneAt = 오늘 그 회차) 알림을 아예 안 보냄 — 30분 뒤 알림도 같은 표시로 건너뜀 */
        if (Number(j.doneAt) !== Number(j.at)) await deliver(this.env, j.hash, {id: `supp-${j.supp}-${j.at}`, title: '영양제 · 마이로그', body: j.body, tag: `mylogue-supp-${j.supp}`, url: `./#supp-${j.supp}`, ttl: 1800});
        const next = {...j, phase: 'follow', base: j.at, at: j.at + 30 * 60_000}; await this.state.storage.put('job', next); await this.state.storage.setAlarm(next.at); return;
      }
      if (Number(j.doneAt) !== Number(j.base)) await deliver(this.env, j.hash, {id: `supp-${j.supp}-${j.at}`, title: '영양제 · 마이로그', body: `아직이에요 · ${j.body}`, tag: `mylogue-supp-${j.supp}`, url: `./#supp-${j.supp}`, ttl: 1800});
      const next = {...j, phase: 'main', at: Number(j.base) + 864e5, doneAt: 0}; delete next.base; await this.state.storage.put('job', next); await this.state.storage.setAlarm(next.at); return;
    }
    if (j.event) { /* 6.15.0 일정 알림: 앱이 맡긴 시각마다 한 번씩, 다 울리면 끝 */
      await deliver(this.env, j.hash, {id: `event-${j.event}-${j.at}`, title: '일정 · 마이로그', body: j.body, tag: `mylogue-event-${j.event}`, url: './#calendar', ttl: 3600});
      const [at, ...ats] = j.ats; if (!at) { await this.state.storage.delete('job'); return; }
      await this.state.storage.put('job', {...j, at, ats}); await this.state.storage.setAlarm(at); return;
    }
    if (j.meal) { /* 5.13.36 식사 기록 알림: 매일 같은 시각(앱이 그 끼니를 적으면 다음 날로 다시 맡김) */
      await deliver(this.env, j.hash, {id: `meal-${j.meal}-${j.at}`, title: '식사 기록 · 마이로그', body: j.body, tag: `mylogue-meal-${j.meal}`, url: './#food', ttl: 3600});
      const next = {...j, at: j.at + 864e5}; await this.state.storage.put('job', next); await this.state.storage.setAlarm(next.at); return;
    }
    await this.state.storage.delete('job');
    await deliver(this.env, j.hash, {id: `rest-${j.at}`, title: '휴식 끝 · 마이로그', body: j.body, tag: 'mylogue-rest', url: './#workout', ttl: 120});
  }
}

async function roomOf(roomId, token, {projectId, fetchImpl}) {
  if (!/^[A-Za-z0-9]{12,24}$/.test(roomId)) throw new HttpError(400, '방을 확인해 주세요.');
  const r = await fetchImpl(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/rooms/${roomId}`, {headers: {authorization: `Bearer ${token}`}});
  if (r.status === 403 || r.status === 404) throw new HttpError(403, '이 방 사람이 아니에요.');
  if (!r.ok) throw new HttpError(503, '방 확인 서버에 연결하지 못했어요.');
  const f = (await r.json())?.fields || {};
  return {members: (f.memberIds?.arrayValue?.values || []).map(v => v.stringValue).filter(Boolean), name: f.name?.stringValue || '메이트 방', names: Object.fromEntries(Object.entries(f.memberNames?.mapValue?.fields || {}).map(([k, v]) => [k, v.stringValue || '']))};
}

// path: push/subscribe · push/unsubscribe · push/rest · push/mate · push/mute (로그인 필요), GET push/inbox(기기 열쇠로)
export async function pushRoute(path, request, {env, user, token, fetchImpl = fetch, now = Date.now()}) {
  const db = env.DB; if (!db) throw new HttpError(503, '알림 저장소가 아직 연결되지 않았어요.');
  const body = await request.json().catch(() => ({}));
  if (path === 'push/subscribe') {
    const endpoint = String(body.endpoint || '');
    if (!okEndpoint(endpoint) || endpoint.length > 900) throw new HttpError(400, '알림 주소를 확인해 주세요.');
    const hash = await sha256Hex(endpoint);
    await db.prepare('INSERT INTO push_subs (hash, uid, endpoint, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(hash) DO UPDATE SET uid = ?2, at = ?4').bind(hash, user.uid, endpoint, now).run();
    const mutes = (await db.prepare('SELECT room FROM push_mutes WHERE uid = ?1').bind(user.uid).all())?.results?.map(r => r.room) || [];
    return {hash, mutes};
  }
  const mine = async h => { const r = await db.prepare('SELECT uid FROM push_subs WHERE hash = ?1').bind(String(h || '')).first(); if (r?.uid !== user.uid) throw new HttpError(403, '이 기기 알림이 아니에요.'); };
  if (path === 'push/unsubscribe') { await mine(body.hash); await db.prepare('DELETE FROM push_subs WHERE hash = ?1').bind(body.hash).run(); return {ok: true}; }
  if (path === 'push/rest') {
    await mine(body.hash);
    if (!env.REST_TIMER) throw new HttpError(503, '알림 예약이 아직 연결되지 않았어요.');
    const stub = env.REST_TIMER.get(env.REST_TIMER.idFromName(body.hash));
    if (body.cancel) { await stub.fetch('https://rest/cancel', {method: 'POST', body: JSON.stringify({cancel: true})}); return {ok: true}; }
    const at = Number(body.at);
    if (!(at > now + 3000 && at < now + 20 * 60_000)) throw new HttpError(400, '휴식 시간을 확인해 주세요.');
    await stub.fetch('https://rest/set', {method: 'POST', body: JSON.stringify({hash: body.hash, at, body: String(body.body || '다음 세트 준비됐어요').slice(0, 200)})});
    return {ok: true};
  }
  if (path === 'push/test') { /* 5.13.36 알림 시험: 10초 뒤 이 기기로(화면을 끄고 기다려 보기) */
    await mine(body.hash);
    const stub = env.REST_TIMER.get(env.REST_TIMER.idFromName(`${body.hash}:test`));
    await stub.fetch('https://test/set', {method: 'POST', body: JSON.stringify({hash: body.hash, at: now + 10_000, test: true, body: '알림 시험이에요. 이렇게 와요.'})});
    return {ok: true};
  }
  if (path === 'push/meal') { /* 5.13.36 식사 기록 알림(끼니마다 기기당 하나, 매일 반복) */
    await mine(body.hash);
    const meal = String(body.slot || ''); if (!['breakfast', 'lunch', 'dinner'].includes(meal)) throw new HttpError(400, '끼니를 확인해 주세요.');
    if (!env.REST_TIMER) throw new HttpError(503, '알림 예약이 아직 연결되지 않았어요.');
    const stub = env.REST_TIMER.get(env.REST_TIMER.idFromName(`${body.hash}:meal:${meal}`));
    if (body.cancel) { await stub.fetch('https://meal/cancel', {method: 'POST', body: JSON.stringify({cancel: true})}); return {ok: true}; }
    const at = Number(body.at); if (!(at > now && at < now + 2 * 864e5)) throw new HttpError(400, '알림 시각을 확인해 주세요.');
    const label = {breakfast: '아침', lunch: '점심', dinner: '저녁'}[meal];
    await stub.fetch('https://meal/set', {method: 'POST', body: JSON.stringify({hash: body.hash, uid: user.uid, at, meal, body: `${label} 기록 잊지 않으셨죠? 기억나는 것만 적어도 돼요.`})});
    return {ok: true};
  }
  if (path === 'push/supp') { /* 5.13.45 영양제 묶음 알림(묶음마다 기기당 하나, 매일 반복 + 30분 뒤 한 번) */
    await mine(body.hash);
    const id = String(body.id || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new HttpError(400, '묶음을 확인해 주세요.');
    if (!env.REST_TIMER) throw new HttpError(503, '알림 예약이 아직 연결되지 않았어요.');
    const stub = env.REST_TIMER.get(env.REST_TIMER.idFromName(`${body.hash}:supp:${id}`));
    if (body.cancel) { await stub.fetch('https://supp/cancel', {method: 'POST', body: JSON.stringify({cancel: true})}); return {ok: true}; }
    if (body.done) { await stub.fetch('https://supp/done', {method: 'POST', body: JSON.stringify({done: true, doneAt: Number(body.doneAt) || 0})}); return {ok: true}; }
    const at = Number(body.at); if (!(at > now && at < now + 2 * 864e5)) throw new HttpError(400, '알림 시각을 확인해 주세요.');
    await stub.fetch('https://supp/set', {method: 'POST', body: JSON.stringify({hash: body.hash, uid: user.uid, at, supp: id, phase: 'main', body: String(body.body || '영양제 먹을 시간이에요').slice(0, 120)})});
    return {ok: true};
  }
  if (path === 'push/event') { /* 6.15.0 일정 알림(일정마다 기기당 하나, 시각 최대 8개) */
    await mine(body.hash);
    const id = String(body.id || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new HttpError(400, '일정을 확인해 주세요.');
    if (!env.REST_TIMER) throw new HttpError(503, '알림 예약이 아직 연결되지 않았어요.');
    const stub = env.REST_TIMER.get(env.REST_TIMER.idFromName(`${body.hash}:event:${id}`));
    if (body.cancel) { await stub.fetch('https://event/cancel', {method: 'POST', body: JSON.stringify({cancel: true})}); return {ok: true}; }
    const [at, ...ats] = (Array.isArray(body.ats) ? body.ats : []).map(Number).filter(t => t > now && t < now + 62 * 864e5).sort((a, b) => a - b).slice(0, 8);
    if (!at) throw new HttpError(400, '알림 시각을 확인해 주세요.');
    await stub.fetch('https://event/set', {method: 'POST', body: JSON.stringify({hash: body.hash, uid: user.uid, at, ats, event: id, body: String(body.body || '일정이 있어요').slice(0, 120)})});
    return {ok: true};
  }
  if (path === 'push/mute') {
    const room = String(body.roomId || ''); await roomOf(room, token, {projectId: env.FIREBASE_PROJECT_ID, fetchImpl});
    if (body.off) await db.prepare('INSERT OR IGNORE INTO push_mutes (uid, room) VALUES (?1, ?2)').bind(user.uid, room).run();
    else await db.prepare('DELETE FROM push_mutes WHERE uid = ?1 AND room = ?2').bind(user.uid, room).run();
    return {ok: true};
  }
  if (path === 'push/forget') { /* 5.13.59 F-01·F-22: 계정 삭제·로그아웃 — 이 사람(또는 이 기기)의 알림 구독·끄기·받은 알림함을 지운다 */
    const hs = body.hash ? [String(body.hash)] : ((await db.prepare('SELECT hash FROM push_subs WHERE uid = ?1').bind(user.uid).all())?.results || []).map(r => r.hash);
    const ids = l => (Array.isArray(l) ? l : []).map(String).filter(x => /^[A-Za-z0-9_-]{1,40}$/.test(x)).slice(0, 50), supps = ids(body.supps), events = ids(body.events);
    for (const h of hs) { const r = await db.prepare('SELECT uid FROM push_subs WHERE hash = ?1').bind(h).first(); if (r && r.uid !== user.uid) continue;
      /* 6.10.5 덱스 5차 07: 이 기기에 맡긴 식사·영양제 알림 예약도 취소 */if (env.REST_TIMER) for (const name of [...['breakfast', 'lunch', 'dinner'].map(m => `meal:${m}`), ...supps.map(x => `supp:${x}`), ...events.map(x => `event:${x}`)]) { try { await env.REST_TIMER.get(env.REST_TIMER.idFromName(`${h}:${name}`)).fetch('https://x/cancel', {method: 'POST', body: JSON.stringify({cancel: true})}); } catch {} }
      await db.prepare('DELETE FROM push_inbox WHERE hash = ?1').bind(h).run(); await db.prepare('DELETE FROM push_subs WHERE hash = ?1').bind(h).run(); }
    if (!body.hash) { await db.prepare('DELETE FROM push_mutes WHERE uid = ?1').bind(user.uid).run(); await db.prepare('DELETE FROM photo_seen WHERE uid = ?1').bind(user.uid).run(); await db.prepare('DELETE FROM recent_req WHERE uid = ?1').bind(user.uid).run(); }
    return {ok: true, n: hs.length};
  }
  if (path === 'push/mate') {
    /* 5.13.59 F-12: 방 알림은 한 사람 하루 200번, 1분에 10번까지(끝없이 남의 폰을 울리지 못하게) */
    { const day = new Date(now + 9 * 3600_000).toISOString().slice(0, 10), min = `m${Math.floor(now / 60_000)}`;
      for (const [d, cap] of [[day, 200], [min, 10]]) { await db.prepare('INSERT INTO usage_feature (uid, day, feature, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(uid, day, feature) DO UPDATE SET n = n + 1').bind(user.uid, d, 'pushmate').run(); const r = await db.prepare('SELECT n FROM usage_feature WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(user.uid, d, 'pushmate').first(); if ((r?.n || 0) > cap) throw new HttpError(429, '알림을 너무 자주 보냈어요. 잠시 뒤에 다시 보내져요.'); }
      await db.prepare("DELETE FROM usage_feature WHERE uid = ?1 AND feature = 'pushmate' AND day LIKE 'm%' AND day <> ?2").bind(user.uid, min).run(); }
    const roomId = String(body.roomId || ''), room = await roomOf(roomId, token, {projectId: env.FIREBASE_PROJECT_ID, fetchImpl});
    if (!room.members.includes(user.uid)) throw new HttpError(403, '이 방 사람이 아니에요.');
    const who = room.names[user.uid] || '메이트', others = room.members.filter(u => u !== user.uid);
    if (!others.length) return {sent: 0};
    const ph = others.map((_, i) => `?${i + 2}`).join(',');
    /* 6.2.8 50인 방: Workers 무료는 요청 하나에 바깥 호출·D1 쿼리 50번까지 → 20대씩 나눠 보내고 앱이 이어서 부른다(from) */
    const all = (await db.prepare(`SELECT hash, endpoint FROM push_subs WHERE uid IN (${ph}) AND uid NOT IN (SELECT uid FROM push_mutes WHERE room = ?1) ORDER BY hash`).bind(roomId, ...others).all())?.results || [];
    const from = Math.max(0, Math.min(Number(body.from) || 0, 200)), subs = all.slice(from, from + PUSH_PAGE);
    let sent = 0;
    for (const s of subs) if (await deliver(env, s.hash, {id: `mate-${roomId}-${now}`, title: room.name, body: body.kind === 'live' ? `${who}님이 운동을 시작했어요${String(body.gym || '').trim() ? ` · ${String(body.gym).trim().slice(0, 30)}` : ''}` : body.kind === 'text' ? `${who}: ${String(body.text || '').slice(0, 80)}` : `${who}님이 사진을 올렸어요`, tag: `mylogue-mate-${roomId}`, url: `./#mate`}, {fetchImpl, now, endpoint: s.endpoint})) sent++;
    return {sent, next: from + PUSH_PAGE < all.length ? from + PUSH_PAGE : 0};
  }
  throw new HttpError(404, '없는 주소예요.');
}

// 서비스워커가 푸시를 받으면 기기 열쇠(구독 주소의 해시)로 받은 알림을 가져간다(가져가면 지움). 해시는 그 기기만 안다.
export async function pushInbox(hash, env) {
  if (!/^[0-9a-f]{64}$/.test(String(hash || '')) || !env.DB) return [];
  const rows = (await env.DB.prepare('SELECT id, title, body, tag, url FROM push_inbox WHERE hash = ?1 ORDER BY at').bind(hash).all())?.results || [];
  if (rows.length) await env.DB.prepare('DELETE FROM push_inbox WHERE hash = ?1').bind(hash).run();
  return rows;
}
