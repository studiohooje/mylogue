// 3.18.0 체중계 체중과 인바디를 나눠 본다(대표님 결정 2026-11-21).
// - 평소 체중계 체중: 이어진 선. 홈 30일 그래프·추세·변화량은 이 값만 쓴다.
// - 인바디: 결과표에 있는 체중·골격근량·체지방량·체지방률을 별도 그래프로(잰 날에만 점).
// 구분: 기록의 measure('scale'|'inbody')가 있으면 그것을, 없으면 인바디에만 있는 값(골격근량·체지방량·점수·내장지방·기초대사량)이 있으면 인바디로 본다.
const INBODY_ONLY = ['skeletalMuscle','bodyFatMass','score','visceralFatLevel','bmr'];
export const isInbody = b => b?.measure==='inbody' || (b?.measure!=='scale' && INBODY_ONLY.some(k => b?.[k]!=null && b[k]!==''));
const byDate = (a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt||'').localeCompare(String(b.createdAt||''));
/* 5.13.69 검사(막음4): 같은 날 체중 기록을 인바디로 '그 기록 고치기' 하면 체중계 체중에서 빠져 홈이 어제 값을 보였다 — alsoScale이면 양쪽에 */
export const scaleRecords = db => (db.body||[]).filter(b => (!isInbody(b) || b.alsoScale) && Number(b.weight)>0).sort(byDate);
export const inbodyRecords = db => (db.body||[]).filter(isInbody).sort(byDate);

export function daysAgo(date, today){
 const d = Math.round((new Date(`${today}T12:00:00`) - new Date(`${date}T12:00:00`)) / 86400000);
 return d<=0 ? '오늘' : d===1 ? '어제' : `${d}일 전`;
}
const shift = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate()+n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

// 최근 n일 체중계 체중의 작은 선 그래프(같은 날 여러 번이면 마지막 값). 글자와 겹치지 않게 자기 칸만 쓴다.
// 2026-11-27 대표님 A+B안: 하루하루 출렁임 대신 '추세 체중'(마지막으로 잰 날까지 7일 평균)과 '주당 페이스'(최근 28일 기울기, 7일 넘게 3번 이상 잰 경우만)
const dayNo = d => Math.round(new Date(`${d}T12:00:00`) / 86400000);
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
export function trendPoints(db){
 const sc = scaleRecords(db).filter(x => Number(x.weight) > 0), src = sc.length ? sc : (db.body || []).filter(x => Number(x.weight) > 0), m = new Map();
 for(const x of [...src].sort((a, b) => String(a.date).localeCompare(String(b.date)))) m.set(x.date, Number(x.weight));
 return [...m].map(([date, w]) => ({date, w}));
}
export function weightTrend(db, today){
 const pts = trendPoints(db).filter(p => p.date <= today); if(!pts.length) return null;
 const last = pts.at(-1), L = dayNo(last.date), win = n => pts.filter(p => dayNo(p.date) > L - n);
 const trend = Math.round(mean(win(7).map(p => p.w)) * 10) / 10, w28 = win(28);
 let pace = null;
 if(w28.length >= 3){ const xs = w28.map(p => dayNo(p.date)); if(xs.at(-1) - xs[0] >= 7){ const mx = mean(xs), my = mean(w28.map(p => p.w)); let num = 0, den = 0; w28.forEach((p, i) => { num += (xs[i] - mx) * (p.w - my); den += (xs[i] - mx) ** 2; }); if(den) pace = Math.round(num / den * 7 * 10) / 10; } }
 return {trend, pace, now: last.w, nowDate: last.date, stale: dayNo(today) - L > 14};
}
export const paceText = p => p == null ? '—' : `${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p).toFixed(1)}kg`;
export function weightSpark(db, today, days=30, {w=160, h=56, trend=false}={}){
 if(trend){ // 7일 평균선(진하게) + 잰 값 점(흐리게)
  const from = shift(today, -(days-1)), all = trendPoints(db).filter(p => p.date <= today), pts = all.filter(p => p.date >= from);
  if(!pts.length) return '';
  const avgs = pts.map(p => { const d = dayNo(p.date); return {date: p.date, v: mean(all.filter(q => { const e = dayNo(q.date); return e > d - 7 && e <= d; }).map(q => q.w))}; });
  const vals = [...pts.map(p => p.w), ...avgs.map(a => a.v)], lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(0.3, (hi-lo)*0.15);
  const x = date => 4 + (w-8) * (dayNo(date) - dayNo(from)) / Math.max(1, days-1), y = v => 4 + (h-8) * (1 - (v - (lo-pad)) / ((hi+pad) - (lo-pad)));
  const line = avgs.map(a => `${x(a.date).toFixed(1)},${y(a.v).toFixed(1)}`).join(' '), la = avgs.at(-1);
  const area = avgs.length > 1 ? `<polygon points="${x(avgs[0].date).toFixed(1)},${h} ${line} ${x(la.date).toFixed(1)},${h}" class="spark-area"/>` : '';
  const dots = pts.map(p => `<line x1="${x(p.date).toFixed(1)}" y1="${y(p.w).toFixed(1)}" x2="${x(p.date).toFixed(1)}" y2="${y(p.w).toFixed(1)}" class="spark-raw" vector-effect="non-scaling-stroke"/>`).join('');
  return `<svg class="weight-spark trend" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="최근 ${days}일 체중 7일 평균선, ${pts.length}번 측정">${area}${dots}${avgs.length>1?`<polyline points="${line}" class="spark-line" vector-effect="non-scaling-stroke"/>`:''}<line x1="${x(la.date).toFixed(1)}" y1="${y(la.v).toFixed(1)}" x2="${x(la.date).toFixed(1)}" y2="${y(la.v).toFixed(1)}" class="spark-dot" vector-effect="non-scaling-stroke"/></svg>`;
 }
 const from = shift(today, -(days-1)), map = new Map();
 for(const b of scaleRecords(db)) if(b.date>=from && b.date<=today) map.set(b.date, Number(b.weight));
 const pts = [...map].sort((a, b) => a[0].localeCompare(b[0]));
 if(!pts.length) return '';
 const vals = pts.map(p => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(0.3, (hi-lo)*0.15);
 const x = date => 4 + (w-8) * Math.round((new Date(`${date}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000) / Math.max(1, days-1);
 const y = v => 4 + (h-8) * (1 - (v - (lo-pad)) / ((hi+pad) - (lo-pad)));
 const line = pts.map(([d, v]) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
 const [ld, lv] = pts.at(-1);
 const area = pts.length>1 ? `<polygon points="${x(pts[0][0]).toFixed(1)},${h} ${line} ${x(ld).toFixed(1)},${h}" class="spark-area"/>` : '';
 return `<svg class="weight-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="최근 ${days}일 체중 ${pts.length}번 측정, ${lo.toFixed(1)}~${hi.toFixed(1)}kg">${area}${pts.length>1?`<polyline points="${line}" class="spark-line" vector-effect="non-scaling-stroke"/>`:''}<line x1="${x(ld).toFixed(1)}" y1="${y(lv).toFixed(1)}" x2="${x(ld).toFixed(1)}" y2="${y(lv).toFixed(1)}" class="spark-dot" vector-effect="non-scaling-stroke"/></svg>`;
}

// 3.18.0 몸 화면 그래프(여러 줄). 마우스를 올리면 커서 옆에 날짜·값(앱이 data-pts로 그림을 가리지 않게 띄움).
// series: [{name, cls, unit, pts:[{date, v}], dashed}]
const esc = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt1 = v => Number(v).toLocaleString('ko-KR', {maximumFractionDigits:1});
export function bodyChartHTML(series, {days=30, today='', empty='아직 그래프로 표시할 기록이 없어요.', compact=false, gapDays=0, months=false}={}){
 const H = compact ? 112 : 172;
 const from = days>=3650 || !today ? '' : shift(today, -(days-1));
 const list = series.map(s => ({...s, pts:s.pts.filter(p => p.v!=null && Number.isFinite(Number(p.v)) && (!from || p.date>=from)).map(p => ({...p, v:Number(p.v)})).sort((a, b) => a.date.localeCompare(b.date))})).filter(s => s.pts.length);
 if(!list.length) return `<div class="empty">${esc(empty)}</div>`;
 const dates = [...new Set(list.flatMap(s => s.pts.map(p => p.date)))].sort();
 const d0 = from || dates[0], d1 = today && today>dates.at(-1) && from ? today : dates.at(-1);
 const span = Math.max(1, (new Date(`${d1}T12:00:00`) - new Date(`${d0}T12:00:00`)) / 86400000);
 const vals = list.flatMap(s => s.pts.map(p => p.v)), lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(0.5, (hi-lo)*0.12), y0 = lo-pad, y1 = hi+pad;
 const L = 40, R = 352, T = 12, B = H - 26;
 const X = d => dates.length===1 && !from ? (L+R)/2 : L + (R-L) * ((new Date(`${d}T12:00:00`) - new Date(`${d0}T12:00:00`)) / 86400000) / span;
 const Y = v => B - (B-T) * (v - y0) / (y1 - y0);
 const ticks = [y0+pad, (y0+y1)/2, y1-pad];
 const tip = dates.map(d => ({x:+X(d).toFixed(1), d, r:list.map(s => { const p = s.pts.find(q => q.date===d); return p ? [s.name, fmt1(p.v), s.unit||''] : null; }).filter(Boolean)}));
 // 2026-11-27 대표님: gapDays를 넘게 빈 구간은 흐린 선으로
 const dd = (a, b) => (new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000, far = (s, i) => gapDays && i && dd(s.pts[i-1].date, s.pts[i].date) > gapDays;
 const seg = s => s.pts.map((p, i) => `${i && !far(s, i)?'L':'M'}${X(p.date).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' '), faint = s => s.pts.map((p, i) => far(s, i) ? `M${X(s.pts[i-1].date).toFixed(1)},${Y(s.pts[i-1].v).toFixed(1)} L${X(p.date).toFixed(1)},${Y(p.v).toFixed(1)}` : '').join(' ').trim();
 const mticks = months ? (() => { const out = []; const step = Math.max(1, Math.ceil(span / 30 / 6)); let y = +d0.slice(0,4), m = +d0.slice(5,7) + 1; if(m>12){ m = 1; y++; } for(let k = 0; ; k++){ const d = `${y}-${String(m).padStart(2,'0')}-01`; if(d > d1) break; if(k % step === 0) out.push(d); m++; if(m>12){ m = 1; y++; } } return out; })() : [];
 const mgrid = mticks.map(d => `<line class="gridline" x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="${T}" y2="${B}"/><text class="bc-xlab" x="${X(d).toFixed(1)}" y="${H-6}" text-anchor="middle">${d.slice(5,7)==='01' ? `${d.slice(2,4)}년 ` : ''}${+d.slice(5,7)}월</text>`).join('');
 const paths = list.map(s => `<g class="bc-series ${esc(s.cls||'')}">${s.pts.length>1?`<path d="${seg(s)}" class="bc-line${s.dashed?' dashed':''}"/>${faint(s) ? `<path d="${faint(s)}" class="bc-line" style="opacity:.55"/>` : ''}`:''}${s.dashed?'':s.pts.map(p => `<circle cx="${X(p.date).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3.2"/>`).join('')}</g>`).join('');
 const legend = list.length>1 ? `<div class="bc-legend">${list.map(s => `<span class="${esc(s.cls||'')}${s.dashed?' dashed':''}"><i></i>${esc(s.name)}</span>`).join('')}</div>` : '';
 return `<div class="bc-wrap">${legend}<svg class="bchart${compact?' compact':''}" viewBox="0 0 360 ${H}" role="img" aria-label="${esc(list.map(s => s.name).join('·'))} 그래프, ${esc(d0)}~${esc(d1)}" data-pts='${esc(JSON.stringify(tip))}'>${ticks.map(t => `<line class="gridline" x1="${L}" x2="${R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="bc-ylab" x="${L-6}" y="${(Y(t)+4).toFixed(1)}" text-anchor="end">${fmt1(t)}</text>`).join('')}${paths}<line class="bc-guide" x1="0" x2="0" y1="${T}" y2="${B}" visibility="hidden"/>${months ? mgrid : `<text class="bc-xlab" x="${L}" y="${H-6}">${esc(d0.slice(5).replace('-','/'))}</text><text class="bc-xlab" x="${R}" y="${H-6}" text-anchor="end">${esc(d1.slice(5).replace('-','/'))}</text>`}</svg></div>`;
}
// 최근 7일 실제 측정 평균(평활 추세) — 체중계 체중만
export function smoothWeights(records){
 return records.map(r => { const end = new Date(`${r.date}T12:00:00`), win = records.filter(x => { const d = (end - new Date(`${x.date}T12:00:00`)) / 86400000; return d>=0 && d<7; }); return {date:r.date, v:win.reduce((a, x) => a + Number(x.weight), 0) / win.length}; });
}
