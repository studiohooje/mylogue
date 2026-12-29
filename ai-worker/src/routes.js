// 4.17.0 AI 서버 기능별 처리: 계정 상태(승인·플러스), 기능별 하루 한도, 같은 사진 재시도·인식 실패 미차감, 가짜 AI.
// 대표님 방침: 인식에 실패한 사진은 횟수에서 빼지 않음, 같은 사진 재시도 미차감, 한도에 닿아도 손 기록은 계속.
import {ADMIN_UIDS, ADMIN_EMAILS} from '../../app/admin.js';
import {pushRoute, pushInbox} from './push.js';
import {HttpError, verifyIdToken, googleKeys, useQuota, readInput, buildMessages, corsHeaders, SYSTEM, LIMITS} from './handler.js';
import {mateRoute, storedBytes, totalCapBytes} from './mate.js';
import {kakaoRoute, customToken} from './kakao.js';
import {rcWebhook} from './billing.js';
import {saveError, recentErrors} from './errlog.js';
import {OVER_FEATURES, PLUS_OVER, flagOver, listOver, unlockOver} from './overuse.js';
// 플러스가 숨은 하루 한도를 넘으면: 운영자에게 알리고(over_flag) '확인 뒤 다시 열어 드릴게요'로 안내
async function guardOver(p, {env, user, day, feature, plus}) {
  try { return await p; } catch (e) {
    if (e?.status === 429 && plus && OVER_FEATURES.includes(feature)) { await flagOver(env.DB, {uid: user.uid, email: user.email || '', day, feature, n: limitOf(env, feature, true)}).catch(() => {}); throw new HttpError(429, PLUS_OVER); }
    throw e;
  }
}
// 5.20.0 대표님(필라이즈 비교 B4): 사용자가 고른 코치 말투(반말·길게). 기본은 존댓말·짧게라 아무것도 덧붙이지 않는다
export const toneNote = body => { const t = body?.tone || {}; const a = []; if (t.casual === true) a.push('반말로(친구처럼 ~해, ~야). 그래도 다정하게'); if (t.long === true) a.push('조금 더 자세히(4~7문장)'); return a.length ? `\n\n사용자가 고른 말투: ${a.join(', ')}. 위 안전 규칙은 그대로 지킨다.` : ''; };
import {REVIEW_SYSTEM, CHAT_SYSTEM, RECIPE_SYSTEM, CONVERSE_SYSTEM, INSIGHT_SYSTEM, fakeAnswer, MACHINE_SYSTEM, GRIP_SYSTEM, INBODY_SYSTEM, SCALE_SYSTEM} from './prompts.js';
import {assertEnabled, assertBodySize, readJsonLimited, rateLimit, rejectDuplicate, useGlobalBudget, refundGlobal, settleCost, safeNum, guardValue, GLOBAL_UID, MAX_OUTPUT_TOKENS} from './guards.js';
// Fable H-1: 숫자 설정은 모두 safeNum으로(글자가 섞여도 꺼지지 않게)
const prevDay = d => new Date(Date.parse(`${d}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
export const dailyLimit = env => safeNum(env.DAILY_LIMIT, 30);
export const monthlyCapWon = env => safeNum(env.MONTHLY_COST_WON, 700);

/* 5.13.21 대표님: 사진 한 장 볼 때마다 Firebase에서 승인 여부를 읽어 하루 한도를 씀 → 결과를 이 서버에 잠깐 기억(승인 10분, 미승인 1분, 오류는 기억 안 함) */
const acctCaches = new WeakMap(); /* 연결(fetch)마다 따로 — 실제 서버는 하나, 시험은 시험마다 */
export async function accountOf(user, token, {projectId, fetchImpl = fetch, plusAll = false, now = Date.now()}) {
  const admin = ADMIN_UIDS.includes(user.uid) || (user.emailVerified && ADMIN_EMAILS.includes(user.email));
  if (admin) return {approved: true, plus: true, admin: true};
  let acctCache = acctCaches.get(fetchImpl); if (!acctCache) { acctCache = new Map(); acctCaches.set(fetchImpl, acctCache); }
  const ck = `${user.uid}|${plusAll ? 1 : 0}`, hit = acctCache.get(ck);
  if (hit && hit.until > now) return hit.acct;
  const acct = await readAccount(user, token, {projectId, fetchImpl, plusAll});
  acctCache.set(ck, {acct, until: now + (acct.approved ? 10 * 60_000 : 60_000)});
  if (acctCache.size > 5000) acctCache.clear();
  return acct;
}
async function readAccount(user, token, {projectId, fetchImpl, plusAll}) {
  const r = await fetchImpl(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`, {headers: {authorization: `Bearer ${token}`}});
  if (r.status === 404 || r.status === 403) return {approved: false, plus: false, admin: false};
  if (!r.ok) throw new HttpError(503, '계정 확인 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.');
  const doc = await r.json(), approved = doc?.fields?.status?.stringValue === 'approved';
  const until = doc?.fields?.planUntil?.timestampValue, lapsed = doc?.fields?.planBy?.stringValue === 'store' && until && Date.parse(until) + 3 * 864e5 < Date.now(); // 결제 기한 + 사흘 여유(웹훅 늦음 대비)
  return {approved, plus: approved && (plusAll || (doc?.fields?.plan?.stringValue === 'plus' && !lapsed)), admin: false};
}
// 기능별 하루 한도: LIMIT_X = "무료/플러스"
export const FEATURES = Object.freeze({parse: 'DAILY_LIMIT', photo: 'LIMIT_PHOTO', review: 'LIMIT_REVIEW', chat: 'LIMIT_CHAT', recipe: 'LIMIT_RECIPE', insight: 'LIMIT_INSIGHT', scale: 'LIMIT_SCALE', scaledetect: 'LIMIT_SCALE_DETECT'});
const FEATURE_NAME = {scale: '체중계 읽기', scaledetect: '체중계 알아보기', photo: '사진 기록', review: 'AI 주간 리뷰', chat: 'AI에게 묻기', recipe: '레시피 자동 분해', insight: 'AI 인사이트'};
const topic = w => { const c = String(w).slice(-1).charCodeAt(0); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '은' : '는'); };
export function limitOf(env, feature, plus) {
  /* 5.13.38 대표님(플러스 점검 D): AI 입력(말·글)도 무료/플러스를 나눔 — LIMIT_PARSE='무료/플러스'(없으면 예전처럼 DAILY_LIMIT 하나) */if (feature === 'parse') { if (!env.LIMIT_PARSE) return dailyLimit(env); const [f, pl] = String(env.LIMIT_PARSE).split('/').map(v => safeNum(v, 0)); return plus ? pl : f; }
  const [free, paid] = String(env[FEATURES[feature]] || '0/0').split('/').map(v => safeNum(v, 0));
  return plus ? paid : free;
}
export async function refundFeature(db, uid, day, feature) {
  await db.prepare('UPDATE usage_feature SET n = MAX(0, n - 1) WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(uid, day, feature).first();
}
export async function useFeature(db, uid, day, feature, limit) {
  if (limit <= 0) throw new HttpError(402, `${topic(FEATURE_NAME[feature] || '이 기능')} 플러스에서 쓸 수 있어요.`);
  const row = await db.prepare('INSERT INTO usage_feature (uid, day, feature, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(uid, day, feature) DO UPDATE SET n = n + 1 RETURNING n').bind(uid, day, feature).first();
  const n = Number(row?.n || 0);
  if (n > limit) { await refundFeature(db, uid, day, feature); throw new HttpError(429, `오늘 ${topic(FEATURE_NAME[feature] || 'AI')} ${limit}번까지 쓸 수 있어요. 손으로 기록하는 건 계속할 수 있어요.`); }
  return {used: n, left: Math.max(0, limit - n)};
}
// 4.27.0 전수검사 S-02: '실패하면 횟수 돌려주기'와 별개로, AI를 실제로 부른 시도는 돌려주지 않고 센다.
// 기능별 하루 한도의 3배(무료 말 기록은 한도와 같게 이미 돌려주지 않음)를 넘으면 AI를 부르지 않는다.
export const ATTEMPT_FACTOR = 3;
export const MEAL_FREE_TURNS = 3; // 5.18.21 대표님: 식사 1건 안 고쳐 말하기 무료 횟수
export async function useAttempt(db, uid, day, feature, limit) {
  const cap = Math.max(1, Number(limit) || 0) * ATTEMPT_FACTOR;
  const row = await db.prepare('INSERT INTO usage_feature (uid, day, feature, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(uid, day, feature) DO UPDATE SET n = n + 1 RETURNING n').bind(uid, day, `try:${feature}`).first();
  const n = Number(row?.n || 0);
  if (n > cap) throw new HttpError(429, '오늘은 AI를 여러 번 다시 시도해서 더 부를 수 없어요. 내일 다시 해 주세요. 손으로 기록하는 건 계속할 수 있어요.');
  return n;
}
// 4.27.0 전수검사 B-10: 사업계획의 'AI 원가 상한 1인 월 700원'을 코드로. 부를 때마다 기능별 추정 원가(COST_WON)를 월 누적에 더하고,
// 상한(MONTHLY_COST_WON)을 넘으면 그 달은 AI를 부르지 않는다. 금액은 0.1원 단위 정수로 usage_feature(day=YYYY-MM, feature='cost')에 둔다.
// 추정 원가는 공식 가격표 기반 계산(전수조사 보고서)이고, 실제 청구서와 비교해 wrangler.toml에서 고친다.
export const DEFAULT_COST_WON = Object.freeze({parse: 2, photo: 2.5, chat: 2, recipe: 2, review: 40, insight: 4, scale: 1, scaledetect: 1}) // 4.29.x 비용 예측 보고서(2026-11-25): Haiku 5.5 실제 1회 약 1.6~1.8원, 리뷰(Sonnet) 약 39원에 여유;
export function costOf(env, feature) {
  const table = {...DEFAULT_COST_WON};
  for (const part of String(env.COST_WON || '').split(',')) { const [k, v] = part.split(':').map(s => s.trim()); if (k in table && Number.isFinite(Number(v)) && Number(v) >= 0) table[k] = Number(v); }
  return table[feature] ?? 1;
}
export async function useMonthlyBudget(db, uid, month, won, capWon) {
  const cap = Math.round(Number(capWon) * 10), add = Math.max(1, Math.ceil(Number(won) * 10));
  if (!(cap > 0)) return null; // 0이나 빈 값이면 상한 없음(운영자가 일부러 끈 경우)
  const row = await db.prepare('INSERT INTO usage_feature (uid, day, feature, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(uid, day, feature) DO UPDATE SET n = n + excluded.n RETURNING n').bind(uid, month, 'cost', add).first();
  const n = Number(row?.n || 0);
  if (n > cap) {
    await db.prepare('UPDATE usage_feature SET n = MAX(0, n - ?1) WHERE uid = ?2 AND day = ?3 AND feature = ?4').bind(add, uid, month, 'cost').first();
    throw new HttpError(429, '이번 달 AI 사용량이 많아 다음 달 1일에 다시 열려요. 손으로 기록하는 건 계속할 수 있어요.');
  }
  return {usedWon: n / 10, capWon: cap / 10};
}
// 같은 사진: 하루에 같은 해시는 처음 한 번만 센다. 3번 넘게 보내면 막는다(사진은 저장하지 않고 해시만).
export async function photoSeen(db, uid, day, hash) {
  const row = await db.prepare('INSERT INTO photo_seen (uid, day, hash, tries) VALUES (?1, ?2, ?3, 1) ON CONFLICT(uid, day, hash) DO UPDATE SET tries = tries + 1 RETURNING tries').bind(uid, day, hash).first();
  const tries = Number(row?.tries || 1);
  if (tries > 3) throw new HttpError(429, '같은 사진을 여러 번 보냈어요. 다시 찍어서 보내 주세요.');
  return tries > 1;
}
export async function sha256(text) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
export const recordsIn = text => { const s = String(text || ''); const m = s.match(/```(?:json|mylogue)?\s*([\s\S]*?)```/) || s.match(/(\{[\s\S]*\})/); try { const j = JSON.parse(m?.[1] || ''); return Array.isArray(j?.records) ? j.records.length : 0; } catch { return 0; } };

// deps: {env, fetchImpl, callModel(messages, {model, system, feature, effort, maxTokens}) → {text, stopReason, model}, now}
// (예전 이름 callClaude도 받는다. 어느 회사 모델을 부를지는 index.js/providers.js가 AI_PROVIDER로 정한다)
export async function route(request, deps) {
  const {env} = deps, allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = request.headers.get('origin') || '', cors = corsHeaders(origin, allowed);
  const reply = (status, body) => new Response(JSON.stringify(body), {status, headers: {...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  const path = new URL(request.url).pathname.replace(/^\//, '');
  // 5.0.1 카카오 로그인(브라우저가 직접 오가는 주소라 GET)
  if (request.method === 'GET' && (path === 'kakao/start' || path === 'kakao/callback')) return kakaoRoute(path, request, {env, fetchImpl: deps.fetchImpl, now: deps.now ? deps.now() : Date.now()});
  // 7.0.0 준비: 레브뉴캣 결제 알림(서버끼리, 출처 검사 대신 Authorization 비밀값)
  if (request.method === 'POST' && path === 'rc-webhook') { const r = await rcWebhook(request, {env, fetchImpl: deps.fetchImpl, now: deps.now ? deps.now() : Date.now()}); return new Response(JSON.stringify(r.body), {status: r.status, headers: {'content-type': 'application/json'}}); }
  // 7.0.0 준비(전체 검사 🟠): 이 PC의 AI 도구에 내 로그인 열쇠 대신 '초안 전용(bridge)' 로그인을 만들어 준다. 규칙이 기록 읽기·초안 쓰기만 허락한다
  if (request.method === 'POST' && path === 'bridge/token') {
    try {
      if (!origin || !allowed.includes(origin)) throw new HttpError(403, '허용되지 않은 곳에서 온 요청이에요.');
      const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const now = deps.now ? deps.now() : Date.now();
      const user = await verifyIdToken(token, {projectId: env.FIREBASE_PROJECT_ID, keys: await googleKeys(deps.fetchImpl, now), now});
      const acct = await accountOf(user, token, {projectId: env.FIREBASE_PROJECT_ID, fetchImpl: deps.fetchImpl, plusAll: env.PLUS_ALL === '1'});
      if (!acct.approved) throw new HttpError(403, '이용 승인 후 쓸 수 있어요.');
      let sa = null; try { sa = JSON.parse(env.FIREBASE_SA || ''); } catch {}
      if (!sa?.private_key) throw new HttpError(503, 'AI 도구 연결을 아직 준비 중이에요.');
      return reply(200, {customToken: await customToken(sa, user.uid, {bridge: true}, now)});
    } catch (error) {
      if (error instanceof HttpError) return reply(error.status, {error: error.message});
      console.error(error);
      return reply(502, {error: 'AI 도구 연결을 만들지 못했어요.'});
    }
  }
  if (request.method === 'GET' && path === 'health') return reply(200, {ok: true, fake: env.FAKE_AI === '1'});
  // 6.2.8 오류 자동 수집: 로그인 없이(로그인 전 화면 오류도), 허용된 곳에서 온 작은 요약만
  if (request.method === 'POST' && path === 'errlog') {
    if (!origin || !allowed.includes(origin)) return reply(403, {ok: false});
    try { const text = await request.text(); if (text.length > 2000) return reply(413, {ok: false}); await saveError(env.DB, JSON.parse(text), deps.now ? deps.now() : Date.now()); } catch {}
    return reply(200, {ok: true});
  }
  // 5.13.34 서버 알림(웹 푸시). 받은 알림함은 기기 열쇠로만(로그인 없이 서비스워커가 가져감)
  if (request.method === 'GET' && path === 'push/inbox') return reply(200, {items: await pushInbox(new URL(request.url).searchParams.get('h'), env)});
  if (request.method === 'POST' && ['push/subscribe', 'push/unsubscribe', 'push/forget', 'push/rest', 'push/mate', 'push/mute', 'push/meal', 'push/supp', 'push/event', 'push/test'].includes(path)) {
    try {
      if (origin && !allowed.includes(origin)) throw new HttpError(403, '허용되지 않은 곳에서 온 요청이에요.');
      const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const now = deps.now ? deps.now() : Date.now();
      const user = await verifyIdToken(token, {projectId: env.FIREBASE_PROJECT_ID, keys: await googleKeys(deps.fetchImpl, now), now});
      return reply(200, await pushRoute(path, request, {env, user, token, fetchImpl: deps.fetchImpl, now}));
    } catch (error) {
      if (error instanceof HttpError) return reply(error.status, {error: error.message});
      console.error(error);
      return reply(502, {error: '알림을 처리하지 못했어요.'});
    }
  }
  // 5.0.0 로그메이트 사진(R2). AI를 부르지 않으므로 AI 끄기 스위치·비용 장부와 따로.
  if (request.method === 'POST' && ['mate/upload', 'mate/photo', 'mate/delete'].includes(path)) {
    try {
      if (origin && !allowed.includes(origin)) throw new HttpError(403, '허용되지 않은 곳에서 온 요청이에요.');
      const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const now = deps.now ? deps.now() : Date.now();
      const user = await verifyIdToken(token, {projectId: env.FIREBASE_PROJECT_ID, keys: await googleKeys(deps.fetchImpl, now), now});
      const acct = await accountOf(user, token, {projectId: env.FIREBASE_PROJECT_ID, fetchImpl: deps.fetchImpl, plusAll: env.PLUS_ALL === '1'});
      if (!acct.approved) throw new HttpError(403, '이용 승인 후 쓸 수 있어요.');
      reply.cors = cors;
      return await mateRoute(path, request, {env, user, token, fetchImpl: deps.fetchImpl, now, reply});
    } catch (error) {
      if (error instanceof HttpError) return reply(error.status, {error: error.message});
      console.error(error);
      return reply(502, {error: '사진을 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'});
    }
  }
  if (request.method !== 'POST' || !['parse', 'review', 'chat', 'recipe', 'converse', 'me', 'insight', 'machine', 'inbody', 'scale', 'unlock'].includes(path)) return reply(404, {error: '없는 주소예요.'});
  try {
    if (origin && !allowed.includes(origin)) throw new HttpError(403, '허용되지 않은 곳에서 온 요청이에요.');
    // 4.29.x 불필요한 호출 막기 ①② — 로그인 확인·JSON 읽기 전에 값싼 것부터
    if (path !== 'me') assertEnabled(env);
    assertBodySize(request, env);
    const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const now = deps.now ? deps.now() : Date.now();
    const user = await verifyIdToken(token, {projectId: env.FIREBASE_PROJECT_ID, keys: await googleKeys(deps.fetchImpl, now), now});
    let acct = await accountOf(user, token, {projectId: env.FIREBASE_PROJECT_ID, fetchImpl: deps.fetchImpl, plusAll: env.PLUS_ALL === '1'});
    if (!acct.approved) throw new HttpError(403, '이용 승인 후 쓸 수 있어요.');
    const body = await readJsonLimited(request, env);
    const realAdmin = acct.admin; // 4.29.x 비용 알림은 '일반으로 보기' 중에도 운영자에게 보여 준다
    // 4.29.0 슈퍼관리자가 앱에서 '일반 사용자'로 보기를 켰으면, 서버도 일반 사용자 권한·하루 한도로 시험한다(낮추기만 가능)
    if (acct.admin && body?.viewPlan === 'free') acct = {...acct, plus: false, admin: false};
    const day = new Date(now + 9 * 3600_000).toISOString().slice(0, 10); // 한국 날짜 기준
    const month = day.slice(0, 7);
    // 4.29.x ③ 사람별 속도 제한(운영자도 넉넉한 상한) ④ 같은 내용 되풀이 막기('me'는 값싸서 속도 제한만)
    await rateLimit(env.DB, user.uid, now, env, {admin: acct.admin});
    if (path !== 'me') { const {now: _n, today: _t, ...same} = body || {}; await rejectDuplicate(env.DB, user.uid, await sha256(`${path}|${JSON.stringify(same)}`), now, env); }
    const callModel = deps.callModel || deps.callClaude;
    const callAI = (messages, opts) => env.FAKE_AI === '1' ? Promise.resolve({text: fakeAnswer(opts.system === CONVERSE_SYSTEM ? 'converse' : opts.system === MACHINE_SYSTEM ? 'machine' : opts.system === INBODY_SYSTEM ? 'inbody' : opts.system === SCALE_SYSTEM ? 'scale' : opts.feature, opts.input) , stopReason: 'end_turn', model: 'fake'}) : callModel(messages, {...opts, maxTokens: opts.maxTokens || MAX_OUTPUT_TOKENS[opts.system === CONVERSE_SYSTEM ? 'converse' : opts.feature] || 1500});
    // 운영자 계정은 시험이 많아 시도·월 상한에서 뺀다(하루 한도는 그대로).
    // Fable M-1: 운영자도 시도 상한(하루 한도의 3배)은 지킨다 — 돌려받기를 끝없이 받아 무한히 부르지 않게. 월 상한만 운영자 예외.
    const guard = async (feature, limit) => { await useAttempt(env.DB, user.uid, day, feature, limit); if (acct.admin) return; await useMonthlyBudget(env.DB, user.uid, month, costOf(env, feature), monthlyCapWon(env)); };
    const call = async (messages, opts) => {
      // ⑤ 서비스 전체 예산은 운영자도 예외 없음(가짜 AI는 비용이 없으니 세지 않음)
      try { await guard(opts.feature, opts.limit); if (env.FAKE_AI !== '1') await useGlobalBudget(env.DB, day, month, costOf(env, opts.feature), env, {free: !acct.plus && !acct.admin}); }
      catch (e) { if (opts.feature !== 'parse' && !opts.repeat) await refundFeature(env.DB, user.uid, day, opts.feature); throw e; }
      /* 5.13.59 F-09·T-05: AI 회사가 바쁘거나 실패하면(예외) 오늘 횟수·개인 월 상한·서비스 전체 예산을 돌려준다(시도 상한은 그대로 셈) */
      let out;
      try { out = await callAI(messages, opts); }
      catch (e) {
        const won = costOf(env, opts.feature);
        try { if (!opts.repeat) await refundFeature(env.DB, user.uid, day, opts.feature); if (!acct.admin) await env.DB.prepare('UPDATE usage_feature SET n = MAX(0, n - ?1) WHERE uid = ?2 AND day = ?3 AND feature = ?4').bind(Math.max(1, Math.ceil(won * 10)), user.uid, month, 'cost').first(); if (env.FAKE_AI !== '1') await refundGlobal(env.DB, day, month, won, {free: !acct.plus && !acct.admin}); } catch {}
        throw e;
      }
      /* T-04: 답이 너무 길어 끊겼으면(max_tokens) 반쯤 된 답을 쓰지 않는다 — 횟수는 돌려주고 알린다 */
      if (out?.stopReason === 'max_tokens' && opts.feature !== 'parse') { try { if (!opts.repeat) await refundFeature(env.DB, user.uid, day, opts.feature); } catch {} throw new HttpError(502, 'AI 답이 너무 길어 끊겼어요. 잠시 뒤 다시 해 주세요(오늘 횟수는 돌려드렸어요).'); }
      // Fable H-2: 실제 사용량으로 장부 맞추기(추정보다 더 든 만큼 더함)
      if (env.FAKE_AI !== '1') await settleCost(env.DB, {uid: user.uid, day, month, admin: acct.admin}, costOf(env, opts.feature), out.model || opts.model, out.usage, env);
      return out;
    };
    const model = env.MODEL || 'claude-haiku-5-5';
    // 운영자: 과다 사용으로 막힌 플러스 사용자 풀어 주기(그날 그 기능 횟수 0으로)
    if (path === 'unlock') {
      if (!realAdmin) throw new HttpError(403, '운영자만 할 수 있어요.');
      const uid = String(body?.uid || ''), d = String(body?.day || ''), feature = String(body?.feature || '');
      if (!/^[A-Za-z0-9]{1,128}$/.test(uid) || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !OVER_FEATURES.includes(feature)) throw new HttpError(400, '풀어 줄 대상을 확인해 주세요.');
      await unlockOver(env.DB, {uid, day: d, feature});
      return reply(200, {ok: true});
    }
    if (path === 'me') {
      const row = await env.DB.prepare('SELECT n FROM usage_feature WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(user.uid, month, 'cost').first(); const cap = Number(monthlyCapWon(env));
      // 4.29.x 운영자에게만 서비스 전체 사용 금액(장부, 원)과 알림 기준. ALERT_MONTHLY_WON이 없으면 전체 월 상한을 기준으로.
      let global = null;
      if (realAdmin) {
        const g = async key => Number((await env.DB.prepare('SELECT n FROM usage_feature WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(GLOBAL_UID, key, 'cost').first())?.n || 0) / 10;
        const monthlyCap = guardValue(env, 'GLOBAL_MONTHLY_COST_WON');
        global = {day, month, dayWon: await g(day), monthWon: await g(month), dailyCap: guardValue(env, 'GLOBAL_DAILY_COST_WON'), monthlyCap, alertWon: safeNum(env.ALERT_MONTHLY_WON, monthlyCap, {allowZero: false}), errors: await recentErrors(env.DB).catch(() => null), store: {used: await storedBytes(env.DB).catch(() => 0), cap: totalCapBytes(env)}, overs: await listOver(env.DB, [day, prevDay(day)]).catch(() => [])};
      }
      return reply(200, {plus: acct.plus, admin: acct.admin, fake: env.FAKE_AI === '1', limits: Object.fromEntries(Object.keys(FEATURES).map(f => [f, limitOf(env, f, acct.plus)])), month: cap > 0 && !acct.admin ? {usedPct: Math.min(100, Math.round(Number(row?.n || 0) / (cap * 10) * 100))} : null, global});
    }
    // 4.28.x 'AI 기록' 대화: 앞의 대화(최근 10턴, 글만)를 함께 보내고, 마지막 사용자 말에 사진·기록 요약을 붙인다.
    // 횟수: 사진이 있으면 사진 한도, 없으면 말 기록 한도(무료도 기록은 되고, 묻기는 지시문이 플러스 안내로 답함).
    if (path === 'converse') {
     const hist = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
     const turns = hist.map(m => ({role: m?.role === 'assistant' ? 'assistant' : 'user', text: String(m?.text || '').trim().slice(0, 1500)})).filter(m => m.text);
     const last = turns.at(-1);
     const input = readInput({...body, text: last?.role === 'user' ? last.text : ''});
     const feature = input.images.length ? 'photo' : 'parse';
     let quota;
     /* 5.18.21 대표님: 식사 1건 = 1회. 사진을 보내며 연 식사(mealSession)는 그날 고쳐 말하기 MEAL_FREE_TURNS번까지 차감하지 않는다.
        세션은 사진 차감이 된 요청만 만들 수 있고(같은 id를 다시 쓰면 0부터), 답에 기록이 없어도 무료 1번을 쓴다. */
     const sid = /^[a-z0-9]{6,40}$/.test(String(body?.mealSession || '')) ? `ms:${body.mealSession}` : '';
     let freeLeft = null;
     if (feature === 'photo') { quota = await guardOver(useFeature(env.DB, user.uid, day, 'photo', limitOf(env, 'photo', acct.plus)), {env, user, day, feature: 'photo', plus: acct.plus}); }
     else {
      const row = sid ? await env.DB.prepare('UPDATE usage_feature SET n = n + 1 WHERE uid = ?1 AND day = ?2 AND feature = ?3 RETURNING n').bind(user.uid, day, sid).first() : null;
      const used = Number(row?.n || 0);
      if (row && used <= MEAL_FREE_TURNS) { quota = {left: null}; freeLeft = MEAL_FREE_TURNS - used; }
      else quota = await guardOver(useQuota(env.DB, user.uid, day, limitOf(env, 'parse', acct.plus)), {env, user, day, feature: 'parse', plus: acct.plus});
     }
     const msgs = turns.slice(0, -1).map(t => ({role: t.role, content: t.text}));
     while (msgs.length && msgs[0].role !== 'user') msgs.shift();
     const lastMsg = buildMessages(input)[0];
     lastMsg.content.at(-1).text = `<plan>${acct.plus ? 'plus' : 'free'}</plan>\n` + lastMsg.content.at(-1).text;
     const merged = [];
     for (const m of [...msgs, lastMsg]) { if (merged.length && merged.at(-1).role === m.role) { const prev = merged.at(-1); prev.content = [...(typeof prev.content === 'string' ? [{type: 'text', text: prev.content}] : prev.content), ...(typeof m.content === 'string' ? [{type: 'text', text: m.content}] : m.content)]; } else merged.push(m); }
     const out = await call(merged, {model, system: CONVERSE_SYSTEM, feature: feature === 'photo' ? 'photo' : 'parse', input: {...input, text: input.text}, effort: 'low', limit: feature === 'photo' ? limitOf(env, 'photo', acct.plus) : limitOf(env, 'parse', acct.plus) + limitOf(env, 'photo', acct.plus) * MEAL_FREE_TURNS}); // 무료 고쳐 말하기도 시도 상한 안에 들게
     if (out.stopReason === 'refusal') { if (feature === 'photo') await refundFeature(env.DB, user.uid, day, 'photo'); throw new HttpError(422, 'AI가 이 내용을 정리하지 못했어요. 표현을 바꿔 다시 해 주세요.'); }
     // 사진을 보냈는데 기록을 하나도 못 만들었으면 사진 1회를 돌려준다(parse와 같게)
     if (feature === 'photo' && sid && recordsIn(out.text) === 0) { await refundFeature(env.DB, user.uid, day, 'photo'); return reply(200, {text: out.text, model: out.model, left: (quota.left ?? 0) + 1, refunded: true}); }
     /* 6.3.1 대표님 조건: 칸 주제 밖 질문은 짧게 거절하고 하루 횟수에서 빼지 않는다(시도 상한 useAttempt는 그대로 세서 무한정 부를 수는 없음) */
     if (/^\s*\[주제밖\]/.test(out.text)) {
      if (feature === 'photo') await refundFeature(env.DB, user.uid, day, 'photo');
      else if (quota.left != null) await env.DB.prepare('UPDATE usage SET n = MAX(0, n - 1) WHERE uid = ?1 AND day = ?2').bind(user.uid, day).first();
      return reply(200, {text: out.text.replace(/^\s*\[주제밖\]\s*/, ''), model: out.model, offTopic: true, left: quota.left == null ? null : quota.left + 1, refunded: true});
     }
     /* 검토 지적: 사진값을 돌려받은 요청(기록 0개·거절·오류)은 식사를 열지 않는다 — 기록이 나온 사진만 무료 고쳐 말하기를 연다 */
     if (feature === 'photo' && sid) { await env.DB.prepare('INSERT INTO usage_feature (uid, day, feature, n) VALUES (?1, ?2, ?3, 0) ON CONFLICT(uid, day, feature) DO UPDATE SET n = 0').bind(user.uid, day, sid).first(); freeLeft = MEAL_FREE_TURNS; }
     return reply(200, {text: out.text, model: out.model, left: quota.left, ...(freeLeft != null ? {freeLeft} : {})});
    }
    if (path === 'parse') {
      const input = readInput(body), feature = input.images.length ? 'photo' : 'parse';
      let quota, repeat = false;
      if (feature === 'photo') { repeat = await photoSeen(env.DB, user.uid, day, await sha256(input.images.map(i => i.data).join('|'))); quota = repeat ? {left: null} : await guardOver(useFeature(env.DB, user.uid, day, 'photo', limitOf(env, 'photo', acct.plus)), {env, user, day, feature: 'photo', plus: acct.plus}); }
      else quota = await guardOver(useQuota(env.DB, user.uid, day, limitOf(env, 'parse', acct.plus)), {env, user, day, feature: 'parse', plus: acct.plus});
      const out = await call(buildMessages(input), {model, system: SYSTEM, feature, input, repeat, effort: 'low', limit: feature === 'photo' ? limitOf(env, 'photo', acct.plus) : limitOf(env, 'parse', acct.plus)});
      if (out.stopReason === 'refusal') { if (feature === 'photo' && !repeat) await refundFeature(env.DB, user.uid, day, 'photo'); throw new HttpError(422, 'AI가 이 내용을 정리하지 못했어요. 표현을 바꿔 다시 해 주세요.'); }
      if (out.stopReason === 'max_tokens') throw new HttpError(422, '내용이 너무 길어요. 나눠서 보내 주세요.');
      if (feature === 'photo' && !repeat && recordsIn(out.text) === 0) { await refundFeature(env.DB, user.uid, day, 'photo'); return reply(200, {text: out.text, model: out.model, left: (quota.left ?? 0) + 1, refunded: true}); }
      return reply(200, {text: out.text, model: out.model, left: quota.left});
    }
    // 2026-11-27 인바디 결과지 읽기: 사진 한 장 → 9개 숫자(기록은 앱에서 사람이 확인 후 저장). 사진 한도를 같이 쓰고, 못 읽으면 차감 안 함.
    if (path === 'inbody') {
      const input = readInput({...body, text: ''});
      if (!input.images.length) throw new HttpError(400, '결과지 사진을 찍어 주세요.');
      const quota = await guardOver(useFeature(env.DB, user.uid, day, 'photo', limitOf(env, 'photo', acct.plus)), {env, user, day, feature: 'photo', plus: acct.plus});
      const content = [{type: 'image', source: {type: 'base64', media_type: input.images[0].media_type, data: input.images[0].data}}, {type: 'text', text: '이 인바디 결과지의 숫자를 읽어 줘.'}];
      const out = await call([{role: 'user', content}], {model, system: INBODY_SYSTEM, feature: 'photo', input: {...input, feature: 'inbody'}, effort: 'low', limit: limitOf(env, 'photo', acct.plus)});
      let p = null; try { p = JSON.parse(String(out.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
      const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
      const r = p && typeof p === 'object' ? {date: /^20\d\d-\d\d-\d\d$/.test(String(p.date || '')) ? p.date : null, weight: num(p.weight, 20, 400), bodyFatMass: num(p.bodyFatMass, 0, 300), skeletalMuscle: num(p.skeletalMuscle, 5, 150), bmi: num(p.bmi, 8, 80), bodyFatPct: num(p.bodyFatPct, 1, 80), score: num(p.score, 0, 150), visceralFatLevel: num(p.visceralFatLevel, 0, 30), bmr: num(p.bmr, 500, 5000), note: String(p.note || '').slice(0, 120)} : null;
      const got = r ? ['weight', 'bodyFatMass', 'skeletalMuscle', 'bmi', 'bodyFatPct', 'score', 'visceralFatLevel', 'bmr'].filter(k => r[k] != null).length : 0;
      if (!got) { await refundFeature(env.DB, user.uid, day, 'photo'); throw new HttpError(422, r?.note || '결과지 숫자를 읽지 못했어요. 결과지 전체가 정면으로 나오게 다시 찍어 주세요.'); }
      return reply(200, {inbody: r, model: out.model, left: quota.left});
    }
    // 5.13.41 체중계 읽기: 사진 한 장 → 체중 숫자 하나(앱이 '이 숫자 맞나요?'로 확인 후 저장). 하루 한도는 사진 기록과 따로(LIMIT_SCALE).
    // detect: 메이트에서 '음식'으로 찍은 사진이 체중계인지 — 사용자 한도에서 빼지 않는 대신 따로 작은 한도(LIMIT_SCALE_DETECT). 못 읽으면 차감 안 함.
    if (path === 'scale') {
      const input = readInput({...body, text: ''}), detect = body?.detect === true, feature = detect ? 'scaledetect' : 'scale';
      if (!input.images.length) throw new HttpError(400, '체중계 사진을 찍어 주세요.');
      const limit = limitOf(env, feature, acct.plus), quota = await useFeature(env.DB, user.uid, day, feature, limit);
      const content = [{type: 'image', source: {type: 'base64', media_type: input.images[0].media_type, data: input.images[0].data}}, {type: 'text', text: '이 사진이 체중계면 몸무게 숫자를 읽어 줘.'}];
      const out = await call([{role: 'user', content}], {model, system: SCALE_SYSTEM, feature, input: {...input, feature: 'scale'}, effort: 'low', maxTokens: 600, limit}); /* 5.18.15 대표님: 80이면 흐린 숫자에서 생각하다 끊겨 못 읽음 — 답은 30자 남짓이라 여유만 늘림 */
      let p = null; try { p = JSON.parse(String(out.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
      const lb = String(p?.unit || '').toLowerCase() === 'lb', raw = Number(p?.kg), kg = Number.isFinite(raw) ? Math.round((lb ? raw * 0.45359237 : raw) * 10) / 10 : null;
      const r = {isScale: p?.isScale === true, kg: kg != null && kg >= 20 && kg <= 300 ? kg : null, confidence: ['high', 'medium', 'low'].includes(p?.confidence) ? p.confidence : 'low', fromLb: lb};
      if (!r.isScale || r.kg == null) { await refundFeature(env.DB, user.uid, day, feature); if (detect) return reply(200, {scale: r, refunded: true}); /* 5.13.63 대표님: 체중계인데 숫자를 못 읽어도 '체중계 같아요'는 알린다(숫자는 사람이 적음) */ throw new HttpError(422, r.isScale ? '숫자가 잘 안 보여요. 화면이 정면으로, 반사 없이 나오게 다시 찍어 주세요.' : '체중계 사진이 아닌 것 같아요. 체중계 숫자 화면을 찍어 주세요.'); }
      return reply(200, {scale: r, model: out.model, left: quota.left});
    }
    // 5.4.5 기구 찾기: 사진 한 장 → 무슨 기구인지(기록은 만들지 않음). 사진 한도를 같이 쓴다.
    if (path === 'machine') {
      const input = readInput({...body, text: ''});
      if (!input.images.length) throw new HttpError(400, '기구 사진을 찍어 주세요.');
      const quota = await guardOver(useFeature(env.DB, user.uid, day, 'photo', limitOf(env, 'photo', acct.plus)), {env, user, day, feature: 'photo', plus: acct.plus});
      const gq = body?.grip && typeof body.grip === 'object' ? body.grip : null;
      if (gq) {
        const opts = (Array.isArray(gq.options) ? gq.options : []).slice(0, 12).map(o => [String(o?.[0] || '').slice(0, 20), String(o?.[1] || '').slice(0, 30), String(o?.[2] || '').slice(0, 20)]).filter(o => /^[a-zA-Z]+$/.test(o[0]) && o[1]);
        if (!opts.length) { await refundFeature(env.DB, user.uid, day, 'photo'); throw new HttpError(400, '이 종목은 그립을 고를 수 없어요.'); }
        const list = opts.map(([id, l, dim]) => `${id}: ${l}${dim ? ` (${dim})` : ''}`).join('\n');
        const gc = [{type: 'image', source: {type: 'base64', media_type: input.images[0].media_type, data: input.images[0].data}}, {type: 'text', text: `종목: ${String(gq.exercise || '').slice(0, 40)}\n선택지:\n${list}`}];
        const go = await call([{role: 'user', content: gc}], {model, system: GRIP_SYSTEM, feature: 'photo', input: {...input, feature: 'grip'}, effort: 'low', limit: limitOf(env, 'photo', acct.plus)});
        let g = null; try { g = JSON.parse(String(go.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
        const ok = new Set(opts.map(o => o[0])), strs = (v, k, len) => (Array.isArray(v) ? v : []).slice(0, k).map(x => String(x).slice(0, len)).filter(Boolean);
        const grip = {ids: strs(g?.ids, 4, 20).filter(id => ok.has(id)), label: String(g?.label || '').slice(0, 20), muscles: strs(g?.muscles, 3, 20), cues: strs(g?.cues, 2, 60), confidence: ['high', 'medium', 'low'].includes(g?.confidence) ? g.confidence : 'low'};
        if (!grip.ids.length) { await refundFeature(env.DB, user.uid, day, 'photo'); return reply(200, {grip, left: (quota.left ?? 0) + 1, refunded: true}); }
        return reply(200, {grip, model: go.model, left: quota.left});
      }
      const content = [{type: 'image', source: {type: 'base64', media_type: input.images[0].media_type, data: input.images[0].data}}, {type: 'text', text: '이 사진의 기구가 뭔지 알려 줘.'}];
      const out = await call([{role: 'user', content}], {model, system: MACHINE_SYSTEM, feature: 'photo', input: {...input, feature: 'machine'}, effort: 'low', limit: limitOf(env, 'photo', acct.plus)});
      let p = null; try { p = JSON.parse(String(out.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
      if (!p || typeof p !== 'object') { await refundFeature(env.DB, user.uid, day, 'photo'); throw new HttpError(422, '기구를 알아보지 못했어요. 기구 전체가 보이게 다시 찍어 주세요.'); }
      const strs = (v, n, len) => (Array.isArray(v) ? v : []).slice(0, n).map(x => String(x).slice(0, len)).filter(Boolean);
      const machine = {name: String(p.name || '').slice(0, 40), aka: strs(p.aka, 3, 30), brand: String(p.brand || '').slice(0, 30), muscles: strs(p.muscles, 5, 20), exercises: strs(p.exercises, 4, 30), how: strs(p.how, 4, 120), confidence: ['high', 'medium', 'low'].includes(p.confidence) ? p.confidence : 'low', note: String(p.note || '').slice(0, 120)};
      if (!machine.name) { await refundFeature(env.DB, user.uid, day, 'photo'); return reply(200, {machine, left: (quota.left ?? 0) + 1, refunded: true}); }
      return reply(200, {machine, model: out.model, left: quota.left});
    }
    // 5.0.4 AI 인사이트(플러스, 버튼을 눌렀을 때만): 앱이 계산한 요약 → 오늘의 맞춤 코칭 JSON
    if (path === 'insight') {
      const facts = String(body?.facts || '').trim().slice(0, LIMITS.contextChars);
      if (facts.length < 40) throw new HttpError(400, '인사이트를 만들 기록이 부족해요. 며칠 더 기록한 뒤 해 주세요.');
      const quota = await useFeature(env.DB, user.uid, day, 'insight', limitOf(env, 'insight', acct.plus));
      const out = await call([{role: 'user', content: `<facts>\n${facts}\n</facts>`}], {model, system: INSIGHT_SYSTEM + toneNote(body), feature: 'insight', input: {}, effort: 'low', limit: limitOf(env, 'insight', acct.plus)});
      let parsed = null; try { parsed = JSON.parse(String(out.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
      const arr = (v, n) => (Array.isArray(v) ? v : []).slice(0, n).map(x => Array.isArray(x) ? x.slice(0, 2).map(y => String(y).slice(0, 40)) : String(x).slice(0, 120));
      if (!parsed || typeof parsed !== 'object') { await refundFeature(env.DB, user.uid, day, 'insight'); throw new HttpError(422, '인사이트를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); }
      const insight = {headline: String(parsed.headline || '').slice(0, 80), meal: {title: String(parsed.meal?.title || '').slice(0, 40), items: arr(parsed.meal?.items, 4), note: String(parsed.meal?.note || '').slice(0, 120)}, workout: {title: String(parsed.workout?.title || '').slice(0, 40), plan: arr(parsed.workout?.plan, 6), note: String(parsed.workout?.note || '').slice(0, 120)}, week: arr(parsed.week, 3), weight: arr(parsed.weight, 3)};
      return reply(200, {insight, model: out.model, left: quota.left});
    }
    if (path === 'review') {
      const summary = String(body?.summary || '').trim().slice(0, LIMITS.contextChars);
      if (summary.length < 20) throw new HttpError(400, '리뷰할 기록이 부족해요. 며칠 더 기록한 뒤 해 주세요.');
      const quota = await useFeature(env.DB, user.uid, day, 'review', limitOf(env, 'review', acct.plus));
      const out = await call([{role: 'user', content: `<week_summary>\n${summary}\n</week_summary>`}], {model: env.REVIEW_MODEL || 'claude-sonnet-5-5', system: REVIEW_SYSTEM + toneNote(body), feature: 'review', input: {}, effort: 'medium', limit: limitOf(env, 'review', acct.plus)});
      if (out.stopReason === 'refusal') { await refundFeature(env.DB, user.uid, day, 'review'); throw new HttpError(422, '리뷰를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); }
      return reply(200, {text: out.text, model: out.model, left: quota.left});
    }
    if (path === 'chat') {
      const question = String(body?.question || '').trim();
      if (!question) throw new HttpError(400, '물어볼 내용을 적어 주세요.');
      if (question.length > 500) throw new HttpError(400, '질문은 500자까지 보낼 수 있어요.');
      const context = String(body?.context || '').slice(0, LIMITS.contextChars);
      const quota = await useFeature(env.DB, user.uid, day, 'chat', limitOf(env, 'chat', acct.plus));
      const out = await call([{role: 'user', content: `${context ? `<my_records>\n${context}\n</my_records>\n` : ''}<question>\n${question}\n</question>`}], {model, system: CHAT_SYSTEM + toneNote(body), feature: 'chat', input: {question}, effort: 'low', limit: limitOf(env, 'chat', acct.plus)});
      if (out.stopReason === 'refusal') { await refundFeature(env.DB, user.uid, day, 'chat'); throw new HttpError(422, '이 질문에는 답하기 어려워요. 다르게 물어봐 주세요.'); }
      return reply(200, {text: out.text, model: out.model, left: quota.left});
    }
    // recipe
    const text = String(body?.text || '').trim();
    if (!text) throw new HttpError(400, '레시피 글을 붙여 넣어 주세요.');
    if (text.length > 3000) throw new HttpError(400, '레시피는 3,000자까지 보낼 수 있어요.');
    const quota = await guardOver(useFeature(env.DB, user.uid, day, 'recipe', limitOf(env, 'recipe', acct.plus)), {env, user, day, feature: 'recipe', plus: acct.plus});
    const out = await call([{role: 'user', content: `<recipe>\n${text}\n</recipe>`}], {model, system: RECIPE_SYSTEM, feature: 'recipe', input: {}, effort: 'low', limit: limitOf(env, 'recipe', acct.plus)});
    let parsed = null; try { parsed = JSON.parse(String(out.text).match(/\{[\s\S]*\}/)?.[0] || ''); } catch {}
    if (!parsed || !Array.isArray(parsed.ingredients) || !parsed.ingredients.length) { await refundFeature(env.DB, user.uid, day, 'recipe'); return reply(200, {recipe: null, left: quota.left + 1, refunded: true}); }
    return reply(200, {recipe: parsed, model: out.model, left: quota.left});
  } catch (error) {
    if (error instanceof HttpError) return reply(error.status, {error: error.message});
    console.error(error);
    return reply(502, {error: 'AI 처리에 실패했어요. 잠시 뒤 다시 해 주세요.'});
  }
}
