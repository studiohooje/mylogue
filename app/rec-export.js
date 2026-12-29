// 6.15.0 기록 내보내기: 엑셀(xlsx, 시트마다 한 종류)·PDF(인쇄 창의 'PDF로 저장'). 이 기기 안에서만 만든다. app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {actualDB} from './domain.js';
import {partOf} from './body-part.js';
import {mealLabel} from './meal-rank.js';
import {eventsOn, addDays} from './schedule-plan.js';
import {dayLog, supps} from './extras.js';
import {shotsOf, shotName} from './shots.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const KINDS = [['body', '체중·체성분'], ['meal', '식사'], ['work', '운동'], ['med', '약·영양제'], ['sched', '일정']];
const hm = iso => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const by = (a, b) => a[0].localeCompare(b[0]) || String(a[1]).localeCompare(String(b[1]));

export function exportSheets(db, from, to, keys){
  const A = actualDB(db), inR = x => x.date >= from && x.date <= to, on = k => keys.includes(k), out = [];
  if(on('body')) out.push({name: '체중·체성분', head: ['날짜', '체중kg', '체지방률%', '골격근kg', '메모'], rows: (A.body || []).filter(inR).map(b => [b.date, b.weight, b.bodyFatPct, b.skeletalMuscle, b.note || '']).filter(r => r.slice(1).some(v => v != null && v !== '')).sort((a, b) => a[0].localeCompare(b[0]))});
  if(on('meal')) out.push({name: '식사', head: ['날짜', '시각', '끼니', '음식', '양', 'kcal', '탄수화물g', '단백질g', '지방g'], rows: (A.meals || []).filter(inR).map(m => [m.date, hm(m.loggedAt), m.loggedAt ? mealLabel(m.loggedAt) : m.slot || '', m.name, `${m.servingQty ?? ''}${m.servingUnit || ''}`, m.calories, m.carbs, m.protein, m.fat]).sort(by)});
  if(on('work')) out.push({name: '운동', head: ['날짜', '종목', '부위', '세트', '무게', '단위', '횟수', '분', '거리km', '메모'], rows: (A.workouts || []).filter(w => inR(w) && !w.rest).sort((a, b) => a.date.localeCompare(b.date)).flatMap(w => (w.exercises || []).flatMap(e => e.kind === 'cardio' ? [[w.date, e.name, partOf(e), null, null, '', null, e.durationMin, e.distanceKm, e.note || '']] : (e.sets || []).filter(s => s.completed !== false).map((s, i) => [w.date, e.name, partOf(e), i + 1, s.weight, s.weight == null ? '' : s.unit === 'level' ? '단계' : s.unit || 'kg', s.reps, null, null, [s.type === '웜업' ? '웜업' : '', s.note || ''].filter(Boolean).join(' · ')])))});
  const days = []; if(on('med') || on('sched')) for(let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  if(on('med')){ const sp = supps(db), name = id => sp.items.find(x => x.id === id)?.name || '';
    out.push({name: '약·영양제', head: ['날짜', '시각', '이름', '용량mg'], rows: [...days.flatMap(d => Object.values(dayLog(db, d).supp).map(x => [d, x.at || '', (x.taken || []).map(name).filter(Boolean).join(' · '), null])), ...shotsOf(db).filter(inR).map(x => [x.date, x.at || '', shotName({...x, dose: null}), x.dose == null || x.dose === '' ? null : Number(x.dose)])].sort(by)}); }
  if(on('sched')) out.push({name: '일정', head: ['날짜', '시각', '일정', '메모'], rows: days.flatMap(d => eventsOn(db, d).filter(e => !e.predicted).map(e => [d, e.time || '', e.title, e.note || '']))});
  return out;
}

// ── 엑셀 파일(압축 없는 zip) ──
const CRC = Array.from({length: 256}, (_, n) => { let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for(const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files){
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  const hdr = (sig, a) => { const v = new DataView(new ArrayBuffer(a.reduce((n, [s]) => n + s, 4))); v.setUint32(0, sig, true); let o = 4; for(const [s, x] of a){ s === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += s; } return new Uint8Array(v.buffer); };
  for(const [name, text] of files){ const n = enc.encode(name), b = enc.encode(text), meta = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(b)], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
    parts.push(hdr(0x04034b50, meta), n, b); dir.push(hdr(0x02014b50, [[2, 20], ...meta, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n); at += 30 + n.length + b.length; }
  const size = dir.reduce((s, x) => s + x.length, 0);
  return new Blob([...parts, ...dir, hdr(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org', cx = v => esc(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
export function xlsxBlob(sheets){
  const cell = v => v == null || v === '' ? '<c/>' : typeof v === 'number' && Number.isFinite(v) ? `<c><v>${v}</v></c>` : `<c t="inlineStr"><is><t xml:space="preserve">${cx(v)}</t></is></c>`;
  return zip([['[Content_Types].xml', `${X}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${cx(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><cols>${s.head.map((h, k) => `<col min="${k + 1}" max="${k + 1}" width="${/음식|종목|메모|이름|^일정$/.test(h) ? 28 : 12}" customWidth="1"/>`).join('')}</cols><sheetData>${[s.head, ...s.rows].map(r => `<row>${r.map(cell).join('')}</row>`).join('')}</sheetData></worksheet>`])]);
}

// ── 창 ──
const RANGES = [['m', '이번 달'], ['q', '석 달'], ['y', '올해'], ['c', '직접']];
export function rangeOf(st, today){ return st.range === 'c' ? [st.from || today, st.to || today] : [st.range === 'm' ? `${today.slice(0, 8)}01` : st.range === 'y' ? `${today.slice(0, 4)}-01-01` : addDays(today, -90), today]; }
const fresh = () => ({range: 'q', keys: ['body', 'meal', 'work']}), native = () => !!globalThis.Capacitor?.isNativePlatform?.();
const table = (s, rows = s.rows) => `<table><thead><tr>${s.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
// 미리보기는 좁은 폰에 들어갈 칸만(날짜는 월/일)
const COLS = {'식사': [0, 3, 5, 7], '운동': [0, 1, 4, 6], '체중·체성분': [0, 1, 2, 3]};
const peek = s => { const c = COLS[s.name] || [0, 1, 2], md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`; return table({head: c.map(i => s.head[i]), rows: s.rows.slice(-3).map(r => c.map(i => i ? r[i] : md(r[0])))}); };
export function exportHTML(st0){
  const st = st0 || fresh(), [a, b] = rangeOf(st, $f.today()), sheets = exportSheets($s.db, a, b, st.keys).filter(s => s.rows.length), n = sheets.reduce((x, s) => x + s.rows.length, 0), show = sheets.find(s => s.name === '식사') || sheets[0];
  const chips = (list, on, attr) => `<div class="ad-chips">${list.map(([k, t]) => `<button type="button" class="${on(k) ? 'on' : ''}" aria-pressed="${on(k)}" ${attr}="${k}">${t}</button>`).join('')}</div>`;
  return `<div class="rx"><div><div class="lab">기간</div>${chips(RANGES, k => st.range === k, 'data-rx-range')}${st.range === 'c' ? `<div class="rx-days"><input type="date" class="xs-input" data-rx-day="from" data-no-when value="${a}" max="${b}" aria-label="첫날"><span>~</span><input type="date" class="xs-input" data-rx-day="to" data-no-when value="${b}" min="${a}" aria-label="마지막 날"></div>` : ''}</div>
 <div><div class="lab">담을 것</div>${chips(KINDS, k => st.keys.includes(k), 'data-rx-key')}</div>
 ${show ? `<div class="rx-pre">${peek(show)}</div>` : '<p class="hint">이 기간에는 담을 기록이 없어요.</p>'}
 <div class="rx-go"><button type="button" class="button" data-rx-go="xlsx"${n ? '' : ' disabled'}>엑셀로 받기</button><button type="button" class="button secondary" data-rx-go="pdf"${n && !native() ? '' : ' disabled'}>PDF로 받기</button></div>${native() ? '<p class="hint">PDF는 웹(mylogue.fit)에서 받을 수 있어요.</p>' : ''}</div>`;
}
function printDoc(sheets, a, b){
  document.getElementById('print-doc')?.remove();
  const el = document.createElement('div'); el.id = 'print-doc'; el.innerHTML = `<h1>마이로그 기록 ${a} ~ ${b}</h1>${sheets.map(s => `<h2>${esc(s.name)}</h2>${table(s)}`).join('')}`;
  document.body.append(el); addEventListener('afterprint', () => el.remove(), {once: true}); globalThis.print();
}
export function exportClick(t){
  const d = t.dataset || {};
  if(d.rxOpen !== undefined){ $s.rx = fresh(); $s.modal = 'rec-export'; $f.render(); return true; }
  const st = $s.rx; if(!st) return false;
  if(d.rxRange){ if(d.rxRange === 'c') [st.from, st.to] = rangeOf(st, $f.today()); st.range = d.rxRange; $f.render(); return true; }
  if(d.rxKey){ st.keys = st.keys.includes(d.rxKey) ? st.keys.filter(k => k !== d.rxKey) : [...st.keys, d.rxKey]; $f.render(); return true; }
  if(d.rxGo){ const [a, b] = rangeOf(st, $f.today()), sheets = exportSheets($s.db, a, b, st.keys).filter(s => s.rows.length); if(!sheets.length) return true; if(d.rxGo === 'pdf') printDoc(sheets, a, b); else $f.downloadBlob(`마이로그 ${a}~${b}.xlsx`, xlsxBlob(sheets)); return true; }
  return false;
}
export function exportChange(t){ const k = t?.dataset?.rxDay, st = $s.rx; if(!k || !st) return false; if(t.value){ st[k] = t.value; if(st.from > st.to) st[k === 'from' ? 'to' : 'from'] = t.value; } $f.render(); return true; }
