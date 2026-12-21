// 2026-12-21 대표님: 플러스는 화면에 '무제한'으로 보이고, 실제로는 넉넉한 하루 한도(사진 30·말 50·레시피 30)를 둔다.
// 넘으면 막고 운영자에게 '비정상적으로 많은 기록'으로 알린다. 운영자가 '풀어 주기'를 누르면 그날 횟수를 0으로 되돌린다.
export const OVER_FEATURES = ['photo', 'parse', 'recipe'];
export const PLUS_OVER = '오늘 평소보다 아주 많이 기록하셨어요. 운영자가 확인한 뒤 다시 열어 드릴게요. 손으로 기록하는 건 계속할 수 있어요.';
const ready = db => db.prepare('CREATE TABLE IF NOT EXISTS over_flag (uid TEXT NOT NULL, day TEXT NOT NULL, feature TEXT NOT NULL, email TEXT, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, day, feature))').bind().first();
export async function flagOver(db, {uid, email = '', day, feature, n, now = Date.now()}) {
  if (!db) return;
  await ready(db);
  await db.prepare('INSERT INTO over_flag (uid, day, feature, email, n, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(uid, day, feature) DO UPDATE SET n = ?5, at = ?6').bind(uid, day, feature, String(email).slice(0, 120), n, now).first();
}
// 최근 2일 알림(운영자 종 알림용)
export async function listOver(db, days) {
  if (!db) return [];
  await ready(db);
  const out = [];
  for (const d of days) { const r = await db.prepare('SELECT uid, day, feature, email, n, at FROM over_flag WHERE day = ?1 ORDER BY at DESC LIMIT 50').bind(d).all(); out.push(...(r?.results || [])); }
  return out;
}
export async function unlockOver(db, {uid, day, feature}) {
  if (!OVER_FEATURES.includes(feature)) throw Error('feature');
  await ready(db);
  if (feature === 'parse') await db.prepare('UPDATE usage SET n = 0 WHERE uid = ?1 AND day = ?2').bind(uid, day).first();
  else await db.prepare('UPDATE usage_feature SET n = 0 WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(uid, day, feature).first();
  await db.prepare('DELETE FROM over_flag WHERE uid = ?1 AND day = ?2 AND feature = ?3').bind(uid, day, feature).first();
}
