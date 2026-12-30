// 5.0.1 마이태그: 고유 닉네임(대표님 2026-11-25). 중복 불가, 언제든 바꾸기, 바꾸면 이전 태그는 풀려 다른 사람이 쓸 수 있다.
// 태그로 방 초대(받은 사람의 '받은 초대'에 뜸). 친구 추가·랭킹은 이 태그 위에 붙일 다음 단계.
// 이 파일은 app.js를 import하지 않는다.
import {firestoreContext} from './ai-drafts.js';
import {meterSnap, meterDoc} from './read-meter.js';

/* 대표님 2026-12-30: 이름은 겹쳐도 되고, 마이태그만 고유. 영어 소문자·숫자만(대문자로 쳐도 소문자로 바꿔 받는다). 그 전에 정한 한글·대문자 태그는 바꾸기 전까지 그대로 쓴다 */
export const TAG_RE = /^[a-z0-9]{3,16}$/;
export const RESERVED = ['root', 'system'];
// 5.0.6 보안 감사: 이 말이 '들어간' 태그도 막는다(서버 규칙 tagOk와 같은 목록)
export const RESERVED_PART = /(admin|mylogue|official|support|staff)/;
export const tagKey = t => String(t || '').trim().replace(/^@/, '');
// 이름은 겹쳐도 되지만 불건전한 말·운영자 흉내는 안 된다. shortcut: 짧은 낱말 목록이라 돌려 쓴 말은 못 막음, 신고가 늘면 서버 검사로
const RUDE = /(씨발|시발|씨팔|시팔|ㅅㅂ|병신|ㅂㅅ|좆|섹스|야동|보지|자지|창녀|니애미|느금마|강간|fuck|bitch|porn|pussy|nigger|penis|vagina)/;
export const nameProblem = n => { const v = String(n || '').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎ]/g, ''); return RUDE.test(v) ? '쓸 수 없는 말이 들어 있어요.' : /(운영자|관리자|마이로그|mylogue|admin)/.test(v) ? '운영자처럼 보이는 이름은 쓸 수 없어요.' : ''; };
export const newTag = t => tagKey(t).toLowerCase();
export function tagProblem(t){
  const v = newTag(t);
  if(!v) return '마이태그를 적어 주세요.';
  if(!/^[a-z0-9]+$/.test(v)) return '영어 소문자와 숫자만 쓸 수 있어요.';
  if(!TAG_RE.test(v)) return v.length > 16 ? '마이태그는 16자까지예요.' : '3자 이상 적어 주세요.';
  if(RESERVED.includes(v) || RESERVED_PART.test(v)) return '쓸 수 없는 마이태그예요(운영자·공식 계정처럼 보이는 말은 못 써요).';
  if(RUDE.test(v)) return '쓸 수 없는 말이 들어 있어요.';
  return '';
}
// 예전에 정한 Moon·MOON이 있으면 moon도 남이 못 쓴다(헷갈리지 않게)
const sameTags = v => [...new Set([v, v.toUpperCase(), v.replace(/^[a-z]/, c => c.toUpperCase())])];
let mine = null; // {tag} | {tag:''} 확인 끝, null 아직 모름
export const myTagCached = () => mine?.tag || '';
export async function loadMyTag(force = false){
  if(mine && !force) return mine.tag;
  const c = await firestoreContext(), s = meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'profiles', c.user.uid)),'tag');
  mine = {tag: s.exists() ? String(s.data().tag || '') : ''};
  return mine.tag;
}
export async function tagAvailable(t){
  const p = tagProblem(t); if(p) return {ok: false, msg: p};
  const v = newTag(t), c = await firestoreContext(), all = await Promise.all(sameTags(v).map(async x => meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'tags', x)),'tag')));
  if(all.some(s => s.exists() && s.data().uid !== c.user.uid)) return {ok: false, msg: '이미 누가 쓰고 있어요.'};
  return {ok: true, msg: all[0].exists() ? '지금 내 마이태그예요.' : '쓸 수 있어요.'};
}
// 새 태그 잡기 + 이전 태그 놓기 + 프로필을 한 묶음으로(규칙이 중복·하나만 가지기를 강제)
export async function setMyTag(t, {rooms = []} = {}){
  const free = await tagAvailable(t); if(!free.ok) throw Error(free.msg);
  const tag = newTag(t), c = await firestoreContext(), fs = c.fs, uid = c.user.uid;
  const old = mine?.tag ?? await loadMyTag();
  const b = fs.writeBatch(c.db), now = fs.serverTimestamp();
  b.set(fs.doc(c.db, 'tags', tagKey(tag)), {uid, tag, updatedAt: now});
  b.set(fs.doc(c.db, 'profiles', uid), {tag, updatedAt: now});
  if(old && tagKey(old) !== tagKey(tag)) b.delete(fs.doc(c.db, 'tags', tagKey(old)));
  try{ await b.commit(); }catch(e){ throw Error(/permission/i.test(String(e?.code || e?.message)) ? '이미 누가 쓰고 있거나 쓸 수 없는 마이태그예요.' : '저장하지 못했어요. 잠시 뒤 다시 해 주세요.'); }
  mine = {tag};
  /* 5.18.11 방에 보이는 이름은 본명이라 태그를 바꿔도 그대로 */ void rooms;
  return tag;
}
export async function uidOfTag(t){
  const c = await firestoreContext(); /* 예전 대문자 태그는 친 그대로, 새 태그는 소문자로 */
  for(const k of new Set([tagKey(t), newTag(t)])){ const s = meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'tags', k)),'tag'); if(s.exists()) return {uid: s.data().uid, tag: s.data().tag}; }
  return null;
}
// 태그로 방 초대: 초대 코드를 만들고 받는 사람 앞으로 '받은 초대'를 남긴다
export async function inviteByTag(room, t, makeCode){
  const who = await uidOfTag(t); if(!who) throw Error('그 마이태그를 쓰는 사람이 없어요. 철자를 확인해 주세요.');
  const c = await firestoreContext(), fs = c.fs;
  if(who.uid === c.user.uid) throw Error('내 마이태그예요.');
  if(room.memberIds.includes(who.uid)) throw Error(`@${who.tag} 님은 이미 이 방에 있어요.`);
  const code = await makeCode(room);
  try{ await fs.setDoc(fs.doc(c.db, 'mateDirect', `${who.uid}_${room.id}`), {toUid: who.uid, fromUid: c.user.uid, fromTag: (mine?.tag || '').slice(0, 16), roomId: room.id, roomName: room.name, code, createdAt: fs.serverTimestamp()}); }
  catch{ throw Error(`@${who.tag} 님에게 이미 이 방 초대가 가 있어요.`); }
  return who.tag;
}
export async function listDirectInvites(){
  const c = await firestoreContext(), fs = c.fs;
  const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'mateDirect'), fs.where('toUid', '==', c.user.uid))),'tag');
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}
export async function dropDirectInvite(id){ const c = await firestoreContext(); try{ await c.fs.deleteDoc(c.fs.doc(c.db, 'mateDirect', id)); }catch{} }
