// 6.10.0 홈트 덤벨 창: 덤벨 고르기(내 덤벨·무게조절 덤벨·직접 등록)와 무게 눈금 창. quick-entry의 pillSheet 모양을 그대로 쓴다.
import {machinePillHTML} from './machine-tag.js';
import {DUMBBELL_PRESETS, presetMachineId, myDumbbells} from './dumbbells.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const n1 = v => String(Math.round(Number(v) * 100) / 100); // 6.10.5 덱스 5차 16: 1.25kg 눈금이 1.3kg로 보이지 않게(저장값과 같은 둘째 자리)
const KG = 0.45359237;
// 범위·한 칸: '5–90lb · 5lb씩', 칸이 두 가지면 '2.5·5lb', 그 밖은 '눈금 n개'
export function rangeText(ticks = [], u = 'kg'){
 const t = [...ticks].sort((a, b) => a - b); if(!t.length) return '';
 const d = [...new Set(t.slice(1).map((x, i) => Math.round((x - t[i]) * 100) / 100))];
 return `${n1(t[0])}–${n1(t[t.length - 1])}${u} · ${d.length === 1 ? `${n1(d[0])}${u}씩` : d.length === 2 ? `${d.map(n1).join('·')}${u}` : `눈금 ${t.length}개`}`;
}
const onTicks = m => (m.ticks || []).filter(x => !(m.ticksOff || []).includes(x));
export function dumbbellSheetHTML(s, db, {pillSheet, cur = '', rest = false}){
 if(s.dbAdd) return pillSheet('덤벨 등록', '', dbAddHTML(s.dbAdd), rest ? 'data-rest-mach-close' : 'data-q-pillclose');
 const pick = rest ? 'data-rest-mach' : 'data-q-machpick', close = rest ? 'data-rest-mach-close' : 'data-q-pillclose';
 const mine = myDumbbells(db), have = new Set(mine.map(m => m.id));
 const label = (maker, model, rt) => `<b class="db-nm">${maker && maker !== '모름' ? machinePillHTML({manufacturer: maker, name: model}) : ''}<span>${esc(model)}</span><small>${esc(rt)}</small></b>`;
 const row = (m) => `<div class="db-mine"><button type="button" class="rt-exopt db-row${m.id === cur ? ' on' : ''}" ${pick}="${esc(m.id)}" aria-pressed="${m.id === cur}">${label(m.manufacturer, m.name, rangeText(onTicks(m), m.unit))}<span aria-hidden="true">${m.id === cur ? '✓' : '›'}</span></button><button type="button" class="text-button db-tk" data-q-tickopen="${esc(m.id)}" aria-label="${esc(m.manufacturer)} ${esc(m.name)} 무게 눈금">눈금</button></div>`;
 const pre = DUMBBELL_PRESETS.filter(p => !have.has(presetMachineId(p)));
 return pillSheet('덤벨', '', `<div class="rt-exlist"><button type="button" class="rt-exopt${cur ? '' : ' on'}" ${pick}="" aria-pressed="${!cur}"><b>미지정 / 고정 덤벨</b><span aria-hidden="true">${cur ? '›' : '✓'}</span></button>${mine.length ? `<p class="q-ps-sec">내 덤벨</p>${mine.map(row).join('')}` : ''}${pre.length ? `<p class="q-ps-sec">무게조절 덤벨</p>${pre.map(p => `<button type="button" class="rt-exopt db-row" data-q-dbpreset="${esc(p.id)}"${rest ? ' data-rest="1"' : ''}>${label(p.maker, p.model, rangeText(p.ticks, p.unit))}<span aria-hidden="true">›</span></button>`).join('')}` : ''}</div><button type="button" class="text-button" data-q-dbadd>＋ 목록에 없는 덤벨 등록</button>`, close);
}
function dbAddHTML(a){
 const u = a.unit === 'lb' ? 'lb' : 'kg';
 return `<div class="db-add"><label class="field">제조사<input id="q-dbadd-maker" maxlength="20" value="${esc(a.maker || '')}" placeholder="예: 파워블럭"></label><label class="field">이름<input id="q-dbadd-name" maxlength="30" value="${esc(a.name || '')}" placeholder="예: 24kg 무게조절 덤벨"></label><div class="qs-unitseg db-unit" role="group" aria-label="단위">${['kg', 'lb'].map(x => `<button type="button" class="${u === x ? 'on' : ''}" data-q-dbadd-unit="${x}" aria-pressed="${u === x}">${x}</button>`).join('')}</div><div class="db-add3"><label class="field">가장 가볍게<input id="q-dbadd-min" type="number" inputmode="decimal" min="0" step="any" value="${esc(a.min ?? '')}"></label><label class="field">가장 무겁게<input id="q-dbadd-max" type="number" inputmode="decimal" min="0" step="any" value="${esc(a.max ?? '')}"></label><label class="field">한 칸<input id="q-dbadd-step" type="number" inputmode="decimal" min="0" step="any" value="${esc(a.step ?? '')}"></label></div><div class="qs-edit-btns"><button type="button" class="button secondary" data-q-dbadd-back>돌아가기</button><button type="button" class="button quick-primary" id="q-dbadd-save">등록</button></div></div>`;
}
export function tickSheetHTML(m, s, pillSheet){
 const off = new Set(m.ticksOff || []), u = m.unit === 'lb' ? 'lb' : 'kg';
 const r1 = v => Math.round(v * 10) / 10, other = v => u === 'lb' ? `${r1(v * KG)}kg` : `${r1(v / KG)}lb`;
 return pillSheet(`${m.manufacturer && m.manufacturer !== '모름' ? `${esc(m.manufacturer)} ` : ''}${esc(m.name)}`, '', `<p class="q-ps-sec">무게 눈금</p><div class="db-ticks">${(m.ticks || []).map(v => `<button type="button" class="${off.has(v) ? '' : 'on'}" data-q-tick="${v}" aria-pressed="${!off.has(v)}"><b>${n1(v)}</b><small>${other(v)}</small></button>`).join('')}</div>${s.tickAdd ? `<div class="db-tkadd"><input id="q-tick-new" type="number" inputmode="decimal" min="0" step="any" aria-label="추가할 눈금(${u})" placeholder="${u}"><button type="button" class="button secondary" id="q-tick-add">추가</button></div>` : `<button type="button" class="text-button" id="q-tick-addopen">＋ 눈금 직접 추가</button>`}`, 'data-q-tickclose');
}
