// 5.21.0 대표님(목업 확정 2026-12-17, mockups/hero5-2026-12-17/r3): 홈 히어로 = 하루의 아치 + 가운데 꽃.
// - 꽃잎은 기록 '개수'가 아니라 '종류'(수치·식사·운동, 켜 둔 것만). 종류마다 한 번 기록하면 그 꽃잎이 열린다.
//   같은 종류를 더 기록하면 안쪽 겹이 늘어난다(최대 3겹, 보너스일 뿐 모자람 표시 없음).
// - 기록 전 꽃잎은 닫힌 봉오리. 빛·숨쉬기는 모든 꽃잎이 다 열렸을 때만. 열리는 순간 한 번 빛 고리.
// - 의도적 휴식은 운동 꽃잎을 채운다(표시는 보통 운동과 같음). 장기 휴식 날은 운동 꽃잎이 없다(rest-rules tracksOn).
// - 아래 '이번 주 꽃밭': 선택한 날까지 7일의 작은 꽃. 점수·숫자 없음.
// 이 파일은 app.js를 import하지 않는다.
import {dayRecords, rhythmFor, inRhythm, nowHour, HALO_COLORS as C} from './halo.js';
import {tracksOn} from './rest-rules.js';

const L = {body:'수치', meal:'식사', workout:'운동'};
const pad = n => String(n).padStart(2, '0');
const hm = t => `${pad(Math.floor(t))}:${pad(Math.round((t % 1) * 60) % 60)}`;
const f1 = v => v.toFixed(1);
const shift = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

const P = 'M0 0 Q-15 -14 0 -30 Q15 -14 0 0';
export function petalSVG(k, n, ang, full){
 if(!n) return `<g transform="rotate(${ang})"><path d="M0 0 Q-6 -11 0 -21 Q6 -11 0 0" fill="${C[k]}" fill-opacity=".38" stroke="${C[k]}" stroke-opacity=".7" stroke-width=".8"/><path d="M0 -3 Q-2 -11 0 -18" stroke="#ffffff55" stroke-width=".8" fill="none"/></g>`;
 const inner = [1, 2].filter(i => n > i).map(i => `<path d="${P}" transform="scale(${(1 - i * 0.24).toFixed(2)})" fill="#ffffff${i === 1 ? '38' : '55'}"/>`).join('');
 return `<g transform="rotate(${ang})"${full ? ` style="filter:drop-shadow(0 0 6px ${C[k]}aa)"` : ''}><path d="${P}" fill="${C[k]}" stroke="#ffffffaa" stroke-width=".8"/>${inner}</g>`;
}
const angles = n => n === 3 ? [-58, 0, 58] : n === 2 ? [-32, 32] : [0];

// 하루 상태: 켜 둔 종류별 기록 수
export function dayBloom(db, date, baseTracks){
 const tracks = ['body', 'meal', 'workout'].filter(k => tracksOn(db, date, baseTracks).includes(k));
 const recs = dayRecords(db, date);
 const n = Object.fromEntries(tracks.map(k => [k, recs.filter(r => r.kind === k).length]));
 return {tracks, recs, n, full: tracks.length > 0 && tracks.every(k => n[k] > 0)};
}

let seq = 0;
const fullSeen = new Map();
export function bloomHeroHTML({db, date, now = new Date(), tracks, phase = null, voiceTitle = '', toggleHTML = ''}){
 const b = dayBloom(db, date, tracks), rh = rhythmFor(db, date), nh = nowHour(date, now), id = `hb${++seq}`;
 const prev = fullSeen.get(date); fullSeen.set(date, b.full);
 const burst = prev === false && b.full;
 const span = Math.max(1, rh.end - rh.start), u = t => Math.min(1, Math.max(0, (t - rh.start) / span));
 const pos = t => [150 - 116 * Math.cos(Math.PI * u(t)), 133 - 116 * Math.sin(Math.PI * u(t))];
 const arcD = 'M34 133A116 116 0 0 1 266 133';
 let stars = '';
 for(let i = 0; i < 26; i++){ const x = (i * 97) % 296 + 2, y = (i * 53) % 128 + 2; stars += `<circle cx="${x}" cy="${y}" r="${(0.35 + (i % 4) * 0.17).toFixed(2)}" fill="#dcfaff" opacity="${(0.25 + (i % 5) * 0.12).toFixed(2)}"/>`; }
 let ribbon = '';
 for(let i = 0; i < 22; i++) ribbon += `<path d="M5 ${116 - i} C66 ${140 - 3 * i} 76 ${-20 + 4 * i} 150 ${f1(24 + 0.6 * i)} S242 ${134 - 4 * i} 295 ${89 + 2 * i}" stroke="url(#${id}r)" opacity=".15"/>`;
 const timed = b.recs.filter(r => r.t != null && b.tracks.includes(r.kind));
 const beads = timed.map(r => { const [x, y] = pos(r.t), ok = inRhythm(r, rh);
  return `<g transform="translate(${f1(x)} ${f1(y)})" fill="${C[r.kind]}">${ok ? `<circle r="9" filter="url(#${id}b)" opacity=".8"/><circle r="5.6" stroke="#171932" stroke-width="1.5"/><circle r="4.9" fill="url(#${id}g)"/>` : `<circle r="5" fill="#171932" stroke="${C[r.kind]}" stroke-width="1.8"/>`}<circle class="halo-hit" r="11" fill="transparent" data-tip="${L[r.kind]} ${hm(r.t)}${ok ? ' · 평소 시간대' : ' · 평소와 다른 시간(속 빈 점)'}"/></g>`; }).join('');
 const today = nh < 24, [nx, ny] = pos(Math.min(nh, rh.end));
 const nowDot = today ? `<g transform="translate(${f1(nx)} ${f1(ny)})" fill="#fff"><circle class="hb-pulse" r="8" filter="url(#${id}b)"/><circle r="4"/><circle r="7" fill="none" stroke="#fff" opacity=".7"/></g>` : '';
 const prog = Math.round(u(today ? nh : rh.end) * 849);
 const svg = `<svg class="hb-arc" viewBox="0 0 300 144" role="img" aria-label="${esc(timed.map(r => `${hm(r.t)} ${L[r.kind]}`).join(', ') || '아직 기록 없음')}"><defs><filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5"/></filter><linearGradient id="${id}r"><stop offset="0" stop-color="${C.body}"/><stop offset=".5" stop-color="${C.meal}"/><stop offset="1" stop-color="${C.workout}"/></linearGradient><radialGradient id="${id}g" cx=".3" cy=".22" r=".8"><stop stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#100e36" stop-opacity=".55"/></radialGradient></defs>${stars}<g fill="none"><path d="${arcD}" stroke="#ccdfff55" stroke-width="2"/><path d="${arcD}" pathLength="849" stroke-dasharray="${prog} 849" stroke="url(#${id}r)" stroke-width="6" stroke-linecap="round"/><path d="${arcD}" pathLength="849" stroke-dasharray="${prog} 849" stroke="url(#${id}r)" stroke-width="8" filter="url(#${id}b)" opacity=".47"/>${ribbon}</g>${beads}${nowDot}</svg>`;
 const an = angles(b.tracks.length);
 const ring = burst ? `<g class="hb-burst" fill="none" stroke="#fff"><circle cy="-12" r="30" opacity=".4"/><circle cy="-12" r="37" opacity=".2"/>${[[-30, -40], [30, -38], [-36, -6], [36, -10], [0, -46]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.45)" d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9" fill="#fff" stroke="none"/>`).join('')}</g>` : '';
 const flower = `<svg class="hb-flower" viewBox="-38 -40 76 64" aria-hidden="true">${b.full ? `<circle r="26" cy="-12" fill="#fff" opacity=".18" filter="url(#${id}b)"/>` : ''}${b.tracks.map((k, i) => petalSVG(k, Math.min(3, b.n[k]), an[i], b.full)).join('')}<circle r="${b.full ? 3.6 : 2.6}" fill="#fff" opacity="${b.full ? 1 : .7}"/>${ring}</svg>`;
 const ph = phase
  ? `<button type="button" class="hb-ph" data-modal="phase" aria-label="${esc(phase.type.name)} 페이즈 자세히"><span>${esc((String(phase.type.name).match(/\(([^)]+)\)/) || [])[1] || phase.type.name)} · ${phase.over ? '기간 끝' : `${phase.week}/${phase.weeks}주`}</span><i style="--p:${Math.round(phase.timePct * 100)}%"></i>${phase.over ? '' : `${phase.day + 1}일째`}</button>`
  : `<button type="button" class="hb-ph empty" data-modal="phase">지금 목표 정하기</button>`;
 const legend = b.tracks.map(k => `<span class="${b.n[k] ? '' : 'off'}" style="--c:${C[k]}"><i></i>${L[k]}${b.n[k] > 1 ? ` ${b.n[k]}` : ''}</span>`).join('');
 const days = Array.from({length: 7}, (_, i) => shift(date, i - 6));
 const garden = days.map(d => { const g = dayBloom(db, d, tracks), a = angles(g.tracks.length);
  return `<span class="${d === date ? 'td' : ''}"><svg viewBox="-34 -36 68 46" aria-hidden="true">${g.full ? `<circle r="22" cy="-12" fill="#fff" opacity=".2" filter="url(#${id}b)"/>` : ''}${g.tracks.map((k, i) => petalSVG(k, g.n[k] ? 1 : 0, a[i], g.full)).join('')}</svg><b>${'일월화수목금토'[new Date(`${d}T12:00:00`).getDay()]}</b></span>`; }).join('');
 return `<div class="hb-main"><div class="hb-dial">${svg}<div class="hb-center${b.full ? ' bloom' : ''}">${flower}${ph}</div></div><div class="hb-times"><time>${hm(rh.start)}</time><div class="hb-legend">${legend}</div><time>${hm(rh.end === 24 ? 24 : rh.end)}</time></div><div class="hb-garden" aria-label="이번 주 꽃밭">${garden}</div></div><div class="hb-foot"><p class="hv-title">${voiceTitle}</p>${toggleHTML}</div>`;
}
