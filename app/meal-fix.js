// 6.6.0 대표님: 이미 저장한 식사를 마일로 코치에게 말로 고치기("돈까스 튀김옷 벗겨 먹었어").
// 저장된 식사를 마이로그 코드로 대화에 넣어 두면, AI는 '방금 만든 기록 고치기' 규칙대로 식사 전체를 다시 준다.
// 이 파일은 app.js를 import하지 않는다.
import {PICK_KEYS} from './food-pick.js';
import {mealGroups} from './timeline-view.js';

const hhmm = iso => { const d = new Date(iso); return Number.isNaN(+d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const norm = t => String(t || '').normalize('NFKC').replace(/\s*·.*$/, '').replace(/[\s()\-_/.,]/g, '').toLowerCase();
const kcalOf = items => Math.round(items.reduce((s, m) => s + (Number(m.calories) || 0), 0));

// 고칠 식사 한 끼: 식단 화면의 끼니 묶음(key)과 같은 기준. 6.7.1 대표님: 예정 식사도 고친다(고친 뒤에도 예정 그대로)
export function fixTarget(db, date, key) {
 const g = mealGroups((db?.meals || []).filter(m => m.date === date)).find(x => x.key === key);
 if (!g || !g.items.length) return null;
 const first = g.items[0], time = hhmm(first.loggedAt);
 return {date, key, slot: first.slot || '식사', time, kcal: kcalOf(g.items), ids: g.items.map(m => m.id), groupId: first.mealGroupId || '', loggedAt: first.loggedAt || '', ...(g.items.every(m => m.planned) ? {planned: true} : {})};
}
// 대화에 넣을 '지금 기록'(AI가 고친 뒤 전체를 다시 줄 수 있게)
export function fixCode(db, t) {
 const items = (db?.meals || []).filter(m => t.ids.includes(m.id)).map(m => ({name: m.name, qty: m.servingQty, unit: m.servingUnit || '회', ...(Number(m.unitGrams) > 0 ? {grams: m.unitGrams} : {}), kcal: m.calories, carbs: m.carbs, protein: m.protein, fat: m.fat}));
 return `${t.planned ? '먹을 예정으로 적어 둔 식사예요. ' : ''}지금 저장된 기록이에요. 고친 뒤 이 식사 전체를 다시 줄게요.\n\`\`\`json\n${JSON.stringify({mylogue: 1, records: [{type: 'meal', date: t.date, time: t.time, slot: t.slot, items}]})}\n\`\`\``;
}
// 바뀐 음식만 옛 열량을 남겨 '800 → 460'처럼 보이게
export function markChanges(card, db, t) {
 const old = new Map((db?.meals || []).filter(m => t.ids.includes(m.id)).map(m => [norm(m.name), m]));
 for (const it of card.parsedData?.items || []) { const o = old.get(norm(it.name)); if (o && o.calories != null && it.calories != null && Math.round(o.calories) !== Math.round(it.calories)) it.was = Math.round(o.calories); }
 return card;
}
// 버튼 없이 대화창에 "점심 돈까스 튀김옷 벗겼어"라고 한 경우: 같은 날·같은 끼니에 음식 이름이 겹치는 저장된 식사가 있으면 그 식사를 고치는 것으로 본다
export function guessTarget(db, card) {
 const items = card?.parsedData?.items || [], it = items[0]; if (!it) return null;
 const date = String(it.date || it.loggedAt || '').slice(0, 10), slot = it.mealType || it.slot || '';
 if (!date || !slot) return null;
 const names = new Set(items.map(x => norm(x.name))); let found = null;
 for (const g of mealGroups((db?.meals || []).filter(m => m.date === date && !m.planned))) {
  if ((g.items[0].slot || '') !== slot) continue;
  const hit = g.items.filter(m => names.has(norm(m.name))).length;
  if (hit && hit * 2 >= g.items.length) { if (found) return null; found = g; } /* 같은 끼니에 비슷한 식사가 둘이면 짐작하지 않음 */
 }
 return found ? {...fixTarget(db, date, found.key), guessed: true} : null;
}
// AI 답 카드에 고칠 대상을 붙인다: 같은 끼니 카드만(버튼으로 연 식사 먼저, 아니면 말로 짐작).
// 대상 카드는 앱이 내 지난 값으로 맞춘 열량을 AI가 고친 값(aiVals)으로 되돌린다. aiVals는 모든 카드에서 지운다.
const ADJUST = /벗|빼|뺐|뺀|남기|남겼|남긴|덜 |적게|많이|반만|없이|국물|소스|튀김옷/; // 6.18.0 짐작으로 고치기가 됐을 땐 이런 말이 있을 때만 AI 값, 아니면 음식 DB 값 그대로
export function fixCards(cards, db, fix, say = null) {
 const meals = (cards || []).filter(c => c.type === 'meal' && !c.suggest);
 for (const c of cards || []) {
  /* 버튼으로 연 식사: 같은 끼니 카드, 또는 답에 식사 카드가 하나뿐이면 그 카드 */
  const t = c.type !== 'meal' || c.suggest ? null : fix && ((c.parsedData?.items?.[0]?.slot || '') === fix.slot || meals.length === 1) ? fix : guessTarget(db, c);
  for (const it of c.parsedData?.items || []) { if (t && it.aiVals && !(it.amts && !fix && say != null && !ADJUST.test(say))) { Object.assign(it, it.aiVals); if (it.amts) for (const k of PICK_KEYS) delete it[k]; } delete it.aiVals; }
  if (t) { c.fixOf = t; markChanges(c, db, t); }
 }
 return cards;
}
// 새 기록을 원래 끼니 자리(같은 묶음·시각)에 두고, 원래 기록에만 있던 정보(메이트·메모·나눔, 열량이 그대로면 나트륨 등)는 이어 받는다
const NUTS = ['calories', 'carbs', 'protein', 'fat'];
export function keepPlace(rec, t, before = []) {
 const o = before.find(m => norm(m.name) === norm(rec.name)), first = before[0] || {};
 const carry = {};
 if (first.mate && !rec.mate) carry.mate = first.mate;
 if (o) { const same = NUTS.every(k => Math.round(Number(o[k]) || 0) === Math.round(Number(rec[k]) || 0)) && Number(o.servingQty) === Number(rec.servingQty);
  for (const [k, v] of Object.entries(o)) if (v != null && v !== '' && (rec[k] == null || rec[k] === '') && !['id', 'createdAt', 'updatedAt', 'aiEstimate', 'aiEvidence', ...NUTS].includes(k) && (same || !/sodium|sugar|fiber|chol|satFat|transFat|potassium|calcium|iron/i.test(k))) carry[k] = v; }
 return {...rec, ...carry, date: t.date, slot: t.slot, mealGroupId: t.groupId, ...(t.loggedAt ? {loggedAt: t.loggedAt} : {}), ...(t.planned ? {planned: true} : {})};
}
