// 6.2.8 오류 자동 수집(대표님: 사용자가 늘면 오류를 문의 전에 알아야 함).
// 앱이 잡히지 않은 오류의 요약(오류 문장 앞부분·파일 위치·화면·버전)만 보낸다. 기록 내용·계정은 받지 않는다.
// 같은 오류(버전·화면·문장)는 한 줄에 횟수만 늘린다. 하루 새 오류는 200가지까지, 30일 지난 것은 지운다.
const DAY_NEW_CAP = 200, KEEP_MS = 30 * 864e5;
let ready = false;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const scrub = s => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(이메일)').replace(/\d{6,}/g, '(숫자)');
async function table(db) {
  if (ready) return;
  await db.prepare('CREATE TABLE IF NOT EXISTS err_log (k TEXT PRIMARY KEY, day TEXT NOT NULL, v TEXT, page TEXT, msg TEXT, stack TEXT, n INTEGER NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL)').run();
  ready = true;
}
export async function saveError(db, body, now = Date.now()) {
  const msg = scrub(clip(body?.msg, 200)); if (!db || !msg) return false;
  const v = clip(body.v, 20), page = clip(body.page, 30), stack = scrub(clip(body.stack, 300)), day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const k = `${v}|${page}|${msg}`.slice(0, 260);
  await table(db);
  const hit = await db.prepare('UPDATE err_log SET n = n + 1, last = ?2 WHERE k = ?1').bind(k, now).run();
  if (hit?.meta?.changes) return true;
  const today = Number((await db.prepare('SELECT COUNT(*) AS c FROM err_log WHERE day = ?1').bind(day).first())?.c || 0);
  if (today >= DAY_NEW_CAP) return false;
  await db.prepare('INSERT OR IGNORE INTO err_log (k, day, v, page, msg, stack, n, first, last) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?7)').bind(k, day, v, page, msg, stack, now).run();
  if (Math.random() < 0.05) await db.prepare('DELETE FROM err_log WHERE last < ?1').bind(now - KEEP_MS).run();
  return true;
}
// 운영자용: 최근 7일 오류(많이 난 순)와 오늘 새로 생긴 가짓수
export async function recentErrors(db, now = Date.now()) {
  if (!db) return null;
  await table(db);
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const rows = (await db.prepare('SELECT day, v, page, msg, stack, n, last FROM err_log WHERE last >= ?1 ORDER BY n DESC LIMIT 20').bind(now - 7 * 864e5).all())?.results || [];
  return {day, newToday: rows.filter(r => r.day === day).length, rows};
}
