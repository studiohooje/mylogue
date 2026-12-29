// 5.13.34 대표님: 서버가 보내는 알림(웹 푸시) — 휴식 끝 예약, 메이트 사진 알림, 방마다 끄기.
// 알림 내용은 서버의 받은 알림함에 두고, 푸시가 오면 서비스워커(sw.js)가 가져가 띄운다. 앱이 화면에 있으면 띄우지 않는다.
// 이 파일은 app.js를 import하지 않는다.
import {VAPID_PUBLIC} from './push-config.js';
import {aiWorkerUrl} from './ai-config.js';
import {firestoreContext} from './ai-drafts.js';

const KEY = 'mylogue.push';
const st = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const u8 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
// 7.0.0 준비: 설치 앱(안드로이드·아이폰)은 웹 푸시 대신 FCM 기기 표('fcm:표')를 같은 서버 길로 등록한다.
const capNative = () => !!globalThis.Capacitor?.isNativePlatform?.() && !!globalThis.Capacitor?.isPluginAvailable?.('FirebaseMessaging');
let fm = null; const msg = () => (fm ||= globalThis.Capacitor.registerPlugin('FirebaseMessaging'));
async function nativeEndpoint(ask){
  let p = await msg().checkPermissions();
  if(p.receive !== 'granted' && p.receive !== 'denied'){ if(!ask) return null; p = await msg().requestPermissions(); }
  if(p.receive !== 'granted') return null;
  const {token} = await msg().getToken();
  return token ? 'fcm:' + token : null;
}
let tapHooked = false; // 알림을 눌러 들어오면 그 화면으로(웹 푸시의 url과 같음)
function hookTap(){ if(tapHooked) return; tapHooked = true; msg().addListener('notificationActionPerformed', e => { globalThis.dispatchEvent?.(new CustomEvent('mylogue-open', {detail: tapHash(e?.notification?.data || {})})); }).catch(() => {}); }
// sw.js notificationclick과 같은 규칙: 메이트 → 그 방, 식사 → 그 끼니 입력, 휴식 끝 → 하던 운동, 그 밖엔 url의 #화면
export function tapHash({tag = '', url = ''} = {}){ const room = /^mylogue-mate-(.+)$/.exec(tag), meal = /^mylogue-meal-([a-z]+)$/.exec(tag); if(room) return `#mate-room-${encodeURIComponent(room[1])}`; if(meal) return `#meal-${meal[1]}`; if(tag === 'mylogue-rest') return '#live'; const h = String(url).includes('#') ? String(url).slice(String(url).indexOf('#')) : ''; return h.replace(/^#(home|body|food|workout|analysis|calendar|settings|mate)$/, '#go-$1'); }
export const pushSupported = () => capNative() || !!(VAPID_PUBLIC && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && 'PushManager' in window && globalThis.Notification);
export const pushOn = () => capNative() ? !!st().hash : pushSupported() && Notification.permission === 'granted' && !!st().hash;
async function call(path, body) {
  const tok = await (await firestoreContext()).user.getIdToken();
  const r = await fetch(`${aiWorkerUrl().replace(/\/$/, '')}/${path}`, {method: 'POST', headers: {'content-type': 'application/json', authorization: `Bearer ${tok}`}, body: JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error || '알림 서버에 연결하지 못했어요.');
  return j;
}
// 알림 허용 + 이 기기 구독(ask=false면 이미 허용한 경우만). 성공하면 기기 열쇠(해시)
export async function ensurePush({ask = false} = {}) {
  if (capNative()) { const ep = await nativeEndpoint(ask).catch(() => null); if (!ep) return null; hookTap(); const s = st(); if (s.endpoint !== ep || !s.hash || Date.now() - (s.at || 0) > 7 * 864e5) { const r = await call('push/subscribe', {endpoint: ep}); save({...s, endpoint: ep, hash: r.hash, mutes: r.mutes || [], at: Date.now()}); } return st().hash; }
  if (!pushSupported() || Notification.permission === 'denied') return null;
  if (Notification.permission === 'default') { if (!ask) return null; if (await Notification.requestPermission() !== 'granted') return null; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: u8(VAPID_PUBLIC)});
  const s = st();
  if (s.endpoint !== sub.endpoint || !s.hash || Date.now() - (s.at || 0) > 7 * 864e5) {
    const r = await call('push/subscribe', {endpoint: sub.endpoint});
    save({...s, endpoint: sub.endpoint, hash: r.hash, mutes: r.mutes || [], at: Date.now()});
  }
  return st().hash;
}
// 휴식 끝: 서버에 '이 시각에 보내 줘'(같은 기기에서 다시 맡기면 덮어씀)
export async function pushRest(atMs, body) { try { const h = await ensurePush(); if (h) await call('push/rest', {hash: h, at: Math.round(atMs), body}); } catch (e) { console.warn('휴식 알림 예약 실패', e?.message || e); } }
export async function cancelPushRest() { try { const h = st().hash; if (h) await call('push/rest', {hash: h, cancel: true}); } catch {} }
// 메이트: 사진을 올렸다고 방 사람들에게(서버가 방 사람인지 확인)
export async function pushMate(roomId, kind = 'photo', extra = {}) { try { let from = 0; for (let i = 0; i < 3; i++) { const r = await call('push/mate', {roomId, kind, ...extra, from}); if (!r?.next) break; from = r.next; } } catch (e) { console.warn('메이트 알림 실패', e?.message || e); } } // 6.2.8 큰 방은 20대씩(최대 60대)
export const roomMuted = id => (st().mutes || []).includes(id);
export async function setRoomMute(id, off) {
  if (!off && !(await ensurePush({ask: true}))) throw Error('알림을 허용해야 받을 수 있어요. 휴대폰 설정에서 마이로그 알림을 켜 주세요.');
  await call('push/mute', {roomId: id, off: !!off});
  const s = st(); s.mutes = [...new Set([...(s.mutes || []).filter(x => x !== id), ...(off ? [id] : [])])]; save(s);
}

// 5.13.36 알림 상태 한 줄 · 알림 시험 · 식사 기록 알림
export function pushState(){
  if(capNative()) return st().hash ? 'on' : 'ask';
  if(!VAPID_PUBLIC) return 'off';
  if(typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !globalThis.Notification) return /iPhone|iPad/.test(globalThis.navigator?.userAgent || '') ? 'ios' : 'unsupported';
  if(Notification.permission === 'denied') return 'denied';
  if(Notification.permission === 'default' || !st().hash) return 'ask';
  return 'on';
}
export async function pushTest(){ const h = await ensurePush({ask: true}); if(!h) throw Error('알림을 허용해야 시험할 수 있어요.'); await call('push/test', {hash: h}); }
const MKEY = 'mylogue.push.meal';
// 켠 끼니는 다음 알림 시각을 서버에 맡기고(바뀔 때만), 끈 끼니는 취소. nextAt(slot) → ms|null
export async function syncMealPush(enabled = {}, nextAt){
  if(!pushOn()) return;
  let prev = {}; try{ prev = JSON.parse(localStorage.getItem(MKEY) || '{}') || {}; }catch{}
  const h = st().hash, out = {...prev};
  for(const slot of ['breakfast', 'lunch', 'dinner']){
    const want = enabled[slot] ? nextAt(slot) : null;
    if(want && prev[slot] !== want){ try{ await call('push/meal', {hash: h, slot, at: want}); out[slot] = want; }catch(e){ console.warn(e?.message || e); } }
    else if(!want && prev[slot]){ try{ await call('push/meal', {hash: h, slot, cancel: true}); delete out[slot]; }catch{} }
  }
  try{ localStorage.setItem(MKEY, JSON.stringify(out)); }catch{}
}

// 5.13.45 영양제 묶음 알림: 켠 묶음은 서버에 맡기고(시각·이름이 바뀔 때만), 끈 묶음은 취소. 서버가 매일 그 시각 + 안 누르면 30분 뒤 한 번.
const SKEY = 'mylogue.push.supp';
export async function syncSuppPush(list = []){
  if(!pushOn()) return;
  let prev = {}; try{ prev = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; }catch{}
  const h = st().hash, out = {...prev}, want = new Map(list.map(x => [x.id, x]));
  for(const [id, x] of want){ if(prev[id] !== x.sig){ try{ await call('push/supp', {hash: h, id, at: x.at, body: x.body}); out[id] = x.sig; }catch(e){ console.warn(e?.message || e); } } }
  for(const id of Object.keys(prev)) if(!want.has(id)){ try{ await call('push/supp', {hash: h, id, cancel: true}); delete out[id]; }catch{} }
  try{ localStorage.setItem(SKEY, JSON.stringify(out)); }catch{}
}
// '먹었어요'를 누르면 그 회차(오늘 그 시각)의 30분 뒤 알림은 보내지 않게
export async function suppDonePush(id, doneAt){ if(!pushOn()) return; let prev = {}; try{ prev = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; }catch{} if(!prev[id]) return; await call('push/supp', {hash: st().hash, id, done: true, doneAt}); }

// 6.15.0 일정 알림: 울릴 시각 목록을 맡긴다(바뀔 때만). list = [{id, ats:[ms], body}]
const EKEY = 'mylogue.push.event';
let evJob = Promise.resolve();
export const syncEventPush = list => evJob = evJob.then(async () => {
  if(!pushOn()) return;
  let prev = {}; try{ prev = JSON.parse(localStorage.getItem(EKEY) || '{}') || {}; }catch{}
  const h = st().hash, out = {...prev}, want = new Map(list.map(x => [x.id, x]));
  for(const [id, x] of want){ const sig = `${x.ats.join()}|${x.body}`; if(prev[id] !== sig){ try{ await call('push/event', {hash: h, id, ats: x.ats, body: x.body}); out[id] = sig; }catch(e){ console.warn(e?.message || e); } } }
  for(const id of Object.keys(prev)) if(!want.has(id)){ try{ await call('push/event', {hash: h, id, cancel: true}); delete out[id]; }catch{} }
  try{ localStorage.setItem(EKEY, JSON.stringify(out)); }catch{}
}).catch(() => {});

// 5.13.59 F-01·F-22: 계정 삭제(all) 또는 로그아웃(이 기기만) — 서버의 알림 구독·받은 알림함을 지우고 이 기기 구독도 푼다
export async function forgetPush({all = false} = {}) {
  const s = st();
  let supps = []; try { supps = Object.keys(JSON.parse(localStorage.getItem(SKEY) || '{}') || {}); } catch {} // 6.10.5 덱스 5차 07: 맡긴 영양제 알림도 같이 취소
  let events = []; try { events = Object.keys(JSON.parse(localStorage.getItem(EKEY) || '{}') || {}); } catch {}
  try { if (all || s.hash) await call('push/forget', all ? {supps, events} : {hash: s.hash, supps, events}); } catch (e) { console.warn('알림 구독 지우기 실패', e?.message || e); }
  try { const reg = await navigator.serviceWorker?.getRegistration?.(); const sub = await reg?.pushManager?.getSubscription?.(); await sub?.unsubscribe?.(); } catch {}
  try { localStorage.removeItem(KEY); localStorage.removeItem(MKEY); localStorage.removeItem(SKEY); localStorage.removeItem(EKEY); } catch {}
}
