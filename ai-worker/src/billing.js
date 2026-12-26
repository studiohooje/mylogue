// 7.0.0 준비 — 앱 결제(구글 플레이·애플)는 레브뉴캣(RevenueCat)이 확인하고, 이 서버는 그 결과를 계정 문서 plan에 옮긴다.
// 흐름: 스토어 결제 → 레브뉴캣 → POST /rc-webhook(Authorization = RC_WEBHOOK_AUTH) → 레브뉴캣에 지금 상태를 다시 물음(RC_SECRET_KEY)
//       → Firestore users/{uid} plan·planBy='store'·planUntil(서비스 계정 FIREBASE_SA). 웹훅 내용은 믿지 않고 상태만 다시 묻는다(순서 뒤바뀜·위조 대비).
// 비밀값 3개(RC_WEBHOOK_AUTH·RC_SECRET_KEY·FIREBASE_SA)는 대표님이 `wrangler secret put`으로만 넣는다.
import {importKey, json64, b64url} from './kakao.js';

export const ENTITLEMENT = 'plus';
const UID = /^(kakao:\d{1,20}|[A-Za-z0-9]{20,128})$/;
const sameText = (a, b) => { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// 레브뉴캣 구독자 정보 → {plus, until(ms|null)}
export function entitlementOf(subscriber, now = Date.now()) {
  const e = subscriber?.entitlements?.[ENTITLEMENT];
  if (!e) return {plus: false, until: null};
  const until = e.expires_date ? Date.parse(e.expires_date) : null; // null = 기한 없음
  return {plus: until === null || until > now, until};
}

// 서비스 계정 → 구글 접속 표(scope마다). 알림(FCM)도 같이 씀
export async function googleToken(sa, fetchImpl, now, scope = 'https://www.googleapis.com/auth/datastore') {
  const iat = Math.floor(now / 1000), head = json64({alg: 'RS256', typ: 'JWT'});
  const body = json64({iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600});
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await importKey(sa.private_key), new TextEncoder().encode(`${head}.${body}`));
  const r = await fetchImpl('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${b64url(sig)}`})});
  if (!r.ok) throw Error('google token ' + r.status);
  return (await r.json()).access_token;
}

// 반환: {status, body}. 레브뉴캣은 200이 아니면 다시 보내 주므로 일시 오류는 500.
export async function rcWebhook(request, {env, fetchImpl = fetch, now = Date.now()}) {
  if (!env.RC_WEBHOOK_AUTH || !env.RC_SECRET_KEY || !env.FIREBASE_SA) return {status: 503, body: {ok: false, error: 'not configured'}};
  if (!sameText(request.headers.get('authorization'), env.RC_WEBHOOK_AUTH)) return {status: 401, body: {ok: false}};
  let ev; try { ev = (await request.json())?.event; } catch { return {status: 400, body: {ok: false}}; }
  const uid = String(ev?.app_user_id || '');
  if (ev?.type === 'TEST' || !UID.test(uid)) return {status: 200, body: {ok: true, skipped: true}}; // 익명 구매자($RCAnonymousID)는 로그인 후 다시 옴
  let sa; try { sa = JSON.parse(env.FIREBASE_SA); } catch { return {status: 503, body: {ok: false}}; }
  const rc = await fetchImpl(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {headers: {authorization: `Bearer ${env.RC_SECRET_KEY}`}});
  if (!rc.ok) return {status: 500, body: {ok: false, error: 'rc ' + rc.status}};
  const {plus, until} = entitlementOf((await rc.json())?.subscriber, now);
  const token = await googleToken(sa, fetchImpl, now);
  const doc = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
  const cur = await fetchImpl(doc, {headers: {authorization: `Bearer ${token}`}});
  if (cur.status === 404) return {status: 200, body: {ok: true, skipped: 'no account'}}; // 탈퇴한 계정을 되살리지 않음
  if (!cur.ok) return {status: 500, body: {ok: false, error: 'fs ' + cur.status}};
  const f = (await cur.json())?.fields || {};
  // 운영자가 직접 준 플러스(planBy가 운영자)는 결제가 끝나도 내리지 않는다
  // 6.10.5 덱스 5차 09: 결제가 '시작'될 때도 store로 바꾸지 않는다(바꾸면 나중에 구독이 끝날 때 운영자가 준 플러스까지 내려감)
  if (f.plan?.stringValue === 'plus' && f.planBy?.stringValue !== 'store') return {status: 200, body: {ok: true, kept: 'admin'}};
  const fields = {plan: {stringValue: plus ? 'plus' : 'free'}, planBy: {stringValue: 'store'}, planAt: {timestampValue: new Date(now).toISOString()}, planUntil: until === null ? {nullValue: null} : {timestampValue: new Date(until).toISOString()}};
  const mask = Object.keys(fields).map(k => `updateMask.fieldPaths=${k}`).join('&');
  const w = await fetchImpl(`${doc}?${mask}&currentDocument.exists=true`, {method: 'PATCH', headers: {authorization: `Bearer ${token}`, 'content-type': 'application/json'}, body: JSON.stringify({fields})});
  if (!w.ok) return {status: 500, body: {ok: false, error: 'fs write ' + w.status}};
  return {status: 200, body: {ok: true, plus}};
}
