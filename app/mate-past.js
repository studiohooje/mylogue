// 6.12.0 메잇로그에 앨범 사진 올리기: 시각 도장 없이 올라가고(도장 = 그 자리에서 찍은 사진), 먹은 때는 골라도 되고 안 골라도 된다.
// 글의 text 칸에 'at1:날짜|끼니'로 남긴다(사진 글은 text를 화면에 쓰지 않아 예전 앱에서도 그냥 사진으로 보임 · 규칙 그대로).
// 이 파일은 app.js를 import하지 않는다.
import {scopedKey} from './storage-scope.js';

export const SLOT_AT = {아침: '08:00', 점심: '12:30', 저녁: '18:30', 간식: '15:00'};
const p2 = n => String(n).padStart(2, '0');
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const back = (now, n) => { const d = new Date(now); d.setDate(d.getDate() - n); return ymd(d); };

// 한마디(6.12.0)는 앨범 사진이면 둘째 줄, 찍은 사진이면 'cp1:' 뒤에
export const CAP_MAX = 100;
const capOf = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, CAP_MAX);
export const pastText = ({date = '', slot = ''} = {}, cap = '') => `at1:${date}|${slot}${capOf(cap) ? `\n${capOf(cap)}` : ''}`;
export const shotText = cap => capOf(cap) ? `cp1:${capOf(cap)}` : '';
export const plainText = text => String(text || '').replace(/^(?:cp1:|at1:[^|\n]*\|[^\n]*\n?)/, '');
export const captionOf = p => p?.kind === 'photo' && /^(cp1|at1):/.test(String(p.text || '')) ? capOf(plainText(p.text)) : '';
// 앨범 사진이면 {date, slot}, 그 자리에서 찍은 사진이면 null
export function pastOf(p){
  const m = p?.kind === 'photo' && /^at1:([^|\n]*)\|([^\n]*)(?:\n|$)/.exec(String(p.text || ''));
  return m ? {date: DAY.test(m[1]) ? m[1] : '', slot: SLOT_AT[m[2]] ? m[2] : ''} : null;
}
// 먹은 시각(ms). 아무것도 안 골랐으면 null. 끼니만 골랐는데 아직 오지 않은 때면 어제로, 앞으로의 시각은 지금으로
export function pastAt({date = '', slot = ''} = {}, now = Date.now()){
  if(!date && !slot) return null;
  const at = d => new Date(`${d}T${SLOT_AT[slot] || '12:30'}:00`).getTime();
  const t = at(date || ymd(now));
  return !date && t > now ? at(back(now, 1)) : Math.min(t, now);
}
// 올릴 때 끼니만 골랐으면 날짜를 그때로 정해 둔다(며칠 뒤 가져와도 그날로)
export const pinPast = (w, now = Date.now()) => w.slot && !w.date ? {...w, date: ymd(pastAt(w, now))} : w;
const md = date => { const d = new Date(`${date}T12:00:00`); return `${d.getMonth() + 1}.${d.getDate()} ${'일월화수목금토'[d.getDay()]}`; };
export const pastLabel = ({date = '', slot = ''} = {}) => [date && md(date), slot].filter(Boolean).join(' ') || '지난 사진';
// AI에게 알려 줄 먹은 때
export function pastLine(w, now = Date.now()){
  const at = pastAt(w, now); if(at == null) return '지난 사진이에요. 언제 먹었는지는 몰라요.';
  const d = new Date(at);
  return `${ymd(at)} ${p2(d.getHours())}:${p2(d.getMinutes())}에 먹은 거예요(지난 사진${w.slot ? '' : ', 시각은 대략'}).`;
}
// kind: 'food' 먹은 날·언제쯤 / 'scale' 잰 날
export function pastRowsHTML(w = {}, kind = 'food', now = Date.now()){
  const days = [['오늘', ymd(now)], ['어제', back(now, 1)]], other = w.date && !days.some(d => d[1] === w.date);
  const pill = (attr, on, l) => `<button type="button" class="${on ? 'active' : ''}" aria-pressed="${on}" ${attr}>${l}</button>`;
  const name = kind === 'scale' ? '잰 날' : '먹은 날';
  return `<div class="mate-kindrow"><span>${name}</span><div class="seg" role="group" aria-label="${name}(선택)">${days.map(([l, v]) => pill(`data-mate-ateday="${v}"`, w.date === v, l)).join('')}<label class="mate-atepick${other ? ' active' : ''}">${other ? md(w.date) : '다른 날'} ▾<input type="date" id="mate-atein" max="${ymd(now)}" value="${other ? w.date : ''}" aria-label="${name} 고르기"></label></div></div>${kind === 'scale' ? '' : `<div class="mate-kindrow"><span>언제쯤</span><div class="seg" role="group" aria-label="언제쯤(선택)">${Object.keys(SLOT_AT).map(k => pill(`data-mate-ateslot="${k}"`, w.slot === k, k)).join('')}</div></div>`}`;
}

// 사진에 남아 있는 찍은 때(JPEG EXIF DateTimeOriginal) → {date, slot}. 없거나 이상하면 null(카톡으로 받은 사진·화면 캡처 등)
export function exifTaken(buf, now = Date.now()){
  try{
    const v = new DataView(buf); if(v.getUint16(0) !== 0xffd8) return null;
    for(let p = 2; p + 4 < v.byteLength && v.getUint8(p) === 0xff; p += 2 + v.getUint16(p + 2)){
      if(v.getUint8(p + 1) === 0xda) return null;
      if(v.getUint8(p + 1) !== 0xe1 || v.getUint32(p + 4) !== 0x45786966) continue;
      const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
      const find = (ifd, tag) => { for(let i = 0, n = u16(ifd); i < n; i++) if(u16(ifd + 2 + i * 12) === tag) return u32(ifd + 2 + i * 12 + 8); return 0; };
      const sub = find(u32(4), 0x8769), at = sub && find(sub, 0x9003); if(!at) return null;
      const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(String.fromCharCode(...new Uint8Array(buf, t + at, 19))); if(!m) return null;
      const date = `${m[1]}-${m[2]}-${m[3]}`, ms = new Date(`${date}T${m[4]}:${m[5]}:00`).getTime();
      if(!(ms <= now) || m[1] < '2000' || ymd(ms) !== date) return null; // 시계가 틀린 사진
      const h = +m[4]; return {date, slot: h >= 5 && h < 10 ? '아침' : h >= 10 && h < 15 ? '점심' : h >= 17 && h < 22 ? '저녁' : '간식'};
    }
  }catch{} // 잘린 파일
  return null;
}
export const takenOf = async file => exifTaken(await file.slice(0, 262144).arrayBuffer().catch(() => new ArrayBuffer(0)));

export const PAST_AT_ONCE = 5;
// 하루 10장(서버 MATE_DAILY_ALBUM과 같게, 자정 기준). 여러 방에 올려도 사진 한 장은 한 번
export const PAST_PER_DAY = 10;
const KEY = () => scopedKey('mylogue.matePastDay');
const read = () => { try{ const v = JSON.parse(globalThis.localStorage?.getItem(KEY()) || 'null'); return v?.date === ymd(Date.now()) ? v.used : 0; }catch{ return 0; } };
export const pastLeft = () => Math.max(0, PAST_PER_DAY - read());
export function usePast(all = false){ try{ globalThis.localStorage?.setItem(KEY(), JSON.stringify({date: ymd(Date.now()), used: all ? PAST_PER_DAY : read() + 1})); }catch{} }
export const PAST_WHY = `앨범 사진은 오늘 ${PAST_PER_DAY}장을 다 올렸어요`;
