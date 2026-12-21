// 5.18.23 대표님: "새벽 1시에 먹은 건 전날 식사" — 하루가 바뀌는 시각(prefs.resetHour, 기본 새벽 4시) 전 기록은 앱 전체에서 전날.
// 기록의 date = 이 기준의 날짜(논리 날짜), loggedAt = 실제 시각. 타임라인은 실제 시각 순이라 새벽 기록은 전날 맨 끝에 보인다.
// 이 파일은 app.js를 import하지 않는다.
let RH = 4;
/* 12시 넘는 값(밤낮이 바뀐 생활)은 낮 기록까지 전날로 밀어 버리니 0~8시만 받는다 */
export const setResetHour = h => { const n = Number(h); RH = Number.isInteger(n) && n >= 0 && n <= 8 ? n : 4; };
export const resetHourNow = () => RH;
const p = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
/* 그 시각이 속한 날(논리 날짜). 00:44 → 전날 */
export const dayOf = (at = new Date()) => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() - RH, d.getMinutes())); };
/* 논리 날짜 + 'HH:MM' → 실제 시각. 리셋 전 시각(00:44)은 다음 달력 날 */
export const atOf = (date, hm = '12:00') => { const [h, m] = String(hm).split(':').map(Number), d = new Date(`${date}T00:00:00`); d.setHours((h || 0) + ((h || 0) < RH ? 24 : 0), m || 0, 0, 0); return d; };
/* 논리 하루 안의 분(리셋 전 시각은 24시 넘김: 00:44 → 1484) */
export const dayMin = (hm) => { const [h, m] = String(hm || '0:0').split(':').map(Number); return ((h || 0) < RH ? (h || 0) + 24 : (h || 0)) * 60 + (m || 0); };
export const nowDayMin = (now = new Date()) => dayMin(`${now.getHours()}:${now.getMinutes()}`);
/* 5.18.23 대표님 "옮겨줘": 예전에 달력 날짜로 저장된 새벽 기록(식사·운동)을 그 전날로. 리셋 시각 전이고 date가 그 달력 날짜일 때만 —
   옮긴 뒤엔 date ≠ 달력 날짜라 다시 옮겨지지 않는다. 바뀐 게 없으면 같은 db를 돌려준다 */
/* 6.2.8 출시 전 검사: 5.18.23(12-12) 뒤 기록은 이미 논리 날짜로 저장된다. 그 뒤 기록까지 매번 다시 보면
   다른 시간대(해외)에서 열 때 한국 저녁 기록이 그곳 새벽으로 읽혀 전날로 밀린다 → 옮기기 전 기록만 본다 */
const MOVE_BEFORE = Date.parse('2026-12-13T00:00:00+09:00'), KST = 9 * 3600e3;
export function moveEarlyRecords(db) {
  let n = 0;
  // 6.2.8 덱스 교차 검사: 그 전 기록도 한국 시각으로 판정한다(베타 기록은 모두 한국에서 남김) — 해외 기기 시간대로 보면 저녁이 새벽으로 읽힘
  const fix = r => { const t = new Date(r?.loggedAt || '').getTime(); if (Number.isNaN(t) || t >= MOVE_BEFORE) return r; const k = new Date(t + KST); const kd = `${k.getUTCFullYear()}-${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())}`;
    if (k.getUTCHours() >= RH || r.date !== kd) return r; n++; const prev = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - 1)); return {...r, date: `${prev.getUTCFullYear()}-${p(prev.getUTCMonth() + 1)}-${p(prev.getUTCDate())}`}; };
  const meals = (db?.meals || []).map(fix), workouts = (db?.workouts || []).map(fix);
  return n ? {db: {...db, meals, workouts}, n} : {db, n: 0};
}
