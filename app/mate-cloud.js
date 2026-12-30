// 5.0.0 로그메이트 서버 연결: Firestore(방·초대·글·요약·공개 범위 요청) + AI 서버의 사진 저장소(R2).
// 규칙(firestore.rules)이 멤버 확인·공개 범위·전원 동의를 강제하고, 이 파일은 그 모양대로 읽고 쓴다.
// 이 파일은 app.js를 import하지 않는다.
import {cleanFace, sharedFace} from './profile.js';
import {isPlus} from './plan.js';
import {firestoreContext} from './ai-drafts.js';
import {meterSnap, meterDoc} from './read-meter.js';
import {aiWorkerUrl} from './ai-config.js';
import {sharesFor, shareKey, MATE_KINDS} from './mate-share.js';
import {myTagCached} from './mytag.js';
import {$s} from './app-state.js';

// 5.4.9 대표님(2026-11-26): 방 인원은 무료 10명, 방장이 플러스면 50명. 무료 사용자는 들어가 있는 방(만든 방 + 초대받은 방, 코치방 제외) 5개까지.
export const MATE_MAX = 10;
export const MATE_MAX_PLUS = 50;
export const MATE_ROOMS_FREE = 5;
export const mateRoomCount = rooms => (rooms || []).filter(r => r && r.type !== 'coach').length;
export const mateRoomsFull = (rooms, plus) => !plus && Array.isArray(rooms) && mateRoomCount(rooms) >= MATE_ROOMS_FREE;
// 방 정원: 내가 방장이면 내 플러스 여부로 정해지고, 아니면 앱에선 알 수 없어(서버 규칙이 방장 기준으로 막는다) null.
export const mateRoomCap = (room, uid, plus) => room?.ownerUid === uid ? (plus ? MATE_MAX_PLUS : MATE_MAX) : (room?.memberIds?.length > MATE_MAX ? MATE_MAX_PLUS : null);
// 대표님(2026-11-25): 방의 대화·사진은 90일만 보관(지나면 자동 삭제) → 5.13.8 자동 삭제 없앰(영구 보관). '내 기록에 남기기'로 옮긴 숫자는 기록으로 영구히 남는다.
export const MATE_KEEP_DAYS = 90;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789';
export const randomId = (n = 16, chars = ID_CHARS) => { const a = new Uint8Array(n); (globalThis.crypto || {getRandomValues: x => x.map(() => Math.floor(Math.random() * 256))}).getRandomValues(a); return Array.from(a, v => chars[v % chars.length]).join(''); };
export const newMateCode = () => randomId(8, CODE_CHARS);
/* 5.18.11 대표님: 메이트·코치에게 보이는 이름은 본명(프로필 '이름') → 없으면 구글 이름 → 마이태그. 같은 이름이면 화면에서 마이태그로 구분 */
export const myMateName = user => String($s.db?.settings?.profile?.nickname || user?.displayName || myTagCached() || (user?.email || '').split('@')[0] || '나').trim().slice(0, 20) || '나';
export async function syncMateName(rooms = []){
  try{ const c = await firestoreContext(), fs = c.fs, uid = c.user?.uid, n = myMateName(c.user); if(!uid) return;
    for(const r of rooms){ if(!r?.id || (r.memberNames || {})[uid] === n) continue; try{ await fs.updateDoc(fs.doc(c.db, 'rooms', r.id), {[`memberNames.${uid}`]: n, updatedAt: fs.serverTimestamp()}); r.memberNames = {...r.memberNames, [uid]: n}; }catch{} } }catch{}
}
/* 방 사람들의 마이태그를 한 번 읽어 둔다(profiles/{uid}.tag) — 이름 옆에 흐리게 */
const tagOfUid = new Map();
export const cachedTagOf = uid => tagOfUid.get(uid) || '';
export async function loadDupTags(uids = []){
  const need = uids.filter(u => !tagOfUid.has(u)); if(!need.length) return false;
  try{ const c = await firestoreContext(); for(const u of need){ try{ const sn = meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'profiles', u)), 'tag'); tagOfUid.set(u, sn.exists() ? String(sn.data().tag || '') : ''); }catch{ tagOfUid.set(u, ''); } } }catch{ return false; }
  return true;
}
export const dupUids = names => { const by = {}; for(const [u, n] of Object.entries(names || {})) (by[n] ||= []).push(u); return Object.values(by).filter(a => a.length > 1).flat(); };
export const nameWithTag = (names, uid) => { const n = (names || {})[uid] || ''; return dupUids(names).includes(uid) && cachedTagOf(uid) ? `${n} · @${cachedTagOf(uid)}` : n; };
/* 이름은 겹쳐도 되니 이름 옆에 고유한 마이태그를 작고 흐리게(대표님 2026-12-30) */
export const tagHTML = tag => tag ? `<small class="nm-tag">@${String(tag).replace(/[&<>"']/g, '')}</small>` : '';
const ms = t => t?.toMillis ? t.toMillis() : (typeof t === 'number' ? t : Date.parse(t || '') || 0);
const roomOf = snap => { const d = snap.data() || {}; return {id: snap.id, name: d.name, type: d.type, ownerUid: d.ownerUid, memberIds: d.memberIds || [], memberNames: d.memberNames || {}, banned: Array.isArray(d.banned) ? d.banned : [], scope: {body: false, meal: false, work: false, ...(d.scope || {})}, appliedProposal: d.appliedProposal || '', lastPostAt: ms(d.lastPostAt) || 0, lastPost: d.lastPost || null, linkId: d.linkId || '', updatedAt: ms(d.updatedAt)}; };

/* 5.21.4 마지막 글 한 줄: 사진은 '사진', 글은 앞 40자 */
export const lastPostLine = (uid, name, kind, text) => ({uid, name: String(name || '').slice(0, 40), text: kind === 'photo' ? '사진' : String(text || '').replace(/\s+/g, ' ').trim().slice(0, 40)});
export async function listRooms(){
  const c = await firestoreContext(), fs = c.fs;
  const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'rooms'), fs.where('memberIds', 'array-contains', c.user.uid))),'mate');
  return snap.docs.map(roomOf).sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function getRoom(id){ const c = await firestoreContext(), s = meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'rooms', id)),'mate'); return s.exists() ? roomOf(s) : null; }

export async function createRoom({name, type = 'friends', scope = {body: false, meal: true, work: true}}){ // 2026-11-27 안전 점검: 체중·체성분(수치)은 기본 비공개, 방 만들 때 켤 수 있음
  const c = await firestoreContext(), fs = c.fs, id = randomId(16), now = fs.serverTimestamp();
  const sc = Object.fromEntries(MATE_KINDS.map(k => [k, type === 'mine' ? true : scope[k] === true]));
  await fs.setDoc(fs.doc(c.db, 'rooms', id), {name: String(name || '').trim().slice(0, 30) || (type === 'mine' ? '내 방' : '메이트 방'), type, ownerUid: c.user.uid, memberIds: [c.user.uid], memberNames: {[c.user.uid]: myMateName(c.user)}, scope: sc, joinCode: '', appliedProposal: '', createdAt: now, updatedAt: now});
  return id;
}

// 5.4.0 D1 코치방: 코치·회원 연동(links)마다 하나. 방 id는 연동에서 정해지고(둘 중 누가 먼저 열어도 같은 방), 공유는 연동 동의 범위를 따른다.
export function coachRoomId(linkId){ let h1 = 0x811c9dc5, h2 = 0x01000193; for(const ch of String(linkId)){ const c = ch.charCodeAt(0); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ (c * 31), 2246822519) >>> 0; } return `co${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`; }
export async function ensureCoachRoom(link){
  const id = coachRoomId(link.id), have = await getRoom(id).catch(() => null); if(have) return id;
  const c = await firestoreContext(), fs = c.fs, now = fs.serverTimestamp();
  await fs.setDoc(fs.doc(c.db, 'rooms', id), {name: `${String(link.trainerName || '코치').slice(0, 12)} 코치 · ${String(link.memberName || '회원').slice(0, 12)}`, type: 'coach', ownerUid: c.user.uid, memberIds: [link.trainerUid, link.memberUid], memberNames: {[link.trainerUid]: String(link.trainerName || '코치').slice(0, 20), [link.memberUid]: String(link.memberName || '회원').slice(0, 20)}, scope: {body: false, meal: false, work: false}, joinCode: '', appliedProposal: '', linkId: link.id, createdAt: now, updatedAt: now});
  return id;
}
export async function createMateInvite(room){
  const c = await firestoreContext(), fs = c.fs, code = newMateCode();
  await fs.setDoc(fs.doc(c.db, 'mateInvites', code), {code, roomId: room.id, roomName: room.name, scope: room.scope, inviterUid: c.user.uid, inviterName: myMateName(c.user), memberCount: room.memberIds.length, expiresAt: fs.Timestamp.fromMillis(Date.now() + 7 * 864e5), createdAt: fs.serverTimestamp()});
  return code;
}
/* 5.4.3 공개 주소 mylogue.fit. 앱(APK)·로컬에서 만든 초대 링크도 공개 주소로 */
export const inviteLink = (code, base = /(^|\.)mylogue\.fit$/.test(globalThis.location?.hostname || '') ? `${location.origin}${location.pathname}` : 'https://mylogue.fit/') => `${base.replace(/\/index\.html$/, '/')}#mate-${code}`;
export async function readMateInvite(code){
  const c = await firestoreContext(), s = meterDoc(await c.fs.getDoc(c.fs.doc(c.db, 'mateInvites', String(code || '').toUpperCase())),'mate');
  if(!s.exists()) throw Error('초대 링크를 찾지 못했어요. 메이트에게 새 링크를 받아 주세요.');
  const d = s.data(); if(ms(d.expiresAt) < Date.now()) throw Error('초대 링크가 만료됐어요(7일). 메이트에게 새 링크를 받아 주세요.');
  return {...d, expiresAt: ms(d.expiresAt)};
}
export async function joinRoom(inv){
  const c = await firestoreContext(), fs = c.fs;
  if(inv.memberCount >= MATE_MAX_PLUS) throw Error(`이 방은 ${MATE_MAX_PLUS}명이 다 찼어요.`);
  try {
    await fs.updateDoc(fs.doc(c.db, 'rooms', inv.roomId), {memberIds: fs.arrayUnion(c.user.uid), [`memberNames.${c.user.uid}`]: myMateName(c.user), joinCode: inv.code, updatedAt: fs.serverTimestamp()});
  } catch(e){ throw Error(/permission/i.test(String(e?.code || e?.message)) ? `들어가지 못했어요. 이미 들어가 있거나 방이 다 찼을 수 있어요(최대 ${MATE_MAX}명 · 방장이 플러스면 ${MATE_MAX_PLUS}명).` : '들어가지 못했어요. 잠시 뒤 다시 해 주세요.'); }
  return inv.roomId;
}
export async function leaveRoom(room){
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid;
  if(room.ownerUid === uid && room.memberIds.length > 1) throw Error('방장은 먼저 다른 메이트에게 방장을 넘겨야 나갈 수 있어요.');
  for(const k of MATE_KINDS) await fs.deleteDoc(fs.doc(c.db, 'rooms', room.id, 'shares', `${uid}_${k}`)); // 6.2.8: 요약을 못 지우면 방을 나가지 않는다(없는 문서 지우기는 오류가 아님)
  await fs.deleteDoc(fs.doc(c.db, 'rooms', room.id, 'faces', uid));
  loadLast(uid); for(const k of [...lastShare.keys()]) if(k.startsWith(`${room.id}|`)) lastShare.delete(k); saveLast(uid); /* 다시 들어오면 새로 보낸다 */
  if(room.memberIds.length <= 1){ await fs.deleteDoc(fs.doc(c.db, 'rooms', room.id)); return; }
  const names = {...room.memberNames}; delete names[uid];
  await fs.updateDoc(fs.doc(c.db, 'rooms', room.id), {memberIds: room.memberIds.filter(x => x !== uid), memberNames: names, updatedAt: fs.serverTimestamp()});
}
export async function handOver(room, to){ const c = await firestoreContext(); await c.fs.updateDoc(c.fs.doc(c.db, 'rooms', room.id), {ownerUid: to, updatedAt: c.fs.serverTimestamp()}); }

// 글(사진·말)
/* 5.13.14 방을 열 때마다 최근 글 80개를 다시 읽던 것: 기기에 기억해 두고 새 글만 받는다. 남이 지운 글은 30분마다 한 번 전체로 맞춤 */
const postCache = new Map();
export async function listPosts(roomId, n = 80, {force = false} = {}){
  const c = await firestoreContext(), fs = c.fs, key = `mylogue.mate.posts.${c.user.uid}.${roomId}`, col = fs.collection(c.db, 'rooms', roomId, 'posts');
  const conv = d => { const x = d.data(); return {id: d.id, ...x, takenAt: ms(x.takenAt), createdAt: ms(x.createdAt) || Date.now()}; };
  let cache = postCache.get(key); if(!cache) try{ cache = JSON.parse(globalThis.localStorage?.getItem(key) || 'null'); }catch{}
  /* 5.13.40 대표님(사용량 획기적으로): 방을 열 때마다 최근 20개(또는 80개)를 다시 받던 것 → 받은 글은 하루 동안 다시 쓰고, 새 글만 받는다. 최근 20개의 반응·삭제 맞추기는 10분에 한 번만 */
  const fresh = cache && Array.isArray(cache.posts) && Date.now() - cache.full < 24 * 36e5;
  let posts;
  if(fresh){
    /* 5.13.39 새 글만 받으면 최근 글의 반응·삭제가 30분 동안 안 보였다 → 최근 20개는 서버 값으로 맞춘다 */
    const newest = Math.max(0, ...cache.posts.map(p => p.createdAt || 0));
    /* 5.13.59 F-16: 반응이 상대에게 10분 늦게 보였다 → 2분으로 줄이고, 당겨서 새로고침(force)은 늘 최근 20개를 맞춤 */
    if(!force && Date.now() - (cache.recent || cache.full || 0) < 2 * 60e3){
      const snap = meterSnap(await fs.getDocs(fs.query(col, fs.where('createdAt', '>', fs.Timestamp.fromMillis(newest)), fs.orderBy('createdAt', 'asc'), fs.limit(n))),'mate');
      const add = snap.docs.map(conv), ids = new Set(add.map(p => p.id));
      posts = [...cache.posts.filter(p => !ids.has(p.id)), ...add].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(-n); cache = {...cache, posts};
      postCache.set(key, cache); try{ globalThis.localStorage?.setItem(key, JSON.stringify(cache)); }catch{}
      return posts;
    }
    const snap = meterSnap(await fs.getDocs(fs.query(col, fs.orderBy('createdAt', 'desc'), fs.limit(20))),'mate');
    const add = snap.docs.map(conv).reverse(), ids = new Set(add.map(p => p.id)), oldest = add[0]?.createdAt || 0;
    if(add.length === 20 && oldest > newest){ posts = add; cache = {full: Date.now(), recent: Date.now(), posts}; }
    else { posts = [...cache.posts.filter(p => !ids.has(p.id) && !(p.createdAt >= oldest && add.length)), ...add].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(-n); cache = {full: cache.full, recent: Date.now(), posts}; }
  } else {
    const snap = meterSnap(await fs.getDocs(fs.query(col, fs.orderBy('createdAt', 'desc'), fs.limit(n))),'mate');
    posts = snap.docs.map(conv).reverse(); cache = {full: Date.now(), recent: Date.now(), posts};
  }
  postCache.set(key, cache); try{ globalThis.localStorage?.setItem(key, JSON.stringify(cache)); }catch{}
  return posts;
}
/* 5.13.34 '이전 대화 더 보기': 가장 오래된 글보다 앞의 n개(기기에 기억하지 않고 화면에만) */
// 5.18.26 예전 식사를 메이트 사진에 다시 잇기: 그 시각 앞뒤 사진을 서버에서 바로 찾는다(최근 글 캐시 밖의 오래된 식사도)
export async function postsAround(roomId, at, win = 30 * 60000){
  const c = await firestoreContext(), fs = c.fs;
  const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'rooms', roomId, 'posts'), fs.where('takenAt', '>=', fs.Timestamp.fromMillis(at - win)), fs.where('takenAt', '<=', fs.Timestamp.fromMillis(at + win)), fs.limit(20))),'mate');
  return snap.docs.map(d => { const x = d.data(); return {id: d.id, ...x, takenAt: ms(x.takenAt), createdAt: ms(x.createdAt)}; });
}
export async function listOlder(roomId, beforeMs, n = 40){
  const c = await firestoreContext(), fs = c.fs, col = fs.collection(c.db, 'rooms', roomId, 'posts');
  const snap = meterSnap(await fs.getDocs(fs.query(col, fs.where('createdAt', '<', fs.Timestamp.fromMillis(beforeMs)), fs.orderBy('createdAt', 'desc'), fs.limit(n))),'mate');
  return snap.docs.map(d => { const x = d.data(); return {id: d.id, ...x, takenAt: ms(x.takenAt), createdAt: ms(x.createdAt) || 0}; }).reverse();
}
export function forgetPost(roomId, id){ for(const [k, v] of postCache) if(k.endsWith(`.${roomId}`)){ v.posts = v.posts.filter(p => p.id !== id); try{ globalThis.localStorage?.setItem(k, JSON.stringify(v)); }catch{} } }
// 보관 기간이 지난 글 정리: 방을 열 때 한 번(이 실행 동안 방마다 한 번). 지울 게 없으면 읽기 1번만 든다.
const swept = new Set();
/* 5.13.8 대표님: 자동 삭제 없앰(비용상 이유가 거의 없음 — 사진 평균 26KB). expireAt은 규칙이 요구해서 계속 붙이지만 아무도 지우지 않는다 */
export async function sweepExpired(roomId){
  return 0;
  if(swept.has(roomId)) return 0; swept.add(roomId);
  const c = await firestoreContext(), fs = c.fs;
  const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'rooms', roomId, 'posts'), fs.where('expireAt', '<', fs.Timestamp.now()), fs.limit(30))),'mate');
  let n = 0;
  for(const d of snap.docs){ try{ await fs.deleteDoc(d.ref); n++; }catch{} }
  return n;
}
export async function addPost(roomId, {kind = 'photo', text = '', photoKey = '', photoKind = '', takenAt = Date.now(), rec = ''} = {}){
  const c = await firestoreContext(), fs = c.fs, id = randomId(20);
  await fs.setDoc(fs.doc(c.db, 'rooms', roomId, 'posts', id), {uid: c.user.uid, name: myMateName(c.user), kind, text: String(text).slice(0, 500), photoKey, photoKind, takenAt: fs.Timestamp.fromMillis(Math.min(takenAt, Date.now())), rec: String(rec).slice(0, 80), createdAt: fs.serverTimestamp(), expireAt: fs.Timestamp.fromMillis(Date.now() + MATE_KEEP_DAYS * 864e5)});
  /* 5.13.34 방 목록 '새 글' 표시용: 마지막 글 시각(실패해도 글은 올라감) · 5.21.4 홈 바로가기용 한 줄도(규칙이 아직 옛것이면 시각만) */const at = {lastPostAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp()}, ref = fs.doc(c.db, 'rooms', roomId);
  try{ await fs.updateDoc(ref, {...at, lastPost: lastPostLine(c.user.uid, myMateName(c.user), kind, text)}); }catch{ try{ await fs.updateDoc(ref, at); }catch{} }
  return id;
}
/* 5.13.34 박수 → 5.13.37 반응: 내 반응만 바꾸기(문자열 = 반응, false = 없음) */
export async function toggleClap(roomId, postId, v){
  const c = await firestoreContext(), fs = c.fs;
  const val = typeof v === 'string' ? v : !!v;
  await fs.updateDoc(fs.doc(c.db, 'rooms', roomId, 'posts', postId), {[`claps.${c.user.uid}`]: val});
  /* 5.13.39 기기 저장분에도 내 반응을 남긴다(새로 고침하면 사라지던 문제) */
  for(const [k, cache] of postCache) if(k.endsWith(`.${roomId}`)){ const p = cache.posts.find(x => x.id === postId); if(p){ p.claps = {...(p.claps || {}), [c.user.uid]: val}; try{ globalThis.localStorage?.setItem(k, JSON.stringify(cache)); }catch{} } }
}
/* 5.13.39 방을 열어 둔 동안 새 글·그 글의 반응을 바로 받는다(지금 이후 글만 → 처음엔 읽기 0) */
export async function watchPosts(roomId, sinceMs, onPosts){
  const c = await firestoreContext(), fs = c.fs, key = `mylogue.mate.posts.${c.user.uid}.${roomId}`, col = fs.collection(c.db, 'rooms', roomId, 'posts');
  return fs.onSnapshot(fs.query(col, fs.where('createdAt', '>', fs.Timestamp.fromMillis(sinceMs)), fs.orderBy('createdAt', 'asc'), fs.limit(50)), snap => {
    const got = snap.docs.map(d => { const x = d.data(); return {id: d.id, ...x, takenAt: ms(x.takenAt), createdAt: ms(x.createdAt) || Date.now()}; });
    const gone = snap.docChanges().filter(ch => ch.type === 'removed').map(ch => ch.doc.id);
    const cache = postCache.get(key); if(cache){ const ids = new Set([...got.map(p => p.id), ...gone]); cache.posts = [...cache.posts.filter(p => !ids.has(p.id)), ...got].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); try{ globalThis.localStorage?.setItem(key, JSON.stringify(cache)); }catch{} }
    onPosts(got, gone);
  }, e => console.warn('메이트 실시간 받기 멈춤', e?.code || e));
}
/* 5.13.8 자동 삭제를 없앤 대신: 계정을 지우면 내가 메이트 방에 올린 사진·글도 모두 지운다(사진 파일까지) */
// 5.13.59 F-01: 계정 삭제 — 모든 방(내 방 포함)의 내 글·사진을 지우고, 요약을 지우고 방에서 나간다(방장이면 다른 사람에게 넘기고, 혼자면 방을 지움)
export async function leaveAllMate(){
  // 6.2.8 출시 전 검사: 500개씩 끝까지 지우고, 하나라도 못 지우면 실패로 알린다(계정 삭제가 멈추고 다시 누르면 이어서)
  const c = await firestoreContext(), uid = c.user.uid; let n = 0, failed = 0;
  for(const room of await listRooms()){
    try{
      for(;;){
        const snap = meterSnap(await c.fs.getDocs(c.fs.query(c.fs.collection(c.db, 'rooms', room.id, 'posts'), c.fs.where('uid', '==', uid), c.fs.limit(500))),'mate');
        if(!snap.docs.length) break;
        let gone = 0;
        for(const d of snap.docs){ try{ await deletePost(room.id, {id: d.id, ...d.data()}, {strict: true}); n++; gone++; }catch(e){ failed++; console.warn('글 삭제 실패', d.id, e?.code || e); } }
        if(gone < snap.docs.length) throw Error('글 삭제 실패'); // 못 지운 글이 있으면 방을 나가지 않는다(다시 눌렀을 때 그 방을 다시 찾도록)
      }
      let r = room; const others = (room.memberIds || []).filter(x => x !== uid);
      if(room.ownerUid === uid && others.length){ await handOver(room, others[0]); r = {...room, ownerUid: others[0]}; }
      await leaveRoom(r);
    }catch(e){ failed++; console.warn('방 정리 실패', room.id, e?.code || e); }
  }
  if(failed) throw Error(`메이트 방 정리 중 ${failed}건을 지우지 못했어요. 잠시 뒤 다시 눌러 주세요.`);
  return n;
}
export async function deleteMyMatePosts(){
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid; let n = 0;
  for(const room of await listRooms()){
    if(room.type === 'mine') continue;
    const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'rooms', room.id, 'posts'), fs.where('uid', '==', uid), fs.limit(500))),'mate');
    for(const d of snap.docs){ try{ await deletePost(room.id, {id: d.id, ...d.data()}); n++; }catch{} }
  }
  return n;
}
export async function deletePost(roomId, post, {strict = false} = {}){
  const c = await firestoreContext();
  // strict(계정 삭제): 사진 파일부터 지운다. 실패하면 글도 남겨 두어 다시 눌렀을 때 사진까지 지울 수 있게
  if(strict && post.photoKey){ await workerCall('mate/delete', {key: post.photoKey}); forgetPhoto(post.photoKey); }
  await c.fs.deleteDoc(c.fs.doc(c.db, 'rooms', roomId, 'posts', post.id)); forgetPost(roomId, post.id);
  if(!strict && post.photoKey){ try{ await workerCall('mate/delete', {key: post.photoKey}); }catch{} forgetPhoto(post.photoKey); }
}

// 사진: AI 서버(R2). 보기는 로그인 토큰이 필요해서 받아서 blob 주소로 만든다.
async function token(){ return (await firestoreContext()).user.getIdToken(); }
async function workerCall(path, body){
  const url = aiWorkerUrl(); if(!url) throw Error('사진 서버가 아직 연결되지 않았어요.');
  const r = await fetch(`${url}/${path}`, {method: 'POST', headers: {'content-type': 'application/json', authorization: `Bearer ${await token()}`}, body: JSON.stringify(body)});
  if(!r.ok){ let m = ''; try{ m = (await r.json()).error; }catch{} throw Error(m || '사진 서버에 연결하지 못했어요.'); }
  return r;
}
export async function uploadPhoto(roomId, blob, album = false){
  const url = aiWorkerUrl(); if(!url) throw Error('사진 서버가 아직 연결되지 않았어요.');
  const id = randomId(16);
  const r = await fetch(`${url}/mate/upload?room=${encodeURIComponent(roomId)}&id=${id}${album ? '&src=album' : ''}`, {method: 'POST', headers: {'content-type': blob.type || 'image/jpeg', authorization: `Bearer ${await token()}`}, body: blob});
  if(!r.ok){ let m = ''; try{ m = (await r.json()).error; }catch{} throw Error(m || '사진을 올리지 못했어요.'); }
  return (await r.json()).key;
}
const photoCache = new Map();
/* 5.13.21 사진은 바뀌지 않으니 한 번 받으면 기기(Cache Storage)에 두고 다시 받지 않는다 — 사진 서버·Firebase 확인 횟수를 줄임. 이름이 'mylogue-'로 시작하면 서비스워커가 지우므로 다른 이름 */
const PHOTO_STORE = 'mate-photos-v1', storeReq = key => new Request(`${location.origin}/__mate-photo/${encodeURIComponent(key)}`);
async function cachedPhoto(key){
  try{ const c = await caches.open(PHOTO_STORE), hit = await c.match(storeReq(key)); if(hit) return await hit.blob(); }catch{}
  const b = await (await workerCall('mate/photo', {key})).blob();
  try{ const c = await caches.open(PHOTO_STORE); await c.put(storeReq(key), new Response(b, {headers: {'content-type': b.type || 'image/jpeg'}})); }catch{}
  return b;
}
export function photoURL(key){
  if(!photoCache.has(key)) photoCache.set(key, cachedPhoto(key).then(b => URL.createObjectURL(b)).catch(e => { photoCache.delete(key); throw e; }));
  return photoCache.get(key);
}
export async function forgetPhoto(key){ try{ await (await caches.open(PHOTO_STORE)).delete(storeReq(key)); }catch{} }
export async function photoBlob(key){ const u = await photoURL(key); return (await fetch(u)).blob(); }

// 메이트에게 보여 줄 요약: 공개한 종류만 올리고, 비공개로 바뀐 종류는 내 요약을 지운다. 내용이 같으면 다시 쓰지 않는다.
/* 5.13.14 마지막으로 올린 요약을 기기에 기억(앱을 열 때마다 같은 요약을 다시 쓰지 않게) */
const LS_KEY = uid => `mylogue.mate.lastShare.${uid}`;
const lastShare = new Map();
let lastShareUid = '';
const loadLast = uid => { if(lastShareUid === uid) return; lastShareUid = uid; lastShare.clear(); try{ for(const [k, v] of Object.entries(JSON.parse(globalThis.localStorage?.getItem(LS_KEY(uid)) || '{}'))) lastShare.set(k, v); }catch{} };
const saveLast = uid => { try{ globalThis.localStorage?.setItem(LS_KEY(uid), JSON.stringify(Object.fromEntries(lastShare))); }catch{} };
/* 대표님: 메이트에게도 첫 글자 대신 프로필 사진·그림·테두리 — 방마다 rooms/{방}/faces/{uid} 한 장. 공개 범위(체중·식단·운동)와 상관없이 방 사람만 본다 */
const faces = new Map(), facesAt = new Map();
export const faceOf = uid => faces.get(uid) || {};
const faceKey = f => { let n = 0; for(const ch of JSON.stringify(f)) n = (n * 31 + ch.charCodeAt(0)) | 0; return `f${n}`; };
export async function syncFaces(rooms, db){
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid, f = sharedFace(db, isPlus()), any = f.av || f.ring || f.photo, key = any ? faceKey(f) : 'off'; loadLast(uid);
  for(const room of rooms){
    const mk = `${room.id}|face`, was = lastShare.get(mk); if(room.type === 'mine' || was === key || (!any && !was)) continue;
    const ref = fs.doc(c.db, 'rooms', room.id, 'faces', uid);
    try{ if(any) await fs.setDoc(ref, {uid, ...f, updatedAt: fs.serverTimestamp()}); else await fs.deleteDoc(ref); lastShare.set(mk, key); }catch(e){ console.warn('프로필 사진을 방에 못 보냈어요', e?.message || e); }
  }
  saveLast(uid);
}
export async function loadFaces(room){
  if(!room || room.type === 'mine' || Date.now() - (facesAt.get(room.id) || 0) < 600_000) return false;
  const c = await firestoreContext(), snap = meterSnap(await c.fs.getDocs(c.fs.collection(c.db, 'rooms', room.id, 'faces')), 'mate'); facesAt.set(room.id, Date.now());
  const got = new Map(snap.docs.map(d => [d.id, cleanFace(d.data())]));
  for(const u of room.memberIds) if(got.has(u)) faces.set(u, got.get(u)); else faces.delete(u);
  return true;
}
export async function syncMyShares(rooms, db, today, live = null){
  await syncFaces(rooms, db);
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid; loadLast(uid);
  for(const room of rooms){
    if(room.type === 'mine') continue;
    const data = sharesFor(db, today, room.scope, live);
    for(const k of MATE_KINDS){
      const ref = fs.doc(c.db, 'rooms', room.id, 'shares', `${uid}_${k}`), mk = `${room.id}|${k}`;
      if(room.scope[k]){
        const key = shareKey(data[k]); if(lastShare.get(mk) === key) continue;
        await fs.setDoc(ref, {uid, kind: k, name: myMateName(c.user), data: data[k], updatedAt: fs.serverTimestamp()});
        lastShare.set(mk, key);
      } else if(lastShare.get(mk) !== 'off'){
        try{ await fs.deleteDoc(ref); }catch{}
        lastShare.set(mk, 'off');
      }
    }
  }
  saveLast(uid);
}
export async function readShares(room, uid){
  const c = await firestoreContext(), fs = c.fs, out = {};
  for(const k of MATE_KINDS){
    if(!room.scope[k]){ out[k] = {locked: true}; continue; }
    try{ const s = meterDoc(await fs.getDoc(fs.doc(c.db, 'rooms', room.id, 'shares', `${uid}_${k}`)),'mate'); out[k] = s.exists() ? {...s.data().data, at: ms(s.data().updatedAt)} : {empty: true}; }
    catch{ out[k] = {locked: true}; }
  }
  return out;
}

// 공개 범위 변경 요청: 한 종류씩. 모두 동의하면 그 자리에서 적용(요청 done + 방 공개 범위를 한 묶음으로).
export async function listProposals(roomId){
  const c = await firestoreContext(), fs = c.fs;
  const snap = meterSnap(await fs.getDocs(fs.query(fs.collection(c.db, 'rooms', roomId, 'proposals'), fs.orderBy('createdAt', 'desc'), fs.limit(10))),'mate');
  return snap.docs.map(d => ({id: d.id, ...d.data(), createdAt: ms(d.data().createdAt)}));
}
export async function propose(room, kind, to){
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid, id = randomId(16);
  const alone = room.memberIds.length === 1 && room.memberIds[0] === uid;
  const pref = fs.doc(c.db, 'rooms', room.id, 'proposals', id), b = fs.writeBatch(c.db);
  b.set(pref, {kind, to: !!to, byUid: uid, byName: myMateName(c.user), yes: [uid], no: [], status: alone ? 'done' : 'open', createdAt: fs.serverTimestamp()});
  if(alone) b.update(fs.doc(c.db, 'rooms', room.id), {scope: {...room.scope, [kind]: !!to}, appliedProposal: id, updatedAt: fs.serverTimestamp()});
  await b.commit();
  return {id, applied: alone};
}
export async function vote(room, p, agree){
  const c = await firestoreContext(), fs = c.fs, uid = c.user.uid, pref = fs.doc(c.db, 'rooms', room.id, 'proposals', p.id);
  if(!agree){ await fs.updateDoc(pref, {no: [...p.no, uid], status: 'rejected'}); return 'rejected'; }
  const yes = [...p.yes, uid];
  if(room.memberIds.every(m => yes.includes(m))){
    const b = fs.writeBatch(c.db);
    b.update(pref, {yes, status: 'done'});
    b.update(fs.doc(c.db, 'rooms', room.id), {scope: {...room.scope, [p.kind]: p.to}, appliedProposal: p.id, updatedAt: fs.serverTimestamp()});
    await b.commit(); return 'done';
  }
  await fs.updateDoc(pref, {yes}); return 'open';
}

// 6.2.8 신고·내보내기(스토어 정책)
// 신고: 글 하나 또는 AI 답 하나를 운영자에게(이유 코드 + 내용 앞부분). 운영자만 읽는다(규칙).
export async function sendReport({kind, reason, roomId = '', postId = '', targetUid = '', text = '', photoKey = ''}){
  const c = await firestoreContext();
  await c.fs.setDoc(c.fs.doc(c.fs.collection(c.db, 'reports')), {kind, reason, reporterUid: c.user.uid, roomId: String(roomId).slice(0, 40), postId: String(postId).slice(0, 80), targetUid: String(targetUid).slice(0, 128), text: String(text || '').slice(0, 2000), photoKey: String(photoKey || '').slice(0, 200), createdAt: c.fs.serverTimestamp()});
}
export async function listReports(){
  const c = await firestoreContext();
  const snap = meterSnap(await c.fs.getDocsFromServer(c.fs.query(c.fs.collection(c.db, 'reports'), c.fs.orderBy('createdAt', 'desc'), c.fs.limit(50))), 'other');
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}
export async function closeReport(id){ const c = await firestoreContext(); await c.fs.deleteDoc(c.fs.doc(c.db, 'reports', id)); }
// 내보내기: 방에서 빼고 다시 못 들어오게(banned) → 그 사람 글·사진·요약을 지운다. 지우다 실패한 수를 돌려준다.
export async function kickMember(room, uid){
  const c = await firestoreContext(), fs = c.fs;
  if(room.ownerUid !== c.user.uid || uid === c.user.uid) throw Error('방장만 다른 메이트를 내보낼 수 있어요.');
  const names = {...room.memberNames}; delete names[uid];
  await fs.updateDoc(fs.doc(c.db, 'rooms', room.id), {memberIds: room.memberIds.filter(x => x !== uid), memberNames: names, banned: [...new Set([...(room.banned || []), uid])], updatedAt: fs.serverTimestamp()});
  return cleanKicked(room.id, uid);
}
// 내보낸 사람의 글·사진·요약 지우기(실패해도 방장이 방을 다시 열 때 이어서). 지우지 못한 수를 돌려준다.
export async function cleanKicked(roomId, uid){
  const c = await firestoreContext(), fs = c.fs, room = {id: roomId};
  const failed = new Set();
  for(let page = 0; page < 20; page++){
    const snap = meterSnap(await fs.getDocsFromServer(fs.query(fs.collection(c.db, 'rooms', room.id, 'posts'), fs.where('uid', '==', uid), fs.limit(200))), 'mate');
    if(!snap.docs.length) break;
    let gone = 0;
    for(const d of snap.docs){ try{ await deletePost(room.id, {id: d.id, ...d.data()}, {strict: true}); gone++; failed.delete(d.id); }catch{ failed.add(d.id); } }
    if(!gone) break;
  }
  for(const k of MATE_KINDS){ try{ await fs.deleteDoc(fs.doc(c.db, 'rooms', room.id, 'shares', `${uid}_${k}`)); }catch{ failed.add(k); } }
  try{ await fs.deleteDoc(fs.doc(c.db, 'rooms', room.id, 'faces', uid)); }catch{ failed.add('face'); }
  return failed.size;
}
