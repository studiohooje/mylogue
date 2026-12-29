// 5.0.0 로그메이트(메이트 탭): 방 목록 · 방(채팅형 사진 타임라인) · 앱 안 촬영 · 어디에 올릴까요 · 메이트 대시보드(보기 전용)
// · 방 설정(공개 범위 = 전원 동의, 방장 넘기기, 나가기) · 초대(링크·QR) · 초대받은 화면 · 방 만들기 · 식단으로 가져오기.
// 대표님 결정(2026-11-25): 앱 안에서 찍기만, 찍은 시각 워터마크, 방의 대화·사진은 90일 보관(기록에 남긴 숫자는 영구), 최대 8명.
// 이 파일은 app.js를 import하지 않는다($s·$f로 앱과 이어진다).
import {$s, $f} from './app-state.js';
import {cloudState, cloudLogin} from './cloud-sync.js';
import {isPlus} from './plan.js';
// 5.4.9 무료는 들어가 있는 방 5개까지(코치방 제외). 다 차면 만들기·들어가기를 회색 + 이유 한 줄로.
const roomsFull = () => mateRoomsFull(st().rooms, isPlus());
const FULL_WHY = `무료는 방 ${MATE_ROOMS_FREE}개까지 들어가 있을 수 있어요. 방을 하나 나가거나 플러스를 쓰면 더 들어갈 수 있어요.`;
import {brandIcon} from './brand-icons.js';
import {qrMatrix} from './qr.js';
import {pinPast, pastText, pastOf, pastAt, pastLabel, pastLine, pastRowsHTML, pastLeft, usePast, PAST_WHY, PAST_AT_ONCE, CAP_MAX, shotText, captionOf, takenOf} from './mate-past.js';
import {scopedKey} from './storage-scope.js';
import {cleanBody} from './domain.js';
import {MATE_KINDS, MATE_KIND_LABEL, sharesFor, liveShown} from './mate-share.js';
import {liveActive, liveStart, liveLast, readLive} from './live-session.js';
import {mateDashHTML, shiftShare, COLORS as DASH_COLORS} from './mate-dash.js';
import {dateBarHTML} from './date-bar.js';
import {stampText, stampParts, openCamera, closeCamera, capture, cameraSupported, stampFile} from './mate-camera.js';
import {swipeDeck} from './swipe-motion.js';
// 5.0.4 카메라 미리보기 도장: 저장되는 사진(drawStamp)과 같은 모양
const stampHTML = () => { const t = stampParts(); return `<div class="mate-stamp" id="mate-stamp" aria-label="찍은 시각 ${esc(stampText())}"><i aria-hidden="true"></i><p><b>${t.time}</b><span>${t.date} · <em>mylogue</em></span></p></div>`; };
import {ensureCoachRoom, coachRoomId, listOlder, toggleClap, syncMateName, loadDupTags, dupUids, nameWithTag, sendReport, kickMember, cleanKicked} from './mate-cloud.js';
// 6.2.8 신고·가리기·내보내기(목업 확정 2026-12-21): 남의 글도 ⋯ → 신고·가리기, 방장은 방 설정에서 내보내기
const REPORT_REASONS = [['spam', '광고·스팸'], ['sexual', '음란·폭력'], ['abuse', '괴롭힘·욕설'], ['etc', '기타']];
const hiddenUids = () => new Set(prefsOf($s.db).mateHidden || []), kickSweep = new Set();
const hideUid = uid => { const now = [...hiddenUids()]; if(!now.includes(uid)) $s.db = $f.save(withPrefs($s.db, {mateHidden: [...now, uid].slice(-100)})); };
import {REACTS, reactKey, reactCounts, nextReact, emojiOf} from './mate-react.js';
import {passOf, passCardHTML, ledgerHTML} from './coach-pass.js';
import {logError} from './error-log.js';
import {pushSupported, pushOn, roomMuted, setRoomMute} from './push.js';
import {APP_VERSION} from './install.js';
import {MATE_MAX, MATE_MAX_PLUS, MATE_ROOMS_FREE, mateRoomsFull, mateRoomCap, MATE_KEEP_DAYS, sweepExpired, listRooms, getRoom, createRoom, createMateInvite, inviteLink, readMateInvite, joinRoom, leaveRoom, handOver, listPosts, watchPosts, addPost, deletePost, uploadPhoto, photoURL, photoBlob, syncMyShares, readShares, listProposals, propose, vote} from './mate-cloud.js';
import {openChatWithPhoto} from './app-chat.js';
import {colorOf} from './mate-meal.js';
import {MF_KINDS, passFilter, toggleSel, selLabel} from './mate-filter.js';
import {TAG_RE, tagProblem, loadMyTag, myTagCached, tagAvailable, setMyTag, inviteByTag, listDirectInvites, dropDirectInvite} from './mytag.js';
import {newProfileEdit} from './profile.js';
import {openAuth, authInlineHTML, rememberInvite, pendingInvite, clearPendingInvite} from './auth-ui.js';
import {kg1} from './domain.js';
import {withPrefs, prefsOf} from './prefs.js';
import {aiRequest, aiUsable} from './ai-client.js';
import {scaleQuota, useScale} from './input-sources.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '을' : '를');
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const p2 = n => String(n).padStart(2, '0');
const hmOf = ms => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const dayOf = ms => { const d = new Date(ms); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`; };
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const LAST_KEY = () => scopedKey('mylogue.mateLastRooms');
const lastRooms = () => { try { const v = JSON.parse(globalThis.localStorage?.getItem(LAST_KEY()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const saveLast = ids => { try { globalThis.localStorage?.setItem(LAST_KEY(), JSON.stringify(ids)); } catch {} };

// 5.0.1 초대 링크(#mate-코드)는 앱이 주소를 바꾸기 전에 잡아 둔다(앱이 켜지며 #home으로 바꿔 코드가 사라지던 문제)
try { const m = /^#mate-([A-Z2-9]{8})$/i.exec(String(globalThis.location?.hash || '')); if(m) rememberInvite(m[1].toUpperCase()); } catch {}
const st = () => ($s.mate ||= {view: 'rooms', rooms: null, roomId: '', posts: {}, props: {}, loading: '', err: '', sheet: null, create: null, invite: null, join: null, mate: null, shares: null, detail: null, cap: null});
const ready = () => !!cloudState.user && cloudState.approval === 'approved';
const me = () => cloudState.user?.uid || '';
const roomById = id => (st().rooms || []).find(r => r.id === id) || null;
/* 5.4.3 대표님: 방 순서(맨 위 = 홈 '바로 찍기'가 올리는 방). 설정에 저장해 기기끼리 같이 간다 */
export const mateOrder = () => { const o = $s.db?.settings?.mateOrder; return Array.isArray(o) ? o.filter(x => typeof x === 'string') : []; };
export const orderRooms = (list, order = mateOrder()) => { const at = id => { const i = order.indexOf(id); return i < 0 ? 1e6 : i; }; return [...(list || [])].map((r, i) => [r, i]).sort((a, b) => (at(a[0].id) - at(b[0].id)) || (a[1] - b[1])).map(x => x[0]); };
/* 6.10.7 대표님(방 표지 목업 '다 적용'): 방 목록 아이콘 자리에 표지. 고른 표지는 설정에 저장(기기끼리 같이), 안 골랐으면 방 이름으로 짐작 */
export const COVERS = [['gym','헬스'],['run','러닝'],['diet','다이어트'],['family','가족'],['couple','커플'],['work','회사'],['friends','친구'],['basic','기본'],
  // 6.10.11 대표님: 방 아이콘 8 → 32개(art/cover-<키>.webp)
  ['yoga','요가·필라테스'],['soccer','축구'],['basket','농구'],['tennis','테니스'],['swim','수영'],['bike','자전거'],['hike','등산'],['boxing','복싱'],
  ['golf','골프'],['badminton','배드민턴'],['climb','클라이밍'],['rope','줄넘기'],['kettle','크로스핏'],['scale','체중'],['water','물'],['timer','타이머'],
  ['chicken','치킨'],['coffee','커피'],['fire','불꽃'],['trophy','트로피'],['crown','왕관'],['paw','반려동물'],['book','공부'],['trip','여행']];
const COVER_GUESS = [['yoga',/요가|필라테스/],['soccer',/축구|풋살/],['basket',/농구/],['tennis',/테니스/],['swim',/수영/],['bike',/자전거|라이딩|사이클/],['hike',/등산|하이킹/],['boxing',/복싱|권투/],['golf',/골프/],['badminton',/배드민턴/],['climb',/클라이밍|볼더링/],['rope',/줄넘기/],['kettle',/크로스핏/],
  ['gym',/헬스|운동|짐|gym|pt/i],['run',/러닝|달리|런|마라톤|run/i],['diet',/다이어트|식단|감량|챌린지/],['family',/가족|엄마|아빠|부모|언니|형|누나|동생|패밀리/],['couple',/커플|우리 둘|여보|자기|연인|♥|❤/],['work',/회사|동기|팀|직장|사무실/],['chicken',/치킨|치맥/],['coffee',/커피|카페/],['book',/독서|스터디|공부/],['trip',/여행/],['paw',/강아지|고양이|댕댕/],['friends',/친구|동네|모임|크루|메이트/]];
export const coverOf = r => { const c = $s.db?.settings?.mateCovers?.[r?.id]; if(COVERS.some(x => x[0] === c)) return c; return COVER_GUESS.find(([, re]) => re.test(r?.name || ''))?.[0] || 'basic'; };
const coverImg = r => r?.type === 'coach' ? icon('mate', true) : `<img class="mate-cover" src="art/cover-${coverOf(r)}.webp" alt="" width="40" height="40">`;
const saveOrder = ids => { $s.db = $f.save({...$s.db, settings: {...$s.db.settings, mateOrder: ids}}); };

// ---------- 불러오기 ----------
let lastShareSync = 0;
/* 2026-11-29 대표님: 친구가 식단을 잘 적는데 대시보드가 비어 있음 → 요약을 메이트 탭을 열 때만 올렸다. 기록을 저장할 때마다(잠깐 모아서) 올린다. 내용이 같으면 서버에 다시 쓰지 않는다 */
let shareTimer = null;
export function mateShareSoon(delay = 8000, tries = 6){
  clearTimeout(shareTimer);
  shareTimer = setTimeout(async () => {
    if(!ready()){ if(tries > 0) mateShareSoon(5000, tries - 1); return; } /* 로그인·승인 확인이 늦게 끝나도 다시 시도 */
    try{ const s = st(); if(!s.rooms) s.rooms = (await listRooms()).filter(coachRoomOn).map(withCoachScope); lastShareSync = Date.now(); const live = liveNow(); await syncMyShares(s.rooms, $s.db, $f.today(), live); liveAnnounce(s.rooms, live); liveClose(live); }catch(e){ console.warn('메이트 요약 올리기', e); }
  }, delay);
}
/* 5.13.65 대표님: 실시간 운동(오늘)을 첫 세트 완료부터 메이트에 '운동 중'으로. 알림은 운동 한 번에 한 번, 방 알림을 켠 사람에게만(방마다 끄기 그대로) */
function liveNow(){
  const q = $s.quickWorkout; if(!q || q.live === false || q.date !== $f.today() || !liveActive(q, $s.db)) return null;
  const a = liveStart(q), t = Date.parse(liveLast(q)); if(!a) return null;
  return {since: a.slice(11, 16), at: Number.isFinite(t) ? t : Date.now(), gym: String(q.gymName || '').slice(0, 30)};
}
/* 5.16.0 대표님: 아침에 실시간 운동을 했는데 메이트에 안 떴다 — 메이트 화면에 들어가거나 앱을 오갈 때만 올리고 있었다. 운동 중 상태가 바뀌면(시작·5분마다·끝) 바로 올린다 */
let liveSig = '';
export function mateLiveSoon(){ const l = liveNow(), sig = l ? `${l.since}|${Math.floor(l.at / 300_000)}` : ''; if(sig === liveSig) return; liveSig = sig; mateShareSoon(1500); }
function liveAnnounce(rooms, live){
  if(!live || Date.now() - live.at > 15 * 60_000) return;
  const key = scopedKey('mylogue.mate.liveSent'), id = `${$f.today()}|${live.since}`;
  try{ if(localStorage.getItem(key) === id) return; localStorage.setItem(key, id); }catch{ return; }
  const to = (rooms || []).filter(r => r.type !== 'mine' && r.scope?.work); if(!to.length) return;
  import('./push.js').then(m => { for(const r of to) m.pushMate(r.id, 'live', {gym: live.gym}); }).catch(() => {});
  /* 5.18.16 대표님: 실시간 운동이면 대화창에 시작과 끝이 남아야 — 글(text)에 rec 'w1:'(시작)·'w2:'(끝) 표시. 서버 규칙은 그대로 */
  try{ localStorage.setItem(scopedKey('mylogue.mate.liveOpen'), JSON.stringify({date: $f.today(), since: live.since, rooms: to.map(r => r.id)})); }catch{}
  for(const r of to) mfOff(r.id), addPost(r.id, {kind: 'text', rec: 'w1:', text: `운동 시작 · ${live.since}${live.gym ? ` · ${live.gym}` : ''}`, takenAt: Date.now()}).catch(() => {});
}
/* 끝: 실시간 운동이 끝났거나(마무리·90분) 저장된 진행 중 운동이 없으면, 시작 뒤 한 세트로 요약 카드 */
export function workEndText(db, date, since){
  const from = `${date}T${since}`, sets = [], parts = new Set(), byName = new Map(), top = new Map(), key = e => `${e.exerciseId || e.name}|${e.machineId || ''}`;
  for(const w of db.workouts || []) if(w.date === date) for(const e of w.exercises || []) for(const x of e.sets || []) if(x.completed !== false && x.completedAt && x.completedAt >= from){
    sets.push(x.completedAt); byName.set(e.name, (byName.get(e.name) || 0) + 1); if(e.part) parts.add(e.part);
    const w8 = +x.weight || 0, k = key(e); if(x.type !== '웜업' && w8 > 0 && x.unit !== 'level' && w8 > (top.get(k)?.w || 0)) top.set(k, {w: w8, u: x.unit === 'lb' ? 'lb' : 'kg', name: e.name});
  }
  if(!sets.length) return '';
  /* 5.18.16 대표님: 끝 카드 끝에 '중량 갱신' — 같은 종목·기구의 그날 이전 가장 무거운 세트(같은 단위)를 넘으면 */
  const prev = new Map();
  for(const w of db.workouts || []) if(w.date < date) for(const e of w.exercises || []) for(const x of e.sets || []){ const t = top.get(key(e)); if(t && x.completed !== false && x.type !== '웜업' && (x.unit === 'lb' ? 'lb' : 'kg') === t.u && x.unit !== 'level') prev.set(key(e), Math.max(prev.get(key(e)) || 0, +x.weight || 0)); }
  const prs = [...top].filter(([k, t]) => prev.get(k) > 0 && t.w > prev.get(k)).map(([k, t]) => `${t.name} ${prev.get(k)}→${t.w}${t.u}`);
  sets.sort(); const a = sets[0].slice(11, 16), b = sets.at(-1).slice(11, 16), mins = Math.max(1, Math.round((Date.parse(sets.at(-1)) - Date.parse(sets[0])) / 60000)), dur = mins >= 60 ? `${Math.floor(mins / 60)}시간${mins % 60 ? ` ${mins % 60}분` : ''}` : `${mins}분`;
  const lines = [`운동 끝 · ${dur}`, `${[...parts].slice(0, 4).join('·')}${parts.size ? ' · ' : ''}${byName.size}종목 ${sets.length}세트 · ${a} – ${b}`, ...[...byName].map(([n, c]) => `${n} ${c}세트`)];
  if(prs.length) lines.push(`중량 갱신 · ${prs.join(', ')}`);
  let out = lines.join('\n'); while(out.length > 500 && lines.length > 3){ lines.splice(lines.length - (prs.length ? 2 : 1), 1); out = lines.join('\n'); } // 글 500자 제한: 뒤 종목부터 뺌
  return out.slice(0, 500);
}
function liveClose(live){
  if(live) return; const key = scopedKey('mylogue.mate.liveOpen'); let o = null; try{ o = JSON.parse(localStorage.getItem(key) || 'null'); }catch{}
  if(!o?.rooms?.length) return; const saved = readLive(); if(saved && saved.date === o.date && liveActive(saved, $s.db)) return;
  try{ localStorage.removeItem(key); }catch{}
  const text = workEndText($s.db, o.date, o.since); if(!text) return;
  for(const id of o.rooms) mfOff(id), addPost(id, {kind: 'text', rec: 'w2:', text, takenAt: Date.now()}).catch(() => {});
}
const liveBandHTML = r => { const all = st().all?.[r.id] || {}, now = Date.now(), my = me();
  const on = Object.entries(all).filter(([u, x]) => u !== my && liveShown(x?.work?.live, now)).map(([u, x]) => ({name: r.memberNames?.[u] || '메이트', ...x.work.live}));
  /* 5.16.0 내가 운동 중인 것도 보이게(올라갔는지 알 수 있게) */const mine = r.scope?.work ? liveNow() : null; if(mine) on.unshift({name: '나', ...mine});
  return on.length ? `<div class="mate-live" role="status">${on.map(p => `<p><i aria-hidden="true"></i><b>${esc(p.name)}</b>운동 중 · ${esc(p.since)}부터${p.gym ? ` · ${esc(p.gym)}` : ''}</p>`).join('')}</div>` : ''; };
/* 5.16.1 연동이 끊긴 코치방은 목록에서 뺀다(서버도 글 읽기·쓰기를 막음). 연동을 아직 못 받아 왔으면 그대로 둔다 */
const coachRoomOn = r => r?.type !== 'coach' || $s.coach?.linkById?.(r.linkId)?.status !== 'ended';
const withCoachScope = r => { if(r?.type !== 'coach') return r; const l = $s.coach?.linkById?.(r.linkId), sc = l?.status === 'active' ? l.scope || {} : {}; return {...r, scope: {body: !!sc.body, meal: !!sc.diet, work: !!sc.workouts}}; };
async function loadRooms(force = false){
  const s = st(); if(!ready()) return;
  if(s.rooms && !force) return;
  s.loading = 'rooms'; $f.render();
  try{
    s.rooms = (await listRooms()).filter(coachRoomOn).map(withCoachScope); s.err = '';
    syncMateName(s.rooms).then(() => loadDupTags(s.rooms.flatMap(r => dupUids(r.memberNames)))).then(ch => { if(ch) $f.render(); }).catch(() => {}); /* 5.18.11 본명으로 맞추고, 같은 이름은 마이태그로 구분 */
    /* 2026-11-29 새로고침해도 보던 방에 그대로(이 탭에서 마지막으로 연 방) */
    if(s.view === 'rooms' && !s.roomId){ let id = ''; try{ id = sessionStorage.getItem('mylogue.mateRoom') || ''; }catch{} if(id && s.rooms.some(r => r.id === id) && $s.page === 'mate'){ s.roomId = id; s.view = 'room'; s.loading = ''; $f.render(); loadRoom(id); return; } }
    if(Date.now() - lastShareSync > 60_000){ lastShareSync = Date.now(); const live = liveNow(); syncMyShares(s.rooms, $s.db, $f.today(), live).then(() => liveAnnounce(s.rooms, live)).catch(e => console.warn(e)); }
  }catch(e){ s.err = e.message || '방을 불러오지 못했어요.'; s.rooms = s.rooms || []; }
  s.loading = ''; $f.render();
}
let watchStop = null;
async function loadRoom(id, {force = false} = {}){
  const s = st(); s.loading = 'room'; $f.render();
  try{
    const fresh = await getRoom(id); if(!fresh){ s.err = '방을 찾지 못했어요. 나갔거나 지워졌을 수 있어요.'; s.view = 'rooms'; s.rooms = null; await loadRooms(true); return; }
    s.rooms = [withCoachScope(fresh), ...(s.rooms || []).filter(r => r.id !== id)];
    const [posts, props] = await Promise.all([listPosts(id, 80, {force}), fresh.type === 'friends' ? listProposals(id) : Promise.resolve([])]);
    s.posts[id] = posts; s.props[id] = props; s.err = ''; /* 6.10.5 덱스 5차 13: 다시 읽으면 최근 것만 오므로 '더 없음' 표시도 처음으로 */if(s.more) delete s.more[id]; s.seenMark = {...(s.seenMark || {}), [id]: SEEN()[id] || 0}; s.chatSeen = {...(s.chatSeen || {}), [id]: (dashPrefs().tab[id] || 'chat') === 'chat' ? Date.now() : (SEEN()[id] || 0)}; markSeen(id); loadDash(s.rooms[0]);
    /* 5.13.39 방을 연 동안 새 글이 바로 오게(다른 방·화면으로 가면 끊음) */
    try{ watchStop?.(); }catch{} watchStop = null;
    watchPosts(id, Math.max(Date.now() - 5000, ...posts.map(p => p.createdAt || 0)), (got, gone) => {
      if(s.roomId !== id || $s.page !== 'mate'){ try{ watchStop?.(); }catch{} watchStop = null; return; }
      const ids = new Set([...got.map(p => p.id), ...gone]), near = (() => { const se = document.scrollingElement; return !se || se.scrollHeight - se.scrollTop - innerHeight < 240; })();
      s.posts[id] = [...(s.posts[id] || []).filter(p => !ids.has(p.id)), ...got].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      if($s.page === 'mate' && s.view === 'room' && !$s.modal){ markSeen(id); if((dashPrefs().tab[id] || 'chat') === 'chat' || innerWidth >= 1000) s.chatSeen = {...(s.chatSeen || {}), [id]: Date.now()}; $f.render(); fillPhotos(); if(near) scrollFeedEnd(); }
    }).then(stop => { if(s.roomId === id) watchStop = stop; else stop(); }).catch(e => console.warn(e));
    sweepExpired(id).catch(() => {});
  }catch(e){ s.err = e.message || '방을 불러오지 못했어요.'; }
  s.loading = ''; $f.render(); scrollFeedEnd(); fillPhotos(); /* 5.18.31 대표님: '여기까지 봤어요'에서 열리니 늘 중간 → 항상 가장 최근에서(구분선은 그대로) */
}
/* 5.13.8 대표님: 방을 열면 무조건 맨 아래(가장 최근). 사진이 늦게 떠서 화면이 길어져도 6초 동안은 다시 맨 아래로 — 직접 손가락·휠로 움직이면 멈춤 */
let stickTill = 0, stickGo = null; /* 5.16.0 붙들 자리: 맨 아래 또는 '여기까지 봤어요' */
/* 마지막 글을 화면 끝에 맞추면 그 아래 입력칸 자리(약 200px)가 남아 덜 내려감 → 페이지(와 대화 칸) 맨 끝까지 */
const feedEnd = () => { const f = document.querySelector('.mate-feed'); if(!f || !f.offsetParent) return; /* 5.16.2 대시보드 탭(대화는 숨김)에서 화면이 맨 아래로 끌려갔다 */ for(let e = f; e; e = e.parentElement){ if(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; } const se = document.scrollingElement; if(se) se.scrollTop = se.scrollHeight; };
globalThis.addEventListener?.('wheel', () => { stickTill = 0; }, {passive: true});
globalThis.addEventListener?.('touchmove', () => { stickTill = 0; }, {passive: true});
/* 5.18.22 대표님: 아래쪽 사진을 '식단으로 가져오기' 하고 돌아오면 위로 올라가 있었다(창이 떠 있는 동안 다시 그려지며 사진 높이가 잠깐 0 → 맨 위로).
   가져오기를 열 때 자리를 기억했다가, 창이 다 닫히고 대화가 다시 보이면 그 자리로(사진이 늦게 떠도 4초 동안 붙듦) */
let keepY = null;
const feedScroller = () => { const f = document.querySelector('.mate-feed'); for(let e = f?.parentElement; e; e = e.parentElement){ if(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; } return document.scrollingElement; };
function backToSpot(){ if(keepY == null || $s.modal || st().food || !document.querySelector('.mate-feed')?.offsetParent) return; const y = keepY; keepY = null; stickGo = () => { const e = feedScroller(); if(e) e.scrollTop = y; }; stickTill = Date.now() + 4000; stickGo(); }
/* 5.19.6 대표님: 또 중간에서 열림 — 사진이 6초 넘게 걸려 늦게 커지면 밀려 올라갔다 → 30초까지(손으로 스크롤하면 바로 멈춤) + 대화 높이가 바뀔 때마다 다시 맨 아래로 */
/* 6.10.2 날짜·안 읽은 곳으로 이동: 사진이 늦게 떠 밀려도 4초 동안 그 자리에 붙듦 */
function jumpSel(sel){ stickGo = () => document.querySelector(sel)?.scrollIntoView({block: 'start'}); stickTill = Date.now() + 4000; stickGo(); globalThis.scrollBy?.(0, -120); }
function scrollFeedEnd(){ stickGo = feedEnd; stickTill = Date.now() + 30000; globalThis.requestAnimationFrame?.(feedEnd); globalThis.setTimeout?.(feedEnd, 60); }
const endBtn = () => { const b = document.querySelector?.('.mate-end'); if(!b) return; const se = document.scrollingElement, far = se && se.scrollHeight - se.scrollTop - innerHeight > 320; b.hidden = !far; };
globalThis.addEventListener?.('scroll', () => globalThis.requestAnimationFrame?.(endBtn), {passive: true});
// 사진은 받아서 blob 주소로(로그인 토큰이 필요). 한 번 받은 사진은 이 실행 동안 다시 받지 않는다.
/* 5.19.6 대표님: 셋로그처럼 바로 — 사진이 뜨기 전 자리가 0이라 하나씩 뜰 때마다 대화가 밀렸다 → 한 번 본 사진은 크기를 기억해 자리를 먼저 잡는다(처음 보는 사진은 예전처럼 세로 자리) */
const DIMS_KEY = 'mylogue.mate.dims'; let dims = null;
const loadDims = () => { if(!dims){ try{ dims = JSON.parse(globalThis.localStorage?.getItem(DIMS_KEY) || '{}'); }catch{ dims = {}; } } return dims; };
function saveDim(key, w, h){ if(!w || !h) return; const d = loadDims(); if(d[key]) return; d[key] = [w, h]; const ks = Object.keys(d); if(ks.length > 600) for(const k of ks.slice(0, ks.length - 600)) delete d[k]; try{ globalThis.localStorage?.setItem(DIMS_KEY, JSON.stringify(d)); }catch{} }
function photoBox(key){ const d = loadDims()[key], mw = Math.min(190, Math.round((globalThis.innerWidth || 400) * 0.52))/* CSS .mate-photo 폭과 같게 */; if(!d) return ''; const k = Math.min(1, mw / d[0], 280 / d[1]); return ` style="--pw:${Math.round(d[0] * k)}px;--ph:${Math.round(d[1] * k)}px"`; }
let feedRO = null;
export function fillPhotos(){
  globalThis.requestAnimationFrame?.(() => {
    backToSpot();
    const f = document.querySelector('.mate-feed'); if(f && globalThis.ResizeObserver){ feedRO ||= new ResizeObserver(() => { if(Date.now() < stickTill) (stickGo || feedEnd)(); }); if(feedRO.el !== f){ feedRO.disconnect(); feedRO.observe(f); feedRO.el = f; } }
    for(const img of document.querySelectorAll('img[data-mate-key]')){
      if(img.dataset.loaded) continue; img.dataset.loaded = '1';
      img.addEventListener('load', () => { saveDim(img.dataset.mateKey, img.naturalWidth, img.naturalHeight); if(Date.now() < stickTill) (stickGo || feedEnd)(); }, {once: true});
      photoURL(img.dataset.mateKey).then(u => { img.src = u; img.classList.add('on'); }).catch(() => { img.alt = '사진을 불러오지 못했어요'; img.closest('.mate-photo')?.classList.add('fail'); });
    }
  });
}

// ---------- 그리기 ----------
const icon = (n, on = false) => brandIcon(n, '', on);
function head(title, sub = '', {back = '', right = ''} = {}){
  return `<div class="mate-top">${back ? `<button type="button" class="mate-ib" data-mate-go="${esc(back)}" aria-label="뒤로">${IB.back}</button>` : ''}<div class="mate-title"><h2>${esc(title)}</h2>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${right}</div>`;
}
const scopeTags = r => r.type === 'coach' ? `<span class="mate-tag on">코치방</span>${MATE_KINDS.map(k => `<span class="mate-tag ${r.scope[k] ? 'on' : 'off'}" data-tip="${MATE_KIND_LABEL[k]} ${r.scope[k] ? '· 이 방에 보내요' : '· 이 방에 안 보내요(꺼짐)'}">${MATE_KIND_LABEL[k]}</span>`).join('')}` : r.type === 'mine' ? '<span class="mate-tag">내 방 · 나만 봐요</span>' : `<span class="mate-tag" data-tip="이 방 메이트 ${r.memberIds.length}명">${r.memberIds.length}명</span>${MATE_KINDS.map(k => `<span class="mate-tag ${r.scope[k] ? 'on' : 'off'}" data-tip="${MATE_KIND_LABEL[k]} ${r.scope[k] ? '· 이 방에 보내요' : '· 이 방에 안 보내요(꺼짐)'}">${MATE_KIND_LABEL[k]}</span>`).join('')}`;
export function mytagSettingsHTML(){
  if(!ready()) return '';
  const t = myTagCached();
  return `<section class="section card"><h3>마이태그</h3><p>${t ? `<b class="mate-tagchip">@${esc(t)}</b>` : '아직 정하지 않았어요.'}</p><p class="hint">마이로그 전체에서 쓰는 나만의 고유한 이름이에요. 프로필·메이트에서 보이고, 이 태그로 초대받을 수 있어요.</p><button type="button" class="button secondary" data-mate-tagedit>${t ? '바꾸기' : '정하기'}</button></section>`;
}
/* 5.3.0 전수검사 15: 초대 코드는 오른쪽 위 ＋ 안으로(방 만들기 / 초대 코드로 들어가기) */
const IB = {back: '<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>', more: '<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/></svg>'};
const TAB_IC = {chat: '<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-2.6A7.5 7.5 0 1 1 20 11.5Z"/></svg>', dash: brandIcon('graph')};
const plusPopHTML = () => { const s = st(); if(!s.plus) return ''; return `<div class="mate-plus-pop" role="menu" aria-label="방 추가">${s.plus === 'code' ? `<b>초대 코드로 들어가기</b><p class="hint">메이트에게 받은 8자리 코드(링크가 안 열릴 때도 이걸로)</p><form class="mate-row" data-mate-form="code"><input id="mate-code" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="예: ABCD 2345" aria-label="초대 코드"><button type="submit" class="button">들어가기</button></form>` : `<button type="button" role="menuitem" data-mate-go="create" ${roomsFull() ? 'disabled aria-disabled="true"' : ''}><i aria-hidden="true">＋</i><span><b>방 만들기</b><small>내 방 · 친구 방</small></span></button><button type="button" role="menuitem" data-mate-codeopen ${roomsFull() ? 'disabled aria-disabled="true"' : ''}><i aria-hidden="true">#</i><span><b>초대 코드로 들어가기</b><small>받은 8자리 코드 적기</small></span></button>${roomsFull() ? `<p class="hint">${FULL_WHY}</p>` : ''}`}</div>`; };
function roomsView(){
  const s = st(), list = orderRooms(s.rooms || []), ro = !!s.reorder && list.length > 1;
  const first = i => i === 0 && list.length > 1 ? '<span class="mate-first">홈 바로 찍기</span>' : '';
  const rows = list.map((r, i) => ro
    ? `<div class="mate-room mate-room-ro"><span class="mate-room-ic" style="--c:${colorOf(r.id)}">${coverImg(r)}</span><span class="mate-room-txt"><b>${esc(r.name)}${unread(r) ? ' <em class="mate-new">새 글</em>' : ''}</b>${first(i)}</span><span class="mate-ord"><button type="button" class="mate-ib" data-mate-up="${esc(r.id)}" aria-label="${esc(r.name)} 위로" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="mate-ib" data-mate-down="${esc(r.id)}" aria-label="${esc(r.name)} 아래로" ${i === list.length - 1 ? 'disabled' : ''}>↓</button></span></div>`
    : `<button type="button" class="mate-room" data-mate-open="${esc(r.id)}"><span class="mate-room-ic" style="--c:${colorOf(r.id)}">${coverImg(r)}</span><span class="mate-room-txt"><b>${esc(r.name)}${unread(r) ? ' <em class="mate-new">새 글</em>' : ''}</b>${first(i)}<span class="mate-tags">${scopeTags(r)}</span></span><span class="mate-chev">›</span></button>`).join('');
  const ordBar = list.length > 1 ? `<div class="mate-ordbar"><span class="hint">${ro ? '맨 위 방에 홈의 ‘바로 찍기’ 사진이 올라가요' : ''}</span><button type="button" class="text-button" data-mate-reorder>${ro ? '완료' : '순서 바꾸기'}</button></div>` : '';
  const dir = (s.direct || []).map(d => `<div class="mate-card mate-direct"><b>@${esc(d.fromTag || '메이트')} 님이 '${esc(d.roomName)}'에 초대했어요</b><div class="mate-row"><button type="button" class="button" data-mate-dirok="${esc(d.id)}">보고 들어가기</button><button type="button" class="button secondary" data-mate-dirno="${esc(d.id)}">거절</button></div></div>`).join('');
  return `${plusPopHTML()}${/* 5.0.5 대표님: 마이태그는 메이트 전용이 아니라 전체 프로필 — 메이트 첫 화면에서 크게 권하지 않고, 맨 아래 작은 한 줄만 */''}${dir}
  ${s.loading === 'rooms' && !s.rooms ? '<p class="hint">방을 불러오는 중…</p>' : ''}
  ${ordBar}${rows || (s.rooms ? `<div class="mate-empty"><img class="empty-milo" src="art/milo-photo.webp" alt="" width="104" height="104" loading="lazy" decoding="async"><b>아직 방이 없어요</b><p class="hint">위 ‘방 추가’에서 내 방(나만 보는 사진 기록)이나 친구 방을 만들고, 초대 링크로 메이트를 불러 보세요.</p></div>${/* 5.13.44 전수검사(메이트 하4): 같은 일을 하는 버튼 두 개 → 위 ＋ 방 하나 */''}` : '')}
  ${/* 2026-11-28 대표님: 설명 문구 빼기 — 마이태그를 아직 안 정했을 때만 한 줄 */myTagCached() ? '' : '<p class="mate-foot">마이태그는 <button type="button" class="text-button" data-mate-tagedit>프로필</button>에서 정해요</p>'}`;
}
export function postHTML(p, r, cont = false){
  /* 5.3.0 전수검사 17: 메신저처럼 — 내 글은 오른쪽 민트 말풍선, 남의 글은 왼쪽(이어 쓴 글은 얼굴·이름 생략), 시각은 말풍선 옆, 사진도 말풍선 안 */
  const mine = p.uid === me(), name = nameWithTag(r.memberNames, p.uid) || p.name || '메이트';
  const who = mine ? '' : cont ? '<span class="mate-av-sp" aria-hidden="true"></span>' : `<button type="button" class="mate-av" style="--c:${colorOf(p.uid)}" data-mate-who="${esc(p.uid)}" aria-label="${esc(name)} 기록 보기">${esc(name.slice(0, 1))}</button>`;
  const nameBtn = mine || cont ? '' : `<div class="mate-who"><button type="button" class="mate-name" data-mate-who="${esc(p.uid)}">${esc(name)}</button></div>`;
  /* 6.0.2 대표님: 운동 시작은 가운데 큰 한 줄 대신, 운동 끝처럼 이름 아래 작은 말풍선(시각은 옆에 이미 있어 뺌) */
  const start = p.kind === 'text' && String(p.rec || '').startsWith('w1:'), at = hmOf(p.takenAt || p.createdAt);
  const work = p.kind === 'text' && String(p.rec || '').startsWith('w2:');
  const bub = start ? `<div class="mate-bub mate-work mate-begin">${(([t, ...x]) => `<b><i aria-hidden="true"></i>${esc(t)}</b>${x.length ? `<small>${esc(x.join(' · '))}</small>` : ''}`)(String(p.text).split(' · ').filter(x => x !== at))}</div>` /* 6.10.7 대표님(칭찬 스티커 목업): 운동 끝 글에 마일로 엄지 딱지 */: work ? `<div class="mate-bub mate-work"><img class="mate-thumb" src="art/milo-thumb.webp" alt="" width="44" height="44" loading="lazy">${String(p.text).split('\n').map((l, i) => !i ? `<b>${esc(l)}</b>` : l.startsWith('중량 갱신') ? `<em>${esc(l)}</em>` : i === 1 ? `<small>${esc(l)}</small>` : `<span>${esc(l)}</span>`).join('')}</div>`
    : p.kind === 'text' ? `<div class="mate-bub mate-txt">${esc(p.text)}</div>`
    : `<div class="mate-bub mate-pic"><button type="button" class="mate-photo" data-mate-view aria-label="사진 크게 보기"><img alt="${esc(name)}님이 ${esc(hmOf(p.takenAt))}에 ${pastOf(p) ? '올린' : '찍은'} 사진" data-mate-key="${esc(p.photoKey)}"${photoBox(p.photoKey)}></button>${captionOf(p) ? `<div class="mate-rec mate-cap">${esc(captionOf(p))}</div>` : ''}${p.rec ? `<div class="mate-rec">✓ ${esc(p.rec)}</div>` : ''}</div>`;
  const acts = mine && !start ? `<div class="mate-acts">${p.kind !== 'text' && !['scale', 'work'].includes(p.photoKind) ? `<button type="button" data-mate-tofood="${esc(p.id)}">식단으로 가져오기</button>` : ''}${/* 5.13.22 대표님: 내 사진만 저장 */p.photoKey ? `<button type="button" data-mate-save="${esc(p.id)}">저장</button>` : ''}<button type="button" data-mate-del="${esc(p.id)}">지우기</button></div>` : !mine && !start ? `<div class="mate-acts"><button type="button" data-mate-report="${esc(p.id)}">신고</button>${r?.type === 'coach' ? '' : `<button type="button" data-mate-hide="${esc(p.uid)}">${esc(name)}님 글 가리기</button>`}</div>` : '';
  return `<div class="mate-msg ${mine ? 'me' : ''} ${cont ? 'cont' : ''}${!start && (reactCounts(p.claps).length || !mine) ? ' has-rx' : ''}" data-post-id="${esc(p.id)}">${who}<div class="mate-col">${nameBtn}<div class="mate-line"><div class="rx-host">${bub}${start ? '' : clapHTML(p, mine, r)}</div><time>${esc(at)}</time>${/* 5.13.41 대표님(목업 확정): 내 글의 가져오기·저장·지우기는 ⋯를 눌렀을 때만 */acts ? `<button type="button" class="mate-more" data-mate-more aria-label="이 글 메뉴">⋯</button>` : ''}</div>${acts}</div></div>`;
}

/* 5.13.34 대표님: 메이트 박수(누르면 켜고 다시 누르면 끄기, 내 글은 받은 수만) · 방 목록 '새 글'(마지막으로 본 뒤 올라온 글) */
const clapN = p => Object.values(p.claps || {}).filter(Boolean).length;
/* 5.13.37 대표님(목업 확정): 박수 하나 → 여러 반응, 말풍선 오른쪽 아래 끝(카카오톡 공감처럼). 받은 반응 알약을 누르면 누가 무엇을 */
function clapHTML(p, mine, r){
  const s = st(), cs = reactCounts(p.claps), my = reactKey((p.claps || {})[me()]), id = esc(p.id);
  const pills = cs.map(c => `<button type="button" class="rx-p${c.key === my ? ' me' : ''}" data-mate-rxwho="${id}" aria-label="${c.emoji} ${c.n}명">${c.emoji} ${c.n}</button>`).join('');
  const add = mine ? '' : `<button type="button" class="rx-add" data-mate-rxopen="${id}" aria-label="반응 남기기" aria-expanded="${s.rxOpen === p.id}">☺<b>+</b></button>`;
  const tray = s.rxOpen === p.id ? `<div class="rx-tray" role="group" aria-label="반응 고르기">${REACTS.map(([k, e, l]) => `<button type="button" class="${k === my ? 'on' : ''}" data-mate-rx="${id}|${k}" aria-label="${l}" aria-pressed="${k === my}">${e}</button>`).join('')}</div>` : '';
  const who = s.rxWho === p.id && cs.length ? `<div class="rx-who">${Object.entries(p.claps || {}).map(([u, v]) => [u, reactKey(v)]).filter(x => x[1]).map(([u, k]) => `<span>${emojiOf(k)} ${esc(u === me() ? '나' : (r?.memberNames?.[u] || '메이트'))}</span>`).join('')}</div>` : '';
  return pills || add || tray ? `<div class="rx-bar">${pills}${add}</div>${tray}${who}` : '';
}
const SEEN = () => { try{ return JSON.parse(localStorage.getItem(scopedKey('mylogue.mate.seen')) || '{}') || {}; }catch{ return {}; } };
const markSeen = id => { try{ localStorage.setItem(scopedKey('mylogue.mate.seen'), JSON.stringify({...SEEN(), [id]: Date.now()})); }catch{} };
const unread = r => r.lastPostAt && r.lastPostAt > (SEEN()[r.id] || 0) + 2000 && r.type === 'friends' && (!r.lastPost?.uid || r.lastPost.uid !== me() && !hiddenUids().has(r.lastPost.uid));
/* 5.21.4 대표님: 안 읽은 글이 있으면 한 번에 대화창으로 — 홈 바로가기 줄(A)과 메이트 탭 숫자(B).
   메이트 화면 밖에서는 방 목록만 가볍게 받아 본다(요약 올리기 없이, 2분에 한 번 · 앱으로 돌아오면 30초에 한 번) */
let peekAt = 0, peekBusy = false;
async function peekRooms(gap){
  const s = st(); if(!ready() || $s.DEMO || peekBusy || Date.now() - peekAt < gap) return; peekAt = Date.now(); peekBusy = true;
  try{ s.peek = (await listRooms()).filter(coachRoomOn).map(withCoachScope); if(s.rooms) s.rooms = s.peek; $f.render(); }catch{} finally{ peekBusy = false; }
}
try{ globalThis.document?.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') peekRooms(30_000); }); }catch{}
export function mateUnread(){
  const s = st(); if(!ready() || $s.DEMO) return [];
  const list = s.rooms || s.peek; if($s.page !== 'mate') queueMicrotask(() => peekRooms(120_000));
  return (list || []).filter(unread).sort((a, b) => b.lastPostAt - a.lastPostAt);
}
/* 6.8.0 대표님: 새 글·사진은 하단 띠 대신 머리줄 종 안에서(마일로와 겹치지 않게). 누르면 그 방 */
const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
export function mateNoticeHTML(){
  const list = mateUnread(); if(!list.length) return '';
  return `<ul class="mate-notes">${list.map(r => { const lp = r.lastPost || {}, who = lp.name || '', c = colorOf(lp.uid || r.id);
    return `<li><button type="button" class="mate-note" data-mate-jump="${esc(r.id)}"><span class="mate-av" style="--c:${c}">${esc((who || r.name || '메')[0])}</span><span class="mate-note-t"><b>${who ? `${esc(who)}님이 ${lp.text === '사진' ? '사진을 올렸어요' : '글을 남겼어요'}` : '새 글이 올라왔어요'}</b><small>${esc(r.name)} · ${ago(r.lastPostAt)}${lp.text && lp.text !== '사진' ? ` · ${esc(lp.text)}` : ''}</small></span></button></li>`; }).join('')}</ul>`;
}
function proposalHTML(p, r){
  const label = MATE_KIND_LABEL[p.kind], my = me(), voted = p.yes.includes(my) || p.no.includes(my);
  return `<div class="mate-sys" role="status"><b>공개 범위 변경 요청 · ${esc(eul(label))} ${p.to ? '공개' : '비공개'}로</b><span class="hint">${esc(p.byName)} 님이 요청했어요. 메이트 모두 동의해야 바뀌어요.</span>
  <div class="mate-votes">${r.memberIds.map(m => `<span class="mate-vote ${p.yes.includes(m) ? 'y' : p.no.includes(m) ? 'n' : 'w'}">${esc(r.memberNames[m] || '메이트')} ${p.yes.includes(m) ? '동의' : p.no.includes(m) ? '거절' : '기다리는 중'}</span>`).join('')}</div>
  ${voted ? '' : `<div class="mate-row"><button type="button" class="button" data-mate-vote="${esc(p.id)}|1">동의</button><button type="button" class="button secondary" data-mate-vote="${esc(p.id)}|0">거절</button></div>`}</div>`;
}
/* 5.4.0 D1~D4·D6 코치방: 메잇로그 방 그대로 + 위에 '확정 기다리는 수업'·'다음 수업 출석' 카드. 공유는 연동 동의 범위(설정에서 한 곳) */
export async function openCoachRoom(link){
  if(!link?.id) return; const s = st(); $s.page = 'mate'; s.view = 'room'; s.roomId = coachRoomId(link.id); s.loading = 'room'; $f.render();
  try{ await ensureCoachRoom(link); s.rooms = null; await loadRooms(true); await loadRoom(s.roomId); }catch(e){ s.err = e.message || '코치방을 열지 못했어요.'; s.loading = ''; $f.render(); }
}
const linkOfRoom = r => (r?.type === 'coach' && $s.coach?.linkById?.(r.linkId)) || null;
const KIND_KEY = {body: 'body', meal: 'diet', work: 'workouts'};
function coachPinsHTML(r){
  const l = linkOfRoom(r); if(!l) return '';
  const meMember = l.memberUid === me(), out = [];
  if(meMember){
    const drafts = ($s.aiDrafts || []).filter(d => d.sourceModel === 'trainer' && (!d.status || d.status === 'pending') && (!d.evidence?.trainerUid || d.evidence.trainerUid === l.trainerUid));
    for(const d of drafts.slice(0, 3)) out.push(`<div class="cl-sc"><div class="h"><b>🏋 ${esc(d.parsedData?.title || d.evidence?.title || '코치 수업')}</b><span class="cl-pill">확정 전</span></div>${d.evidence?.memberNote ? `<p class="cl-note">“${esc(d.evidence.memberNote)}”</p>` : ''}<div class="acts"><button type="button" class="cl-go" data-ai-quick="${esc(d.id)}">그대로 확정</button><button type="button" class="cl-ghost" data-page="ai-inbox">고쳐서 확정</button></div></div>`);
  } else {
    const waiting = $s.coach?.waitingFor?.(l.id) || [];
    if(waiting.length) out.push(`<div class="cl-sc"><div class="h"><b>보낸 수업 ${waiting.length}개 확정 기다림</b></div><p class="cl-note">${waiting.slice(0, 3).map(x => esc(x)).join(' · ')}</p></div>`);
  }
  const now = new Date(), nowKey = `${now.toISOString().slice(0, 10)}T${now.toTimeString().slice(0, 5)}`;
  const next = (l.schedule || []).filter(x => x.status !== 'canceled' && String(x.startAt) >= nowKey).sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))[0];
  if(next){ const a = l.attend?.[next.id], ans = {yes: '갈게요 ✓', change: '변경 요청', no: '못 가요'};
    out.push(`<div class="cl-att"><b>📅 ${esc(String(next.startAt).slice(5, 10).replace('-', '/'))} ${esc(String(next.startAt).slice(11, 16))} ${esc(next.title || '수업')}</b>${a ? `<span class="hint" style="margin:0">${meMember ? '내 답' : '회원 답'}: ${esc(ans[a] || a)}</span>` : meMember ? `<div class="acts"><button type="button" class="cl-go" data-mc-attend="${esc(l.id)}:${esc(next.id)}:yes">갈게요</button><button type="button" class="cl-ghost" data-mc-attend="${esc(l.id)}:${esc(next.id)}:change">변경 요청</button><button type="button" class="cl-ghost" data-mc-attend="${esc(l.id)}:${esc(next.id)}:no">못 가요</button></div>` : '<span class="hint" style="margin:0">아직 답이 없어요</span>'}</div>`); }
  return out.length ? `<div class="cl-pins">${out.join('')}</div>` : '';
}
function coachScopeSub(r){ const l = linkOfRoom(r); if(!l) return '코치방'; const on = [['body', '수치'], ['meal', '식단'], ['work', '운동']].filter(([k]) => l.scope?.[KIND_KEY[k]]).map(([, n]) => n); return `코치방 · 보낸 수업${on.length ? ` · ${on.join('·')}` : ''} 공유`; }
const DASH_KEY = 'mylogue.mateDash';
function dashPrefs(){ const s = st(); if(!s.dash){ let v = {}; try{ v = JSON.parse(localStorage.getItem(scopedKey(DASH_KEY)) || '{}'); }catch{} s.dash = {tab: v.tab || {}, open: v.open || {}, n: v.n === 30 ? 30 : 7, cmp: ['body', 'meal', 'work'].includes(v.cmp) ? v.cmp : 'body', wmode: v.wmode === 'abs' ? 'abs' : 'change'}; } return s.dash; }
function saveDash(){ try{ localStorage.setItem(scopedKey(DASH_KEY), JSON.stringify(st().dash)); }catch{} }
// 대시보드 멤버: 나(지금 기록으로 바로) + 메이트(방에 올라온 요약). 공개 안 한 종류는 잠김
function dashMembers(r){
  const s = st(), my = me(), all = s.all?.[r.id] || {}, today = $f.today(), base = $s.selectedDate || today;
  const lockAll = sh => Object.fromEntries(MATE_KINDS.map(k => [k, r.scope[k] ? (sh?.[k] || {empty: true}) : {locked: true}]));
  const ids = [my, ...r.memberIds.filter(u => u !== my)].filter(u => r.memberIds.includes(u));
  return ids.map((uid, i) => ({uid, name: nameWithTag(r.memberNames, uid) || '메이트', color: DASH_COLORS[i % DASH_COLORS.length], share: uid === my ? lockAll(sharesFor($s.db, base, r.scope)) : (all[uid] ? lockAll(shiftShare(all[uid], today, base)) : null)})).filter(m => m.share);
}
const dashLoaded = new Map();
async function loadDash(r, force = false){
  if(!r || r.type !== 'friends' || (!force && Date.now() - (dashLoaded.get(r.id) || 0) < 60_000)) return;
  dashLoaded.set(r.id, Date.now());
  const s = st(), my = me(), out = {...(s.all?.[r.id] || {})};
  await Promise.all(r.memberIds.filter(u => u !== my).map(u => readShares(r, u).then(x => { out[u] = x; }).catch(() => { out[u] = {body: {locked: true}, meal: {locked: true}, work: {locked: true}}; })));
  (s.all ||= {})[r.id] = out; if(s.roomId === r.id && s.view === 'room') $f.render();
}
function roomView(){
  const s = st(), r = roomById(s.roomId); if(!r) return roomsView();
  const posts = s.posts[r.id] || [], props = (s.props[r.id] || []).filter(p => p.status === 'open');
  let lastDay = '', feed = '', seenShown = false; const seenAt = (s.seenMark || {})[r.id] || 0;
  const hid = new Set([...hiddenUids(), ...(r.banned || [])]); let prev = null;
  /* 내보낸 사람 글이 남아 있으면(정리 중 실패) 방장이 열 때 이어서 지운다 — 방마다 한 번 */
  if(r.ownerUid === me() && !kickSweep.has(r.id)){ const left = [...new Set(posts.filter(p => (r.banned || []).includes(p.uid)).map(p => p.uid))]; if(left.length){ kickSweep.add(r.id); Promise.all(left.map(u => cleanKicked(r.id, u).catch(() => 1))).then(() => { s.posts[r.id] = (s.posts[r.id] || []).filter(p => !(r.banned || []).includes(p.uid)); }); } } const mf = (s.mf || {})[r.id]; for(const p of posts.filter(x => !hid.has(x.uid) && passFilter(mf, x))){ const at = p.takenAt || p.createdAt, d = dayOf(at); let cont = !!prev && prev.uid === p.uid && at - (prev.takenAt || prev.createdAt) < 10 * 60_000; if(seenAt && !seenShown && prev && (p.createdAt || 0) > seenAt && p.uid !== me()){ feed += '<div class="mate-seen"><span>여기까지 봤어요</span></div>'; seenShown = true; } if(d !== lastDay){ feed += `<div class="mate-day" data-ymd="${ymd(at)}"><button type="button" class="mate-dayjump" data-mate-dayjump aria-label="${esc(d)} · 날짜로 이동"><span>${esc(d)}</span></button></div>`; lastDay = d; cont = false; } feed += postHTML(p, r, cont); prev = p; }
  if(mf && !feed && posts.length) feed = '<p class="hint mf-none">맞는 글이 없어요</p>';
  const sub = r.type === 'coach' ? coachScopeSub(r) : r.type === 'mine' ? '내 방 · 나만 봐요' : `${r.memberIds.length}명 · ${MATE_KINDS.filter(k => r.scope[k]).map(k => MATE_KIND_LABEL[k]).join('·') || '기록 비공개'}${MATE_KINDS.some(k => r.scope[k]) ? ' 공개' : ''}`;
  const top = head(r.name, sub, {back: 'rooms', right: `<button type="button" class="mate-ib" data-mate-go="settings" aria-label="방 설정">${IB.more}</button>`});
  const seenN = seenShown && !(s.seenJumped || {})[r.id] ? posts.filter(p => (p.createdAt || 0) > seenAt && p.uid !== me() && !hid.has(p.uid) && passFilter(mf, p)).length : 0;
  const chat = chatHTML(r, props, posts, feed, seenN);
  if(r.type !== 'friends') return top + chat;
  /* 2026-11-29 대표님: 방 안을 대화|대시보드로. 넓은 화면(1000px 이상)은 좌우 나란히, 좁으면 탭(마지막에 보던 것) */
  const ds = dashPrefs(), tab = ds.tab[r.id] || 'chat';
  /* 2026-11-29 대표님(시안 ④): 방 제목·전환·설정을 위에 붙은 막대 하나로(내려도 어색하지 않게). 공개 범위 설명은 방 설정에서 */
  return `<div class="md-bar2"><button type="button" class="mate-ib" data-mate-go="rooms" aria-label="뒤로">${IB.back}</button><h2>${esc(r.name)}</h2><button type="button" class="mate-ib" data-mate-go="settings" aria-label="방 설정">${IB.more}</button>${/* 5.13.21 대표님(시안 A): 제목 줄 아래 반씩 나눈 밑줄 탭 */''}<span class="log-tabs md-lt" role="tablist" aria-label="방 화면">${[['chat', '대화'], ['dash', '대시보드']].map(([k, l]) => { /* 5.13.53 대표님: 대시보드를 보는 동안 온 새 글·사진 수를 '대화'에 */ const n = k === 'chat' && tab === 'dash' ? posts.filter(p => p.uid !== me() && (p.createdAt || 0) > ((st().chatSeen || {})[r.id] || 0)).length : 0; return `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-mate-tab="${k}">${tab === k ? TAB_IC[k] : ''}${l}${n ? `<b class="md-unread" aria-label="안 읽은 ${n}개">${n > 99 ? '99+' : n}</b>` : ''}</button>`; }).join('')}</span>${mfRowHTML(r, tab)}</div>
  <div class="md-split t-${tab}"><div class="md-chat">${chat}</div><div class="md-dash">${mateDashHTML(dashMembers(r).filter(m => !((s.mf || {})[r.id]?.who) || s.mf[r.id].who.includes(m.uid))/* 6.10.2 대시보드도 '누구' */, {today: $s.selectedDate || $f.today(), now: $f.today(), n: ds.n, tab: ds.cmp, open: ds.open[r.id] || '', wmode: ds.wmode, /* 6.10.6 식단·운동과 같은 날짜 줄(같은 '보는 날') */bar: dateBarHTML($s.selectedDate || $f.today(), $f.today(), {open: !!$s.dbOpen, month: $s.dbMonth, mini: true})})}</div></div>`;
}
/* 6.10.1 대표님(목업 확정): 대화 필터 — 누구·기록, 여러 개 고르기, 기본은 둘 다 전체 */
const mfWho = r => { const hid = new Set([...hiddenUids(), ...(r.banned || [])]); const ids = r.memberIds.filter(u => !hid.has(u)); return [...ids.filter(u => u === me()), ...ids.filter(u => u !== me())]; };
const mfName = r => u => u === me() ? '나' : nameWithTag(r.memberNames, u) || '메이트';
/* 6.10.4: 이전 대화 불러오기 — 대화 맨 위·사진 모아보기·날짜 이동이 같이 쓴다. 더 있으면 true */
function loadOlder(id){ const s = st(), list = s.posts[id] || []; if(!list.length || s.olderBusy) return Promise.resolve(false); s.olderBusy = true;
  return listOlder(id, Math.min(...list.map(p => p.createdAt || Date.now()))).then(older => { const more = older.length >= 40; s.more = {...(s.more || {}), [id]: more}; const ids = new Set(list.map(p => p.id)); s.posts[id] = [...older.filter(p => !ids.has(p.id)), ...(s.posts[id] || list)]; return more; }).finally(() => { s.olderBusy = false; }); }
/* 6.10.5 덱스 5차 14: 새 글이 한꺼번에 오면 최근 20개만 남을 수 있어 40개 기준이면 버튼이 숨었다 → 서버 한 번 읽는 양(20)부터 */
const canOlder = id => (st().posts[id] || []).length >= 20 && (st().more || {})[id] !== false;
/* 6.10.4: 필터를 건 채 보낸 내 글이 안 보여 '안 보내졌나' 헷갈리지 않게, 보내면 그 방 필터를 푼다 */
const mfOff = id => { const s = st(); if((s.mf || {})[id]) s.mf = {...s.mf, [id]: null}; };
const kindName = k => (MF_KINDS.find(x => x[0] === k) || [, k])[1];
/* 6.10.3 대표님: 모아보기 안에서도 필터 — 사진엔 '대화'가 없어 기록 목록에서 뺀다 */
const mfKinds = () => st().album ? MF_KINDS.filter(x => x[0] !== 'talk') : MF_KINDS;
function mfRowHTML(r, tab){
  const f = (st().mf || {})[r.id] || {}, pill = (k, l, sel, nm) => `<button type="button" class="q-pill mf-${k}${sel ? ' on' : ''}" data-mate-mf-open="${k}">${l} <b>${esc(selLabel(sel, nm))}</b> ▾</button>`;
  return `<div class="mf-row t-${tab}">${pill('who', '누구', f.who, mfName(r))}${pill('kind', '기록', f.kind, kindName)}${f.who || f.kind ? `<button type="button" class="mf-reset${f.who ? '' : ' mf-konly'}" data-mate-mf-reset>전체 보기</button>` : ''}${tab === 'album' ? '' : `<button type="button" class="mate-ib mf-album" data-mate-album aria-label="사진 모아보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>`}</div>`;
}
function mfSheetHTML(){
  const s = st(), r = roomById(s.roomId); if(!r) return '';
  const k = s.mfSheet, sel = ((s.mf || {})[r.id] || {})[k] || null;
  const row = (key, lead, label, on, cls = '') => `<button type="button" class="rt-exopt ${cls}${on ? ' on' : ''}" data-mate-mf-pick="${esc(key)}" aria-pressed="${on}">${lead}<b>${esc(label)}</b><span class="mf-ck" aria-hidden="true">✓</span></button>`;
  const items = k === 'who' ? mfWho(r).map(u => row(u, `<span class="mf-av" style="--c:${u === me() ? '#8ce4e0' : colorOf(u)}">${esc(mfName(r)(u).slice(0, 1))}</span>`, mfName(r)(u), !sel || sel.includes(u)))
    : mfKinds().map(([key, l]) => row(key, '', l, !sel || sel.includes(key)));
  const title = k === 'who' ? '누구' : '기록';
  return `<div class="q-pill-dim" data-mate-mf-close></div><div class="q-pill-sheet" role="dialog" aria-label="${title}"><h4>${title}</h4><div class="mf-list">${row('*', '', '전체', !sel, 'mf-all')}${items.join('')}</div><button type="button" class="button q-pill-done" data-mate-mf-close>완료</button></div>`;
}
/* 6.10.2 대표님: 사진 모아보기(카톡처럼 격자, 대화 필터 그대로) */
function albumHTML(){
  const s = st(), r = roomById(s.roomId); if(!r) return '';
  const hid = new Set([...hiddenUids(), ...(r.banned || [])]), f = (s.mf || {})[r.id];
  const ps = (s.posts[r.id] || []).filter(p => p.kind === 'photo' && p.photoKey && !hid.has(p.uid) && passFilter(f, p)).reverse();
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet mf-albumsheet" role="dialog" aria-label="사진 모아보기"><div class="mate-sh"><b>사진 <small>${ps.length}</small></b><button type="button" class="mate-ib" data-mate-albumclose aria-label="닫기">✕</button></div>${mfRowHTML(r, 'album')}
  ${ps.length ? `<div class="mf-grid">${ps.map(p => `<button type="button" class="mate-photo mf-tile" data-mate-view aria-label="${esc(mfName(r)(p.uid))} ${esc(dayOf(p.takenAt || p.createdAt))} ${esc(hmOf(p.takenAt || p.createdAt))} 사진 크게 보기"><img alt="" data-mate-key="${esc(p.photoKey)}"></button>`).join('')}</div>` : '<p class="hint mf-none">사진이 없어요</p>'}${canOlder(r.id) ? `<button type="button" class="text-button mate-older" data-mate-older ${s.olderBusy ? 'disabled' : ''}>${s.olderBusy ? '불러오는 중…' : '이전 사진 더 보기'}</button>` : ''}</div></div>`;
}
function chatHTML(r, props, posts, feed, seenN = 0){
  const s = st(), days = posts.map(p => ymd(p.takenAt || p.createdAt)).sort();
  return `${liveBandHTML(r)}${props.map(p => proposalHTML(p, r)).join('')}${r.type === 'coach' ? coachPinsHTML(r) : ''}
  <div class="mate-feed" aria-live="polite">${canOlder(r.id) ? `<button type="button" class="text-button mate-older" data-mate-older ${s.olderBusy ? 'disabled' : ''}>${s.olderBusy ? '불러오는 중…' : '이전 대화 더 보기'}</button>` : ''}${s.loading === 'room' && !posts.length ? '<p class="hint">불러오는 중…</p>' : feed || `<div class="mate-empty"><img class="empty-milo" src="art/milo-tell.webp" alt="" width="104" height="104" loading="lazy" decoding="async"><b>첫 사진을 찍어 보세요</b><p class="hint">체중계 숫자, 먹은 것 포장지, 운동한 순간을 찍어 남겨요. 찍은 시각이 사진에 새겨져요.</p></div>`}</div>
  <form class="mate-compose" data-mate-form="say">${/* 6.10.2 대표님: 안 읽은 글로 바로 가기 */seenN ? `<button type="button" class="mate-seenjump" data-mate-seenjump>↑ 안 읽은 글 ${seenN > 99 ? '99+' : seenN}개</button>` : ''}${days.length ? `<input type="date" id="mate-dayin" class="mate-dayin" tabindex="-1" aria-hidden="true" max="${days[days.length - 1]}">` : ''}<button type="button" class="mate-end" data-mate-end aria-label="가장 최근으로" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="mate-shoot" data-mate-go="cam" aria-label="사진 찍기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button><input id="mate-say" maxlength="500" placeholder="메시지 보내기" aria-label="메시지" autocomplete="off" enterkeyhint="send"><button type="submit" class="mate-send" aria-label="보내기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form>`;
}
function camView(){
  const s = st();
  return `<div class="mate-cam" role="dialog" aria-label="사진 찍기"><div class="mate-cam-top"><button type="button" class="mate-ib" data-mate-camclose aria-label="닫기">✕</button><span>${pastLeft() ? '사진 찍기' : PAST_WHY}</span><span style="width:44px"></span></div>
  <div class="mate-vf"><video id="mate-video" playsinline muted></video>${stampHTML()}${s.camErr ? `<p class="mate-cam-err">${esc(s.camErr)}</p>` : ''}</div>
  <div class="mate-shutter-row"><label class="snap-album${pastLeft() ? '' : ' off'}" aria-label="앨범에서 고르기" ${pastLeft() ? '' : 'aria-disabled="true"'}><svg class="mlg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l5 4.5"/></svg><small>앨범</small><input type="file" accept="image/*" multiple hidden id="mate-pastin" ${pastLeft() ? '' : 'disabled'}></label><button type="button" class="mate-shutter" data-mate-snap aria-label="찍기"></button><span></span></div></div>`;
}
/* 5.13.64 대표님: '음식'으로 찍은 체중계 알아보기(5.13.41~63)는 인식이 잘 안 되고 기다림만 생겨 뺌 */
/* 6.0.3 대표님: 올리기는 늘 메잇로그가 기본, 식단·체중은 원할 때만 켠다. 방을 모두 끄면 내 기록에만 남는다 */
export const capLabel = (n, use) => n ? `${n}개 방에 올리기` : use.length ? '내 기록에만 남기기' : '남길 곳을 골라 주세요';
const capRow = (attr, on, name, sub = '', off = false) => `<button type="button" class="mate-use${on ? ' on' : ''}${off ? ' off' : ''}" role="switch" aria-checked="${on}" ${off ? 'aria-disabled="true"' : ''} ${attr}><span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
function reportSheet(){
  const s = st(), x = s.report, name = x.name || '메이트';
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet" role="dialog" aria-label="글 신고"><div class="mate-sh"><b>글 신고</b><button type="button" class="mate-ib" data-mate-repclose aria-label="닫기">✕</button></div><div style="display:grid;gap:8px;padding:4px 0 8px"><p class="hint" style="margin:0 0 4px">이유를 누르면 바로 운영자에게 가요.</p>${REPORT_REASONS.map(([k, t]) => `<button type="button" class="button secondary" data-mate-rep="${k}" ${x.busy ? 'disabled' : ''}>${t}</button>`).join('')}<div class="mate-acts" style="justify-content:flex-start;margin-top:4px"><button type="button" data-mate-rephide aria-pressed="${!!x.hide}">${x.hide ? '✓ ' : ''}${esc(name)}님 글 가리기</button></div></div></div></div>`;
}
/* 6.10.2 대표님: 올릴 때 종류를 골라 대화 필터가 정확하게. 직접 고르기 전엔 '식단·체중에도 기록'에 맞춰 따라감 */
const CAP_KINDS = [['food', '식단'], ['scale', '체중'], ['work', '운동'], ['etc', '기타']];
const capKind = c => c.kind || (c.use.includes('body') && !c.use.includes('meal') ? 'scale' : 'food');
function postSheet(){
  const s = st(), c = s.cap, tr = prefsOf($s.db).tracks, body = c.use.includes('body'), rd = c.read || {}, wait = body && rd.loading;
  const rooms = orderRooms(s.rooms || []).map(r => capRow(`data-mate-to="${esc(r.id)}"`, c.to.includes(r.id), r.name, r.type === 'mine' ? '나만 봐요' : `${r.memberIds.length}명`)).join('');
  /* 5.18.10 체중계 사진 숫자 읽기 → 5.20.0 읽은 숫자 바로 반영, 틀리면 고치기 */
  const kg = !body ? '' : wait ? '<p class="mate-kgq">체중계 숫자를 읽는 중…</p>'
    : rd.kg != null && !c.kgEdit ? `<div class="mate-kgq"><b>${esc(kg1(rd.kg))}kg</b><button type="button" class="text-button" data-mate-kgedit>고치기 ›</button></div>`
    : `${rd.err ? `<p class="hint">${esc(rd.err)}</p>` : ''}<label class="field">체중(kg)<input id="mate-kg" inputmode="decimal" placeholder="예: 75.0" autocomplete="off" value="${c.kgTyped != null ? esc(c.kgTyped) : rd.kg != null ? esc(Number(rd.kg).toFixed(1)) : ''}"></label>`;
  const many = c.list?.length > 1, one = '한 장일 때만 쓸 수 있어요', ai = aiUsable(), mine = many ? `${tr.includes('meal') ? capRow('data-mate-use="meal"', false, '식단에도 기록', one, true) : ''}${tr.includes('body') ? capRow('data-mate-use="body"', false, '체중에도 기록', one, true) : ''}` : `${tr.includes('meal') ? capRow('data-mate-use="meal"', c.use.includes('meal'), '식단에도 기록', ai ? '' : '지금은 AI를 쓸 수 없어요', !ai) : ''}${tr.includes('body') ? capRow('data-mate-use="body"', body, '체중에도 기록') + kg : ''}${c.use.includes('dial') ? capRow('data-mate-use="dial"', true, '마일로에게 묻기') : ''}`;
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet mate-capsheet" role="dialog" aria-label="${c.past ? '올릴 사진' : '찍은 사진'}"><div class="mate-sh"><b>${c.past ? '올릴 사진' : '찍은 사진'}</b><button type="button" class="mate-ib" data-mate-capcancel aria-label="올리지 않고 닫기">✕</button></div>
  <img class="mate-prev mate-prev-big" src="${esc(c.url)}" alt="${c.past ? '올릴 사진' : '찍은 사진'}">${many ? `<div class="mate-strip" role="group" aria-label="올릴 사진 ${c.list.length}장">${c.list.map((x, i) => `<button type="button" class="${x.url === c.url ? 'on' : ''}" aria-pressed="${x.url === c.url}" data-mate-capi="${i}" aria-label="${i + 1}번째 사진"><img src="${esc(x.url)}" alt=""></button>`).join('')}</div>` : ''}
  <div class="mate-uses"><h4>메잇로그</h4>${rooms || '<p class="hint">먼저 방을 만들어 주세요.</p>'}${c.to.length ? `<div class="mate-kindrow"><span>종류</span><div class="seg" role="group" aria-label="사진 종류">${CAP_KINDS.map(([k, l]) => `<button type="button" class="${capKind(c) === k ? 'active' : ''}" aria-pressed="${capKind(c) === k}" data-mate-capkind="${k}">${l}</button>`).join('')}</div></div>` : ''}${c.past && ['food', 'scale'].includes(capKind(c)) ? pastRowsHTML(c.past, capKind(c)) : ''}${c.to.length ? `<input class="mate-capin" id="mate-capin" maxlength="${CAP_MAX}" placeholder="한마디" aria-label="한마디(선택)" autocomplete="off" value="${esc(c.caption || '')}">` : ''}</div>
  ${mine ? `<div class="mate-uses"><h4>내 기록</h4>${mine}</div>` : ''}
  <div class="mate-capacts"><button type="button" class="button secondary" data-mate-retake ${s.busy ? 'disabled' : ''}>${c.past ? '다시 고르기' : '다시 찍기'}</button><button type="button" class="button" data-mate-upload ${(c.to.length || c.use.length) && !s.busy && !wait ? '' : 'disabled'}>${s.busy ? '올리는 중…' : wait ? '숫자 읽는 중…' : many && c.to.length ? `${c.list.length}장 올리기` : capLabel(c.to.length, c.use)}</button></div></div></div>`;
}
function bars(m){
  const row = (l, c, v, g) => `<div class="mate-br"><span style="color:${c}">${l}</span><i><em style="width:${g ? Math.min(100, Math.round(v / g * 100)) : 0}%;background:${c}"></em></i></div>`;
  return `<div class="mate-bars">${row('칼', '#8ce4e0', m.kcal, m.goal)}${row('탄', '#f2d36b', m.macros?.carbs, m.goals?.carbs)}${row('단', '#7fe0b0', m.macros?.protein, m.goals?.protein)}${row('지', '#ff8fa3', m.macros?.fat, m.goals?.fat)}</div>`;
}
function spark(arr){
  if(!arr || arr.length < 2) return '';
  const w = 320, h = 70, mn = Math.min(...arr) - .3, mx = Math.max(...arr) + .3, pts = arr.map((v, i) => [i * (w / (arr.length - 1)), h - (v - mn) / (mx - mn) * h]);
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(''), e = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${w} ${h + 6}" class="mate-spark" aria-hidden="true"><path d="${line}L${w},${h}L0,${h}Z" fill="var(--t-a)" fill-opacity=".2"/><path d="${line}" fill="none" stroke="var(--t-a)" stroke-width="2.5"/><circle cx="${e[0]}" cy="${e[1]}" r="5" fill="#fff"/></svg>`;
}
function mateSheet(){
  const s = st(), r = roomById(s.roomId), uid = s.mate, sh = s.shares; if(!r || !uid) return '';
  const name = nameWithTag(r.memberNames, uid) || '메이트';
  const lock = l => `<div class="mate-lock">🔒 이 방은 ${esc(eul(l))} 공유하지 않아요</div>`;
  const empty = '<p class="hint">아직 올라온 기록이 없어요.</p>';
  const card = (k, inner) => `<button type="button" class="mate-dc" data-mate-detail="${k}" ${sh?.[k]?.locked || sh?.[k]?.empty || !sh ? 'disabled' : ''}><span class="h"><span>${MATE_KIND_LABEL[k] === '수치' ? '체중' : MATE_KIND_LABEL[k]}</span><span>${k === 'work' && sh?.work?.rest ? '☾ 휴식' : '오늘'}</span></span>${!sh ? '<p class="hint">불러오는 중…</p>' : sh[k]?.locked ? lock(MATE_KIND_LABEL[k]) : sh[k]?.empty ? empty : inner}${sh && !sh[k]?.locked && !sh[k]?.empty ? '<span class="go">상세 보기 ›</span>' : ''}</button>`;
  const b = sh?.body || {}, m = sh?.meal || {}, w = sh?.work || {};
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet" role="dialog" aria-label="${esc(name)} 기록"><div class="mate-sh"><b><span class="mate-av sm" style="--c:${colorOf(uid)}">${esc(name.slice(0, 1))}</span>${esc(name)} 님</b><button type="button" class="mate-ib" data-mate-close aria-label="닫기">✕</button></div>
  <p class="hint">'${esc(r.name)}'에서 공개한 기록만 보여요. 보기만 할 수 있어요.</p>
  <div class="mate-dash">
   ${card('body', `<span class="big">${b.kg ?? '–'} <small>kg</small></span>${spark(b.trend)}`)}
   ${card('meal', `<span class="big">${(m.kcal ?? 0).toLocaleString()} <small>${m.goal ? `/ ${m.goal.toLocaleString()}` : 'kcal'}</small></span>${bars(m)}`)}
   ${card('work', `<span class="big">${w.sets ?? 0} <small>세트</small></span><span class="mate-days">${(w.days || []).map(d => `<span><i>${esc(d.d)}</i> <b>${d.rest ? '☾' : esc(d.parts)}</b></span>`).join('')}</span>`)}
  </div></div></div>`;
}
function detailView(){
  const s = st(), r = roomById(s.roomId), uid = s.mate, k = s.detail, d = s.shares?.[k] || {}, name = nameWithTag(r?.memberNames, uid) || '메이트';
  let inner = '';
  if(k === 'body') inner = `${spark(d.trend)}<div class="mate-list">${(d.list || []).map(x => `<div class="mate-li"><b>${x.kg}kg</b><span>${esc(x.date)}${x.fat != null ? ` · 체지방 ${x.fat}%` : ''}${x.muscle != null ? ` · 골격근 ${x.muscle}kg` : ''}</span></div>`).join('')}</div>`;
  if(k === 'meal') inner = `<div class="mate-card"><b>오늘 ${(d.kcal ?? 0).toLocaleString()} kcal${d.goal ? ` / 목표 ${d.goal.toLocaleString()}` : ''}</b>${bars(d)}</div><div class="mate-list">${(d.meals || []).map(x => `<div class="mate-li"><span>${esc(x.slot)}${x.at ? ` ${esc(x.at)}` : ''}</span><b>${esc(x.name)}</b><span>${x.kcal != null ? `${x.kcal}kcal` : ''}</span></div>`).join('') || '<p class="hint">오늘 식사 기록이 아직 없어요.</p>'}</div><h3>지난 7일</h3><div class="mate-list">${(d.days || []).slice().reverse().map(x => `<div class="mate-li"><span>${esc(x.date)}</span><b>${x.kcal.toLocaleString()} kcal</b></div>`).join('')}</div>`;
  if(k === 'work') inner = `<div class="mate-list">${(d.sessions || []).map(x => `<div class="mate-card"><b>${esc(x.date)} · ${esc(x.title)}</b><p class="hint">${x.items.map(i => `${esc(i.name)} ${i.sets != null ? `${i.sets}세트` : i.min != null ? `${i.min}분` : ''}`).join(' · ')}</p></div>`).join('') || '<p class="hint">운동 기록이 아직 없어요.</p>'}</div>`;
  return `${head(`${name} 님의 ${MATE_KIND_LABEL[k]}`, `${r?.name || ''}에서 보는 중`, {back: 'room-mate'})}<div class="mate-ro">보기 전용이에요. 메이트의 기록은 고칠 수 없어요.</div>${inner}`;
}
function settingsView(){
  const s = st(), r = roomById(s.roomId); if(!r) return roomsView();
  if(r.type === 'coach'){ const l = linkOfRoom(r), mine = l?.memberUid === me();
    return `${head('코치방 설정', r.name, {back: 'room'})}<div class="mate-card"><b>${mine ? '코치님이 볼 수 있는 기록' : '회원이 공유한 기록'}</b>
    <label class="check-row disabled"><input type="checkbox" checked disabled> 코치님이 보낸 수업(항상)</label>${[['diet', '식단'], ['body', '수치'], ['workouts', '내가 따로 한 운동'], ['notes', '세트 메모·부위별 세트']].map(([k, t]) => `<label class="check-row${mine ? '' : ' disabled'}"><input type="checkbox" ${mine ? `data-mc-scope="${esc(l?.id || '')}:${k}"` : 'disabled'} ${l?.scope?.[k] ? 'checked' : ''}> ${t}</label>`).join('')}
    <p class="hint">${mine ? '여기서 한 번만 정하면 돼요. 코치 연동 공유 범위와 같은 설정이에요. 끄면 코치님은 바로 못 봐요.' : '회원이 켠 것만 보여요. 공유를 강요해선 안 돼요.'}</p></div>
    ${l?.pt?.total ? `<div class="mate-card"><b>수강권 · 회차 장부</b>${passCardHTML(passOf({pt: {...l.pt, agreedAt: l.ptAgreedAt || l.pt.agreedAt}}), {who: mine ? 'member' : 'view', linkId: l.id})}<details class="cl-ledger-fold"><summary>회차 장부 보기 <small>코치님과 같은 장부</small></summary>${ledgerHTML(passOf({pt: l.pt}))}</details></div>` : ''}
    <p class="mate-foot">연동을 끊으면 이 방도 더는 쓸 수 없어요</p>`; }
  const owner = r.ownerUid === me(), pending = (s.props[r.id] || []).some(p => p.status === 'open');
  return `${head('방 설정', r.name, {back: 'room'})}<div class="mate-card"><b>표지</b><div class="mate-covers">${COVERS.map(([k, t]) => `<button type="button" class="mate-cv${coverOf(r) === k ? ' on' : ''}" data-mate-cover="${k}" aria-label="${t}" aria-pressed="${coverOf(r) === k}"><img src="art/cover-${k}.webp" alt="" width="32" height="32"></button>`).join('')}</div></div>
  ${r.type === 'friends' ? `<div class="mate-card"><b>메이트 ${r.memberIds.length}명 <small class="hint">(${(cap => cap ? `최대 ${cap}명` : `최대 ${MATE_MAX}명 · 방장이 플러스면 ${MATE_MAX_PLUS}명`)(mateRoomCap(r, me(), isPlus()))})</small></b>${r.memberIds.map(m => `<div class="mate-row" style="justify-content:space-between"><span><span class="mate-av sm" style="--c:${colorOf(m)}">${esc((r.memberNames[m] || '메')[0])}</span>${esc(nameWithTag(r.memberNames, m) || '메이트')}${m === r.ownerUid ? ' <span class="mate-tag on">방장</span>' : ''}${m === me() ? ' <small class="hint">나</small>' : ''}${hiddenUids().has(m) ? ' <small class="hint">글 가림</small> <button type="button" class="text-button" data-mate-unhide="' + esc(m) + '">다시 보기</button>' : ''}</span>${owner && m !== me() ? `<span style="display:flex;gap:6px"><button type="button" class="button secondary" data-mate-hand="${esc(m)}">방장 넘기기</button><button type="button" class="button secondary" data-mate-kick="${esc(m)}">내보내기</button></span>` : ''}</div>${owner && s.kickAsk === m ? `<div class="mate-card" style="margin:6px 0"><b>${esc(r.memberNames[m] || '메이트')}님을 내보낼까요?</b><p class="hint">${esc(r.memberNames[m] || '메이트')}님은 이 방에 다시 들어올 수 없어요. 올린 사진·글은 방에서 지워져요.</p><div class="mate-row"><button type="button" class="button" data-mate-kickyes="${esc(m)}" ${s.kicking ? 'disabled' : ''}>내보내기</button><button type="button" class="button secondary" data-mate-kickno>그만두기</button></div></div>` : ''}`).join('')}</div>
  <button type="button" class="button" data-mate-go="invite" ${r.memberIds.length >= (mateRoomCap(r, me(), isPlus()) || MATE_MAX_PLUS) ? 'disabled' : ''}>메이트 초대하기 · 링크·QR</button><form class="mate-row" data-mate-form="taginv"><span class="mate-at">@</span><input id="mate-taginv" maxlength="17" autocomplete="off" autocapitalize="off" placeholder="마이태그로 초대" aria-label="초대할 마이태그"><button type="submit" class="button secondary" ${r.memberIds.length >= (mateRoomCap(r, me(), isPlus()) || MATE_MAX_PLUS) ? 'disabled' : ''}>초대</button></form><p class="hint">방장이 아니어도 초대할 수 있어요. 마이태그로 초대하면 상대의 메잇로그 '받은 초대'에 떠요.</p>
  <div class="mate-card"><b>메이트끼리 볼 수 있는 기록</b><p class="hint">세 가지를 따로 정해요. 바꿀 때마다 메이트 모두 동의해야 해요. 한 명이라도 거절하면 그대로예요.</p>
  ${MATE_KINDS.map(k => `<button type="button" class="mate-sw ${r.scope[k] ? 'on' : ''}" data-mate-scope="${k}" ${pending ? 'disabled' : ''} aria-pressed="${r.scope[k]}"><span>${MATE_KIND_LABEL[k]}<small class="hint">${r.scope[k] ? '공개 중' : '비공개'}</small></span><span class="tog"></span></button>`).join('')}
  ${pending ? '<p class="hint warn">변경 요청이 진행 중이에요. 끝나면 다시 바꿀 수 있어요.</p>' : ''}
  ${(on => `<button type="button" class="mate-sw ${on ? 'on' : ''}" data-mate-evshare aria-pressed="${on}"><span>다가오는 약속<small class="hint">${on ? '운동을 공개한 방에 이름만 보여요' : '안 보여요'}</small></span><span class="tog"></span></button>`)($s.db?.settings?.preferences?.mateEvents !== false)}</div>` : '<p class="hint">내 방은 나만 봐요.</p>'}
  ${/* 5.13.34 대표님: 방마다 새 사진 알림 켜기/끄기 */(()=>{const ok=pushSupported(),on=ok&&pushOn()&&!roomMuted(r.id);return `<div class="mate-card"><b>알림</b><button type="button" class="mate-sw ${on ? 'on' : ''}" data-mate-notify ${ok ? '' : 'disabled'} aria-pressed="${on}"><span>새 사진 알림<small class="hint">${ok ? (on ? '켜짐' : '꺼짐') : '알림 준비 중이에요'}</small></span><span class="tog"></span></button></div>`})()}
  ${s.confirmLeave ? `<div class="mate-card"><b>정말 나갈까요?</b><p class="hint">${r.memberIds.length <= 1 ? '혼자 있는 방이라 나가면 방이 지워져요.' : '내가 올린 사진·글은 방에 남아요. 메이트에게 보이던 내 기록 요약은 바로 지워져요.'}</p><div class="mate-row"><button type="button" class="button" data-mate-leave="yes">나가기</button><button type="button" class="button secondary" data-mate-leave="no">그만두기</button></div></div>` : `<button type="button" class="button secondary" data-mate-leave="ask">방 나가기</button>`}`;
}
function qrSVG(text){ try{ const m = qrMatrix(text), n = m.length, q = 2; let d = ''; m.forEach((row, y) => row.forEach((on, x) => { if(on) d += `M${x + q} ${y + q}h1v1h-1z`; })); return `<svg viewBox="0 0 ${n + q * 2} ${n + q * 2}" class="mate-qr" role="img" aria-label="초대 QR 코드"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#101625"/></svg>`; }catch{ return ''; } }
function inviteView(){
  const s = st(), r = roomById(s.roomId), inv = s.invite;
  if(!inv) return `${head('메이트 초대', r?.name || '', {back: 'settings'})}<p class="hint">초대 링크를 만드는 중…</p>`;
  const link = inviteLink(inv.code);
  return `${head('메이트 초대', r?.name || '', {back: 'settings'})}<div class="mate-card mate-inv">${qrSVG(link)}<b>QR을 찍거나 링크를 받으면 들어올 수 있어요</b><code class="mate-code">${esc(link)}</code><div class="mate-row"><button type="button" class="button" data-mate-copy>링크 복사</button>${globalThis.navigator?.share ? '<button type="button" class="button secondary" data-mate-share>보내기</button>' : ''}</div><div class="mate-bigcode" aria-label="초대 코드"><small>초대 코드</small><b>${esc(inv.code.slice(0, 4))} ${esc(inv.code.slice(4))}</b></div><button type="button" class="button secondary" data-mate-copycode>코드만 복사</button><p class="hint">링크가 안 열리면 메이트 탭의 '초대 코드'에 이 8자리를 적으면 돼요. 7일 동안 쓸 수 있어요. 들어오는 사람은 이 방의 공개 범위(${MATE_KINDS.map(k => `${MATE_KIND_LABEL[k]} ${r?.scope?.[k] ? '공개' : '비공개'}`).join(' · ')})를 보고 동의한 뒤 들어와요.</p></div>`;
}
function joinView(){
  const s = st(), j = s.join;
  if(!ready()){ if(j?.code) rememberInvite(j.code); return `${head('초대받았어요')}<div class="mate-card"><b>${cloudState.user ? '계정 준비를 마치면 바로 들어갈 수 있어요' : '로그인하거나 가입하면 바로 들어갈 수 있어요'}</b><p class="hint">${cloudState.user ? '처음 동의 화면에서 동의하고, 이메일로 가입했다면 인증 메일의 링크를 눌러 주세요. 그다음 앱을 다시 열면 이 초대가 자동으로 열려요.' : '처음이면 아래에서 바로 가입돼요. 로그인하면 이 초대가 다시 열려요(3일 동안 기억).'}</p>${cloudState.user ? '' : authInlineHTML()}</div>`; }
  if(!j || j.loading) return `${head('초대받았어요')}<p class="hint">초대 정보를 불러오는 중…</p>`;
  if(j.err) return `${head('초대받았어요', '', {back: 'rooms'})}<div class="mate-card"><b>${esc(j.err)}</b></div>`;
  const inv = j.inv;
  return `${head('초대받았어요', '', {back: 'rooms'})}<div class="mate-card"><b class="mate-big">${esc(inv.inviterName)} 님이 '${esc(inv.roomName)}'에 초대했어요</b><p class="hint">메이트 ${inv.memberCount}명 · 사진으로 체중·식사·운동을 같이 남기는 방이에요.</p>
  <b>이 방에서는 메이트끼리 이 기록을 서로 볼 수 있어요</b><div class="mate-list">${MATE_KINDS.map(k => `<div class="mate-li"><b>${MATE_KIND_LABEL[k]}</b><span>${inv.scope[k] ? '서로 볼 수 있어요(보기만)' : '보지 않아요'}</span></div>`).join('')}</div>
  <p class="hint">나중에 바꾸려면 메이트 모두 동의해야 해요.</p>
  ${roomsFull() ? `<p class="hint">${FULL_WHY}</p>` : ''}<button type="button" class="button" data-mate-joinok ${s.busy || roomsFull() ? 'disabled' : ''}>${s.busy ? '들어가는 중…' : '동의하고 들어가기'}</button><button type="button" class="button secondary" data-mate-go="rooms">들어가지 않기</button></div>`;
}
function createView(){
  const c = st().create ||= {name: '', type: 'friends', scope: {body: false, meal: true, work: true}}; // 수치(체중)는 기본 꺼 둠
  return `${head('방 만들기', '', {back: 'rooms'})}
  <label class="field">방 이름<input id="mate-cname" maxlength="30" value="${esc(c.name)}" placeholder="예: 다이어트 메이트"></label>
  <div class="seg" role="group" aria-label="방 종류"><button type="button" data-mate-ctype="friends" class="${c.type === 'friends' ? 'active' : ''}" aria-pressed="${c.type === 'friends'}">친구 방</button><button type="button" data-mate-ctype="mine" class="${c.type === 'mine' ? 'active' : ''}" aria-pressed="${c.type === 'mine'}">내 방(나만 봐요)</button></div>
  ${c.type === 'friends' ? `<div class="mate-card"><b>메이트끼리 볼 수 있는 기록</b><p class="hint">지금 정해요. 나중에 바꾸려면 메이트 모두 동의가 필요해요.</p>${MATE_KINDS.map(k => `<button type="button" class="mate-sw ${c.scope[k] ? 'on' : ''}" data-mate-cscope="${k}" aria-pressed="${c.scope[k]}"><span>${MATE_KIND_LABEL[k]}<small class="hint">${c.scope[k] ? '공개' : '비공개'}</small></span><span class="tog"></span></button>`).join('')}</div>` : '<p class="hint">내 방은 나만 봐요. 사진을 모아 보는 앨범처럼 써요.</p>'}
  <button type="button" class="button" data-mate-createok ${st().busy ? 'disabled' : ''}>${c.type === 'friends' ? '만들고 초대하기' : '만들기'}</button>${c.type === 'friends' ? `<p class="hint">만든 사람이 방장이 돼요. 한 방은 최대 ${isPlus() ? MATE_MAX_PLUS : MATE_MAX}명이에요.</p>` : ''}`;
}
/* 5.18.21 대표님(목업 확정): 보내기 전에 앱이 묻는다(AI 호출 없음) — 같은 자리 사진 2장까지·몇 명이서·사진에 없는 것·내가 마신 술·음료·남긴 양. AI는 '한 번에 정리'에서 1번만 */
export const FOOD_DRINKS = ['안 마심', '소주', '맥주', '소맥', '음료'], FOOD_LEFT = ['거의 다 먹음', '조금 남김', '반쯤 남김'];
export function foodPrompt(f){
  const n = f.n || 1, at = f.at, k = (f.picks || []).length || 1;
  const parts = [`[메이트 가져오기] ${f.past ? pastLine(f.past) : `${ymd(at)} ${hmOf(at)}에 먹은 거예요(사진 찍은 시각).`}${k > 1 ? ` 사진 ${k}장은 같은 자리예요. 겹쳐 보이는 음식은 한 번만 적어 주세요.` : ''}`];
  parts.push(n > 1 ? `이 상을 ${n}명이서 나눠 먹었어요. 먼저 사진에 보이는 그릇·접시 수로 전체 양을 세어 주세요. 함께 나눈 음식은 전체의 ${n}분의 1로 내 몫만 적고 share:${n}을 붙여 주세요. 한 사람에 하나씩 받은 음식(공깃밥, 1인 그릇)은 나누지 말고 내 것 1개만 share 없이 적어 주세요.` : '혼자 다 먹었어요.');
  if(String(f.extra || '').trim()) parts.push(`사진에 없는 것: ${String(f.extra).trim().slice(0, 200)}.`);
  /* 5.18.22 대표님: '난 3조각 먹었다'처럼 내가 먹은 양을 알면 나누기보다 그 말을 따른다 */
  if(String(f.memo || '').trim()) parts.push(`참고(이 말이 사람 수 나누기보다 우선): ${String(f.memo).trim().slice(0, 300)}. 여기 적은 내 양은 이미 내 몫이니 다시 나누지 마세요.`);
  if(f.drink === '안 마심') parts.push('나는 술·음료를 안 마셨어요.');
  else if(f.drink) parts.push(`내가 마신 술·음료: ${f.drink} ${f.cups || 1}잔(나누지 않음).`);
  else parts.push('술·음료는 적지 말아 주세요.');
  if(f.left === '조금 남김') parts.push('나눈 음식은 조금(약 20%) 남겼어요.'); else if(f.left === '반쯤 남김') parts.push('나눈 음식은 절반쯤 남겼어요.');
  return parts.join(' ');
}
function foodSheet(){
  const f = st().food; if(!f) return '';
  const chip = (attr, v, on, label = v) => `<button type="button" class="button ${on ? '' : 'secondary'}" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  const cands = f.cands || [f.post], th = p => { const on = (f.picks || []).includes(p.id); return `<button type="button" class="mate-fth${on ? ' on' : ''}" data-mate-fpick="${esc(p.id)}" aria-pressed="${on}"><img alt="${esc(p.who)} ${esc(hmOf(p.takenAt || p.createdAt))} 사진" data-mate-key="${esc(p.photoKey)}"${photoBox(p.photoKey)}><span>${esc(p.who)}${pastOf(p) ? '' : ` ${esc(hmOf(p.takenAt || p.createdAt))}`}</span><i aria-hidden="true">${on ? '✓' : ''}</i></button>`; };
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet mate-food" role="dialog" aria-label="식단으로 가져오기"><div class="mate-sh"><b>식단으로 가져오기</b><button type="button" class="mate-ib" data-mate-foodclose aria-label="닫기">✕</button></div>
  <div class="mate-fq"><b>${cands.length > 1 ? '같이 보낼 사진' : '사진'} <button type="button" class="mate-i" data-mate-finfo="photo" aria-label="설명">ⓘ</button></b>${f.info === 'photo' ? `<p class="hint">이 방에서 앞뒤 30분 안에 올라온 사진이에요. 5장까지 골라요.${f.past ? '' : ' 먹은 시각은 첫 사진 시각이에요.'}</p>` : ''}<div class="mate-fths">${cands.map(th).join('')}</div>${f.past ? pastRowsHTML(f.past) : ''}</div>
  <div class="mate-fq"><b>몇 명이서 먹었나요?</b><div class="mate-row">${[1, 2, 3, 4].map(n => chip('data-mate-share-n', n, f.n === n, n === 1 ? '혼자' : `${n}명`)).join('')}<label class="mate-nin">직접<input id="mate-n" inputmode="numeric" maxlength="2" value="${f.n > 4 ? f.n : ''}" aria-label="함께 먹은 사람 수"></label></div></div>
  <div class="mate-fq"><b>사진에 없는 것 <small>선택</small></b><input id="mate-fextra" class="mate-fin" maxlength="200" value="${esc(f.extra || '')}" placeholder="예: 볶음밥 2인분 추가" autocomplete="off"></div>
  <div class="mate-fq"><b>참고 <small>선택</small></b><textarea id="mate-fmemo" class="mate-fin" rows="2" maxlength="300" placeholder="예: 나는 피자 3조각 먹음, 감자탕 국물은 안 먹음">${esc(f.memo || '')}</textarea></div>
  <div class="mate-fq"><b>내가 마신 술·음료 <button type="button" class="mate-i" data-mate-finfo="drink" aria-label="설명">ⓘ</button></b>${f.info === 'drink' ? '<p class="hint">사진에 보이는 술·음료는 AI가 적지 않아요. 여기서 고른 것만, 나누지 않고 내가 마신 만큼 들어가요.</p>' : ''}<div class="mate-row">${FOOD_DRINKS.map(d => chip('data-mate-fdrink', d, f.drink === d)).join('')}</div>${f.drink && f.drink !== '안 마심' ? `<div class="mate-fstep"><button type="button" data-mate-fcups="-1" aria-label="한 잔 빼기">−</button><span>${f.cups || 1}잔</span><button type="button" data-mate-fcups="1" aria-label="한 잔 더하기">+</button></div>` : ''}</div>
  <div class="mate-fq"><b>남긴 건요?</b><div class="mate-row">${FOOD_LEFT.map(l => chip('data-mate-fleft', l, (f.left || FOOD_LEFT[0]) === l)).join('')}</div></div>
  <button type="button" class="button" data-mate-foodgo ${f.busy || !(f.picks || []).length ? 'disabled' : ''}>${f.busy ? '사진 준비 중…' : 'AI로 한 번에 정리'}</button></div></div>`;
}
function pickerSheet(){
  const pk = st().picker; if(!pk) return '';
  const rows = (pk.items || []).map(x => `<button type="button" class="mate-pickph" data-mate-pickph="${esc(x.roomId)}|${esc(x.id)}"><img alt="${esc(x.when)} 사진" data-mate-key="${esc(x.photoKey)}"><span>${esc(x.when)}<small>${esc(x.room)}</small></span></button>`).join('');
  return `<div class="mate-ov" data-mate-ovclose><div class="mate-sheet" role="dialog" aria-label="메잇로그에서 가져오기"><div class="mate-sh"><b>메잇로그에서 가져오기</b><button type="button" class="mate-ib" data-mate-pickclose aria-label="닫기">✕</button></div>
  <p class="hint">내가 메이트 방에 올린 사진이에요. 고르면 '몇 명이서 먹었나요?'로 이어져요.</p>
  ${pk.loading ? '<p class="hint">불러오는 중…</p>' : rows ? `<div class="mate-pickgrid">${rows}</div>` : '<p class="hint">아직 올린 사진이 없어요. 메잇로그에서 먹은 것을 찍어 올려 보세요.</p>'}</div></div>`;
}

/* 5.13.38 대표님(출시 검토 G): 둘러보기에서 '쓸 수 없어요' 대신 예시 방 — 사진(예시 그림)·반응이 어떻게 보이는지. 눌러도 아무에게도 가지 않음 */
function demoRoomHTML(){
  const pic = (t, c) => `<div class="mate-bub mate-pic demo-pic" style="--g:${c}"><div class="mate-photo"><span>${t}</span></div></div>`;
  const msg = (time, name, body, rx, mine, c) => `<div class="mate-msg ${mine ? 'me' : ''} has-rx">${mine ? '' : `<span class="mate-av" style="--c:${c}">${name[0]}</span>`}<div class="mate-col">${mine ? '' : `<div class="mate-who"><span class="mate-name">${name}</span></div>`}<div class="mate-line"><div class="rx-host">${body}<div class="rx-bar">${rx}</div></div><time>${time}</time></div></div></div>`;
  return `<section class="mate-page"><div class="md-bar2"><span class="mate-ib" aria-hidden="true">${IB.back}</span><h2>헬스 메이트 <small class="demo-tag">예시</small></h2><span class="mate-ib" aria-hidden="true">${IB.more}</span></div>
  <p class="hint demo-room-note">예시 방이에요. 눌러 봐도 아무에게도 가지 않아요. 로그인하면 친구·가족과 방을 만들 수 있어요.</p>
  ${msg('08:12', '지훈', pic('🥣 오트밀 · 우유', 'linear-gradient(135deg,#c9a77a,#8a6a4a)'), '<span class="rx-p">👍 1</span>', false, '#f2a98a')}
  ${msg('12:40', '', pic('🥗 닭가슴살 샐러드', 'linear-gradient(135deg,#7bbf8a,#3f7a55)'), '<span class="rx-p">👏 1</span>', true)}
  ${msg('19:05', '서연', '<div class="mate-bub mate-txt">오늘 하체 했어요 🦵</div>', '<span class="rx-p">🔥 2</span>', false, '#b8aaf2')}
  </section>`;
}
// 6.2.0 메이트 첫 화면도 다른 로그와 같은 탭 줄(로그인 전이면 방 추가 없이)
export function mateHomeTabs(){
  const s = st(); if($s.DEMO || s.view === 'join') return '';
  if(!ready()) return 'guest';
  return s.view === 'rooms' || (['room', 'cam', 'settings'].includes(s.view) && !roomById(s.roomId)) ? 'rooms' : '';
}
export function matePageHTML(){
  const s = st();
  if(s.view === 'join') return `<section class="mate-page">${joinView()}</section>`;
  if($s.DEMO) return demoRoomHTML();
  if(!ready()) return `<section class="mate-page"><div class="mate-card"><b>${cloudState.user ? '계정에 기록 저장을 켜면 쓸 수 있어요' : '로그인하면 쓸 수 있어요'}</b><p class="hint">메이트는 사진과 기록 요약을 서버에 올려 메이트와 나누는 기능이라 로그인과 '계정에 기록 저장' 동의가 필요해요.</p>${cloudState.user ? '' : '<button type="button" class="button" data-mate-login>로그인</button>'}</div></section>`;
  if(s.tagState === undefined){ s.tagState = 'loading'; loadMyTag().then(t => { s.tagState = t ? 'set' : 'none'; $f.render(); }).catch(() => { s.tagState = 'set'; $f.render(); }); listDirectInvites().then(x => { s.direct = x; $f.render(); }).catch(() => {}); }
  if(s.rooms === null && s.loading !== 'rooms') queueMicrotask(() => loadRooms());
  const v = s.view;
  const main = v === 'room' || v === 'cam' ? roomView() : v === 'detail' ? detailView() : v === 'settings' ? settingsView() : v === 'invite' ? inviteView() : v === 'create' ? createView() : roomsView();
  return `<section class="mate-page">${s.err ? `<p class="hint warn" role="alert">${esc(s.err)}</p>` : ''}${main}${v === 'cam' ? camView() : ''}${s.cap ? postSheet() : ''}${s.mate && s.view === 'room' ? mateSheet() : ''}${s.album && s.view === 'room' ? albumHTML() : ''}${s.mfSheet && s.view === 'room' ? mfSheetHTML() : ''}${s.food ? foodSheet() : ''}${s.report ? reportSheet() : ''}${s.picker ? pickerSheet() : ''}</section>`;
}
// 다른 화면(식사 기록 등)에서도 '메잇로그에서 가져오기' 창을 띄울 수 있게
export function mateOverlayHTML(){ const s = st(); return $s.page === 'mate' ? '' : `${s.food ? foodSheet() : ''}${s.picker ? pickerSheet() : ''}`; }

// ---------- 동작 ----------
let stampTimer = 0;
async function startCam(){
  const s = st(); s.camErr = '';
  await new Promise(r => globalThis.requestAnimationFrame ? requestAnimationFrame(r) : setTimeout(r, 0));
  const v = document.getElementById('mate-video'); if(!v) return;
  try{ await openCamera(v); }catch(e){ s.camErr = e.message; try{ logError(e, {where: 'mate-camera', version: APP_VERSION, page: 'mate'}); }catch{} $f.render(); }
  clearInterval(stampTimer); stampTimer = setInterval(() => { const el = document.getElementById('mate-stamp'); if(!el){ clearInterval(stampTimer); return; } const t = stampParts(); el.querySelector('b').textContent = t.time; el.querySelector('span').firstChild.textContent = `${t.date} · `; }, 15000);
}
function stopCam(){ closeCamera(); clearInterval(stampTimer); }
function go(view){
  const s = st(); s.err = '';
  if(view === 'room-mate'){ s.view = 'room'; $f.render(); fillPhotos(); return; }
  if(view === 'cam'){
    if(!cameraSupported()){ $f.toast('이 기기·브라우저에서는 카메라를 열 수 없어요.'); return; }
    s.view = 'cam'; $f.render(); startCam(); return;
  }
  if(view === 'invite'){ s.view = 'invite'; s.invite = null; $f.render(); const r = roomById(s.roomId); createMateInvite(r).then(code => { s.invite = {code}; $f.render(); }).catch(e => { s.err = e.message || '초대 링크를 만들지 못했어요.'; s.view = 'settings'; $f.render(); }); return; }
  if(view === 'rooms'){ try{ sessionStorage.removeItem('mylogue.mateRoom'); }catch{} if(s.view === 'join') clearPendingInvite(); s.view = 'rooms'; s.join = null; s.confirmLeave = false; stickTill = 0; $f.render(); globalThis.scrollTo?.(0, 0); loadRooms(true); return; }
  if(view === 'room'){ s.view = 'room'; s.confirmLeave = false; $f.render(); fillPhotos(); scrollFeedEnd(); return; }
  s.view = view; s.album = false; s.mfSheet = null; $f.render();
}
/* 5.18.22 대표님: 사진 5장까지 — 긴 변 1600px로 줄여 보낸다(AI도 그 이상은 줄여서 봄, 보내는 크기·시간·원가 줄임) */
async function jpegData(blob){
  const url = URL.createObjectURL(blob);
  try{
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('사진을 읽지 못했어요.')); i.src = url; });
    const c = document.createElement('canvas'), z = Math.min(1, 1600 / Math.max(img.width, img.height)); c.width = Math.round(img.width * z); c.height = Math.round(img.height * z); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const t = document.createElement('canvas'), k = Math.min(1, 320 / Math.max(img.width, img.height)); t.width = Math.round(img.width * k); t.height = Math.round(img.height * k); t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
    return {data: c.toDataURL('image/jpeg', 0.85).split(',')[1], thumb: t.toDataURL('image/jpeg', 0.7)};
  } finally { URL.revokeObjectURL(url); }
}
function openFood(post, roomName = '', roomId = ''){
  const s = st(), past = pastOf(post), at = post.takenAt || post.createdAt, when = `${dayOf(at)} ${hmOf(at)}`, r = roomById(roomId);
  const who = p => p.uid === me() ? '나' : (r?.memberNames?.[p.uid] || '메이트');
  /* 같은 방에서 앞뒤 30분 안의 음식 사진(친구 사진 포함, 이미 방에서 보이는 사진) */
  const near = (s.posts[roomId] || []).filter(p => p.id !== post.id && !pastOf(p) === !past/* 앨범 사진의 시각은 올린 때라 찍은 사진과 같은 자리로 묶지 않음 */ && p.kind === 'photo' && !['scale', 'work'].includes(p.photoKind) && p.photoKey && Math.abs((p.takenAt || p.createdAt) - at) <= 30 * 60000).sort((a, b) => (a.takenAt || a.createdAt) - (b.takenAt || b.createdAt)).slice(0, 8);
  keepY = feedScroller()?.scrollTop ?? null;
  s.food = {post, roomId, past, n: 1, when, at, room: roomName, cands: [post, ...near].map(p => ({...p, who: who(p)})), picks: [post.id], extra: '', memo: '', drink: '', cups: 1, left: ''}; $f.render(); fillPhotos();
}
// 식사 기록 쪽에서 부르는 '메잇로그에서 가져오기'
export async function openMatePicker(){
  const s = st();
  if(!ready()){ $f.toast('메잇로그는 로그인하고 계정에 기록 저장을 켜면 쓸 수 있어요.'); return; }
  s.picker = {loading: true, items: []}; $f.render();
  try{
    if(!s.rooms) s.rooms = await listRooms();
    const items = [];
    for(const r of s.rooms){ const ps = s.posts[r.id] || await listPosts(r.id, 40); s.posts[r.id] = ps; for(const p of ps) if(p.uid === me() && p.kind === 'photo' && !['scale', 'work'].includes(p.photoKind)) items.push({...p, roomId: r.id, room: r.name, when: pastOf(p) ? pastLabel(pastOf(p)) : `${dayOf(p.takenAt)} ${hmOf(p.takenAt)}`}); }
    const seen = new Set(); s.picker = {loading: false, items: items.sort((a, b) => b.takenAt - a.takenAt).filter(x => { const k = pastOf(x) ? x.takenAt : Math.round(x.takenAt / 60000); if(seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30)};
  }catch(e){ s.picker = {loading: false, items: [], err: e.message}; $f.toast(e.message || '불러오지 못했어요.'); }
  $f.render(); fillPhotos();
}
export function openMateJoin(code){ const s = st(); $s.page = 'mate'; s.view = 'join'; s.join = {loading: true, code}; $f.render(); if(!ready()) return; readMateInvite(code).then(inv => { s.join = {inv}; $f.render(); }).catch(e => { s.join = {err: e.message}; $f.render(); }); }

/* 한 사진에 한 번만 읽는다(체중계로 다시 바꿔도 다시 쓰지 않음). 못 쓰면 직접 적는 칸 */
async function readScale(c){
  if(c.read) return;
  if(!aiUsable()){ c.read = {err: ''}; return; }
  if(scaleQuota(isPlus()).left <= 0){ c.read = {err: '오늘 체중계 읽기를 다 썼어요. 직접 적어 주세요.'}; $f.render(); return; }
  c.read = {loading: true}; $f.render();
  try{
    const {data} = await jpegData(c.file || c.blob), r = await aiRequest('scale', {images: [{media_type: 'image/jpeg', data}]});
    if(!r?.refunded) useScale(r?.left ?? null);
    const kg = Number(r?.scale?.kg);
    c.read = kg > 20 && kg < 400 ? {kg: Math.round(kg * 10) / 10} : {err: '숫자가 잘 안 보여요. 직접 적어 주세요.'};
  }catch(e){ c.read = {err: e.message || '체중계 숫자를 읽지 못했어요. 직접 적어 주세요.'}; }
  if(st().cap === c) $f.render();
}
/* 6.12.0 여러 장: 지금 크게 보는 사진의 값이 c에, 전체는 c.list에. 먹은 때는 아직 정하지 않은 다른 사진에도 함께 채운다 */
const dropCap = c => { for(const x of c?.list || (c ? [c] : [])) URL.revokeObjectURL(x.url); };
const showCap = (c, i) => { const x = c.list[i]; Object.assign(c, {blob: x.blob, file: x.file, url: x.url, past: x.past}); };
function setPast(x, patch){
  x.past = {...x.past, ...patch}; if(!x.list) return;
  for(const p of x.list) if(p.url === x.url){ p.past = x.past; p.own = true; } else if(!p.own) p.past = {...x.past};
}
async function uploadCap(){
  const s = st(), c = s.cap; if(!c || s.busy || !(c.to.length || c.use.length)) return;
  const body = c.use.includes('body'), kg = !body ? 0 : c.read?.kg != null && !c.kgEdit ? Number(c.read.kg) : Number(String(document.getElementById('mate-kg')?.value || '').replace(',', '.'));
  let rec = c.rec || '';
  if(body && !c.bodyId){
    if(!(kg > 20 && kg < 400)){ $f.toast('체중을 적거나 체중 기록을 꺼 주세요.'); document.getElementById('mate-kg')?.focus(); return; }
    try{ const b = cleanBody({date: c.past?.date || ymd(c.at), weight: Math.round(kg * 10) / 10, source: 'mate', measure: 'scale'}); $s.db = $f.save({...$s.db, body: [...($s.db.body || []), b]}); rec = `체중 ${kg1(b.weight)}kg 기록`; c.bodyId = b.id; c.rec = rec; /* 5.20.0 덱스 검사: 올리기 실패 뒤 다시 눌러도 체중은 한 번만 */ }catch(e){ $f.toast(e.message); return; }
  }
  s.busy = true; $f.render();
  const done = [], fail = [], photoKind = capKind(c), list = c.list || [c], left = [], caption = document.getElementById('mate-capin')?.value ?? c.caption ?? '', said = c.said ||= new Set();
  /* 다시 올려도 겹치지 않게: 사진마다 올린 방(ok)·저장한 파일(keys)·시각(at)을 기억해 못 올린 방만 다시 */
  for(const [i, x] of list.entries()){
    x.at0 ??= c.at + i; x.ok ||= new Set(); x.keys ||= {};
    for(const id of c.to){ if(x.ok.has(id)) continue; try{ if(!x.blob) throw Error('사진을 만들지 못했어요. 다시 찍어 주세요.'); if(!x.keys[id]){ const first = !Object.keys(x.keys).length; x.keys[id] = await uploadPhoto(id, x.blob, !!x.past && first); if(x.past && first) usePast(); } const key = x.keys[id], cap = said.has(id) ? '' : caption; await addPost(id, {kind: 'photo', photoKey: key, photoKind, takenAt: x.at0, rec, text: x.past ? pastText(pinPast(x.past, c.at), cap) : shotText(cap)}); x.ok.add(id); said.add(id); if(!done.includes(id)){ done.push(id); mfOff(id); import('./push.js').then(m => m.pushMate(id, 'photo')).catch(() => {}); /* 5.13.34 방 사람들에게 알림(여러 장이어도 한 번) */ } }catch(e){ fail.push(e.message); /* 5.13.11 아이폰에서 안 올라간다는 제보: 원인을 남겨 '오류 보내기'로 받을 수 있게 */ try{ logError(e, {where: `mate-upload ${c.blob?.type || 'no-blob'} ${c.blob?.size || 0}B`, version: APP_VERSION, page: 'mate'}); }catch{} } }
    if(c.to.some(id => !x.ok.has(id))) left.push(x);
  }
  s.busy = false; if(fail.some(m => m?.startsWith('앨범 사진은 하루'))) usePast(true);
  c.caption = c.to.every(id => said.has(id)) ? '' : caption;
  if(left.length && !done.length){ $f.toast(fail[0] || '올리지 못했어요.'); $f.render(); return; }
  if(done.length && !c.quick) saveLast([...c.to]);
  /* 못 올린 사진·방이 있으면 창에 남겨 그것만 다시 올릴 수 있게 */
  if(left.length){
    if(c.list){ for(const x of list) if(!left.includes(x)) URL.revokeObjectURL(x.url); c.list = left; showCap(c, 0); }
    const miss = [...new Set(left.flatMap(x => c.to.filter(id => !x.ok.has(id))))].map(id => roomById(id)?.name).filter(Boolean).join(' · ');
    $f.toast(`${miss}에 ${left.length > 1 ? `${left.length}장을 ` : ''}못 올렸어요. ${fail[0] || ''}`.trim()); $f.render(); if(done.includes(s.roomId)) loadRoom(s.roomId); return;
  }
  dropCap(c); s.cap = null;
  const names = done.map(id => roomById(id)?.name).filter(Boolean).join(' · ');
  if(names || rec) $f.toast([names && `${names}에 올렸어요`, rec].filter(Boolean).join(' · '));
  /* 식단·마일로는 올린 뒤 photo-use.js의 photoNext가 이어서 연다 */
  const next = ['meal', 'dial'].filter(k => c.use.includes(k) && !(k === 'dial' && c.use.includes('meal')));
  if(next.length){ const blob = c.file || c.blob; $s.photoQ = {file: c.file || new File([blob], `mylogue-${c.at}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, {type: blob.type}), at: c.at, item: {id: `p${c.at.toString(36)}`, at: c.at, cam: !c.past, blob}, uses: next, line: c.past ? pastLine(c.past) : ''}; }
  if(done.length){ if(!done.includes(s.roomId)) s.roomId = done[0]; loadRoom(s.roomId); } else if(c.quick) $s.page = 'home';
  $f.render();
}
/* 5.13.22 대표님: 메이트에 올린 내 사진 저장 — 기기에 이미 받아 둔 사진을 씀(서버 요청 없음). 아이폰은 공유 창(사진에 저장), 안 되면 파일로 받기 */
async function savePhoto(p){
  try{
    const b = await photoBlob(p.photoKey), d = new Date(p.takenAt || p.createdAt || Date.now()), pad = n => String(n).padStart(2, '0');
    const ext = /webp/.test(b.type) ? 'webp' : 'jpg', name = `mylogue-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`;
    const file = new File([b], name, {type: b.type || 'image/jpeg'});
    if(navigator.canShare?.({files: [file]})){ try{ await navigator.share({files: [file]}); return; }catch(e){ if(e?.name === 'AbortError') return; } }
    const u = URL.createObjectURL(file), a = Object.assign(document.createElement('a'), {href: u, download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    $f.toast('사진을 저장했어요.');
  }catch(e){ $f.toast(e.message || '사진을 저장하지 못했어요.'); }
}
// 5.22.3 하단 가운데 카메라로 찍은 사진을 메잇로그에 — 맨 위 방을 골라 둔 채 '찍은 사진 확인'부터
/* 카메라의 '메이트'를 미리 켜 둘지: 들어가 있는 방이 있을 때만 */
export async function hasRooms(){ const s = st(); return !!(s.rooms || s.peek || (s.peek = (await listRooms()).filter(coachRoomOn).map(withCoachScope))).length; }
export async function postFile(file, at, use = [], cam = true){
  const s = st();
  if(!s.rooms) s.rooms = (await listRooms()).filter(coachRoomOn).map(withCoachScope);
  const top = orderRooms(s.rooms)[0];
  $s.page = 'mate'; s.mate = null; s.err = '';
  if(!top){ s.view = 'rooms'; $f.render(); return false; }
  const shot = await stampFile(file, at, cam), past = cam ? null : await takenOf(file) || {};
  s.roomId = top.id; s.cap = {...shot, ...(past ? {past} : {}), file, use, url: URL.createObjectURL(shot.blob), to: [top.id], quick: true}; s.view = 'room'; $f.render(); if(use.includes('body')) readScale(s.cap);
}
/* 5.16.4 대표님: 사진을 누르면 화면 가득 크게(저장한 사진 그대로 — 긴 변 720px). 한 번 더 누르거나 뒤로 가기·Esc로 닫는다 */
function viewPhoto(img){
  if(!img?.src || document.querySelector('.mate-view')) return;
  const v = document.createElement('div'); v.className = 'mate-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', '사진 크게 보기'); v.tabIndex = -1;
  const big = document.createElement('img'); big.src = img.src; big.alt = img.alt; v.append(big);
  const close = fromPop => { if(!v.isConnected) return; v.remove(); removeEventListener('popstate', onPop); removeEventListener('keydown', onKey); if(!fromPop) history.back(); };
  const onPop = () => close(true), onKey = e => { if(e.key === 'Escape') close(false); };
  /* 뒤로 가기는 방을 나가지 않고 사진만 닫는다: 앱의 뒤로 가기 처리는 한 번 건너뛴다 */
  $s.ignorePop = true; history.pushState({...(history.state || {}), mateView: 1}, '');
  addEventListener('popstate', onPop); addEventListener('keydown', onKey); v.addEventListener('click', () => close(false));
  document.body.append(v); v.focus();
}
/* 6.12.0 앨범 사진 고르기 · 먹은 날 고르기 */
export function mateChange(t){
  const s = st();
  if(t.id === 'mate-atein'){ const x = s.food || s.cap; if(x?.past){ const e = document.getElementById('mate-fextra'), m = document.getElementById('mate-fmemo'); if(e && s.food) s.food.extra = e.value; if(m && s.food) s.food.memo = m.value; setPast(x, {date: t.value && t.value <= t.max ? t.value : ''}); $f.render(); fillPhotos(); } return true; }
  if(t.id !== 'mate-pastin') return false;
  const files = [...(t.files || [])]; if(files.length) pastCap(files).catch(e => $f.toast(e.message || '사진을 읽지 못했어요.'));
  return true;
}
async function pastCap(files){
  const s = st(), max = Math.min(PAST_AT_ONCE, pastLeft()), at = Date.now(), list = []; let bad = 0;
  if(files.length > max) $f.toast(max < PAST_AT_ONCE ? `오늘은 ${max}장만 더 올릴 수 있어요. 앞의 ${max}장을 골랐어요.` : `한 번에 ${max}장까지예요. 앞의 ${max}장을 골랐어요.`);
  for(const file of files.slice(0, max)){ try{ const {blob} = await stampFile(file, at, false), past = await takenOf(file); list.push({blob, file, url: URL.createObjectURL(blob), past: past || {}, own: !!past}); }catch(e){ if(files.length === 1) throw e; bad++; } }
  if(!list.length) throw Error('사진을 읽지 못했어요.');
  if(bad) $f.toast(`${bad}장은 읽지 못해서 뺐어요.`);
  if(s.view !== 'cam'){ dropCap({list}); return; } // 읽는 사이 카메라를 닫음
  stopCam();
  const valid = new Set((s.rooms || []).map(r => r.id)), quick = s.quick, use = list.length > 1 ? [] : s.capUse || []; s.quick = false; s.capUse = null;
  let to = quick ? [] : lastRooms().filter(id => valid.has(id)); if(!to.length && s.roomId) to = [s.roomId];
  const {own, ...first} = list[0]; s.cap = {...first, at, use, to, quick, ...(list.length > 1 ? {list} : {})}; s.view = 'room'; $f.render(); if(use.includes('body')) readScale(s.cap);
}
export async function mateClick(t){
  { const ki = document.getElementById('mate-kg'), c0 = st().cap; if(c0 && ki) c0.kgTyped = ki.value; } /* 5.20.0 덱스 검사: 방을 바꿔 다시 그려도 고친 체중 유지 */
  if(t.dataset?.mateView !== undefined){ viewPhoto(t.querySelector('img.on')); return true; }
  if(t.dataset?.mateEnd !== undefined){ scrollFeedEnd(); t.hidden = true; return true; }
  if(t.dataset?.mateMore !== undefined){ t.closest('.mate-msg')?.classList.toggle('acts-on'); return true; }
  if(!t?.closest) return false;
  const d = t.dataset || {}, s = st();
  if(d.matePlus !== undefined){ s.plus = s.plus ? null : 'menu'; $f.render(); return true; }
  if(d.mateCodeopen !== undefined){ if(roomsFull()){ $f.toast(FULL_WHY); return true; } s.plus = 'code'; $f.render(); globalThis.requestAnimationFrame?.(() => document.getElementById('mate-code')?.focus()); return true; }
  if(s.plus && !t.closest('.mate-plus-pop')){ s.plus = null; if(!d.mateGo){ $f.render(); } }
  if(d.mateTagedit !== undefined){ $s.pfEdit = newProfileEdit($s.db, cloudState.user, myTagCached()); $s.modal = 'profile-edit'; $f.render(); return true; }
  if(d.mateTagcheck !== undefined){ const v = document.getElementById('mate-tag')?.value || ''; s.tag = {value: v, msg: '확인하는 중…', ok: false}; $f.render(); tagAvailable(v).then(r => { s.tag = {value: v, msg: r.msg, ok: r.ok}; $f.render(); }).catch(e => { s.tag = {value: v, msg: e.message, ok: false}; $f.render(); }); return true; }
  if(d.mateTagsave !== undefined){ const v = document.getElementById('mate-tag')?.value || ''; const p = tagProblem(v); if(p){ s.tag = {value: v, msg: p, ok: false}; $f.render(); return true; } s.busy = true; $f.render(); try{ const t = await setMyTag(v, {rooms: s.rooms || []}); s.busy = false; s.tagState = 'set'; s.view = 'rooms'; s.tag = null; $f.toast(`마이태그를 @${t}(으)로 정했어요.`); $f.render(); }catch(e){ s.busy = false; s.tag = {value: v, msg: e.message, ok: false}; $f.render(); } return true; }
  if(d.mateDirok){ const x = (s.direct || []).find(i => i.id === d.mateDirok); if(x){ s.direct = s.direct.filter(i => i.id !== x.id); dropDirectInvite(x.id); openMateJoin(x.code); } return true; }
  if(d.mateDirno){ s.direct = (s.direct || []).filter(i => i.id !== d.mateDirno); dropDirectInvite(d.mateDirno); $f.toast('초대를 거절했어요.'); $f.render(); return true; }
  if(d.mateReorder !== undefined){ s.reorder = !s.reorder; $f.render(); return true; }
  if(d.mateUp || d.mateDown){ const ids = orderRooms(s.rooms || []).map(r => r.id), id = d.mateUp || d.mateDown, i = ids.indexOf(id), k = d.mateUp ? i - 1 : i + 1; if(i < 0 || k < 0 || k >= ids.length) return true; [ids[i], ids[k]] = [ids[k], ids[i]]; saveOrder(ids); $f.render(); return true; }
  if(d.mateCover && s.roomId){ $s.db = $f.save({...$s.db, settings: {...$s.db.settings, mateCovers: {...($s.db.settings?.mateCovers || {}), [s.roomId]: d.mateCover}}}); $f.render(); return true; }
  if(d.matePicker !== undefined){ openMatePicker(); return true; }
  if(d.mateLogin !== undefined){ openAuth('pick', {reason: '메잇로그는 로그인하면 쓸 수 있어요.'}); return true; }
  if(d.mateGo){ if(d.mateGo === 'create' && roomsFull()){ $f.toast(FULL_WHY); return true; } if(s.view === 'cam') stopCam(); go(d.mateGo); return true; }
  if(d.mateSeenjump !== undefined){ s.seenJumped = {...(s.seenJumped || {}), [s.roomId]: true}; t.remove(); jumpSel('.mate-seen'); return true; }
  if(d.mateDayjump !== undefined){ const i = document.getElementById('mate-dayin'); if(!i) return true; i.value = t.closest('.mate-day')?.dataset.ymd || ''; i.onchange = async () => { const v = i.value, id = s.roomId, days = () => [...document.querySelectorAll('.mate-day[data-ymd]')]; if(!v || !days().length) return;
      if(v < days()[0].dataset.ymd && canOlder(id)){ stickTill = 0; $f.toast('이전 대화를 불러오는 중…'); try{ for(let n = 0; n < 10 && canOlder(id); n++){ const first = ymd(Math.min(...(s.posts[id] || []).map(p => p.createdAt || p.takenAt)))/* 덱스 5차 15: 서버는 올린 시각 순 — 찍은 날이 옛날인 사진 한 장에 속지 않게 */; if(first <= v || !(await loadOlder(id))) break; } }catch(e){ $f.toast(e.message || '불러오지 못했어요.'); } $f.render(); fillPhotos(); }
      const ds = days(), hit = ds.find(x => x.dataset.ymd >= v) || ds[ds.length - 1]; if(!hit) return; if(v < ds[0].dataset.ymd) $f.toast(canOlder(id) ? '더 이전 대화는 맨 위에서 더 불러와 주세요.' : '그보다 이전 대화는 없어요.'); jumpSel(`.mate-day[data-ymd="${hit.dataset.ymd}"]`); }; try{ i.showPicker(); }catch{ i.click(); } return true; }
  if(d.mateAlbum !== undefined){ s.album = true; $f.render(); fillPhotos(); return true; }
  if(d.mateAlbumclose !== undefined){ s.album = false; $f.render(); fillPhotos(); return true; }
  if(d.mateMfOpen){ s.mfSheet = d.mateMfOpen === 'kind' ? 'kind' : 'who'; $f.render(); return true; }
  if(d.mateMfClose !== undefined){ s.mfSheet = null; $f.render(); fillPhotos(); return true; }
  if(d.mateMfReset !== undefined){ s.mf = {...(s.mf || {}), [s.roomId]: null}; $f.render(); fillPhotos(); return true; }
  if(d.mateMfPick && s.mfSheet){ const r = roomById(s.roomId); if(r){ const f = (s.mf || {})[r.id] || {}, all = s.mfSheet === 'who' ? mfWho(r) : mfKinds().map(x => x[0]), next = {...f, [s.mfSheet]: toggleSel(f[s.mfSheet] || null, d.mateMfPick, all)}; s.mf = {...(s.mf || {}), [r.id]: next.who || next.kind ? next : null}; $f.render(); fillPhotos(); } return true; }
  if(d.mateTab){ const r = roomById(s.roomId), ds = dashPrefs();
    /* 대표님: 보고 있는 탭을 다시 누르면 맨 위로(맨 아래에 붙잡아 두던 것도 푼다) */
    if(r && t.getAttribute?.('aria-selected') === 'true'){ stickTill = 0; const e = feedScroller(); if(e) e.scrollTop = 0; globalThis.scrollTo?.(0, 0); return true; }
    if(r){ ds.tab[r.id] = d.mateTab === 'dash' ? 'dash' : 'chat'; saveDash(); if(d.mateTab !== 'dash') s.chatSeen = {...(s.chatSeen || {}), [r.id]: Date.now()}; $f.render(); if(d.mateTab === 'dash') loadDash(r); else { fillPhotos(); scrollFeedEnd(); } } return true; }
  if(d.mateDopen){ const r = roomById(s.roomId), ds = dashPrefs(); if(r){ ds.open[r.id] = ds.open[r.id] === d.mateDopen ? '' : d.mateDopen; saveDash(); $f.render(); } return true; }
  if(d.mateDn){ dashPrefs().n = d.mateDn === '30' ? 30 : 7; saveDash(); $f.render(); return true; }
  if(d.mateWmode){ dashPrefs().wmode = d.mateWmode === 'abs' ? 'abs' : 'change'; saveDash(); $f.render(); return true; }
  if(d.mateDtab){ dashPrefs().cmp = d.mateDtab; saveDash(); $f.render(); return true; }
  if(d.mateAck){ markSeen(d.mateAck); s.ackAt = Date.now(); $f.render(); return true; }
  if(d.mateJump){ const id = d.mateJump; if($s.adminState) $s.adminState.open = false; if(!s.rooms && s.peek){ s.rooms = s.peek; loadRooms(true); } try{ sessionStorage.setItem('mylogue.mateRoom', id); }catch{} $s.page = 'mate'; $s.modal = null; s.view = 'room'; s.roomId = id; s.mate = null; $f.render(); globalThis.scrollTo?.({top: 0}); loadRoom(id); return true; }
  if(d.mateOpen){ try{ sessionStorage.setItem('mylogue.mateRoom', d.mateOpen); }catch{} s.roomId = d.mateOpen; s.view = 'room'; s.mate = null; $f.render(); loadRoom(d.mateOpen); return true; }
  if(d.mateCamclose !== undefined) s.capUse = null;
  if(d.mateCamclose !== undefined && s.quick){ stopCam(); s.quick = false; s.camErr = ''; s.view = 'room'; $s.page = 'home'; $f.render(); return true; }
  if(d.mateCamclose !== undefined){ stopCam(); s.view = 'room'; s.camErr = ''; $f.render(); fillPhotos(); return true; }
  if(d.mateCapkind && st().cap){ st().cap.kind = d.mateCapkind; $f.render(); return true; }
  if(d.mateCapi && s.cap?.list){ showCap(s.cap, +d.mateCapi); $f.render(); return true; }
  if(d.mateUse && s.cap){ const c = s.cap, k = d.mateUse; if(c.list?.length > 1){ $f.toast('한 장일 때만 쓸 수 있어요.'); return true; } if(k === 'meal' && !aiUsable()){ $f.toast('지금은 AI를 쓸 수 없어요.'); return true; } c.use = c.use.includes(k) ? c.use.filter(x => x !== k) : [...c.use, k]; $f.render(); if(k === 'body' && c.use.includes(k)) readScale(c); return true; }
  if(d.mateKgedit !== undefined && s.cap){ s.cap.kgEdit = true; $f.render(); document.getElementById('mate-kg')?.focus(); return true; }
  if(d.mateSnap !== undefined){
    const v = document.getElementById('mate-video');
    try{
      const shot = await capture(v);
      stopCam();
      const valid = new Set((s.rooms || []).map(r => r.id));
      let to = lastRooms().filter(id => valid.has(id)); if(!to.length && s.roomId) to = [s.roomId];
      const quick = s.quick; s.quick = false; if(quick) to = [s.roomId];
      const use = s.capUse || []; s.capUse = null;
      s.cap = {...shot, use, url: URL.createObjectURL(shot.blob), to, quick}; s.view = 'room';
      $f.render(); if(use.includes('body')) readScale(s.cap);
    }catch(e){ $f.toast(e.message); }
    return true;
  }
  const fkeep = () => { const e = document.getElementById('mate-fextra'), m = document.getElementById('mate-fmemo'); if(e && s.food) s.food.extra = e.value; if(m && s.food) s.food.memo = m.value; };
  if(d.mateAteday || d.mateAteslot){ const x = s.food || s.cap; if(!x?.past) return true; fkeep(); const k = d.mateAteday ? 'date' : 'slot', v = d.mateAteday || d.mateAteslot; setPast(x, {[k]: x.past[k] === v ? '' : v}); $f.render(); fillPhotos(); return true; }
  if(d.mateTo){ const c = s.cap, i = c.to.indexOf(d.mateTo); i < 0 ? c.to.push(d.mateTo) : c.to.splice(i, 1); $f.render(); return true; }
  if(d.mateRetake !== undefined){ const c = s.cap; if(!c || s.busy) return true; dropCap(c); s.cap = null; s.capUse = c.use; s.quick = !!c.quick; if(c.quick && c.to[0]) s.roomId = c.to[0]; s.view = 'cam'; $f.render(); startCam(); return true; }
  if(d.mateCapcancel !== undefined && s.cap?.quick){ dropCap(s.cap); s.cap = null; s.view = 'room'; $s.page = 'home'; $f.render(); return true; }
  if(d.mateCapcancel !== undefined){ dropCap(s.cap); s.cap = null; $f.render(); fillPhotos(); return true; }
  if(d.mateUpload !== undefined){ await uploadCap(); return true; }
  if(d.mateWho){ s.mate = d.mateWho; s.shares = null; $f.render(); const r = roomById(s.roomId); readShares(r, d.mateWho).then(x => { s.shares = x; $f.render(); }).catch(e => { s.shares = {body: {locked: true}, meal: {locked: true}, work: {locked: true}}; $f.toast(e.message); $f.render(); }); return true; }
  if(d.mateClose !== undefined){ s.mate = null; $f.render(); fillPhotos(); return true; }
  if(d.mateOvclose !== undefined && t.matches?.('[data-mate-ovclose]')){ return true; }
  if(d.mateDetail){ s.detail = d.mateDetail; s.view = 'detail'; $f.render(); globalThis.scrollTo?.(0, 0); return true; }
  if(d.mateReport){ const r = roomById(s.roomId), p = (s.posts[r?.id] || []).find(x => x.id === d.mateReport); if(p) { s.report = {post: p, roomId: r.id, name: r.memberNames?.[p.uid] || '메이트', hide: true}; $f.render(); } return true; }
  if(d.mateRepclose !== undefined){ s.report = null; $f.render(); return true; }
  if(d.mateRephide !== undefined){ if(s.report) s.report.hide = !s.report.hide; $f.render(); return true; }
  if(d.mateRep){ const x = s.report; if(!x || x.busy) return true; x.busy = true; $f.render();
    sendReport({kind: 'post', reason: d.mateRep, roomId: x.roomId, postId: x.post.id, targetUid: x.post.uid, text: x.post.text || '', photoKey: x.post.photoKey || ''})
      .then(() => { if(x.hide) hideUid(x.post.uid); s.report = null; $f.toast(x.hide ? '신고했어요. 이 사람 글은 이제 안 보여요.' : '신고했어요. 운영자가 확인할게요.'); $f.render(); })
      .catch(e => { x.busy = false; $f.toast(e.message || '신고를 보내지 못했어요.'); $f.render(); }); return true; }
  if(d.mateHide){ hideUid(d.mateHide); $f.toast('이 사람 글을 가렸어요.'); $f.render(); return true; }
  if(d.mateUnhide){ $s.db = $f.save(withPrefs($s.db, {mateHidden: [...hiddenUids()].filter(x => x !== d.mateUnhide)})); $f.render(); return true; }
  if(d.mateKick){ s.kickAsk = d.mateKick; $f.render(); return true; }
  if(d.mateKickno !== undefined){ s.kickAsk = ''; $f.render(); return true; }
  if(d.mateKickyes){ const r = roomById(s.roomId), u = d.mateKickyes; if(!r || s.kicking) return true; s.kicking = true; $f.render();
    kickMember(r, u).then(failed => { r.memberIds = r.memberIds.filter(x => x !== u); r.banned = [...(r.banned || []), u]; const n = r.memberNames[u] || '메이트'; delete r.memberNames[u]; $f.toast(failed ? `${n}님을 내보냈어요. 남은 글 ${failed}개는 방을 다시 열면 이어서 지워요.` : `${n}님을 내보냈어요.`); })
      .catch(e => $f.toast(e.message || '내보내지 못했어요.')).finally(() => { s.kicking = false; s.kickAsk = ''; $f.render(); }); return true; }
  if(d.mateDel){
    const r = roomById(s.roomId), p = (s.posts[r?.id] || []).find(x => x.id === d.mateDel); if(!p) return true;
    if(s.confirmDel !== p.id){ s.confirmDel = p.id; $f.toast('한 번 더 누르면 지워요(방에서만 지워지고, 기록에 남긴 숫자는 그대로).'); return true; }
    s.confirmDel = ''; deletePost(r.id, p).then(() => { s.posts[r.id] = (s.posts[r.id] || []).filter(x => x.id !== p.id); $f.toast('지웠어요.'); $f.render(); fillPhotos(); }).catch(e => $f.toast(e.message)); return true;
  }
  if(d.mateSave){ const r = roomById(s.roomId), p = (s.posts[r?.id] || []).find(x => x.id === d.mateSave && x.uid === me()); if(p?.photoKey) await savePhoto(p); return true; }
  if(d.mateTofood){ const r = roomById(s.roomId), p = (s.posts[r?.id] || []).find(x => x.id === d.mateTofood); if(p) openFood(p, r?.name, r?.id); return true; }
  if(d.matePickph){ const [rid, pid] = d.matePickph.split('|'), p = (s.posts[rid] || []).find(x => x.id === pid); s.picker = null; if(p) openFood(p, roomById(rid)?.name, rid); return true; }
  if(d.matePickclose !== undefined){ s.picker = null; $f.render(); return true; }
  if(d.mateShareN){ fkeep(); s.food.n = Number(d.mateShareN); $f.render(); fillPhotos(); return true; }
  if(d.mateFpick){ fkeep(); const f = s.food, i = f.picks.indexOf(d.mateFpick); if(i >= 0){ if(f.picks.length > 1) f.picks.splice(i, 1); } else { if(f.picks.length >= 5) f.picks.shift(); f.picks.push(d.mateFpick); } $f.render(); fillPhotos(); return true; }
  if(d.mateFdrink){ fkeep(); s.food.drink = s.food.drink === d.mateFdrink ? '' : d.mateFdrink; $f.render(); fillPhotos(); return true; }
  if(d.mateFcups){ fkeep(); s.food.cups = Math.max(1, Math.min(30, (s.food.cups || 1) + Number(d.mateFcups))); $f.render(); fillPhotos(); return true; }
  if(d.mateFleft){ fkeep(); s.food.left = d.mateFleft; $f.render(); fillPhotos(); return true; }
  if(d.mateFinfo){ fkeep(); s.food.info = s.food.info === d.mateFinfo ? '' : d.mateFinfo; $f.render(); fillPhotos(); return true; }
  if(d.mateFoodclose !== undefined){ s.food = null; $f.render(); fillPhotos(); return true; }
  if(d.mateFoodgo !== undefined){
    const f = s.food; if(!f || f.busy || !f.picks.length) return true; fkeep();
    const typed = Number(document.getElementById('mate-n')?.value || 0); if(typed >= 2 && typed <= 20) f.n = Math.round(typed);
    f.busy = true; $f.render(); fillPhotos();
    try{
      const ps = f.picks.map(id => f.cands.find(p => p.id === id)).filter(Boolean).sort((a, b) => (a.takenAt || a.createdAt) - (b.takenAt || b.createdAt));
      const shots = []; for(const p of ps) shots.push(await jpegData(await photoBlob(p.photoKey)));
      f.at = f.past ? pastAt(f.past) ?? Date.now() : ps[0].takenAt || ps[0].createdAt;
      const text = foodPrompt(f);
      /* 5.18.25 같이 먹은 식사: 어느 방·사진에서 왔는지와 보낼 수 있는 방 사람(나 빼고) */
      const r = roomById(f.roomId), ppl = (r?.memberIds || []).filter(u => u !== me()).map(u => ({uid: u, name: r.memberNames?.[u] || '메이트', c: colorOf(u)}));
      const mate = f.roomId ? {roomId: f.roomId, postId: ps[0].id, photoKey: ps[0].photoKey, room: f.room, at: f.at, ppl} : null;
      s.food = null; openChatWithPhoto(shots.map(x => x.data), shots.map(x => x.thumb), text, {auto: true, drinks: f.drink && f.drink !== '안 마심' ? f.drink : true, mate});
    }catch(e){ f.busy = false; $f.toast(e.message || '사진을 준비하지 못했어요.'); $f.render(); fillPhotos(); }
    return true;
  }

  if(d.mateCtype){ const c = s.create; c.name = document.getElementById('mate-cname')?.value || c.name; c.type = d.mateCtype; $f.render(); return true; }
  if(d.mateCscope){ const c = s.create; c.name = document.getElementById('mate-cname')?.value || c.name; c.scope[d.mateCscope] = !c.scope[d.mateCscope]; $f.render(); return true; }
  if(d.mateCreateok !== undefined){
    const c = s.create; if(s.busy) return true; c.name = document.getElementById('mate-cname')?.value || c.name;
    s.busy = true; $f.render();
    try{ const id = await createRoom(c); s.create = null; s.busy = false; s.rooms = (await listRooms()).filter(coachRoomOn).map(withCoachScope); s.roomId = id; s.posts[id] = []; s.props[id] = []; /* 5.13.59 F-24 방을 만들면 내 요약을 바로 올림(상대에게 0kcal로 보이지 않게) */mateShareSoon(300); if(c.type === 'friends') go('invite'); else { s.view = 'room'; $f.render(); } }
    catch(e){ s.busy = false; $f.toast(e.message || '방을 만들지 못했어요.'); $f.render(); }
    return true;
  }
  if(d.mateCopycode !== undefined){ try{ await navigator.clipboard.writeText(s.invite?.code || ''); $f.toast('초대 코드를 복사했어요.'); }catch{ $f.toast('복사하지 못했어요. 코드를 길게 눌러 복사해 주세요.'); } return true; }
  if(d.mateCopy !== undefined){ const link = inviteLink(s.invite?.code || ''); try{ await navigator.clipboard.writeText(link); $f.toast('링크를 복사했어요.'); }catch{ $f.toast('복사하지 못했어요. 링크를 길게 눌러 복사해 주세요.'); } return true; }
  if(d.mateShare !== undefined){ const r = roomById(s.roomId); try{ await navigator.share({title: '마이로그 메이트 초대', text: `'${r?.name || '메이트 방'}'에 같이 기록해요`, url: inviteLink(s.invite?.code || '')}); }catch{} return true; }
  if(d.mateJoinok !== undefined){
    const inv = s.join?.inv; if(!inv || s.busy) return true;
    if(!Array.isArray(s.rooms)){ try{ s.rooms = await listRooms(); }catch{} } if(roomsFull()){ $f.toast(FULL_WHY); $f.render(); return true; }
    s.busy = true; $f.render();
    try{ const id = await joinRoom(inv); s.busy = false; s.join = null; try{ history.replaceState(history.state, '', location.pathname + location.search); }catch{} s.rooms = (await listRooms()).filter(coachRoomOn).map(withCoachScope); s.roomId = id; s.view = 'room'; $f.toast(`'${inv.roomName}'에 들어왔어요`); /* 5.13.59 F-24 들어가면 내 요약을 바로 */mateShareSoon(300); loadRoom(id); }
    catch(e){ s.busy = false; $f.toast(e.message); $f.render(); }
    return true;
  }
  if(d.mateHand){ const r = roomById(s.roomId); handOver(r, d.mateHand).then(() => { r.ownerUid = d.mateHand; $f.toast(`${r.memberNames[d.mateHand] || '메이트'} 님이 이제 방장이에요`); $f.render(); }).catch(e => $f.toast(e.message)); return true; }
  if(d.mateLeave){
    if(d.mateLeave === 'ask'){ s.confirmLeave = true; $f.render(); return true; }
    if(d.mateLeave === 'no'){ s.confirmLeave = false; $f.render(); return true; }
    const r = roomById(s.roomId); leaveRoom(r).then(() => { s.confirmLeave = false; s.rooms = null; s.view = 'rooms'; $f.toast('방에서 나왔어요.'); loadRooms(true); }).catch(e => $f.toast(e.message)); return true;
  }
  if(d.mateRxopen){ s.rxOpen = s.rxOpen === d.mateRxopen ? '' : d.mateRxopen; s.rxWho = ''; $f.render(); return true; }
  if(d.mateRxwho){ s.rxWho = s.rxWho === d.mateRxwho ? '' : d.mateRxwho; s.rxOpen = ''; $f.render(); return true; }
  if(d.mateRx){ const [pid, k] = d.mateRx.split('|'), id = s.roomId, p = (s.posts[id] || []).find(x => x.id === pid); if(!p) return true; const prev = (p.claps || {})[me()], v = nextReact(p.claps, me(), k); p.claps = {...(p.claps || {}), [me()]: v}; s.rxOpen = ''; $f.render(); toggleClap(id, p.id, v).catch(e => { p.claps = {...p.claps, [me()]: prev ?? false}; $f.toast(e.message || '반응을 보내지 못했어요.'); $f.render(); }); return true; }
  if(d.mateOlder !== undefined){ const id = s.roomId, first = (s.posts[id] || [])[0]?.id; if(!id || !first || s.olderBusy) return true; stickTill = 0; const job = loadOlder(id); $f.render();
    job.catch(e => $f.toast(e.message || '불러오지 못했어요.')).finally(() => { $f.render(); fillPhotos(); if(s.album) return; const el = document.querySelector(`[data-post-id="${CSS.escape(first)}"]`); el?.scrollIntoView?.({block: 'start'}); }); return true; }
  if(d.mateEvshare !== undefined){ const on = $s.db?.settings?.preferences?.mateEvents !== false; $s.db = $f.save(withPrefs($s.db, {mateEvents: !on})); $f.render(); return true; }
  if(d.mateNotify !== undefined){ const r = roomById(s.roomId); if(!r) return true; const on = pushOn() && !roomMuted(r.id); setRoomMute(r.id, on).then(() => $f.toast(on ? '이 방 새 사진 알림을 껐어요.' : '이 방에 사진이 올라오면 알려 드릴게요.')).catch(e => $f.toast(e.message || '알림을 바꾸지 못했어요.')).finally(() => $f.render()); return true; }
  if(d.mateScope){
    const r = roomById(s.roomId), k = d.mateScope, to = !r.scope[k];
    propose(r, k, to).then(res => { if(res.applied){ r.scope[k] = to; $f.toast(`${MATE_KIND_LABEL[k]}를 ${to ? '공개' : '비공개'}로 바꿨어요.`); } else $f.toast(`메이트 ${r.memberIds.length - 1}명에게 물어봤어요. 모두 동의하면 바뀌어요.`); s.view = 'room'; loadRoom(r.id); }).catch(e => $f.toast(e.message || '요청하지 못했어요.'));
    return true;
  }
  if(d.mateVote){
    const [pid, yes] = d.mateVote.split('|'), r = roomById(s.roomId), p = (s.props[r.id] || []).find(x => x.id === pid); if(!p) return true;
    vote(r, p, yes === '1').then(res => { $f.toast(res === 'done' ? '모두 동의해서 공개 범위가 바뀌었어요.' : res === 'rejected' ? '거절했어요. 공개 범위는 그대로예요.' : '동의했어요. 다른 메이트를 기다려요.'); loadRoom(r.id); syncMyShares(s.rooms || [], $s.db, $f.today()).catch(() => {}); }).catch(e => $f.toast(e.message));
    return true;
  }
  return false;
}
export async function mateSubmit(form){
  const kind = form?.dataset?.mateForm; if(!kind) return false;
  const s = st();
  if(kind === 'code'){ const code = String(document.getElementById('mate-code')?.value || '').replace(/[\s-]/g, '').toUpperCase(); if(!/^[A-Z2-9]{8}$/.test(code)){ $f.toast('초대 코드 8자리를 확인해 주세요.'); return true; } openMateJoin(code); return true; }
  if(kind === 'tag'){ document.querySelector('[data-mate-tagsave]')?.click(); return true; }
  if(kind === 'taginv'){
    const el = document.getElementById('mate-taginv'), v = String(el?.value || '').trim().replace(/^@/, ''); if(!v) return true;
    const r = roomById(s.roomId); if(!r) return true;
    try{ const t = await inviteByTag(r, v, room => createMateInvite(room)); el.value = ''; $f.toast(`@${t} 님에게 초대를 보냈어요. 상대의 메잇로그 '받은 초대'에 떠요.`); }catch(e){ $f.toast(e.message || '초대하지 못했어요.'); }
    return true;
  }
  if(kind === 'say'){
    const el = document.getElementById('mate-say'), text = String(el?.value || '').trim(); if(!text || !s.roomId) return true;
    el.value = '';
    try{ await addPost(s.roomId, {kind: 'text', text, takenAt: Date.now()}); mfOff(s.roomId); loadRoom(s.roomId); }catch(e){ $f.toast(e.message || '보내지 못했어요.'); el.value = text; }
    return true;
  }
  return false;
}
// 5.13.55 대표님: 메이트 알림을 누르면 그 방 대화창으로 가서 새로 불러온다(주소 '#mate-room-방id')
export function mateRoomHash(){
  const m = /^#mate-room-(.+)$/.exec(globalThis.location?.hash || ''); if(!m) return false;
  const id = decodeURIComponent(m[1]); try{ /* 5.13.59 지금 기록 칸은 지금 화면 주소로 되돌려 두고(뒤로 가면 원래 화면), 메이트는 다시 그릴 때 새 칸으로 쌓인다 */const cur = $s.page || 'mate'; history.replaceState({...(history.state || {}), p: cur}, '', location.pathname + location.search + '#' + cur); sessionStorage.setItem('mylogue.mateRoom', id); }catch{}
  const s = st(); $s.page = 'mate'; $s.modal = null; s.roomId = id; s.view = 'room'; s.mate = null; s.err = ''; $f.render(); loadRoom(id); return true;
}
// 앱이 켜질 때 주소가 '#mate-코드'면 초대받은 화면으로
export function mateBootHash(){ if(mateRoomHash()) return true; if(ready()) loadMyTag().then(t => { const nk = $s.db?.settings?.profile?.nickname || ''; if(t && nk !== t) $s.db = $f.save({...$s.db, settings: {...$s.db.settings, profile: {...($s.db.settings?.profile || {}), nickname: t}}}); $f.render(); }).catch(() => {}); const m = /^#mate-([A-Z2-9]{8})$/i.exec(globalThis.location?.hash || ''); if(m){ openMateJoin(m[1].toUpperCase()); return true; } const p = pendingInvite(); if(p){ if(ready()) clearPendingInvite(); openMateJoin(p); return true; } return false; }
// 로그인·승인이 끝난 뒤 초대 화면을 다시 불러온다
export function mateAfterLogin(){ const s = st(); if(s.view === 'join' && s.join?.code && !s.join.inv) openMateJoin(s.join.code); }

/* 5.13.56 대표님: 대화창 끝에서 당기면 새로고침 — 텔레그램처럼 대화가 손가락을 따라 끌려오고(점점 무겁게),
   동그란 표시가 당긴 만큼 채워지며 돌다가, 놓으면 그 자리에서 돌며 불러오고 제자리로 돌아간다.
   5.13.57 대표님: 맨 위에서 아래로 당기기뿐 아니라, 최신 글이 있는 맨 아래에서 더 내리려고(위로 밀어) 해도 새로고침 */
{
  const doc = globalThis.document, TH = 72, MAX = 110; let pull = null, busy = false, spin = null;
  const scrollers = () => { const f = doc.querySelector('.mate-feed'), out = []; for(let e = f; e; e = e.parentElement) if(e.scrollHeight - e.clientHeight > 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) out.push(e); const se = doc.scrollingElement; if(se && !out.includes(se)) out.push(se); return f ? out : null; };
  const atTop = () => scrollers()?.every(e => e.scrollTop <= 0) || false;
  // 5.13.58: 폰 브라우저는 주소창이 접히면 문서 높이(clientHeight)가 실제 보이는 높이보다 작아 '맨 아래'를 못 알아봤다 → 문서는 보이는 높이로 잰다
  const viewH = e => e === doc.scrollingElement ? Math.max(e.clientHeight, globalThis.innerHeight || 0, globalThis.visualViewport?.height || 0) : e.clientHeight;
  const atEnd = () => scrollers()?.every(e => e.scrollTop + viewH(e) >= e.scrollHeight - 4) || false;
  const box = dn => dn ? doc.querySelector('.md-split') || doc.querySelector('.mate-feed') : doc.querySelector('.mate-feed'); // 위: 보이는 칸 전체, 아래: 글 목록만(입력칸은 그대로)
  const ease = d => MAX * (1 - Math.exp(-d / (MAX * 1.6))); // 당길수록 무거워짐
  const ring = () => { if(!spin){ spin = doc.createElement('div'); spin.className = 'mate-pull'; spin.setAttribute('role', 'status'); spin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/></svg><span class="sr-only">새로고침</span>'; doc.body.appendChild(spin); } return spin; };
  // y: 끌려온 거리(위에서 당기면 +, 아래에서 밀면 -), edge: 빈자리가 생기는 쪽 끝
  const place = (y, edge, p, rot) => { const r = ring(), c = r.querySelector('circle'); r.style.top = `${edge + y / 2 - 16}px`; r.style.opacity = String(Math.min(1, Math.abs(y) / 28)); r.style.transform = `translateX(-50%) rotate(${rot}deg) scale(${0.6 + Math.min(1, p) * 0.4})`; c.setAttribute('stroke-dasharray', `${Math.round(Math.min(1, p) * 80)} 100`); r.classList.toggle('ready', p >= 1); };
  const slide = (el, y, ms = 0) => { if(!el) return; el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.22,.8,.3,1)` : 'none'; el.style.transform = y ? `translate3d(0,${y}px,0)` : ''; };
  const reset = (el, ms = 280) => { slide(el, 0, ms); if(spin){ spin.style.transition = `opacity ${ms}ms`; spin.style.opacity = '0'; spin.classList.remove('busy', 'ready'); setTimeout(() => { if(spin){ spin.style.transition = ''; } }, ms); } };
  doc?.addEventListener?.('touchstart', e => {
    const s = $s.mate; pull = null; if(busy || $s.page !== 'mate' || s?.view !== 'room' || !s.roomId || $s.modal || e.touches.length !== 1 || !e.target.closest?.('.mate-page') || e.target.closest('input,textarea,.mate-compose')) return;
    const top = atTop(), end = atEnd(); if(!top && !end) return;
    const t = e.touches[0]; pull = {x: t.clientX, y: t.clientY, d: 0, top, end, dir: 0};
  }, {passive: true});
  doc?.addEventListener?.('touchmove', e => {
    if(!pull) return; const t = e.touches[0], dx = t.clientX - pull.x, d = t.clientY - pull.y;
    if(!pull.dir){ if(Math.abs(d) < 6 && Math.abs(dx) < 6) return; if(Math.abs(dx) > Math.abs(d)){ pull = null; return; } pull.dir = d > 0 && pull.top ? 1 : d < 0 && pull.end ? -1 : 0; if(!pull.dir){ pull = null; return; } const el = box(pull.dir > 0), r = el?.getBoundingClientRect(); pull.el = el; pull.edge = pull.dir > 0 ? r?.top || 0 : Math.min(r?.bottom || innerHeight, doc.querySelector('.mate-compose')?.getBoundingClientRect().top || innerHeight); }
    const m = d * pull.dir; if(m <= 0){ if(pull.d > 0){ pull.d = 0; reset(pull.el, 120); } return; }
    pull.d = m; const y = ease(m) * pull.dir; slide(pull.el, y); place(y, pull.edge, Math.abs(y) / TH, y * 3);
  }, {passive: true});
  doc?.addEventListener?.('touchend', async () => {
    const p = pull; pull = null; if(!p || !p.d) return;
    const id = $s.mate?.roomId; if(ease(p.d) < TH || !id){ reset(p.el); return; }
    busy = true; slide(p.el, 56 * p.dir, 200); place(56 * p.dir, p.edge, 1, 0); ring().classList.add('busy');
    try{ await Promise.all([loadRoom(id, {force: true}), new Promise(r => setTimeout(r, 500))]); }finally{ busy = false; reset(p.el); if(p.dir < 0) scrollFeedEnd(); }
  }, {passive: true});
}
/* 5.13.57 대표님: 방 안에서 좌우로 밀면 대화 ↔ 대시보드 (탭이 보이는 좁은 화면에서만) */
{
  const tabBtn = k => { const b = globalThis.document?.querySelector(`[data-mate-tab="${k}"]`); return b && b.offsetParent ? b : null; };
  const cur = () => globalThis.document?.querySelector('.md-split.t-dash') ? 'dash' : 'chat';
  const want = dir => dir > 0 ? (cur() === 'chat' ? 'dash' : '') : (cur() === 'dash' ? 'chat' : '');
  const hscroll = t => { for(let e = t; e && e !== globalThis.document?.body; e = e.parentElement) if(e.scrollWidth - e.clientWidth > 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
  swipeDeck(globalThis.document, {sel: '.md-split', move: el => el.querySelector(cur() === 'dash' ? '.md-dash' : '.md-chat') || el,
    ok: t => $s.page === 'mate' && !$s.modal && !!t && !t.closest?.('input,textarea,.mate-compose,.rx-tray,[data-datebar],.db-pop') && !hscroll(t),
    can: dir => { const k = want(dir); return !!k && !!tabBtn(k); },
    go: dir => { const k = want(dir), b = k && tabBtn(k); if(!b) return false; b.click(); }});
}
/* 5.13.42 대표님: 반응 고르기·누가 눌렀는지 창은 다른 곳을 누르면 그냥 닫힘(안 보냄) */
globalThis.document?.addEventListener?.('click', e => {
  const s = $s.mate; if(!s || !(s.rxOpen || s.rxWho)) return;
  if(e.target.closest?.('.rx-tray,.rx-who,[data-mate-rxopen],[data-mate-rxwho]')) return;
  s.rxOpen = ''; s.rxWho = ''; $f.render();
}, true);
