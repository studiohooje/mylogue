// 5.13.27 대표님: "두 명이 쓰는데 무료 한도 근처까지?" — 추측 말고 기기마다 어떤 기능이 서버에서 몇 건 읽었는지 센다.
// 이 기기의 오늘 숫자를 localStorage에 쌓고, 가끔(10분에 한 번·화면을 떠날 때) 내 계정 아래 readMeter에 올린다. 관리자 화면에서 기기별로 본다.
// Firestore 요금 기준: 문서 1개 = 읽기 1, 결과가 없는 조회도 1. 이 파일은 app.js·firebase를 import하지 않는다.
const KEY = 'mylogue.readMeter', DEV = 'mylogue.deviceId';
const ls = globalThis.localStorage;
const pad = n => String(n).padStart(2, '0');
export const meterDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function deviceId(){
  let id = ''; try{ id = ls?.getItem(DEV) || ''; }catch{}
  if(!id){ id = Math.random().toString(36).slice(2, 10); try{ ls?.setItem(DEV, id); }catch{} }
  return id;
}
export function deviceLabel(ua = globalThis.navigator?.userAgent || ''){
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '기타';
  const app = /wv\)|Capacitor/.test(ua) ? '앱' : '웹';
  return `${os} ${app}`;
}
export function readMeter(now = new Date()){
  let m = null; try{ m = JSON.parse(ls?.getItem(KEY) || 'null'); }catch{}
  const day = meterDay(now);
  return m && m.day === day && m.c ? m : {day, c: {}, sent: 0};
}
export function meter(tag, n = 1, now = new Date()){
  const m = readMeter(now); m.c[tag] = (m.c[tag] || 0) + Math.max(1, Number(n) || 0);
  try{ ls?.setItem(KEY, JSON.stringify(m)); }catch{}
}
// 조회 결과(snapshot)를 받아 문서 수만큼(없으면 1) 센다
export const meterSnap = (snap, tag) => { meter(tag, snap?.size ?? snap?.docs?.length ?? 1); return snap; };
export const meterDoc = (snap, tag) => { meter(tag, 1); return snap; };
export const meterTotal = c => Object.values(c || {}).reduce((a, b) => a + (Number(b) || 0), 0);
// 올릴 게 있나: 지난번 올린 뒤 늘었고 10분이 지났거나(force면 바로)
export function meterDue(force = false, now = Date.now()){
  const m = readMeter(new Date(now)), t = meterTotal(m.c);
  return t > (m.sentTotal || 0) && (force || now - (m.sent || 0) >= 10 * 60e3) ? m : null;
}
export function meterSent(m, now = Date.now()){
  const cur = readMeter(new Date(now)); if(cur.day !== m.day) return;
  cur.sent = now; cur.sentTotal = meterTotal(m.c);
  try{ ls?.setItem(KEY, JSON.stringify(cur)); }catch{}
}
export const TAG_LABEL = {sync: '기록 맞추기(바뀐 것)', syncFull: '기록 맞추기(전체)', syncTx: '기록 보내기 확인', account: '계정·동의', mate: '메이트', catalog: '공용 도감', popularity: '인기 순위', admin: '관리자 목록', coach: '코치로그', tag: '마이태그', other: '기타'};
