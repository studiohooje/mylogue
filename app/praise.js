// 6.10.7 대표님(칭찬 스티커 목업 '다 적용'): 기록을 남기면 마일로가 1.5초 칭찬. 점수 말고 칭찬. 종류마다 하루 한 번.
// 저장(store.save) 직후 이전·새 기록을 비교해서 고른다 → 간편·자세히·실시간 어느 쪽으로 남겨도 같다. 이 파일은 app.js를 import하지 않는다.
import {saveHooks} from './store.js';
import {readLive} from './live-session.js';
import {scopedKey} from './storage-scope.js';

const KIND = {hi:['hi', '첫 기록, 반가워요'], yay:['yay', '오늘 기록 다 채웠어요'], flex:['flex', '오늘도 해냈어요'], sleep:['sleep', '쉬는 것도 운동이에요'], scale:['scale', '오늘도 확인 완료']};
const pad = n => String(n).padStart(2, '0');
const todayOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const real = x => x && !x.planned;
const day = (db, t) => {
  const w = (db?.workouts || []).filter(x => real(x) && x.date === t);
  return {body: (db?.body || []).some(x => x.date === t), meal: (db?.meals || []).some(x => real(x) && x.date === t), work: w.some(x => !x.rest), rest: w.some(x => x.rest)};
};
const total = db => (db?.body?.length || 0) + (db?.meals || []).filter(real).length + (db?.workouts || []).filter(real).length;

// 이전·새 기록 → 보여 줄 칭찬(없으면 null). 시험용으로 내보낸다
export function pickPraise(old, db, t = todayOf()){
  if(!db) return null;
  if(old && !total(old) && total(db)) return 'hi';
  const a = day(old, t), b = day(db, t);
  if(b.body && b.meal && (b.work || b.rest) && !(a.body && a.meal && (a.work || a.rest))) return 'yay';
  if(b.work && !a.work) return 'flex';
  if(b.rest && !a.rest) return 'sleep';
  if(b.body && !a.body) return 'scale';
  return null;
}
const KEY = () => scopedKey('mylogue.praise');
function seen(kind, t){ try{ const v = JSON.parse(localStorage.getItem(KEY()) || '{}'); if(v.date !== t) return false; return (v.shown || []).includes(kind); }catch{ return false; } }
function mark(kind, t){ try{ const v = JSON.parse(localStorage.getItem(KEY()) || '{}'); const shown = v.date === t ? v.shown || [] : []; localStorage.setItem(KEY(), JSON.stringify({date: t, shown: [...shown, kind]})); }catch{} }
export function showPraise(kind){
  const k = KIND[kind]; if(!k || typeof document === 'undefined') return;
  document.querySelector('.praise')?.remove();
  const el = document.createElement('div'); el.className = 'praise'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="praise-card"><img src="art/milo-${k[0]}.webp" alt="" width="96" height="96"><b>${k[1]}</b></div>`;
  document.body.append(el); setTimeout(() => el.classList.add('out'), 1500); setTimeout(() => el.remove(), 1900);
}
saveHooks.push((old, db) => {
  const t = todayOf(), kind = pickPraise(old, db, t); if(!kind || seen(kind, t)) return;
  // 실시간 운동은 세트마다 저장된다 → 세션이 끝난 뒤(마무리)에만 '해냈어요'
  setTimeout(() => { if(kind === 'flex' && readLive()) return; if(seen(kind, t)) return; mark(kind, t); showPraise(kind); }, 300);
});
