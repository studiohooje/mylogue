// 5.18.25 대표님: 메이트 사진에서 가져온 식사를 같은 방 사람에게 '같은 양'으로 보낸다.
// 받는 사람의 AI 검토함에 식사 초안으로 들어가고, 확정하면 그 사람 기록(복사본)이 된다. 서로 고쳐도 영향 없음.
import {firestoreContext, contentFingerprint} from './ai-drafts.js';
import {myMateName, getRoom} from './mate-cloud.js';
import {$s, $f} from './app-state.js';

export const mealSendId = (fromUid, groupId, toUid) => `m-${contentFingerprint(`${fromUid}\0${groupId}\0${toUid}`)}`;
// 받는 사람 초안에 넣을 음식(내 기록의 id·출처·메모는 빼고 양·영양만)
export const mealItemsFor = meals => meals.map(({id, mealGroupId, createdAt, updatedAt, source, aiEvidence, mate, copyKey, planned, note, ...x}) => JSON.parse(JSON.stringify(x)));
export const groupOf = meals => meals[0]?.mealGroupId || meals[0]?.id || '';

export async function sendMealTo(meals, toUid){
 const ctx = await firestoreContext(), fs = ctx.fs, me = ctx.user.uid, m = meals[0]?.mate;
 if(!m?.roomId) throw Error('메이트 사진에서 가져온 식사만 보낼 수 있어요.');
 const id = mealSendId(me, groupOf(meals), toUid), ref = fs.doc(ctx.db, 'users', toUid, 'aiDrafts', id), now = fs.serverTimestamp(), name = myMateName(ctx.user);
 const made = await fs.runTransaction(ctx.db, async tx => {
  const s = await tx.get(ref); if(s.exists()) return false;
  tx.set(ref, {id, requestId: id, type: 'meal', status: 'pending', schemaVersion: 1, sourceModel: 'mate', originalUtterance: `${name}님이 보낸 식사`.slice(0, 4000), parsedData: {items: mealItemsFor(meals)}, uncertainty: {}, evidence: {fromUid: me, fromName: name, roomId: m.roomId, room: m.room || '', postId: m.postId || '', photoKey: m.photoKey || '', at: m.at || 0}, createdAt: now, updatedAt: now});
  return true;
 });
 return {id, made};
}
// 방 사람마다 보낸 상태: '' 안 보냄 · pending 기다리는 중 · confirmed 수락 · rejected 거절
export async function mealSendState(meals){
 const ctx = await firestoreContext(), fs = ctx.fs, me = ctx.user.uid, m = meals[0]?.mate;
 const room = await getRoom(m.roomId); if(!room) throw Error('방을 찾지 못했어요. 방에서 나갔을 수 있어요.');
 const ppl = room.memberIds.filter(u => u !== me).map(u => ({uid: u, name: room.memberNames?.[u] || '메이트'}));
 const sent = new Set(m.sent || []);
 await Promise.all(ppl.map(async p => { if(!sent.has(p.uid)) return void (p.st = ''); try{ const s = await fs.getDoc(fs.doc(ctx.db, 'users', p.uid, 'aiDrafts', mealSendId(me, groupOf(meals), p.uid))); p.st = s.exists() ? s.data().status : 'gone'; }catch{ p.st = 'pending'; } }));
 return ppl;
}

// 방 사람 동그라미 색(mate-ui에서 옮겨 옴: 이 파일은 mate-ui를 import하지 않는다)
const COLORS = ['#8ce4e0', '#f2a98a', '#b8aaf2', '#f2d36b', '#7fe0b0', '#9fd2ee', '#d4a6dc', '#ffb3a1'];
export const colorOf = uid => COLORS[[...String(uid)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const av = p => `<span class="mate-av sm" style="--c:${colorOf(p.uid)}">${esc((p.name || '?').slice(0, 1))}</span>`;

// 보내고 내 식사에 '보낸 사람'을 적어 둔다(기록은 먼저 저장된 뒤라 보내기가 실패해도 잃지 않음)
export async function shareMeal(meals, uids){
 const ok = [], bad = [];
 for(const u of uids){ try{ await sendMealTo(meals, u); ok.push(u); }catch(e){ console.warn('식사 보내기 실패', u, e?.code || e); bad.push(u); } }
 if(ok.length){
  const ids = new Set(meals.map(m => m.id));
  $s.db = $f.save({...$s.db, meals: ($s.db.meals || []).map(m => ids.has(m.id) && m.mate ? {...m, mate: {...m.mate, sent: [...new Set([...(m.mate.sent || []), ...ok])]}} : m)});
 }
 return {ok, bad};
}

// 식사 고치기 창: 메이트 사진에서 온 식사면 사진 + '같은 양 보내기'
const qmMeals = () => { const ids = new Set(($s.qm?.rows || []).map(r => r.id)); return ($s.db.meals || []).filter(m => ids.has(m.id)); };
// box는 식사 고치기 창 안, sheet는 창 밖(창 애니메이션 안에 fixed가 갇히지 않게)
export function qmMateHTML(){
 const ms = qmMeals(), m = ms.find(x => x.mate?.roomId)?.mate; if(!m) return {box: '', sheet: ''};
 const n = (m.sent || []).length, q = $s.qmSend;
 const box = `<div class="qm-mate">${m.photoKey ? `<img data-mate-key="${esc(m.photoKey)}" alt="">` : ''}<div><b>${esc(m.room || '메이트')} 사진</b>${n ? `<small>${n}명에게 보냄</small>` : ''}</div><button type="button" class="button secondary" data-qmsend>같은 양 보내기</button></div>`;
 if(!q?.open) return {box, sheet: ''};
 const st = p => p.st === 'confirmed' ? '<span class="qm-st">수락함 ✓</span>' : p.st === 'rejected' ? '<span class="qm-st no">거절함</span>' : p.st ? '<span class="qm-st wait">기다리는 중</span>' : `<button type="button" class="button" data-qmsend-to="${esc(p.uid)}" ${q.busy ? 'disabled' : ''}>${q.busy === p.uid ? '보내는 중…' : '보내기'}</button>`;
 const tot = Math.round(ms.reduce((a, x) => a + (Number(x.calories) || 0), 0));
 const body = q.loading ? '<p class="hint">불러오는 중이에요.</p>' : q.err ? `<p class="hint">${esc(q.err)}</p>` : !q.ppl?.length ? '<p class="hint">이 방에 보낼 사람이 없어요.</p>' : `<div class="qm-ppl">${q.ppl.map(p => `<div class="qm-pp">${av(p)}<b>${esc(p.name)}</b>${st(p)}</div>`).join('')}</div>`;
 return {box, sheet: `<div class="mate-ov" data-qmsend-close><div class="mate-sheet qm-send" role="dialog" aria-label="같은 양 보내기"><div class="mate-sh"><b>같은 양 보내기</b><button type="button" class="mate-ib" data-qmsend-close aria-label="닫기">✕</button></div><p class="qm-sum">${esc(ms.map(x => x.name).join(' · '))} · ${tot.toLocaleString('ko-KR')}kcal</p>${body}</div></div>`};
}
export function qmMateClick(t){
 const b = t.closest?.('[data-qmsend],[data-qmsend-to],[data-qmsend-close]'), ds = b?.dataset || {};
 if(!b || (ds.qmsend === undefined && ds.qmsendTo === undefined && ds.qmsendClose === undefined)) return false;
 if(ds.qmsendClose !== undefined){ if(b === t || t.closest?.('.mate-ib')){ $s.qmSend = null; $f.render(); } return true; }
 const ms = qmMeals();
 if(ds.qmsend !== undefined){
  $s.qmSend = {open: true, loading: true}; $f.render();
  mealSendState(ms).then(ppl => { if($s.qmSend) { $s.qmSend = {open: true, ppl}; $f.render(); } }).catch(e => { if($s.qmSend) { $s.qmSend = {open: true, err: e.message || '방 사람을 불러오지 못했어요.'}; $f.render(); } });
  return true;
 }
 const u = b.dataset.qmsendTo, q = $s.qmSend; if(!u || !q || q.busy) return true;
 q.busy = u; $f.render();
 shareMeal(ms, [u]).then(({ok}) => { q.busy = ''; const p = q.ppl.find(x => x.uid === u); if(ok.length && p) p.st = 'pending'; $f.toast(ok.length ? `${p?.name || '메이트'}님 검토함에 보냈어요.` : '보내지 못했어요. 잠시 뒤 다시 눌러 주세요.'); $f.render(); });
 return true;
}
