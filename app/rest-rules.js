// 2026-12-27 대표님: 의도적 휴식은 며칠이든 기록된다. 헤일로에는 연속 3일째까지만 반영(4일째부터는 안내 창 뒤 기록만). 길게 쉬면 '장기 휴식'(사유·기간).
// 장기 휴식 기간에는 운동 칸을 헤일로·연속에서 빼서 손해가 없게 한다. 이 파일은 app.js를 import하지 않는다(순수 함수).
export const REST_MAX_RUN = 3;
export const LONG_REASONS = ['부상', '아픔', '출장·여행', '기타'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };

export const longRests = db => (Array.isArray(db?.settings?.longRests) ? db.settings.longRests : []).filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.from || ''));
export const longRestOn = (db, date) => longRests(db).find(r => r.from <= date && (!r.to || date <= r.to)) || null;
const isRest = (db, date) => { const ws = (db.workouts || []).filter(w => !w.planned && w.date === date); return ws.length > 0 && ws.every(w => w.rest); };
// 이 날을 의도적 휴식으로 넣으면 앞뒤로 이어지는 휴식 일수(이 날 포함)
export function restRunIf(db, date){
  let n = 1;
  for(let d = addDays(date, -1); isRest(db, d); d = addDays(d, -1)) n++;
  for(let d = addDays(date, 1); isRest(db, d); d = addDays(d, 1)) n++;
  return n;
}
// 이 날 휴식이 헤일로에 반영되는지: 바로 앞 3일이 모두 휴식이면(4일째부터) 기록만 남는다
export const restCounts = (db, date) => ![1, 2, 3].every(n => isRest(db, addDays(date, -n)));
// 넣기 전에 띄울 안내(3일째까지는 없음). 사이에 끼워 4일이 되는 때도 포함
export const restNotice = (db, date) => { const n = restRunIf(db, date); return n > REST_MAX_RUN ? `의도적 휴식이 ${n}일 이어져요. 기록은 남지만, 헤일로에는 ${REST_MAX_RUN}일째까지만 반영돼요.` : ''; };
// 헤일로 등 '기록할 것' 목록: 장기 휴식인 날은 운동을 뺀다
export const tracksOn = (db, date, tracks) => longRestOn(db, date) ? tracks.filter(k => k !== 'workout') : tracks;

export function startLongRest(db, {from, to = null, reason = '기타'}, id = `lr${Date.now().toString(36)}`){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from || '')) throw Error('시작일을 확인해 주세요.');
  if(to && to < from) throw Error('끝 날짜가 시작일보다 빨라요.');
  const rest = longRests(db).filter(r => !(r.from <= (to || '9999-12-31') && (!r.to || r.to >= from)));
  return {...db, settings: {...db.settings, longRests: [...rest, {id, from, to: to || null, reason: LONG_REASONS.includes(reason) ? reason : '기타'}]}};
}
// 끝내기: 오늘 시작한 것이면 지우고, 아니면 어제까지로 닫는다
export function endLongRest(db, today){
  const cur = longRestOn(db, today); if(!cur) return db;
  const list = longRests(db).filter(r => r.id !== cur.id), y = addDays(today, -1);
  return {...db, settings: {...db.settings, longRests: cur.from >= today ? list : [...list, {...cur, to: y}]}};
}
// 한꺼번에 넣을 때(되짚기 등): 장기 휴식 기간과 겹치는 휴식만 뺀다
export const keepAllowedRests = (db, works) => works.filter(w => !(w.rest && longRestOn(db, w.date)));
