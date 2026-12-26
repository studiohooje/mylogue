// 6.10.0 대표님: 홈트 무게조절 덤벨 — 제품마다 실제로 맞출 수 있는 무게 눈금을 저장해 두고, −/+가 그 눈금으로만 움직이게(따로 계산 안 하게).
// 홈트레이닝에서 덤벨 종목일 때만 쓴다. 내 덤벨은 db.machines에 resistance '덤벨'·location 홈트레이닝·ticks로 저장.
export const HOME = '홈트레이닝';
export const DUMBBELL = '덤벨';
const range = (a, b, st) => { const out = []; for(let v = a; v <= b + 1e-9; v += st) out.push(Math.round(v * 100) / 100); return out; };
// 눈금은 제조사 설명서 기준. 확장 키트가 없는 무게는 사용자가 눈금 창에서 끈다.
export const DUMBBELL_PRESETS = [
 {id: 'powerblock-sport-exp', maker: '파워블럭', model: '스포트 EXP', unit: 'lb', ticks: range(5, 90, 5)},
 {id: 'powerblock-elite-exp', maker: '파워블럭', model: '엘리트 EXP', unit: 'lb', ticks: range(5, 90, 2.5)},
 {id: 'nuobell-32kg', maker: '누오벨', model: '32kg', unit: 'kg', ticks: range(2, 32, 2)},
 {id: 'nuobell-50lb', maker: '누오벨', model: '50lb', unit: 'lb', ticks: range(5, 50, 5)},
 {id: 'nuobell-80lb', maker: '누오벨', model: '80lb', unit: 'lb', ticks: range(5, 80, 5)},
 {id: 'bowflex-552', maker: '보우플렉스', model: '셀렉트텍 552', unit: 'lb', ticks: [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5]},
 {id: 'bowflex-1090', maker: '보우플렉스', model: '셀렉트텍 1090', unit: 'lb', ticks: range(10, 90, 5)},
];
export const presetMachineId = p => `db:${p.id}`;
export const isDumbbellMachine = m => m?.resistance === DUMBBELL;
export const isDumbbellEx = x => !!x && x.kind !== 'cardio' && (x.equipment === DUMBBELL || /덤벨/.test(x.name || ''));
export const isHomeDumbbell = (s, x) => s?.gymName === HOME && isDumbbellEx(x);
export const myDumbbells = db => (db?.machines || []).filter(isDumbbellMachine);
// 기본 덤벨: 가장 최근에 홈트 기록에 쓴 것, 없으면 처음 등록한 것
export function defaultDumbbell(db){
 const mine = myDumbbells(db); if(!mine.length) return null; const ids = new Set(mine.map(m => m.id));
 const last = [...(db.workouts || [])].filter(w => w.gymName === HOME && !w.planned).sort((a, b) => String(b.date).localeCompare(String(a.date)));
 for(const w of last) for(const e of w.exercises || []) if(ids.has(e.machineId)) return mine.find(m => m.id === e.machineId);
 return mine[0];
}
export const ticksFrom = (min, max, step) => { const a = Number(min), b = Number(max), st = Number(step); if(!(a >= 0 && b > a && st > 0) || (b - a) / st > 200) return []; const r = range(a, b, st); if(r[r.length - 1] < b - 1e-9) r.push(Math.round(b * 100) / 100); return r; };
export const cleanTicks = v => Array.isArray(v) ? [...new Set(v.map(Number).filter(x => Number.isFinite(x) && x > 0 && x <= 500).map(x => Math.round(x * 100) / 100))].sort((a, b) => a - b).slice(0, 200) : [];
// 켜 둔 눈금(off에 든 것 뺌)에서 지금 값 다음·이전 눈금. 눈금 사이 값이면 가까운 쪽으로.
export function tickMove(m, value, dir){
 const on = (m?.ticks || []).filter(x => !(m.ticksOff || []).includes(x)); if(!on.length) return null;
 const v = Number(value) || 0;
 if(dir > 0){ const n = on.find(x => x > v + 1e-9); return n ?? on[on.length - 1]; }
 const p = [...on].reverse().find(x => x < v - 1e-9); return p ?? on[0];
}
