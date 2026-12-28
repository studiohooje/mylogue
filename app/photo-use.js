// 5.22.3 대표님: 카메라는 일단 찍고 나서 어디에 쓸지 고른다(식사·메잇로그·체중·마일로, 여러 곳 가능). 찍기 전에 미리 골라도 된다.
// '나중에 고르기'는 이 기기에만 최대 5장. 여러 곳을 고르면 한 곳을 끝낼 때마다 다음 곳이 이어서 열린다.
// 이 파일은 app.js를 import하지 않는다($s·$f로 앱과 이어진다).
import {$s, $f} from './app-state.js';
import {cloudState} from './cloud-sync.js';
import {openSnapCamera} from './snap-camera.js';
import {kvGet, kvSet} from './kv-store.js';
import {scopedKey} from './storage-scope.js';
import {aiUsable} from './ai-client.js';
import {scaleQuota} from './input-sources.js';
import {isPlus} from './plan.js';
import {prefsOf} from './prefs.js';
import {postFile, hasRooms} from './mate-ui.js';
import {pastLeft, PAST_WHY} from './mate-past.js';
import {chatWithFile} from './app-chat.js';

export const HELD_MAX = 5;
export const addHeld = (list, item) => list.length >= HELD_MAX ? null : [...list, item];
// 메이트(방 고르는 화면) → 체중 → AI 대화 순서. 식사와 마일로는 같은 대화창이라 한 번만 연다.
export const planUses = uses => ['mate', 'body', 'meal', 'dial'].filter(k => uses.includes(k) && !(k === 'dial' && uses.includes('meal')));
const USES = [['meal', '식사', '식사 기록'], ['body', '체중', '체중 기록'], ['mate', '메이트', '메잇로그'], ['dial', '마일로', '마일로에게 묻기']];
const signed = () => !!cloudState.user && cloudState.approval === 'approved';

// 지금 쓸 수 없는 곳이면 그 이유
function whyNot(k, item) {
  if (k === 'mate') return $s.DEMO || !signed() ? '로그인하면 쓸 수 있어요' : item && !item.cam && !pastLeft() ? PAST_WHY : '';
  if (!aiUsable() || !(cloudState.user || $s.DEMO)) return '로그인하면 쓸 수 있어요';
  return k === 'body' && scaleQuota(isPlus()).left <= 0 ? '오늘 다 썼어요 · 내일 다시' : '';
}
const shown = () => { const tr = prefsOf($s.db).tracks; return USES.filter(([k]) => (k !== 'meal' && k !== 'body') || tr.includes(k)); };

// ── 아직 안 고른 사진(이 기기, 계정마다 따로) ──
const KEY = () => scopedKey('mylogue.heldPhotos');
function held() {
  const key = KEY();
  if ($s.held?.key !== key) {
    const h = $s.held = {key, items: [], ready: kvGet(key).then(v => { if ($s.held === h && Array.isArray(v) && v.length) { h.items = v; $f.render(); } })};
  }
  return $s.held.items;
}
// 늘 저장된 목록을 다시 읽어 고친다(탭을 두 개 열어도 다른 탭이 남긴 사진을 덮어쓰지 않게)
async function changeHeld(fn) { const h = $s.held, now = await kvGet(h.key); if (now === null) { $f.toast('사진을 이 기기에 남기지 못했어요.'); return false; } const next = fn(Array.isArray(now) ? now : []); if (!next) { h.items = now || []; return false; } if (await kvSet(h.key, next) === null) { $f.toast('사진을 이 기기에 남기지 못했어요.'); return false; } h.items = next; return true; }
// 쓰지 못한 사진은 버리지 않는다: 보관함으로, 꽉 찼으면 쓸 곳 고르기로 되돌린다
async function giveBack(item, rest) { held(); if (await changeHeld(l => l.some(x => x.id === item.id) ? l : addHeld(l, item))) return true; $s.photoQ = null; openUse(item, {uses: rest}); return false; }
const urls = new WeakMap();
const urlOf = item => { if (!urls.has(item.blob)) urls.set(item.blob, URL.createObjectURL(item.blob)); return urls.get(item.blob); };

export function heldStripHTML() {
  const l = held(); if (!l.length) return '';
  return `<button type="button" class="held-strip" data-held-open><img src="${urlOf(l[l.length - 1])}" alt=""><b>아직 안 고른 사진 ${l.length}장</b><span>고르기</span></button>`;
}
const keepHTML = (l, sel) => `<div class="held-keep"><div><b>아직 안 고른 사진</b><span>${l.length} / ${HELD_MAX}</span></div><p>${Array.from({length: HELD_MAX}, (_, i) => l[i] ? `<span class="${sel === l[i].id ? 'on' : ''}"><button type="button" class="held-pick" data-held-pick="${l[i].id}" aria-label="${i + 1}번째 사진 고르기"><img src="${urlOf(l[i])}" alt=""></button><button type="button" class="held-x" data-held-x="${l[i].id}" aria-label="${i + 1}번째 사진 지우기">✕</button></span>` : '<i></i>').join('')}</p></div>`;

export function photoUseHTML() {
  const u = $s.photoUse; if (!u) return '';
  const l = held(), full = l.length >= HELD_MAX, n = u.uses.length;
  return `<div class="pu"><img class="pu-img" src="${urlOf(u.item)}" alt="찍은 사진">
  <div class="pu-use" role="group" aria-label="쓸 곳">${shown().map(([k, , name]) => { const why = whyNot(k, u.item), on = u.uses.includes(k); return `<button type="button" class="${on ? 'on' : ''}${why ? ' off' : ''}" data-pu="${k}" aria-pressed="${on}" ${why ? 'aria-disabled="true"' : ''}><span>${name}${why ? `<small>${why}</small>` : ''}</span>${on ? '<i aria-hidden="true">✓</i>' : ''}</button>`; }).join('')}</div>
  ${u.kept || full ? keepHTML(l, u.kept ? u.item.id : '') : ''}
  <div class="pu-act${u.kept ? ' one' : ''}">${u.kept ? '' : `<button type="button" class="button secondary" data-pu-later ${full ? 'disabled' : ''}>${full ? `${HELD_MAX}장 꽉 참` : '나중에 고르기'}</button>`}<button type="button" class="button" data-pu-go ${n ? '' : 'disabled'}>${n > 1 ? `${n}곳에 쓰기` : n ? '쓰기' : '쓸 곳 고르기'}</button></div></div>`;
}
function openUse(item, {kept = false, uses = []} = {}) {
  $s.photoUse = {item, kept, uses}; $s.modal = 'photo-use'; $f.render();
  if (!kept) { $s.sheetDirty = true; $s.dirtyModal = 'photo-use'; } // 그냥 닫으면 찍은 사진이 사라지므로 한 번 묻는다
}
export function openLogCamera() {
  held();
  openSnapCamera(async (file, {uses = [], cam = true} = {}) => {
    const item = {id: `p${Date.now().toString(36)}`, at: Date.now(), cam, blob: file}; let ok = uses.filter(k => !whyNot(k, item));
    // 방이 없는 사람에게는 메이트가 기본이 아니다
    if (ok.includes('mate') && !await hasRooms().catch(() => false)) ok = ok.filter(k => k !== 'mate');
    if (ok.length) run(item, ok); else openUse(item);
  }, {chips: shown().map(([k, short]) => { const why = whyNot(k); return [k, short, why, k === 'mate' && !why]; }), torch: true}); // 6.0.3 대표님: 메잇로그가 기본
}

// ── 고른 곳으로 보내기 ──
function run(item, uses) {
  $s.photoQ = {file: new File([item.blob], `mylogue-${item.at}.${item.blob.type === 'image/webp' ? 'webp' : 'jpg'}`, {type: item.blob.type}), at: item.at, item, uses: planUses(uses)};
  $s.photoUse = null; $s.modal = null; $s.sheetDirty = false; $s.coach.setMode(false); $f.render();
}
let stepping = false;
// 그릴 때마다 불린다: 열려 있는 창·메이트 올리기가 끝났으면 다음 곳을 연다
export async function photoNext() {
  const q = $s.photoQ, m = $s.mate;
  if (!q || stepping || $s.modal || ($s.page === 'mate' && (m?.cap || m?.view === 'cam'))) return;
  stepping = true;
  const k = q.uses.shift(); if (!q.uses.length) $s.photoQ = null;
  try {
    if (k === 'mate') { /* 6.0.3 나머지 쓸 곳은 확인 화면의 스위치로 넘긴다 */const rest = q.uses; $s.photoQ = null; if (await postFile(q.file, q.at, rest, !!q.item.cam) === false) { if (await giveBack(q.item, rest)) $f.render(); $f.toast('먼저 메잇로그 방을 하나 만들어 주세요(내 방도 돼요). 사진은 남겨 뒀어요.'); } }
    else if (k === 'body') { Object.assign($s, {bodyKind: 'scale', bodyDate: null, inbodyPrefill: null, bodyEditId: null, bodyPreset: null, modal: 'body'}); $f.render(); await $f.scaleFromFile(q.file); }
    else if (k) await chatWithFile(q.file, k === 'meal' ? ['이 사진의 음식을 기록해 줘', q.line].filter(Boolean).join('. ') : '', k === 'meal');
  } catch (e) { if (await giveBack(q.item, [k, ...q.uses])) $f.render(); $f.toast(e.message || '사진을 쓰지 못했어요.'); }
  stepping = false; if ($s.photoQ) photoNext();
}

export async function photoClick(t) {
  const d = t.dataset || {};
  if (d.camOpen !== undefined) { openLogCamera(); return true; }
  if (d.heldOpen !== undefined) { openUse(held().at(-1), {kept: true}); return true; }
  const u = $s.photoUse; if ($s.modal !== 'photo-use' || !u) return false;
  if (d.pu) { const why = whyNot(d.pu, u.item); if (why) { $f.toast(why); return true; } u.uses = u.uses.includes(d.pu) ? u.uses.filter(x => x !== d.pu) : [...u.uses, d.pu]; $f.render(); return true; }
  if (d.heldPick) { const it = held().find(x => x.id === d.heldPick); if (it && u.kept) { u.item = it; u.uses = u.uses.filter(k => !whyNot(k, it)); $f.render(); } return true; }
  if (d.heldX) {
    if (!await changeHeld(l => l.filter(x => x.id !== d.heldX))) return true; const rest = held();
    if (u.kept && u.item.id === d.heldX) { if (rest.length) { u.item = rest.at(-1); u.uses = u.uses.filter(k => !whyNot(k, u.item)); } else { $s.photoUse = null; $s.modal = null; } }
    $f.render(); return true;
  }
  if (d.puLater !== undefined) { held(); if (!await changeHeld(l => addHeld(l, u.item))) { $f.render(); return true; } { $s.sheetDirty = false; $s.photoUse = null; $s.modal = null; $s.page = 'home'; $s.coach.setMode(false); $f.render(); } return true; }
  if (d.puGo !== undefined) { if (!u.uses.length) return true; if (u.kept && !await changeHeld(l => l.filter(x => x.id !== u.item.id))) return true; run(u.item, u.uses); return true; }
  return false;
}
