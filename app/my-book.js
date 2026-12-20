import {toFoodPreset} from './nutrition.js';
// 5.4.9 대표님: 설정 › 음식·운동 도감 안에 '내 음식·내 종목' 목록과 지우기.
// 기본 DB(앱 안 음식 DB)·기본 종목에 같은 게 있으면 표시하고 한 번에 지울 수 있다. 지워도 지난 식사·운동 기록의 숫자는 그대로(기록은 그때 값을 따로 저장).
// 이 파일은 app.js를 import하지 않는다($s·$f로 앱과 이어진다).
import {partOf} from './body-part.js';
import {$s, $f} from './app-state.js';
import {baseLabel} from './food-register.js';
import {foodDBReady, foodDBSize, loadFoodDB, isPublicFoodName, searchFoodDB} from './food-db.js';
import {resolveExercise} from './catalog.js';
const norm = v => String(v || '').toLocaleLowerCase('ko').replace(/\s+/g, '').replace(/[()（）\[\]·.,_-]/g, '');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let loading = false;
export function foodInBase(f){
 if(!foodDBReady()) return null;
 const n = String(f?.name || '').trim(); if(!n) return false;
 if(isPublicFoodName(n)) return true;
 const k = norm(n);
 return searchFoodDB(n, {limit: 8}).some(x => norm(String(x.name).split(' · ')[0]) === k || norm(x.name) === k || (x.aliases || []).some(a => norm(a) === k));
}
export function exerciseInBase(e){ const r = resolveExercise(e?.name || ''); return !!(r && r.id && String(r.id).startsWith('exercise:')); }
const fmtQty = f => baseLabel(f);
// AI로 확정한 음식은 내 음식에 따로 저장되지 않고 지난 기록에서 다시 꺼내 쓴다 → 같은 목록에 보여 주고 지울 수 있게
const keyOf = x => `${String(x.name || '').trim().toLocaleLowerCase('ko')}|${x.servingUnit || '회'}`;
export function ownFoods(db = {}){
 const foods = [...(db.foods || [])].reverse(), seen = new Set(foods.map(keyOf));
 const ai = [...(db.meals || [])].filter(m => /^ai-/.test(m.source || '') && !m.once && m.servingQty > 0).sort((a, b) => String(b.date).localeCompare(String(a.date))).filter(m => !seen.has(keyOf(m)) && seen.add(keyOf(m))).map(m => ({...toFoodPreset(m), id: `ai:${keyOf(m)}`}));
 return [...foods, ...ai];
}
// 값만 지운다: 내 음식에서 빼고, 지난 AI 기록은 '다시 꺼내지 않음'만 표시(기록의 숫자는 그대로)
export function dropFoods(db, ids){
 const keys = new Set(ownFoods(db).filter(x => ids.has(x.id)).map(keyOf));
 return {...db, foods: (db.foods || []).filter(x => !ids.has(x.id)), meals: (db.meals || []).map(m => /^ai-/.test(m.source || '') && !m.once && keys.has(keyOf(m)) ? {...m, once: true, updatedAt: new Date().toISOString()} : m)};
}
const dupMemo = new Map(); let memoFor = 0;
const dupOf = f => { if(!foodDBReady()) return null; if(memoFor !== foodDBSize()){ dupMemo.clear(); memoFor = foodDBSize(); } if(!dupMemo.has(f.name)) dupMemo.set(f.name, foodInBase(f)); return dupMemo.get(f.name); };
const n1 = v => v == null ? '—' : Math.round(Number(v) * 10) / 10;
const book = () => ($s.bookSt ||= {q: '', pick: null});
const rowsOf = tab => tab === 'food'
 ? ownFoods($s.db).map(f => ({id: f.id, name: f.name, sub: `${fmtQty(f)} · ${n1(f.calories)}kcal · 탄 ${n1(f.carbs)} 단 ${n1(f.protein)} 지 ${n1(f.fat)}`, dup: dupOf(f)}))
 : [...($s.db.customExercises || [])].reverse().map(e => ({id: e.id, name: e.name, sub: [partOf(e), e.equipment].filter(Boolean).join(' · '), dup: exerciseInBase(e)}));
export function myBookListHTML(){
 const tab = $s.myBookTab === 'ex' ? 'ex' : 'food', st = book(), q = norm(st.q), rows = rowsOf(tab).filter(r => !q || norm(r.name).includes(q)), shown = rows.slice(0, st.more || 30);
 return (shown.map(r => `<div class="mb-row">${st.pick ? `<label class="mb-open"><input type="checkbox" data-mybook-pick="${esc(r.id)}" ${st.pick.has(r.id) ? 'checked' : ''}><span class="mb-name"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></label>` : `<button type="button" class="mb-open" data-mybook-fix="${esc(r.id)}" aria-label="${esc(r.name)} 열기"><span class="mb-name"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></button><button type="button" class="mb-fix" data-mybook-fix="${esc(r.id)}" aria-label="${esc(r.name)} 고치기">고치기</button><button type="button" class="mb-del" data-mybook-del="${esc(r.id)}" aria-label="${esc(r.name)} 지우기">지우기</button>`}</div>`).join('') || `<p class="hint">${q ? '찾는 이름이 없어요.' : tab === 'food' ? '저장한 음식이 없어요.' : '저장한 종목이 없어요.'}</p>`)
  + (rows.length > shown.length ? `<button type="button" class="mb-more" data-mybook-more>더 보기 · ${rows.length - shown.length}개</button>` : '');
}
export function myBookHTML(){
 if(!foodDBReady() && !loading){ loading = true; loadFoodDB().then(() => { loading = false; $f.render(); }).catch(() => { loading = false; }); }
 const tab = $s.myBookTab === 'ex' ? 'ex' : 'food', st = book(), rows = rowsOf(tab), dupN = rows.filter(r => r.dup === true).length, nF = tab === 'food' ? rows.length : ownFoods($s.db).length, n = st.pick?.size || 0;
 return `<section class="${$s.modal === 'my-book' ? 'my-book' : 'section card my-book'}">${$s.modal === 'my-book' ? '' : '<h3>내 음식·내 종목</h3>'}<div class="mb-tabs" role="tablist">${[['food', '내 음식', nF], ['ex', '내 종목', ($s.db.customExercises || []).length]].map(([k, l, c]) => `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-mybook-tab="${k}">${l} ${c}</button>`).join('')}${rows.length ? `<button type="button" class="mb-mode" data-mybook-mode>${st.pick ? '그만' : '골라 지우기'}</button>` : ''}</div>
${rows.length > 6 ? `<input id="mybook-q" type="search" class="mb-q" placeholder="이름으로 찾기" aria-label="이름으로 찾기" value="${esc(st.q)}" autocomplete="off">` : ''}${st.pick && dupN ? `<button type="button" class="mb-more" data-mybook-dup>${tab === 'food' ? '기본 DB' : '기본 종목'}에도 있는 ${dupN}개 모두 고르기</button>` : ''}<div id="mybook-list">${myBookListHTML()}</div>${st.pick ? `<button type="button" class="mb-all" data-mybook-delpick ${n ? '' : 'disabled'}>${n}개 지우기</button>` : ''}<p class="hint">지워도 지난 기록의 숫자는 그대로 남아요.</p></section>`;
}
function remove(ids){
 const food = $s.myBookTab !== 'ex', before = {foods: $s.db.foods, customExercises: $s.db.customExercises}, meals = new Set(), next = food ? dropFoods($s.db, ids) : {...$s.db, customExercises: ($s.db.customExercises || []).filter(x => !ids.has(x.id))};
 next.meals?.forEach((m, i) => { if(m !== $s.db.meals[i]) meals.add(m.id); });
 const gone = food ? before.foods.filter(x => ids.has(x.id)) : before.customExercises.filter(x => ids.has(x.id));
 $s.db = $f.save(next); book().pick = null; $f.render();
 $f.toastUndo(`${ids.size}개를 지웠어요.`, () => { const key = food ? 'foods' : 'customExercises', have = new Set(($s.db[key] || []).map(x => x.id)); $s.db = $f.save({...$s.db, [key]: [...($s.db[key] || []), ...gone.filter(x => !have.has(x.id))], meals: $s.db.meals.map(m => { if(!meals.has(m.id)) return m; const {once, ...rest} = m; return {...rest, updatedAt: new Date().toISOString()}; })}); $f.render(); });
}
export function myBookClick(t){
 const d = t.dataset || {}, st = book(), ex = $s.myBookTab === 'ex';
 if(d.mybookOpen !== undefined){ $s.myBookTab = d.mybookOpen || 'food'; $s.bookSt = null; $s.bookReturn = $s.modal; $s.modal = 'my-book'; $f.render(); return true; }
 if(d.mybookTab){ $s.myBookTab = d.mybookTab; $s.bookSt = null; $f.render(); return true; }
 if(d.mybookMode !== undefined){ st.pick = st.pick ? null : new Set(); $f.render(); return true; }
 if(d.mybookMore !== undefined){ st.more = (st.more || 30) + 30; $f.render(); return true; }
 if(d.mybookDup !== undefined){ rowsOf(ex ? 'ex' : 'food').forEach(r => { if(r.dup === true) st.pick.add(r.id); }); $f.render(); return true; }
 if(d.mybookFix !== undefined){
  const f = (ex ? $s.db.customExercises || [] : ownFoods($s.db)).find(x => x.id === d.mybookFix); if(!f) return true;
  $s.profileReturn = $s.modal; if(ex){ $s.customEdit = f; $s.modal = 'custom-exercise'; } else { $s.foodEdit = f.id.startsWith('ai:') ? {...f, id: '', aiFrom: f.id} : f; $s.modal = 'food-edit'; } $f.render(); return true;
 }
 if(d.mybookDel !== undefined){ remove(new Set([d.mybookDel])); return true; }
 if(d.mybookDelpick !== undefined){ if(st.pick?.size) remove(new Set(st.pick)); return true; }
 return false;
}
export function myBookChange(t){
 if(t.dataset?.mybookPick === undefined || !book().pick) return false;
 const p = book().pick; if(t.checked) p.add(t.dataset.mybookPick); else p.delete(t.dataset.mybookPick);
 const b = document.querySelector('[data-mybook-delpick]'); if(b){ b.textContent = `${p.size}개 지우기`; b.disabled = !p.size; } return true;
}
export function myBookInput(t){ if(t.id !== 'mybook-q') return false; const st = book(); st.q = t.value; st.more = 0; const l = document.getElementById('mybook-list'); if(l) l.innerHTML = myBookListHTML(); return true; }
