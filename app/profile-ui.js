// 내 프로필 창의 누르기·적기·사진 자르기. 그림과 테두리는 누르면 바로 저장된다(대표님 2026-12-30 목업).
// 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {cloudState} from './cloud-sync.js';
import {isPlus} from './plan.js';
import {CROP, COACH_TITLES, cropStyle, profileEditHTML, profileOf, PROFILE_TITLE, TAG_HINT, setProfile} from './profile.js';
import {nameProblem, newTag, myTagCached, loadMyTag, tagAvailable, setMyTag} from './mytag.js';
import {syncFaces, syncMateName} from './mate-cloud.js';
import {openSnapCamera} from './snap-camera.js';

const tagReady = () => cloudState.approval === 'approved' && !!cloudState.user;
const rooms = () => $s.mate?.rooms || [];
const save = patch => { $s.db = $f.save(setProfile($s.db, patch)); syncFaces(rooms(), $s.db).catch(() => {}); };
function go(view, more = {}){
  if($s.pfEdit?.crop) URL.revokeObjectURL($s.pfEdit.crop.url);
  $s.pfEdit = {view, ...more}; $s.sheetDirty = false; $f.render();
}
export function openProfile(view = 'main'){
  $s.modal = 'profile-edit'; view === 'tag' && tagReady() ? openTag() : go('main');
  if(tagReady()) loadMyTag().then(() => { if($s.pfEdit?.view === 'main') $f.render(); }).catch(() => {});
}
const openTag = () => go('tag', {value: myTagCached(), msg: '', ok: false});
export const profileSheet = () => [PROFILE_TITLE[$s.pfEdit.view], profileEditHTML($s.pfEdit, $s.db, {user: cloudState.user, plus: isPlus(), coach: !!$s.coach?.allowed?.(), tagReady: tagReady(), tag: myTagCached()})];
// 안쪽 창의 ×는 내 프로필로 돌아간다
export function profileClose(){ if($s.modal !== 'profile-edit' || !$s.pfEdit || $s.pfEdit.view === 'main') return false; go('main'); return true; }

export function profileClick(t){
  if(t.id === 'profile-open'){ openProfile(); return true; }
  const st = $s.pfEdit, d = t.dataset; if(!st || $s.modal !== 'profile-edit') return false;
  if(d.pfAvatar){ save({avatar: {id: d.pfAvatar}, photo: ''}); $f.render(); return true; }
  if(d.pfRing !== undefined){ if(isPlus()){ save({ring: d.pfRing}); $f.render(); } else if(d.pfRing) $f.toast('플러스에서 고를 수 있어요.'); return true; }
  if(d.pfView === 'name') go('name', {value: String($s.db.settings?.profile?.nickname || '')});
  else if(d.pfView === 'tag') openTag();
  else if(d.pfView === 'title'){ const v = String($s.db.settings?.profile?.coachTag?.title || ''), own = v && !COACH_TITLES.includes(v); go('title', {title: own ? '@custom' : v, custom: own ? v : ''}); }
  else if(d.pfTitle !== undefined){ st.title = d.pfTitle; $f.render(); }
  else if(t.id === 'pf-cam') openSnapCamera(startCrop, {title: '프로필 사진', album: true, front: true});
  else if(t.id === 'pf-save') saveView(st).catch(e => $f.toast(e.message || '저장하지 못했어요.'));
  else return false;
  return true;
}
async function saveView(st){
  if(st.busy) return;
  if(st.view === 'name'){ const v = document.getElementById('pf-in').value.trim().slice(0, 20), bad = nameProblem(v); if(bad) throw Error(bad); save({nickname: v}); syncMateName(rooms()); }
  if(st.view === 'title'){ const v = (st.title === '@custom' ? st.custom : st.title).trim().slice(0, 10), bad = nameProblem(v); if(bad) throw Error(bad); save({coachTag: {name: '', title: v}}); }
  if(st.view === 'tag'){ st.busy = true; try{ await setMyTag(document.getElementById('pf-in').value); }finally{ st.busy = false; } }
  if(st.view === 'crop'){ st.busy = true; try{ save({photo: cropPhoto(st.crop)}); }finally{ st.busy = false; } }
  if($s.pfEdit === st) go('main');
}

let checkAt = 0;
function checkTag(st, value){
  const mine = ++checkAt, show = (msg, ok) => { if($s.pfEdit !== st || mine !== checkAt) return; st.msg = msg; st.ok = ok; const p = document.getElementById('pf-msg'), b = document.getElementById('pf-save'); if(p){ p.textContent = msg || TAG_HINT; p.className = msg ? (ok ? 'ok' : 'bad') : ''; } if(b) b.disabled = !ok; };
  st.value = value; show('', false); if(!value) return;
  setTimeout(() => { if(mine === checkAt && $s.pfEdit === st) tagAvailable(value).then(r => show(r.msg, r.ok)).catch(() => show('확인하지 못했어요. 인터넷 연결을 봐 주세요.', false)); }, 400);
}

// ---- 사진 자르기: 끌어서 옮기고, 두 손가락이나 막대로 크기를 맞춘다
const fit = c => { c.z = Math.min(4, Math.max(1, c.z)); c.s = CROP / Math.min(c.w, c.h) * c.z; const mx = (c.w * c.s - CROP) / 2, my = (c.h * c.s - CROP) / 2; c.x = Math.min(mx, Math.max(-mx, c.x)); c.y = Math.min(my, Math.max(-my, c.y)); return c; };
export const cropBox = c => { const side = CROP / c.s; return {x: (c.w - side) / 2 - c.x / c.s, y: (c.h - side) / 2 - c.y / c.s, side}; };
export const newCrop = (url, w, h) => fit({url, w, h, z: 1, x: 0, y: 0});
export function moveCrop(c, dx, dy, zoom = 1){ const was = c.z; c.z *= zoom; c.z = Math.min(4, Math.max(1, c.z)); const k = c.z / was; c.x = c.x * k + dx; c.y = c.y * k + dy; return fit(c); }
const loadImage = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('사진을 열 수 없어요. 다른 사진을 골라 주세요.')); i.src = url; });
async function startCrop(file){
  if($s.modal !== 'profile-edit') return;
  const url = URL.createObjectURL(file);
  try{ const i = await loadImage(url); go('crop', {crop: newCrop(url, i.naturalWidth, i.naturalHeight)}); }
  catch(e){ URL.revokeObjectURL(url); $f.toast(e.message); }
}
function cropPhoto(c){
  const b = cropBox(c), cv = document.createElement('canvas'); cv.width = cv.height = 192;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 192, 192); x.drawImage(document.getElementById('pf-crop-img'), b.x, b.y, b.side, b.side, 0, 0, 192, 192);
  return cv.toDataURL('image/jpeg', 0.8);
}
const paint = c => { const i = document.getElementById('pf-crop-img'), z = document.getElementById('pf-zoom'); if(i) i.style.cssText = cropStyle(c); if(z) z.value = c.z; };

if(globalThis.document?.addEventListener){
  const on = (k, f, o) => document.addEventListener(k, e => { if($s.modal === 'profile-edit' && $s.pfEdit) f(e, $s.pfEdit); }, o), fingers = new Map();
  on('change', e => { const f = e.target.id === 'pf-photo' && e.target.files?.[0]; if(f) startCrop(f); });
  on('input', (e, st) => {
    if(e.target.id === 'pf-zoom' && st.crop){ moveCrop(st.crop, 0, 0, Number(e.target.value) / st.crop.z); paint(st.crop); }
    else if(e.target.id !== 'pf-in') return;
    else if(st.view === 'tag'){ const v = newTag(e.target.value); if(e.target.value !== v) e.target.value = v; checkTag(st, v); }
    else if(st.view === 'title'){ st.custom = e.target.value; const p = document.querySelector('.pfx-pv'); if(p) p.textContent = `${profileOf($s.db, cloudState.user).name} ${st.custom}`.trim(); }
    else st.value = e.target.value;
  });
  on('keydown', e => { if(e.key === 'Enter' && !e.isComposing && e.target.id === 'pf-in'){ e.preventDefault(); document.getElementById('pf-save')?.click(); } });
  on('pointerdown', e => { if(!e.target.closest?.('#pf-crop')) return; e.target.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
  on('pointermove', (e, st) => {
    const p = fingers.get(e.pointerId); if(!p || !st.crop) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], far = q => Math.hypot(q[0] - other[0], q[1] - other[1]), now = [e.clientX, e.clientY], share = other ? 2 : 1;
    moveCrop(st.crop, (now[0] - p[0]) / share, (now[1] - p[1]) / share, other && far(p) ? far(now) / far(p) : 1); fingers.set(e.pointerId, now); paint(st.crop);
  });
  for(const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => fingers.delete(e.pointerId));
}
