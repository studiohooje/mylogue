// 2026-11-29 5.11.0 대표님: 지난 날 식단 점수는 고정. 날이 지나면 그날의 목표·점수 방식(버전)·기초대사량을 settings.scoreLocks에 적어 두고,
// 그날 식사를 고치면 적어 둔 그 기준으로 다시 계산한다(점수 방식·목표를 나중에 바꿔도 지난 점수는 안 변함).
import {goalsOn} from './macro-plan.js';
export const V2_FROM = '2026-11-29'; // 이날부터 새 방식(탄지 합계·만회·의도적 커팅). 그 전 날은 예전 방식으로 굳힌다
export const V3_FROM = '2026-12-06'; // 5.13.65 대표님: 이날부터 지방·탄수가 따로 크게 넘치면 탄지 점수를 깎는다(3판). 그 전 날은 2판 그대로
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const isGainPhase = (s = {}) => { const t = s.phase?.type, id = typeof t === 'object' ? t?.id : t; return ['bulk', 'leanbulk'].includes(id) || s.nutritionProfile?.goal === 'gain'; };
// 5.13.64 대표님: 저탄고지면 지방이 많은 게 정상 — 점수 3판에서 지방 대신 탄수 넘침을 본다(키토 선택·저탄수 계획·탄수 목표가 칼로리의 26% 미만)
export const isLowCarb = (s = {}) => (s.nutritionProfile?.diets || []).includes('keto') || s.macroPlan?.id === 'lowcarb' || (Number(s.calorieGoal) > 0 && Number(s.carbsGoal) * 4 / Number(s.calorieGoal) < 0.26);
export const bmrOn = (db, date) => { let best = null; for(const b of db.body || []) if(b.date <= date && Number(b.bmr) > 0 && (!best || b.date >= best.date)) best = b; return best ? Number(best.bmr) : null; };
// 그날 점수를 매길 기준: 고정돼 있으면 그것, 아니면 지금 설정
export function scoreBasis(db, date){
 const lock = db.settings?.scoreLocks?.[date];
 if(lock) return lock;
 const s = db.settings || {}, g = goalsOn(s, date);/* 요일마다 다른 목표면 그날 것 */
 return {v: date < V2_FROM ? 1 : date < V3_FROM ? 2 : 3, calorieGoal: Number(g.calorieGoal) || 0, carbsGoal: Number(g.carbsGoal) || 0, proteinGoal: Number(s.proteinGoal) || 0, fatGoal: Number(s.fatGoal) || 0, gain: isGainPhase(s), bmr: bmrOn(db, date), lowCarb: isLowCarb(s)};
}
// 저장할 때: 오늘 전 날 중 식사가 있고 아직 안 굳힌 날을, 바뀌기 전 설정(prev)으로 굳힌다
export function lockPastScores(db, prev = db, today = ymd(new Date())){
 const locks = db.settings?.scoreLocks || {}, add = {};
 for(const m of db.meals || []) if(!m.planned && m.date < today && !locks[m.date] && !add[m.date]) add[m.date] = scoreBasis({...prev, body: db.body}, m.date);
 return Object.keys(add).length ? {...db, settings: {...db.settings, scoreLocks: {...locks, ...add}}} : db;
}
