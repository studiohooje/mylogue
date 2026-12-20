// 5.21.0 대표님: 홈 히어로 = 하루의 아치 + 가운데 마크 + 이번 주 고리. 가운데는 6.0.4부터 꽃 대신 차오르는 로고(halo-mark.js).
// - 로고는 기록 '개수'가 아니라 '종류'(수치·식사·운동, 켜 둔 것만)로 찬다. 숨쉬기는 다 찼을 때만, 다 차는 순간 한 번 빛 고리.
// - 의도적 휴식은 운동을 채운다. 장기 휴식 날은 운동 칸이 없다(rest-rules tracksOn).
// - 이번 주: 고른 날이 든 주(월~일), 날짜를 감싼 고리가 종류별로 찬다. 누르면 그 날로. 점수·숫자 없음.
// 이 파일은 app.js를 import하지 않는다.
import {dayRecords, rhythmFor, inRhythm, nowHour, HALO_COLORS as C} from './halo.js';
import {tracksOn} from './rest-rules.js';
import {markSVG} from './halo-mark.js';

const L = {body:'수치', meal:'식사', workout:'운동'};
const pad = n => String(n).padStart(2, '0');
const hm = t => `${pad(Math.floor(t))}:${pad(Math.round((t % 1) * 60) % 60)}`;
const f1 = v => v.toFixed(1);
const shift = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

// 요일 고리 한 조각(켜 둔 종류 수만큼 나눔, 12시부터 시계 방향)
function ringSVG(i, n, color){
 const gap = n > 1 ? .16 : 0, a = -Math.PI / 2 + i * 2 * Math.PI / n + gap, b = a + 2 * Math.PI / n - 2 * gap - (n > 1 ? 0 : .001), p = t => `${f1(18 + 15 * Math.cos(t))} ${f1(18 + 15 * Math.sin(t))}`;
 return `<path d="M${p(a)}A15 15 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}" stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
}

// 하루 상태: 켜 둔 종류별 기록 수
export function dayBloom(db, date, baseTracks){
 const tracks = ['body', 'meal', 'workout'].filter(k => tracksOn(db, date, baseTracks).includes(k));
 const recs = dayRecords(db, date);
 const n = Object.fromEntries(tracks.map(k => [k, recs.filter(r => r.kind === k).length]));
 return {tracks, recs, n, full: tracks.length > 0 && tracks.every(k => n[k] > 0)};
}

let seq = 0;
const seen = new Map(); // 날짜별 마지막으로 찬 비율: 늘었을 때만 차오르는 움직임
const RISE = 1100;
export function bloomHeroHTML({db, date, now = new Date(), tracks, phase = null, voiceTitle = '', toggleHTML = ''}){
 const b = dayBloom(db, date, tracks), rh = rhythmFor(db, date), nh = nowHour(date, now), id = `hb${++seq}`;
 const share = b.tracks.length ? b.tracks.filter(k => b.n[k]).length / b.tracks.length : 0, old = seen.get(date), tick = Date.now();
 const cur = !old || share < old.share ? {share, from: share, at: 0} : share > old.share ? {share, from: old.share, at: tick} : old;
 seen.set(date, cur);
 /* 저장 직후 화면을 몇 번 다시 그려도 움직임이 끊기지 않게 지난 시간만큼 이어서 */const ago = tick - cur.at, rising = ago < RISE, burst = rising && b.full;
 const span = Math.max(1, rh.end - rh.start), u = t => Math.min(1, Math.max(0, (t - rh.start) / span));
 const pos = t => [150 - 116 * Math.cos(Math.PI * u(t)), 133 - 116 * Math.sin(Math.PI * u(t))];
 const arcD = 'M34 133A116 116 0 0 1 266 133';
 let stars = '';
 for(let i = 0; i < 26; i++){ const x = (i * 97) % 296 + 2, y = (i * 53) % 128 + 2; stars += `<circle cx="${x}" cy="${y}" r="${(0.35 + (i % 4) * 0.17).toFixed(2)}" fill="#dcfaff" opacity="${(0.25 + (i % 5) * 0.12).toFixed(2)}"/>`; }
 const timed = b.recs.filter(r => r.t != null && b.tracks.includes(r.kind));
 const beads = timed.map(r => { const [x, y] = pos(r.t), ok = inRhythm(r, rh);
  return `<g transform="translate(${f1(x)} ${f1(y)})" fill="${C[r.kind]}">${ok ? `<circle r="9" filter="url(#${id}b)" opacity=".8"/><circle r="5.6" stroke="#171932" stroke-width="1.5"/><circle r="4.9" fill="url(#${id}g)"/>` : `<circle r="5" fill="#171932" stroke="${C[r.kind]}" stroke-width="1.8"/>`}<circle class="halo-hit" r="11" fill="transparent" data-tip="${L[r.kind]} ${hm(r.t)}${ok ? ' · 평소 시간대' : ' · 평소와 다른 시간(속 빈 점)'}"/></g>`; }).join('');
 const today = nh < 24, [nx, ny] = pos(Math.min(nh, rh.end));
 const nowDot = today ? `<g transform="translate(${f1(nx)} ${f1(ny)})" fill="#fff"><circle class="hb-pulse" r="8" filter="url(#${id}b)"/><circle r="4"/><circle r="7" fill="none" stroke="#fff" opacity=".7"/></g>` : '';
 const prog = Math.round(u(today ? nh : rh.end) * 849);
 const svg = `<svg class="hb-arc" viewBox="0 0 300 144" role="img" aria-label="${esc(timed.map(r => `${hm(r.t)} ${L[r.kind]}`).join(', ') || '아직 기록 없음')}"><defs><filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5"/></filter><linearGradient id="${id}r"><stop offset="0" stop-color="${C.body}"/><stop offset=".5" stop-color="${C.meal}"/><stop offset="1" stop-color="${C.workout}"/></linearGradient><radialGradient id="${id}g" cx=".3" cy=".22" r=".8"><stop stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#100e36" stop-opacity=".55"/></radialGradient></defs>${stars}<g fill="none"><path d="${arcD}" stroke="#ccdfff55" stroke-width="2"/><path d="${arcD}" pathLength="849" stroke-dasharray="${prog} 849" stroke="url(#${id}r)" stroke-width="6" stroke-linecap="round"/><path d="${arcD}" pathLength="849" stroke-dasharray="${prog} 849" stroke="url(#${id}r)" stroke-width="8" filter="url(#${id}b)" opacity=".47"/></g>${beads}${nowDot}</svg>`;
 const ring = burst ? `<g class="hb-burst" fill="none" stroke="#fff"><circle cy="-12" r="30" opacity=".4"/><circle cy="-12" r="37" opacity=".2"/>${[[-30, -40], [30, -38], [-36, -6], [36, -10], [0, -46]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.45)" d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9" fill="#fff" stroke="none"/>`).join('')}</g>` : '';
 const flower = `<svg class="hb-flower" viewBox="-38 -40 76 64" aria-hidden="true">${b.full ? `<circle r="26" cy="-12" fill="#fff" opacity=".18" filter="url(#${id}b)"/>` : ''}${markSVG({id, kinds: b.tracks, has: k => b.n[k] > 0, colors: C, x0: -35, y0: -47, s: .7, from: rising ? cur.from : null, ago})}${ring}</svg>`;
 const ph = phase
  ? `<button type="button" class="hb-ph" data-modal="phase" aria-label="${esc(phase.type.name)} 페이즈 자세히"><span>${esc((String(phase.type.name).match(/\(([^)]+)\)/) || [])[1] || phase.type.name)} · ${phase.over ? '기간 끝' : `${phase.week}/${phase.weeks}주`}</span><i style="--p:${Math.round(phase.timePct * 100)}%"></i>${phase.over ? '' : `${phase.day + 1}일째`}</button>`
  : `<button type="button" class="hb-ph empty" data-modal="phase">지금 목표 정하기</button>`;
 const legend = b.tracks.map(k => `<span class="${b.n[k] ? '' : 'off'}" style="--c:${C[k]}"><i></i>${L[k]}${b.n[k] > 1 ? ` ${b.n[k]}` : ''}</span>`).join('');
 /* 6.0.4 대표님: 요일을 누르면 그 날로 — 눌러도 줄이 움직이지 않게 고른 날이 든 주의 월~일 */const dow = (new Date(`${date}T12:00:00`).getDay() + 6) % 7, days = Array.from({length: 7}, (_, i) => shift(date, i - dow));
 const garden = days.map(d => { const g = dayBloom(db, d, tracks);
  return `<button type="button" data-db-pick="${d}" class="${d === date ? 'td' : ''}"${d === date ? ' aria-current="date"' : ''} aria-label="${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일"><b>${'일월화수목금토'[new Date(`${d}T12:00:00`).getDay()]}</b><svg viewBox="0 0 36 36" aria-hidden="true">${d === date ? '<circle cx="18" cy="18" r="11.5" fill="#fff"/>' : ''}${g.tracks.map((k, i) => ringSVG(i, g.tracks.length, g.n[k] ? C[k] : '#ffffff26')).join('')}<text x="18" y="22.6" text-anchor="middle">${Number(d.slice(8))}</text></svg></button>`; }).join('');
 return `<div class="hb-main"><div class="hb-dial">${svg}<div class="hb-center${b.full ? ' bloom' : ''}">${flower}${ph}</div></div><div class="hb-times"><time>${hm(rh.start)}</time><div class="hb-legend">${legend}</div><time>${hm(rh.end === 24 ? 24 : rh.end)}</time></div><div class="hb-garden" aria-label="이번 주">${garden}</div></div><div class="hb-foot"><p class="hv-title">${voiceTitle}</p>${toggleHTML}</div>`;
}
