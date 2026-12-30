// 4.28.x 'AI 기록' 대화창의 동작(보내기·양 바꾸기·다른 음식·기록하기·되돌리기·나중에 확인·사진 갈래). 화면은 ai-chat.js.
// 이 파일은 app.js를 import하지 않는다($s·$f로 앱 상태와 공용 함수를 쓴다).
import {openSnapCamera, cameraSupported} from './snap-camera.js';
import {$s, $f} from './app-state.js';
import {pickAmount, pickKind, rememberPick} from './food-pick.js';
import {cloudState} from './cloud-sync.js';
import {newChat, replyToMsg, historyForServer, scaleItem, swapItem, altSwap, undoDB, saidKcal, carryChatSpots, CHAT_MAX, CHAT_PHOTO_MAX, reshare, pickOption, dropPhotoDrinks, looksLikeQuestion} from './ai-chat.js';
import {aiRequest} from './ai-client.js';
import {TOPICS, assignTopics, cardTopic, trimChat, machineMsg, gripMsg, gripOptions, nextMealSlot, mealFacts, PLACES} from './dial-topic.js';
import {photoQuota, usePhoto} from './input-sources.js';
import {isPlus} from './plan.js';
import {emptyQuickWorkout} from './quick-entry.js';
import {variantKey} from './set-prefill.js';
import {planReserve} from './what-to-eat.js';
import {resolveExercise} from './catalog.js';
import {aiContextText} from './ai-paste.js';
import {chatContext} from './ai-coach-ui.js';
import {validateDraftRecords, addPastedDrafts} from './ai-drafts.js';
import {shareMeal} from './mate-meal.js';
import {loadFoodDB, foodDBReady, foodDBFull, searchFoodDB} from './food-db.js';
import {kvGet, kvSet} from './kv-store.js';
import {scopedKey} from './storage-scope.js';
import {aiModeDefault, setAiModeDefault} from './ai-mode.js';
import {sendReport} from './mate-cloud.js';
import {fixTarget, fixCode, fixCards, keepPlace} from './meal-fix.js';
import {toTrash} from './trash.js';

const KEY = () => scopedKey('mylogue.aichat');
const st = () => ($s.aiChat ||= newChat());
// 대화는 기기 안(IndexedDB)에 최근 60개만. 사진은 작은 미리보기만 남긴다.
export async function loadChat() {
 const s = st(); if (s.loaded) return;
 s.loaded = true;
 try { const raw = await kvGet(KEY()); const msgs = raw ? JSON.parse(raw) : []; if (Array.isArray(msgs) && !s.msgs.length) { s.msgs = trimChat(assignTopics(msgs), CHAT_MAX); $f.render(); if (chatOn()) scrollEnd(); } } catch {}
}
function persist() { const s = st(); try { kvSet(KEY(), JSON.stringify(trimChat(s.msgs, CHAT_MAX))); } catch {} }
export const chatEnd = () => scrollEnd();
function scrollEnd() { globalThis.requestAnimationFrame?.(() => { const l = document.getElementById('chat-log'); const sheet = l?.closest('.sheet'); if (sheet) sheet.scrollTop = sheet.scrollHeight; else if (l) globalThis.scrollTo?.(0, document.documentElement.scrollHeight); }); }
// 5.22.3 아일로그 화면에 있으면 그 안에서, 다른 화면이면 예전처럼 창으로
const onPage = () => $s.page === 'dialog' && !$s.modal;
const chatOn = () => $s.modal === 'ai-chat' || onPage();
const show = () => { $s.dialTry = true; $s.modal = $s.page === 'dialog' ? null : 'ai-chat'; };
// 5.0.0 로그메이트 '식단으로 가져오기': 메이트에 올린 사진(JPEG base64)과 말을 채워 대화창을 연다. 보내기는 사람이 누른다(AI는 누를 때만).
export function openChatWithPhoto(data, thumb, text = '', {auto = false, drinks = false, mate = null, topic = 'meal'} = {}) { const s = st(); s.fix = null; s.topic = topic; s.camMenu = false; s.choose = !auto; s.photos = [].concat(data); s.thumbs = [].concat(thumb); s.input = String(text || ''); s.mateDrinks = drinks; s.mateFrom = mate; show(); $f.render(); loadChat(); scrollEnd(); if (auto) send({withPhotos: true}); }
/* 5.18.21 대표님: 식사 1건 = 1회 — 사진을 보내면 새 식사(mealSession), 그 식사를 저장할 때까지 고쳐 말하기 3번은 차감 없음(서버가 셈). 질문 글은 세션에 안 넣음 */
const newSession = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export function sessionFor(s, say, withPhotos) { if (withPhotos) return (s.mealSession = newSession()); return s.mealSession && !looksLikeQuestion(say) ? s.mealSession : ''; }
/* 5.18.21 대표님: 대화창을 닫았다 다시 열면 그 식사의 무료 고쳐 말하기도 끝 */
const endMeal = s => { s.fix = null; s.mealSession = ''; s.freeLeft = null; s.mateDrinks = false; s.mateFrom = null; };
/* 6.6.0 대표님: 저장한 식사를 마일로 코치에게 말로 고치기 — 식사를 들고 식단 대화를 연다 */
export async function openMealFix(date, key) {
 $s.mmenu = null; const t = fixTarget($s.db, date, key); if (!t) { $f.toast('식사를 찾지 못했어요.'); return; }
 const s = st(); if (s.asking) { $f.toast('마일로 코치가 답하는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
 await loadChat(); /* 저장된 대화를 먼저 불러온 뒤에 더한다(덮어쓰지 않게) */
 endMeal(s); s.topic = 'meal'; s.all = false; s.camMenu = false; s.choose = false; s.input = ''; s.photos = []; s.thumbs = []; s.search = null; s.fix = t;
 s.msgs.push({id: `f${Date.now().toString(36)}`, role: 'ai', topic: 'meal', at: Date.now(), cards: [], fixHead: true, text: `${t.slot} ${t.time} 기록을 고치는 중 · ${t.kcal.toLocaleString('ko-KR')}kcal`, raw: fixCode($s.db, t)});
 persist(); $s.page = 'dialog'; $s.modal = null; $s.dialTry = true; $f.render(); scrollEnd();
 globalThis.requestAnimationFrame?.(() => document.getElementById('chat-text')?.focus());
}
export function openChat(text = '') { const s = st(); endMeal(s); if ($s.page !== 'dialog') s.topic = {workout: 'gym', body: 'body'}[$s.page] || 'meal'; if (text) s.input = text; show(); $f.render(); loadChat(); scrollEnd(); }
async function thumb(file) {
 const url = URL.createObjectURL(file);
 try { const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('사진을 읽지 못했어요.')); i.src = url; }); const k = Math.min(1, 560 / Math.max(img.width, img.height)) /* 6.9.0 사진 위 이름표를 크게 보여 주려고 320→560 */, c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); } finally { URL.revokeObjectURL(url); }
}
// 브랜드 음료·제품(콜라·제로 음료 등)은 음식 DB 두 번째 묶음에 있어, 예시 답이 그걸 쓰도록 잠깐(최대 3초) 기다린다
export async function fullDB() {
 if (!foodDBReady()) await loadFoodDB().catch(() => {});
 if (foodDBFull() || !globalThis.addEventListener) return;
 await new Promise(ok => { const t = setTimeout(ok, 3000); globalThis.addEventListener('mylogue-fooddb-more', () => { clearTimeout(t); ok(); }, {once: true}); });
}
const who = () => cloudState.user?.uid || '';
async function send({text = null, withPhotos = false, facts = '', suggest = null} = {}) {
 const s = st(); if (s.asking) return;
 const say = String(text ?? s.input ?? '').trim(), photos = withPhotos ? s.photos : [];
 if (!say && !photos.length) { $f.toast('먹은 것·운동·체중을 적거나 사진을 보내 주세요.'); return; }
 const topic = s.askTopic = s.topic || 'meal', mine = {id: `u${Date.now().toString(36)}`, role: 'user', topic, text: say, photos: withPhotos ? s.thumbs : [], at: Date.now()};
 s.msgs.push(mine);
 s.input = ''; s.pin = null; s.asking = true; const images = photos.map(data => ({media_type: 'image/jpeg', data}));
 s.photos = []; s.thumbs = []; $f.render(); scrollEnd();
 const d = new Date(), today = $f.today(), fix = topic === 'meal' && !suggest && !facts && !images.length ? s.fix : null;
 try {
  await fullDB();
  const mealSession = images.length || topic === 'meal' ? sessionFor(s, say, images.length > 0) : '', word = TOPICS.find(t => t[0] === topic)[1];
  const r = await aiRequest('converse', {messages: historyForServer({...s, topic}), images, ...(mealSession ? {mealSession} : {}), context: `지금은 ${word} 대화예요.\n${fix ? `지금 ${fix.date} ${fix.slot} ${fix.time} 식사 기록을 고치는 중이에요. 날짜·시각·끼니는 그대로 두고, 바뀐 음식만 고쳐 식사 전체를 다시 주세요. 왜 바뀌었는지 한 줄로 말해 주세요.\n` : ''}${facts ? `<facts>\n${facts}\n</facts>\n` : ''}${aiContextText($s.db)}\n${chatContext($s.db, today)}`.slice(0, 6000), /* 5.18.23 AI에는 실제 달력 날짜·시각(새벽이면 다음 날) — 앱이 기록할 때 하루 기준으로 바꾼다 */today: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, now: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`});
  const msg = replyToMsg(r.text, $s.db, {match: !fix && !saidKcal(say), skip: s.noDB || [], who: who()});
  if (suggest) for (const c of msg.cards || []) if (c.type === 'meal') { c.suggest = true; const at = new Date(`${suggest.date}T${suggest.time}:00`).toISOString(); c.parsedData.items = (c.parsedData.items || []).map(it => ({...it, date: suggest.date, loggedAt: at})); } if (s.mateDrinks) msg.cards = dropPhotoDrinks(msg.cards, s.mateDrinks); /* 5.18.25 메이트 사진에서 온 식사 카드: 같이 먹은 사람에게도 보낼 수 있게 출처를 붙임 */ if (s.mateFrom) for (const c of msg.cards || []) if (c.type === 'meal') c.mate = s.mateFrom;
  /* 다른 주제의 기록이면(식단 칸에서 체중을 말함) 물은 말과 답을 그 칸에 남기고 따라간다 */const to = cardTopic(msg.cards) || topic; mine.topic = msg.topic = to; if (to !== topic && s.topic === topic) { s.topic = to; s.all = false; $f.toast(`${TOPICS.find(t => t[0] === to)[1]} 대화에 남겼어요.`); }
  if (!images.length) carryChatSpots(s.msgs, msg.cards);
  fixCards(msg.cards, $s.db, fix, say); /* 6.6.0 저장한 식사 고치기 */
  s.msgs.push(msg); if (r.left != null) s.left = r.left; s.freeLeft = r.freeLeft ?? (images.length ? null : s.freeLeft);
 } catch (e) { s.msgs.push({id: `n${Date.now().toString(36)}`, role: 'note', topic, text: e.message || 'AI에게 보내지 못했어요.'}); }
 s.asking = false; s.msgs = trimChat(s.msgs, CHAT_MAX); persist(); $f.render(); scrollEnd();
}
// 기구 사진 → 이름은 AI, 무게는 내 기록으로(운동 창 'AI 머신 찾기'와 같은 하루 횟수)
function askMachine() {
 const s = st(), qt = photoQuota(isPlus()); if (s.asking) return;
 if (qt.left <= 0) { $f.toast(`오늘 사진 ${qt.limit}번을 다 썼어요.`); return; }
 openSnapCamera(async file => {
  const put = m => s.msgs.push({id: `g${Date.now().toString(36)}${s.msgs.length}`, topic: 'gym', at: Date.now(), ...m});
  try {
   const data = await $f.aiPhotoData(file), th = await thumb(file);
   s.topic = 'gym'; put({role: 'user', text: '이 기구 오늘 몇으로 할까?', photos: [th]}); s.asking = true; s.askTopic = 'gym'; $f.render(); scrollEnd();
   const r = await aiRequest('machine', {images: [{media_type: 'image/jpeg', data}]}); if (!r?.refunded) usePhoto();
   const m = r?.machine || {};
   if (!m.name) put({role: 'note', text: '무슨 기구인지 알아보지 못했어요. 기구 전체나 이름표가 보이게 다시 찍어 주세요. 횟수는 줄지 않았어요.'});
   else { const all = [...(m.exercises || []), m.name, ...(m.aka || [])].map(n => resolveExercise(n)).filter(Boolean).map(x => ({key: x.id || x.name, name: x.name})), done = all.find(x => ($s.db.workouts || []).some(w => !w.planned && (w.exercises || []).some(e => e.exerciseId === x.key))); put({role: 'ai', cards: [], ...machineMsg($s.db, $f.today(), m, done || all[0])}); }
  } catch (e) { put({role: 'note', text: e.message || '기구를 알아보지 못했어요.'}); }
  s.asking = false; s.msgs = trimChat(s.msgs, CHAT_MAX); persist(); $f.render(); scrollEnd();
 }, {title: '기구 전체가 보이게'});
}
// 6.3.1 기구 답 다음 '그립 찍기': 손(발) 위치 사진 → 이 종목 방식 중에서 AI가 고르고, 그 방식의 지난 무게로 앱이 오늘 무게를 정한다
function askGrip(mi) {
 const s = st(), src = s.msgs[mi], gp = src?.grip, qt = photoQuota(isPlus()); if (s.asking || !gp) return;
 if (qt.left <= 0) { $f.toast(`오늘 사진 ${qt.limit}번을 다 썼어요.`); return; }
 const ex = {key: gp.key, name: gp.name};
 openSnapCamera(async file => {
  const put = m => s.msgs.push({id: `g${Date.now().toString(36)}${s.msgs.length}`, topic: 'gym', at: Date.now(), ...m});
  try {
   const data = await $f.aiPhotoData(file), th = await thumb(file);
   s.topic = 'gym'; put({role: 'user', text: '이렇게 잡으면 어때?', photos: [th]}); s.asking = true; s.askTopic = 'gym'; $f.render(); scrollEnd();
   const r = await aiRequest('machine', {images: [{media_type: 'image/jpeg', data}], grip: {exercise: gp.name, options: gripOptions(ex)}}); if (!r?.refunded) usePhoto();
   if (!r?.grip?.ids?.length) put({role: 'note', text: '손 위치를 알아보지 못했어요. 손잡이와 손이 함께 보이게 다시 찍어 주세요. 횟수는 줄지 않았어요.'});
   else { src.gripDone = true; put({role: 'ai', cards: [], ...gripMsg($s.db, $f.today(), r.grip, ex)}); }
  } catch (e) { put({role: 'note', text: e.message || '그립을 알아보지 못했어요.'}); }
  s.asking = false; s.msgs = trimChat(s.msgs, CHAT_MAX); persist(); $f.render(); scrollEnd();
 }, {title: gp.label === '발 위치 찍기' ? '발판 위 발이 보이게' : '손잡이를 잡은 손이 보이게'});
}
// 추천한 종목·무게로 운동 창을 연다. 하던 운동이 있으면 거기에 이어서
function startFromChat(x) {
 if (!x) return;
 let q = $s.quickWorkout; const going = q && !q.finished && ((q.sets || []).length || q.workoutId);
 if (!going) { q = $s.quickWorkout = emptyQuickWorkout($f.today(), $s.db.settings.gyms || [], $s.db); q.live = true; $s.selectedDate = $f.today(); }
 $s.modal = 'quick-workout';
 if (q.rest && q.next) { $f.quickClickRaw({dataset: {restEx: x.key}, id: '', closest: () => null}); q = $s.quickWorkout.next; } else { $f.quickClickRaw({dataset: {qEx: x.key}, id: '', closest: () => null}); q = $s.quickWorkout; }
 if (q && q.exerciseId === x.key && x.variant) { const vk = variantKey(q); q.variants = {...(q.variants || {}), [vk]: x.variant}; }
 if (q && q.exerciseId === x.key && x.weight != null) { q.weight = x.weight; q.reps = x.reps; q.unit = x.unit; }
 $f.render();
}
const card = key => { const [mi, ci] = key.split('|').map(Number); return st().msgs[mi]?.cards?.[ci]; };
function saveCard(key, patch = null) {
 const d = card(key); if (!d || d.status !== 'open') return;
 const id = `chat${Date.now().toString(36)}${key.replace(/\|/g, 'x')}`;
 let recs;
 try { recs = validateDraftRecords({...d, id}, d.parsedData); } catch (e) { $f.toast(e.message || '기록을 만들지 못했어요.'); return; }
 let next = $s.db;
 const mt = d.mate?.roomId ? (({ppl, ...x}) => x)(d.mate) : null;
 if (mt) recs = recs.map(r => r.kind === 'meals' ? {...r, record: {...r.record, mate: mt}} : r);
 if (patch) recs = recs.map(r => r.kind === 'meals' ? {...r, record: patch(r.record)} : r);
 for (const {kind, record} of recs) next = {...next, [kind]: [...(next[kind] || []).filter(x => x.id !== record.id), record]};
 $s.db = $f.save(next); d.savedFoods = $f.keepFoods(d, d.parsedData) || [];
 d.status = 'saved'; d.savedIds = recs.map(r => ({kind: r.kind, id: r.record.id}));
 if (d.type === 'meal') endMeal(st());
 persist(); $f.render();
 const to = mt ? (d.sendTo || []).filter(u => d.mate.ppl?.some(p => p.uid === u)) : [];
 if (to.length) shareMeal(recs.filter(r => r.kind === 'meals').map(r => r.record), to).then(({ok, bad}) => { d.sentTo = ok; persist(); $f.render(); $f.toast(bad.length ? `${ok.length}명에게 보냈고 ${bad.length}명은 보내지 못했어요. 음식 수정에서 다시 보낼 수 있어요.` : `${ok.map(u => d.mate.ppl.find(p => p.uid === u)?.name || '메이트').join(', ')}님 검토함에 보냈어요.`); });
 $f.toast(d.type === 'meal' ? `식사를 기록했어요 · ${Math.round(recs.reduce((s, r) => s + (Number(r.record.calories) || 0), 0)).toLocaleString('ko-KR')}kcal` : '기록했어요');
}
function undoCard(key, {quiet = false} = {}) {
 const d = card(key); if (!d || d.status !== 'saved') return;
 if (d.fixedFrom?.length && !(d.savedIds || []).every(({kind, id}) => ($s.db[kind] || []).some(x => x.id === id))) { $f.toast('이 기록은 그 뒤에 다시 고쳐져서 여기서는 되돌릴 수 없어요.'); return; }
 let next = $s.db;
 for (const {kind, id} of d.savedIds || []) next = {...next, [kind]: (next[kind] || []).filter(x => x.id !== id)};
 if (d.savedFoods?.length) next = {...next, foods: next.foods.filter(x => !d.savedFoods.includes(x.id))};
 if (d.fixedFrom?.length) { const have = new Set(next.meals.map(x => x.id)); next = {...next, meals: [...next.meals, ...d.fixedFrom.filter(x => !have.has(x.id))]}; }
 $s.db = $f.save(next); d.status = 'open'; delete d.savedIds; delete d.savedFoods; delete d.fixedFrom; persist(); if (quiet) return; $f.render(); $f.toast('기록을 되돌렸어요.');
}
// 6.6.0 고친 식사로 원래 식사를 바꾼다(원래 기록은 휴지통, 되돌리기로 복구)
function fixCard(key) {
 const d = card(key), t = d?.fixOf; if (!d || d.status !== 'open' || !t) return;
 const before = ($s.db.meals || []).filter(m => t.ids.includes(m.id));
 if (before.length !== t.ids.length) { $f.toast('원래 식사가 그사이 바뀌었어요. 식사에서 다시 눌러 주세요.'); return; }
 saveCard(key, r => keepPlace(r, t, before)); if (d.status !== 'saved') return;
 toTrash($s.TRASH(), 'meals', before);
 $s.db = $f.save({...$s.db, meals: $s.db.meals.filter(m => !t.ids.includes(m.id))});
 d.fixedFrom = before; st().fix = null; persist(); $f.render();
 $f.toast(`${t.slot} 기록을 바꿨어요 · ${Math.round($s.db.meals.filter(m => d.savedIds.some(x => x.id === m.id)).reduce((a, m) => a + (Number(m.calories) || 0), 0)).toLocaleString('ko-KR')}kcal`);
}
async function laterCard(key) {
 const d = card(key); if (!d || d.status !== 'open') return;
 try { const {key: _k, status: _s, ...draft} = d; await addPastedDrafts([draft]); d.status = 'later'; persist(); $f.render(); $f.toast('검토함에 넣었어요.'); } catch (e) { $f.toast(e.message || '검토함에 넣지 못했어요.'); }
}
function runSearch(q) {
 const s = st(); if (!s.search) return;
 s.search.q = q;
 const go = () => { s.search.results = q.trim() ? searchFoodDB(q, {limit: 6}) : []; const box = document.querySelector('.chat-search-res'); if (box) $f.render(); };
 if (foodDBReady()) go(); else loadFoodDB().then(go).catch(() => {});
}
// 4.29.0 'AI로 입력' 방식: 기본이 정해져 있으면 바로 그 방식, 없으면 고르는 창
function openMode(mode) {
 $s.aiPick = null;
 if (mode === 'chat') { openChat(); return; }
 if (mode === 'prompt') { $s.modal = 'ai-input'; $f.render(); return; }
 if (mode === 'connect') { $s.page = 'settings'; $s.setSec = 'ai'; $s.modal = 'settings-sec'; $f.render(); setTimeout(() => document.getElementById('ai-connect')?.scrollIntoView?.({block: 'start', behavior: 'smooth'}), 120); }
}
export function openAIEntry() { const m = aiModeDefault(); if (m) openMode(m); else { $s.aiPick = {}; $s.modal = 'ai-pick'; $f.render(); } }
export function chatClick(t) {
 if (chatCamLive(t)) return true;
 const d0 = t.dataset || {};
 // 5.0.1 '다른 방법으로 입력': 쓰던 게 있으면 지워진다고 먼저 묻는다
 const busyChat = () => { const s = $s.aiChat; return !!s && ((s.msgs || []).some(m => m.role === 'user') || !!String(s.input || '').trim() || (s.photos || []).length > 0); };
 const busyPaste = () => $s.modal === 'ai-input' && !!String($s.aiInput?.text || '').trim();
 const goPick = () => { $s.aiPickAsk = false; if ($s.aiChat) $s.aiChat.pickAsk = false; $s.aiPick = {}; $s.modal = 'ai-pick'; $f.render(); };
 if (d0.aiPick != null) { if (onPage()) { st().camMenu = false; goPick(); return true; } if (chatOn() && busyChat()) { st().pickAsk = true; $f.render(); return true; } if (busyPaste()) { $s.aiPickAsk = true; $f.render(); return true; } goPick(); return true; }
 if (d0.aiPickNo != null) { $s.aiPickAsk = false; if ($s.aiChat) $s.aiChat.pickAsk = false; $f.render(); return true; }
 if (d0.aiPickOk != null) { if (chatOn()) { $s.aiChat = newChat(); persist(); } else if ($s.aiInput) { $s.aiInput = {...$s.aiInput, text: '', msg: ''}; } $s.sheetDirty = false; goPick(); return true; }
 if (d0.chatCam != null) { st().camMenu = !st().camMenu; $f.render(); return true; }
 if (d0.aiMode) { if (aiModeDefault() === d0.aiMode) openMode(d0.aiMode); else { $s.aiPick = {chosen: d0.aiMode}; $f.render(); } return true; }
 if (d0.aiAlways != null) { setAiModeDefault(d0.aiAlways); if (d0.aiAlways) { $f.toast('앞으로 이 방식으로 바로 열어요.'); openMode(d0.aiAlways); } else { $f.toast('이제 매번 방식을 골라요.'); $f.render(); } return true; }
 if (d0.aiOnce) { openMode(d0.aiOnce); return true; }
 if (d0.miloFix != null) { openMealFix(d0.qmDate || $s.selectedDate, d0.miloFix); return true; }
 if (!chatOn()) {
  if (d0.modal === 'ai-chat') { openAIEntry(); return true; }
  return false;
 }
 const s = st(), ds = t.dataset || {};
 if (t.id === 'chat-send') { send({withPhotos: s.photos.length > 0}); return true; }
 if (ds.chatPhotoX != null) { const i = Number(ds.chatPhotoX); s.photos.splice(i, 1); s.thumbs.splice(i, 1); $f.render(); return true; }
 if (ds.dialTopic) {
  if (onPage() && !$s.dialIntro() && s.topic === ds.dialTopic) { globalThis.scrollTo?.(0, 0); return true; } // 보고 있는 탭을 다시 누르면 맨 위로
  $s.dialTry = true; s.topic = ds.dialTopic; s.all = false; s.camMenu = false; s.search = null; $f.render(); scrollEnd(); return true; }
 if (ds.chatMachine != null) { askMachine(); return true; }
 if (ds.chatGrip != null) { askGrip(Number(ds.chatGrip)); return true; }
 /* 6.3.1 다음 식사 코칭: 어디서 먹을지 먼저 묻고(앱 안에서, AI 안 부름), 고르면 앱이 계산한 남은 양·오늘 운동을 사실로 붙여 묻는다 */
 if (ds.chatNext != null) { s.topic = 'meal'; s.msgs.push({id: `n${Date.now().toString(36)}`, role: 'ai', topic: 'meal', at: Date.now(), cards: [], text: `${nextMealSlot().label}은 어디서 드실 거예요?`, places: true}); persist(); $f.render(); scrollEnd(); return true; }
 if (ds.chatPlace) { const [mi, k] = ds.chatPlace.split('|'), m = s.msgs[Number(mi)], place = PLACES.find(p => p[0] === k)?.[1]; if (!m || !place || s.asking) return true; m.placeDone = true;
  const slot = nextMealSlot(), today = $f.today(), r0 = Number($s.db.settings?.calorieGoal) > 0 ? $f.remainToday() : null, rs = r0 ? planReserve($s.db, today) : null, r = r0 ? {...r0, kcal: r0.kcal - (rs?.kcal || 0)} : null, facts = `${mealFacts($s.db, today, r, slot)}\n장소: ${place}`;
  const jb = place.charCodeAt(place.length - 1) - 0xac00, ro = jb % 28 && jb % 28 !== 8 ? '으로' : '로'; /* ㄹ받침은 '로' */
  send({text: `${slot.label} ${place}${ro} 뭐 먹으면 좋을까?`, facts, suggest: slot}); return true; }
 /* 6.2.8 AI 답 신고(스토어 정책): ⋯ → 이 답 신고 → 이유 하나 누르면 질문·답이 운영자에게 */
 if (ds.chatMore != null) { const i = Number(ds.chatMore); s.moreAt = s.moreAt === i ? null : i; $f.render(); return true; }
 if (ds.chatReport != null) { s.report = {mi: Number(ds.chatReport)}; s.moreAt = null; $f.render(); return true; }
 if (ds.chatRepclose != null) { if (t.closest('.mate-sheet') && !t.classList.contains('mate-ib')) return true; s.report = null; $f.render(); return true; }
 if (ds.chatRep) { const x = s.report; if (!x || x.busy) return true; const a = s.msgs[x.mi], q = s.msgs.slice(0, x.mi).reverse().find(m => m.role === 'user'); x.busy = true; $f.render();
  sendReport({kind: 'ai', reason: ds.chatRep, text: `질문: ${q?.text || '(사진)'}\n답: ${a?.text || ''}`}).then(() => { s.report = null; $f.toast('신고했어요. 운영자가 확인할게요.'); $f.render(); }).catch(e => { x.busy = false; $f.toast(e.message || '신고를 보내지 못했어요.'); $f.render(); }); return true; }
 if (ds.chatStart != null) { startFromChat(s.msgs[Number(ds.chatStart)]?.start); return true; }
 if (ds.chatAll != null) { s.all = true; $f.render(); return true; }
 if (ds.chatSuggest != null) {
  const v = ds.chatSuggest;
  if (v === '#cam') { if (cameraSupported()) openSnapCamera(file => readPhotos({files: [file]}), {title: s.topic === 'body' ? '체중계 사진' : '음식 사진'}); else { s.camMenu = true; $f.render(); } return true; }
  if (v === '#photo') { document.getElementById('chat-photo')?.click(); return true; }
  if (v.startsWith('!')) { send({text: v.slice(1)}); return true; }
  s.input = v; $f.render(); globalThis.requestAnimationFrame?.(() => { const i = document.getElementById('chat-text'); i?.focus(); i?.setSelectionRange?.(v.length, v.length); }); return true;
 }
 if (ds.chatQty) { const [mi, ci, ii, q] = ds.chatQty.split('|'); const d = card(`${mi}|${ci}`); const it = d?.parsedData?.items?.[ii]; if (it) { d.parsedData.items[ii] = scaleItem(it, Number(q)); persist(); $f.render(); } return true; }
 if (ds.chatShare) { const [mi, ci, n] = ds.chatShare.split('|'); const d = card(`${mi}|${ci}`); if (d?.parsedData?.items) { d.parsedData.items = d.parsedData.items.map(it => reshare(it, Number(n))); persist(); $f.render(); } return true; }
 if (ds.chatOpt) { const [mi, ci, ii, ...rest] = ds.chatOpt.split('|'); const d = card(`${mi}|${ci}`); const it = d?.parsedData?.items?.[ii]; if (it) { d.parsedData.items[ii] = pickOption(it, rest.join('|')); persist(); $f.render(); } return true; }
 /* 6.9.0 사진 이름표: 누르면 '이 음식은' 창, 후보를 누르면 그 이름으로 찾기(값은 음식 DB에서), 음식 아님은 빼기, 빠진 음식은 말로 */
 /* 6.18.0 목록의 음식 이름(chatRow)은 그 줄 아래, 사진 이름표(chatPin)는 사진 아래에 펼친다. 보고 닫으면 빨간 점도 지운다 */
 if (ds.chatPin || ds.chatRow) { const k = ds.chatPin || ds.chatRow, row = !!ds.chatRow, shut = s.pin === k && !!s.pinRow === row; if (s.pin) { const [a, b, c] = s.pin.split('|'), it = card(`${a}|${b}`)?.parsedData?.items?.[c]; if (it?.ask) { it.ask = false; persist(); } } s.pin = shut ? null : k; s.pinRow = row; s.search = null; $f.render(); return true; }
 if (ds.chatAmt || ds.chatKind) { const [mi, ci, ii, i] = (ds.chatAmt || ds.chatKind).split('|'), d = card(`${mi}|${ci}`), it = d?.status === 'open' && d.parsedData?.items?.[ii]; if (it) { const nx = (ds.chatAmt ? pickAmount : pickKind)(it, Number(i)); d.parsedData.items[ii] = nx; rememberPick(nx, who()); persist(); $f.render(); } return true; }
 if (ds.chatAlt) { const [mi, ci, ii, j] = ds.chatAlt.split('|'), d = card(`${mi}|${ci}`), it = d?.status === 'open' && d.parsedData?.items?.[ii], a = it?.alts?.[j]; if (!a) return true; const sw = altSwap(it, a); if (sw) { d.parsedData.items[ii] = sw; s.search = null; persist(); $f.render(); $f.toast(`'${a.name}'로 바꿨어요.`); return true; } s.pin = null; s.search = {key: `${mi}|${ci}|${ii}`, q: a.name, results: []}; runSearch(a.name); $f.render(); return true; }
 if (ds.chatDrop) { const [mi, ci, ii] = ds.chatDrop.split('|'), m = s.msgs[Number(mi)], d = card(`${mi}|${ci}`); if (d?.status === 'open' && d.parsedData?.items?.[ii]) { const [gone] = d.parsedData.items.splice(Number(ii), 1); if (!d.parsedData.items.length) m.cards.splice(Number(ci), 1); s.pin = null; s.search = null; persist(); $f.render(); $f.toast(`'${String(gone.name || '').split(' · ')[0]}'를 뺐어요.`); } return true; }
 if (ds.chatMissing != null) { s.pin = null; s.input = '빠진 음식: '; $f.render(); globalThis.requestAnimationFrame?.(() => { const i = document.getElementById('chat-text'); i?.focus(); i?.setSelectionRange?.(s.input.length, s.input.length); }); return true; }
 if (ds.chatUndb) { const [mi, ci, ii] = ds.chatUndb.split('|'), d = card(`${mi}|${ci}`), it = d?.status === 'open' && d.parsedData?.items?.[ii]; if (it?.dbWas) { s.noDB = [...(s.noDB || []), it.dbWas.item.name].slice(-20); d.parsedData.items[ii] = undoDB(it); persist(); $f.render(); } return true; }
 if (ds.chatSwap) { s.pin = null; s.search = {key: ds.chatSwap, q: '', results: []}; $f.render(); globalThis.requestAnimationFrame?.(() => document.getElementById('chat-swap-q')?.focus()); return true; }
 if (ds.chatGuess != null) { const q = String(s.search?.q || '').trim(), [mi, ci, ii] = (s.search?.key || '').split('|'), it = card(`${mi}|${ci}`)?.parsedData?.items?.[ii]; if (!q || !it) return true; s.search = null; s.pin = null; send({text: `${String(it.name || '').split(' · ')[0]} 말고 ${q}야`}); return true; } /* 6.9.1 음식 DB에 없으면 AI가 값을 추정 */
 if (ds.chatSwapClose != null) { s.search = null; $f.render(); return true; }
 if (ds.chatPick != null) { const f = s.search?.results?.[Number(ds.chatPick)]; const [mi, ci, ii] = (s.search?.key || '').split('|'); const d = card(`${mi}|${ci}`); if (f && d?.parsedData?.items?.[ii]) { d.parsedData.items[ii] = swapItem(d.parsedData.items[ii], f); s.search = null; persist(); $f.render(); $f.toast(`'${f.name}'로 바꿨어요.`); } return true; }
 if (ds.chatW) { const [mi, ci, dv] = ds.chatW.split('|'); const d = card(`${mi}|${ci}`); if (d?.parsedData?.weight != null) { d.parsedData.weight = Math.round((d.parsedData.weight + Number(dv)) * 10) / 10; persist(); $f.render(); } return true; }
 if (ds.chatSave) { saveCard(ds.chatSave); return true; }
 if (ds.chatMate) { const [mi, ci, u] = ds.chatMate.split('|'), d = card(`${mi}|${ci}`); if (d?.status === 'open') { const a = new Set(d.sendTo || []); a.has(u) ? a.delete(u) : a.add(u); d.sendTo = [...a]; persist(); $f.render(); } return true; }
 if (ds.chatReplace) { const [a, b, c, e] = ds.chatReplace.split('|'), prev = `${c}|${e}`, p = card(prev); if (p?.status === 'saved') { undoCard(prev, {quiet: true}); const q = card(prev); if (q) q.status = 'replaced'; } saveCard(`${a}|${b}`); return true; } // 5.13.59 T-02
 if (ds.chatFix) { fixCard(ds.chatFix); return true; }
 if (ds.chatKeep) { const d = card(ds.chatKeep); if (d?.status === 'open') { d.status = 'kept'; s.fix = null; persist(); $f.render(); } return true; }
 if (ds.chatUndo) { undoCard(ds.chatUndo); return true; }
 if (ds.chatLater) { laterCard(ds.chatLater); return true; }
 if (ds.chatPhoto === 'ai') { s.choose = false; send({withPhotos: true}); return true; }
 if (ds.chatPhoto === 'only') {
  s.camMenu = false;
  s.msgs.push({id: `u${Date.now().toString(36)}`, role: 'user', topic: 'meal', text: s.input || '', photos: s.thumbs, at: Date.now()});
  s.msgs.push({id: `n${Date.now().toString(36)}`, role: 'note', topic: 'meal', text: '사진을 남겼어요. 음식과 양은 직접 골라 주세요.', action: 'meal'});
  s.topic = 'meal'; s.photos = []; s.thumbs = []; s.input = ''; persist(); $f.render(); scrollEnd(); return true;
 }
 if (ds.chatPhoto === 'cancel') { s.photos = []; s.thumbs = []; $f.render(); return true; }
 return false;
}
export function chatInput(t) {
 if (!chatOn()) return false;
 if (t.id === 'chat-text') { st().input = t.value; return true; }
 if (t.id === 'chat-swap-q') { runSearch(t.value); globalThis.requestAnimationFrame?.(() => { const i = document.getElementById('chat-swap-q'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange?.(i.value.length, i.value.length); } }); return true; }
 return false;
}
// 5.1.0 앱 안 카메라(기본 2배 · 가로 4:3)로 찍어 AI에게
export function chatCamLive(t){ if (t.id !== 'chat-cam-live') return false; st().camMenu = false; $f.render(); openSnapCamera(file => readPhotos({files: [file]}), {title: '음식 사진'}); return true; }
export function chatChange(t) {
 if (t.id !== 'chat-photo' && t.id !== 'chat-photo-cam') return false;
 st().camMenu = false;
 readPhotos(t);
 return true;
}
// 5.4.0 식사 창 '도움받기 › AI에게 사진 분석시키기': 앱 안에서 찍고 바로 AI 대화로(하루 횟수는 input-sources)
export function aiPhotoFromCamera(onShot = () => {}, text = '이 사진의 음식을 기록해 줘', title = '음식 사진') {
 openSnapCamera(async file => { try { const data = await $f.aiPhotoData(file), th = await thumb(file); onShot(); openChatWithPhoto(data, th, text); } catch (e) { $f.toast(e.message || '사진을 읽지 못했어요.'); } }, {title});
}
async function readPhotos(t) {
 const s = st(), room = CHAT_PHOTO_MAX - s.photos.length, all = [...(t.files || [])], files = all.slice(0, Math.max(0, room));
 if (!all.length) return true;
 if (!files.length || all.length > files.length) $f.toast(`사진은 한 번에 ${CHAT_PHOTO_MAX}장까지 보낼 수 있어요.`);
 if (!files.length) return true;
 /* 5.18.2: 고른 사진은 입력칸에 더해진다(바로 보내지 않음) */
 try { const data = await Promise.all(files.map(f => $f.aiPhotoData(f))), th = await Promise.all(files.map(thumb)); s.photos = [...s.photos, ...data]; s.thumbs = [...s.thumbs, ...th]; $f.render(); scrollEnd(); }
 catch (e) { $f.toast(e.message || '사진을 읽지 못했어요.'); }
 return true;
}
export function chatKey(e) {
 if (!chatOn() || e.target?.id !== 'chat-text' || e.key !== 'Enter' || e.shiftKey || e.isComposing) return false;
 e.preventDefault(); send({withPhotos: st().photos.length > 0}); return true;
}
// 5.22.3 가운데 카메라로 찍은 사진을 아일로그로. 6.0.3 '식단'을 켜고 보낸 사진은 바로 읽기 시작한다(auto)
export async function chatWithFile(file, text = '', auto = false) { const data = await $f.aiPhotoData(file), th = await thumb(file); $s.page = 'dialog'; openChatWithPhoto(data, th, text, {auto, topic: text ? 'meal' : st().topic}); }
Object.assign($f, {chatCard: card, persistChat: persist});
