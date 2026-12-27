// 2026-12-28 대표님(목업 확정): 비만주사 기록. 일정의 '약·주사'에 용량(mg)만 더하고, 맞은 날은 그때 용량 그대로 settings.schedule.shots에 남긴다.
// 용량을 권하거나 평가하지 않는다. 이 파일은 다른 앱 파일을 import하지 않는다.
const SHOT = /주사|GLP|위고비|마운자로|오젬픽|삭센다|젭바운드|wegovy|mounjaro|ozempic|saxenda|zepbound/i;
export const isShot = e => e?.kind === 'med' && (Number(e.dose) > 0 || SHOT.test(e.title || ''));
export function cleanDose(v){
  const t = String(v ?? '').trim().replace(',', '.').replace(/\s*mg$/i, ''); if(!t) return null;
  const n = Math.round(Number(t) * 1000) / 1000; if(!(n > 0 && n <= 100)) throw Error('용량은 0보다 크고 100 이하인 숫자(mg)로 적어 주세요.');
  return n;
}
export const shotsOf = db => { const l = db?.settings?.schedule?.shots; return (Array.isArray(l) ? l : []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x?.date || '')).sort((a, b) => a.date.localeCompare(b.date)); };
export const usesShots = db => shotsOf(db).length > 0 || (db?.settings?.schedule?.events || []).some(isShot);
export const shotName = x => Number(x.dose) > 0 ? `${String(x.title || '').replace(/\s*주사$/, '').trim() || '주사'} ${x.dose}mg` : x.title || '주사';
// 그날의 주사 줄: 맞은 것(일정을 지웠어도 남음) + 아직 안 맞은 일정
export function shotsOn(db, date, events = []){
  const done = shotsOf(db).filter(x => x.date === date);
  return [...done.map(x => ({...x, done: true, time: x.at})), ...events.filter(e => isShot(e) && !done.some(x => x.ev === e.id)).map(e => ({ev: e.id, date, title: e.title, dose: e.dose || null, time: e.time || '', done: false}))];
}
export const withShot = (list, x) => [...list.filter(o => !(o.date === x.date && o.ev === x.ev)), x];
// 체중 그래프에 얹을 표시(from~to, 날짜 비율 0~1). 용량이 앞과 달라진 날에만 글자
export function shotMarks(db, from, to){
  const no = d => Date.parse(`${d}T12:00:00Z`) / 864e5, a = no(from), span = no(to) - a, out = []; if(!(span > 0)) return out;
  let prev = null;
  for(const x of shotsOf(db)){ const dose = Number(x.dose) || null, label = dose && dose !== prev ? `${dose}mg` : ''; if(dose) prev = dose; if(x.date >= from && x.date <= to) out.push({at: (no(x.date) - a) / span, label}); }
  return out;
}
