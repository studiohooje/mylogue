// 4.28.x 'AI 기록' 대화창 — 기록하기와 묻기를 한 창에서(대표님 2026-11-25 목업 A·B).
// - 말하듯 적거나 사진을 보내면 AI 답이 대화로 오고, 기록은 대화 안의 카드로 나온다.
// - 카드에서 양을 한 번 눌러 바꾸고(반·1·1.5, g은 ±), '다른 음식'으로 바로 교체, '기록하기'로 바로 저장, '나중에 확인'은 검토함으로.
// - 앞의 대화를 함께 보내 "콜라는 제로였어"처럼 이어서 고칠 수 있다(AI 서버 converse).
// - 사진은 'AI가 읽어 주기'와 '사진만 남기고 직접 입력' 중에서 고른다.
// 이 파일은 app.js를 import하지 않는다. 저장·검토함 넣기는 app이 넘겨준 함수로 한다.
import {servingChips} from './serving-size.js';
import {keepRowHTML} from './ai-inbox.js';
import {$s} from './app-state.js';
import {CAM} from './log-nav.js';
import {cameraSupported} from './snap-camera.js';
import {parsePaste} from './ai-paste.js';
import {MASS, isBlankSet, blankText} from './domain.js';
import {topicOf, PLACES} from './dial-topic.js';
import {scanLayerHTML, FOOD_STEPS} from './scan-fx.js';
import {matchFood, splitBrand} from './food-match.js';
import {groundItem, brandAmounts, applyLast, amountLabel, needsPick, carryPicks} from './food-pick.js';

const r1 = v => Math.round(Number(v) * 10) / 10;
const n0 = v => Math.round(Number(v) || 0).toLocaleString('ko-KR');
const hm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const CHAT_MAX = 60;
export const CHAT_PHOTO_MAX = 2; // 한 번에 보내는 사진(AI 비용·용량)
export const newChat = () => ({topic: 'meal', msgs: [], input: '', photos: [], thumbs: [], choose: false, asking: false, left: null, search: null, loaded: false});
let seq = 0;
const mid = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;

// AI 답 → 대화 한 줄(요약 글 + 기록 카드). 코드가 없으면 글만.
export function replyToMsg(raw, db = null, {match = true, skip = [], who = ''} = {}) {
 const text = String(raw || '');
 let cards = [];
 try { cards = parsePaste(text, {db}).map((d, i) => ({...d, key: `${mid()}-${i}`, status: 'open'})); } catch { cards = []; }
 if (match) for (const d of cards) if (d.type === 'meal') d.parsedData.items = d.parsedData.items.map(it => skip.includes(it.name) ? it : applyLast(toDB(it), who));
 const summary = text.replace(/```[a-zA-Z]*\s*[\s\S]*?```/g, '').replace(/\n{3,}/g, '\n\n').trim();
 return {id: mid(), role: 'ai', text: summary || (cards.length ? '이렇게 기록할까요? 음식을 누르면 양을 바꿀 수 있어요.' : '정리할 내용을 찾지 못했어요. 조금 더 자세히 적어 주세요.'), raw: text, cards, at: Date.now()};
}
/* 6.10.10 가게·메뉴가 확실하면 외식 DB 값으로(원래 AI 값은 dbWas에 남겨 되돌릴 수 있게), 아니면 후보로만 */
export function toDB(it) {
 const m = matchFood(it), branded = !!splitBrand(it.name); if (!m) return groundItem(it, {branded});
 if (m.alt) return groundItem((it.alts || []).length > 1 || (it.alts || []).some(a => a.name === m.alt.name) ? it : {...it, alts: [...(it.alts || []), m.alt]}, {branded});
 const out = swapItem({...it, servingQty: m.qty, servingUnit: m.food.servingUnit}, m.food);
 for (const k of ['sugar', 'fiber', 'satFat', 'sodium']) if (m.food[k] != null) out[k] = r1(m.food[k] * (MASS.has(m.food.servingUnit) ? m.qty / 100 : m.qty));
 return brandAmounts({...out, dbWas: {item: it, qty: m.qty}}, m.food, it);
}
/* AI 값으로 되돌리기: 그사이 바꾼 양·사람 수는 그대로 */
export function undoDB(it) {
 const w = it.dbWas; if (!w) return it;
 const out = scaleItem(w.item, r3((Number(w.item.servingQty) || 1) * Number(it.servingQty) / w.qty));
 return {...out, ...(it.share ? {share: it.share} : {}), ...(it.note ? {note: it.note} : {})};
}
/* 열량을 직접 말했으면("와퍼 700kcal") 말한 값이 먼저 */
export const saidKcal = t => /\d\s*(kcal|칼로리|킬로칼로리)/i.test(String(t || ''));
// 서버로 보낼 앞의 대화(글만). AI 말은 원문(코드 포함)을 보내야 고칠 때 전체 기록을 다시 만들 수 있다.
export function historyForServer(st, limit = 10) {
 return st.msgs.filter(m => (m.role === 'user' || m.role === 'ai') && topicOf(m) === (st.topic || 'meal')).slice(-limit).map(m => ({role: m.role === 'ai' ? 'assistant' : 'user', text: m.role === 'ai' ? (m.raw || m.text) : (m.text || (m.photos?.length ? '(사진)' : ''))})).filter(m => m.text);
}
// 양 바꾸기: 지금 값은 '먹은 양 전체' 값 → 1단위 값으로 되돌려 새 양을 곱한다
export function scaleItem(item, qty) {
 const q = Number(qty), old = Number(item.servingQty) || 1;
 if (!(q > 0)) return item;
 const f = q / old, out = {...item, servingQty: r3(q)};
 for (const k of ['calories', 'carbs', 'protein', 'fat', 'sugar', 'fiber', 'satFat', 'sodium']) if (item[k] != null && item[k] !== '') out[k] = k === 'calories' ? Math.round(Number(item[k]) * f) : r1(Number(item[k]) * f);
 if (item.aiEstimate?.estimated) { const e = {...item.aiEstimate}; for (const k of Object.keys(e)) if (/Min$|Max$/.test(k) && e[k] != null) e[k] = r1(e[k] * f); out.aiEstimate = e; }
 return out;
}
export function qtyOptions(item) {
 const q = Number(item.servingQty) || 1, unit = item.servingUnit || '';
 if (MASS.has(unit)) { const step = q >= 300 ? 50 : q >= 100 ? 20 : 10, base = Math.round(q / step) * step || q; return [...new Set([Math.max(step, base - step), q, base + step].map(r1))]; }
 return [...new Set([0.5, 1, 1.5, 2, q].map(r1))].sort((a, b) => a - b);
}
// '다른 음식'으로 바꾸기(음식 DB 결과 rowToFood 모양). 무게 단위면 지금 무게를, 아니면 1단위로.
export function swapItem(item, food) {
 const mass = MASS.has(food.servingUnit);
 const grams = MASS.has(item.servingUnit) ? Number(item.servingQty) : (Number(item.unitGrams) || 0) * (Number(item.servingQty) || 1);
 /* 6.10.16 무게를 모르면 그 메뉴의 한 그릇·한 마리로(같은 단위로 적었으면 개수만큼), 그것도 모르면 100g */
 const one = mass && !(grams > 0) ? servingChips(food)[0] : null, n = one && (item.servingUnit === '마리' || one.label === `1${item.servingUnit}`) ? Number(item.servingQty) || 1 : 1;
 const qty = mass ? (grams > 0 ? grams : one ? Math.round(one.qty * n) : 100) : (MASS.has(item.servingUnit) ? 1 : Number(item.servingQty) || 1);
 const f = mass ? qty / 100 : qty;
 const val = k => food[k] == null ? null : (k === 'calories' ? Math.round(food[k] * f) : r1(food[k] * f));
 const out = {...item, name: food.name, servingQty: qty, servingUnit: food.servingUnit, calories: val('calories'), carbs: val('carbs'), protein: val('protein'), fat: val('fat'), source: 'ai-reviewed', foodId: food.id};
 for (const k of ['aiEstimate', 'dbWas', 'amts', 'kinds', 'kind', 'base', 'from', 'options', 'pick']) delete out[k]; out.ask = false; if (food.unitGrams) out.unitGrams = food.unitGrams; else delete out.unitGrams;
 return out;
}
export const cardKcal = d => d.type === 'meal' ? (d.parsedData.items || []).reduce((s, it) => s + (Number(it.calories) || 0), 0) : null;
export const looksLikeQuestion = t => /\?|？|뭐 ?먹|어땠|어때|할까|알려|추천|왜 /.test(String(t || ''));

/* 5.18.21 대표님: 나눠 먹은 음식은 '대 1/4'처럼, 인원을 바꾸면 나눔 음식만 앱이 다시 계산(AI 다시 안 부름) */
const r3 = v => Math.round(Number(v) * 1000) / 1000;
export function shareLabel(it) {
 const n = Number(it.share), whole = Number(it.servingQty) * n, unit = it.servingUnit || '';
 if (!(n >= 2)) return null;
 return Math.abs(whole - 1) < 0.05 ? `1/${n}${unit}` : `${r1(whole)}${unit}의 1/${n}`;
}
export function reshare(item, n) {
 const to = Math.round(Number(n)), from = Number(item.share);
 if (!(from >= 2) || !(to >= 2) || to > 20 || to === from) return item;
 const f = from / to, out = {...item, share: to, servingQty: r3(item.servingQty * f), note: `${to}명이서 나눔`};
 for (const k of ['calories', 'carbs', 'protein', 'fat', 'sugar', 'fiber', 'satFat', 'sodium']) if (item[k] != null && item[k] !== '') out[k] = k === 'calories' ? Math.round(item[k] * f) : r1(item[k] * f);
 if (item.aiEstimate?.estimated) { const e = {...item.aiEstimate}; for (const k of Object.keys(e)) if (/Min$|Max$/.test(k) && e[k] != null) e[k] = r1(e[k] * f); out.aiEstimate = e; }
 if (item.options) out.options = item.options.map(o => ({...o, calories: o.calories == null ? null : Math.round(o.calories * f), carbs: o.carbs == null ? null : r1(o.carbs * f), protein: o.protein == null ? null : r1(o.protein * f), fat: o.fat == null ? null : r1(o.fat * f)}));
 return out;
}
export function pickOption(item, label) {
 const o = (item.options || []).find(x => x.label === label); if (!o) return item;
 const out = {...item, pick: label, ask: false, calories: o.calories, carbs: o.carbs, protein: o.protein, fat: o.fat};
 if (out.aiEstimate?.estimated) out.aiEstimate = {...out.aiEstimate, caloriesMin: null, caloriesMax: null};
 return out;
}
// 메이트 가져오기: 술·음료는 사용자가 고른 것만(mine). AI가 사진에서 본 술·음료는 뺀다(중복 방지)
export const DRINK_RE = /소주|맥주|막걸리|와인|하이볼|사케|고량주|위스키|칵테일|소맥|콜라|사이다|탄산|음료|주스|에이드|커피|아메리카노|라떼|생수|물$|토닉|에너지 ?드링크|우유|두유|차$|티$/;
/* 고른 술·음료(mine)는 AI가 표시를 빠뜨려도 남긴다 — 소맥은 소주·맥주도, 음료는 술이 아닌 음료 */
const KEEP = {'소주': /소주|소맥/, '맥주': /맥주|소맥/, '소맥': /소주|맥주|소맥/, '음료': /콜라|사이다|탄산|음료|주스|에이드|커피|아메리카노|라떼|토닉|우유|두유|차$|티$/};
export function dropPhotoDrinks(cards, chose = '') {
 const keep = KEEP[chose];
 return cards.map(d => d.type !== 'meal' ? d : {...d, parsedData: {...d.parsedData, items: (d.parsedData.items || []).filter(it => { const n = String(it.name || '').split(' · ')[0].trim(); return it.mine || (keep && keep.test(n)) || !DRINK_RE.test(n); })}}).filter(d => d.type !== 'meal' || d.parsedData.items.length);
}
const qtyLabel = (q, unit) => MASS.has(unit) ? `${n0(q)}${unit}` : `${r1(q)}${unit || ''}`;
const shareRow = (d, mi, ci, open, esc) => { const n = (d.parsedData.items || []).find(it => it.share)?.share; if (!n) return ''; const ns = [...new Set([Math.max(2, n - 1), n, n + 1])]; return `<div class="chat-share"><span>${n}명이서 나눈 내 몫</span>${open ? `<div class="chips">${ns.map(k => `<button type="button" class="chip ${k === n ? 'active' : ''}" data-chat-share="${mi}|${ci}|${k}" aria-pressed="${k === n}">${k}명</button>`).join('')}</div>` : ''}</div>`; };
/* 6.9.0 대표님: 사진 분석 중엔 보낸 사진을 크게 펴서 스캔하고, 답이 오면 같은 사진의 음식 자리에 번호 이름표를 붙인다.
   이름표를 누르면 '이 음식은'(헷갈릴 만한 후보·직접 찾기·음식 아님). 양은 카드의 칩에서만 바꾼다(같은 입력을 두 곳에 두지 않음) */
export const PIN_COLORS = ['#ffd25e', '#7ee0a1', '#f5a37a', '#8ce4e0', '#b8aaf2', '#ff9db5'];
export function photoPins(msgs, mi) {
 const out = [], spotted = m => m?.role === 'ai' && (m.cards || []).some(d => d.type === 'meal' && (d.parsedData?.items || []).some(it => Array.isArray(it.spot)));
 /* 6.9.1 말로 고친 뒤의 답에도 이름표가 붙도록, 다음 사진을 보내기 전까지 이름표 있는 가장 새 답을 쓴다 */
 let at = -1; for (let k = mi + 1; k < msgs.length && !(msgs[k].role === 'user' && msgs[k].photos?.length); k++) if (spotted(msgs[k])) at = k;
 const nx = msgs[at]; if (!nx) return out;
 (nx.cards || []).forEach((d, ci) => { if (d.type !== 'meal') return; const dots = needsPick(d.parsedData?.items || []); (d.parsedData?.items || []).forEach((it, ii) => { if (Array.isArray(it.spot) && it.spot.length >= 2) out.push({key: `${at}|${ci}|${ii}`, it, open: d.status === 'open', dot: d.status === 'open' && dots.has(ii), n: out.length + 1, c: PIN_COLORS[out.length % PIN_COLORS.length]}); }); });
 return out;
}
let curPins = {};
/* 6.9.1 후보로 바꾸기: 후보의 AI 추정값을 그대로 쓰고, 원래 음식은 후보로 남겨 되돌릴 수 있게. 값 없는 후보면 null(→ 음식 찾기) */
export function altSwap(it, a) {
 if (a?.calories == null) return null;
 const out = {...it, name: a.name, calories: a.calories, carbs: a.carbs ?? null, protein: a.protein ?? null, fat: a.fat ?? null, alts: [{name: it.name, calories: it.calories, carbs: it.carbs, protein: it.protein, fat: it.fat}, ...(it.alts || []).filter(x => x.name !== a.name)].slice(0, 2)};
 for (const k of ['aiEstimate', 'options', 'pick', 'fromMine', 'aiVals', 'dbWas', 'foodId', 'sugar', 'fiber', 'satFat', 'sodium', 'amts', 'kinds', 'kind', 'base', 'from', 'near', 'aiName']) delete out[k];
 const g = groundItem({...out, qtySaid: true}, {branded: !!splitBrand(a.name)}); /* 6.18.0 후보도 음식 DB에 있으면 그 값으로 */
 return {...g, qtySaid: it.qtySaid, ask: false};
}
/* 6.9.1 말로 고친 답(사진 없이 다시 온 목록)에 이전 이름표 자리를 옮긴다: 같은 이름 먼저, 개수가 같으면 같은 순서 */
export function carrySpots(prev, next) {
 if (!prev?.some(p => p.spot) || !next?.length || next.some(it => it.spot)) return next;
 const used = new Set();
 next.forEach((it, i) => { let j = prev.findIndex((p, k) => p.spot && !used.has(k) && pinName(p) === pinName(it)); const same = j >= 0; if (j < 0 && prev.length === next.length && prev[i]?.spot && !used.has(i)) j = i; if (j >= 0) { used.add(j); it.spot = prev[j].spot; if (same && prev[j].alts && !it.alts) it.alts = prev[j].alts; } });
 return next;
}
/* 대화에서: 아직 저장 안 한(열린) 이름표 카드가 있을 때만 */
export function carryChatSpots(msgs, cards) {
 for (let k = msgs.length - 1; k >= 0; k--) { const m = msgs[k]; if (m.role === 'user' && m.photos?.length) return;
  if (m.role !== 'ai') continue; const said = msgs.at(-1)?.role === 'user' ? msgs.at(-1).text : '', prev = (m.cards || []).filter(d => d.type === 'meal' && d.status === 'open').flatMap(d => d.parsedData?.items || []);
  const next = (cards || []).filter(d => d.type === 'meal').flatMap(d => d.parsedData?.items || []);
  if (prev.length) { carrySpots(prev, next); carryPicks(prev, next, said); return; } }
}
const pinName = it => String(it.name || '').split(' · ')[0].trim();
const DOT = '<i class="pick-dot" aria-hidden="true"></i>';
/* 6.18.0 대표님 목업: 빨간 점 이름표(또는 목록의 음식 이름)를 누르면 양 → 종류 → 직접 찾기가 펼쳐진다 */
function pickPanel(it, key, esc) {
 const chip = (on, attr, t) => `<button type="button" class="chip${on ? ' active' : ''}" ${attr} aria-pressed="${!!on}">${esc(t)}</button>`, row = (lab, h) => h ? `<div class="chips chat-pinalts" role="group" aria-label="${lab}">${h}</div>` : '';
 const amt = it.amts ? it.amts.map((a, i) => chip(Math.abs(a.qty - it.servingQty) < 1e-6, `data-chat-amt="${key}|${i}"`, a.label)).join('') : it.options ? it.options.map(o => chip(o.label === it.pick, `data-chat-opt="${key}|${esc(o.label)}"`, o.label)).join('') : it.share || it.mine ? '' : qtyOptions(it).map(q => chip(Number(q) === Number(it.servingQty), `data-chat-qty="${key}|${q}"`, qtyLabel(q, it.servingUnit))).join('');
 const alts = (it.alts || []).map((a, j) => [a.name, j]).filter(([n]) => n && n !== pinName(it)).slice(0, 2);
 const kind = it.kinds ? it.kinds.map((k, i) => chip(k[1] === it.kind, `data-chat-kind="${key}|${i}"`, k[0])).join('') : alts.length ? chip(true, 'disabled', pinName(it)) + alts.map(([n, j]) => chip(false, `data-chat-alt="${key}|${j}"`, n)).join('') : '';
 return `${row('먹은 양', amt)}${row('음식 종류', kind)}<div class="chips chat-pinacts"><button type="button" class="chip" data-chat-swap="${key}">직접 찾기</button>${it.dbWas ? `<button type="button" class="chip" data-chat-undb="${key}">AI 값으로</button>` : ''}<button type="button" class="chip chat-pindrop" data-chat-drop="${key}">음식 아님</button></div>`;
}
function photoHTML(m, mi, st, esc, scanning) {
 const ps = m.photos || []; if (!ps.length) return '';
 const pins = scanning ? [] : photoPins(st.msgs || [], mi), canEdit = pins.some(p => p.open);
 if (!scanning && !pins.length) return `<div class="chat-photos">${ps.map(p => `<img src="${esc(p)}" alt="보낸 사진">`).join('')}</div>`;
 const pick = !st.pinRow && pins.find(p => p.key === st.pin && p.open); const fresh = !scanning && Date.now() - (Number(st.msgs[mi + 1]?.at) || 0) < 2500; /* 답이 막 왔을 때만 이름표가 톡톡 붙는다(다시 그릴 때마다 튀지 않게) */
 let addDone = false;
 const frames = ps.map((p, pi) => {
  const mine = pins.filter(x => (Number(x.it.spot[2]) || 1) === pi + 1);
  if (!scanning && !mine.length) return `<img class="chat-pthumb" src="${esc(p)}" alt="보낸 사진 ${pi + 1}">`;
  const tags = mine.map(x => { const lab = `<b>${x.n}</b><span>${esc(pinName(x.it))}</span>${x.dot ? DOT : ''}`, pos = `left:${Math.min(92, Math.max(8, Number(x.it.spot[0])))}%;top:${Math.min(94, Math.max(6, Number(x.it.spot[1])))}%;--c:${x.c}`;
   return x.open ? `<button type="button" class="chat-pin${pick === x ? ' on' : ''}" style="${pos}" data-chat-pin="${x.key}" aria-pressed="${pick === x}" aria-label="${x.n}번 ${esc(pinName(x.it))} ${x.dot ? '고르기' : '고치기'}">${lab}</button>` : `<span class="chat-pin" style="${pos}">${lab}</span>`; }).join('');
  const add = canEdit && !scanning && !addDone ? (addDone = true, '<button type="button" class="chat-padd" data-chat-missing>＋ 빠진 음식</button>') : '';
  return `<figure class="chat-ptag${scanning ? ' scan-frame' : ''}${pick ? ' picking' : ''}${fresh ? ' fresh' : ''}"><img src="${esc(p)}" alt="${scanning ? 'AI가 보는 사진' : '보낸 사진'} ${pi + 1}">${scanning ? scanLayerHTML(pi === 0 ? FOOD_STEPS : []) : tags + add}</figure>`;
 }).join('');
 const pop = pick ? `<div class="chat-pinpop" style="--c:${pick.c}" role="group" aria-label="${pick.n}번 음식 고치기"><h4><b>${pick.n}</b>${esc(pinName(pick.it))}</h4>${pickPanel(pick.it, pick.key, esc)}</div>` : '';
 return `<div class="chat-photos tagged">${frames}</div>${pop}`;
}
function mealCardHTML(d, mi, ci, st, esc) {
 const items = d.parsedData.items || [], open = d.status === 'open';
 const at = items[0]?.loggedAt ? hm(new Date(items[0].loggedAt)) : '', dots = open ? needsPick(items) : new Set();
 const rows = items.map((it, ii) => {
  const key = `${mi}|${ci}|${ii}`, searching = st.search?.key === key;
  const est = it.aiEstimate?.estimated && it.aiEstimate.caloriesMin != null ? ` · AI 추정 ${n0(it.aiEstimate.caloriesMin)}~${n0(it.aiEstimate.caloriesMax)}kcal` : '';
  const macro = [it.carbs, it.protein, it.fat].some(v => v != null) ? ` · 탄 ${r1(it.carbs ?? 0)} 단 ${r1(it.protein ?? 0)} 지 ${r1(it.fat ?? 0)}` : '';
  const tags = `${it.share ? ' <em class="chat-tag">나눔</em>' : ''}${it.mine ? ' <em class="chat-tag mine">내가 고름</em>' : ''}${it.from ? ` <em class="chat-tag">${esc(it.from)}</em>` : ''}`;
  const pn = curPins[key], on = !!(open && st.pinRow && st.pin === key), dot = !pn && dots.has(ii) ? DOT : '';
  const main = `<b>${pn ? `<i class="chat-pinno" style="--c:${pn.c}">${pn.n}</i>` : ''}${esc(it.name)}${tags}${dot}</b><small>${esc(it.options ? it.pick : amountLabel(it) || shareLabel(it) || qtyLabel(it.servingQty, it.servingUnit))}${esc(macro)}${esc(it.options ? '' : est)}</small>`;
  return `<div class="chat-item">${open ? `<button type="button" class="chat-item-main chat-row" data-chat-row="${key}" aria-expanded="${on}">${main}</button>` : `<div class="chat-item-main">${main}</div>`}<span class="chat-kcal">${it.was != null ? `<s class="chat-was">${n0(it.was)}</s>` : ''}${it.calories == null ? '—' : n0(it.calories)}</span>${on ? `<div class="chat-rowpick">${pickPanel(it, key, esc)}</div>` : ''}${searching ? `<div class="chat-search"><input id="chat-swap-q" type="search" placeholder="'${esc(it.name)}' 대신 찾기" value="${esc(st.search.q || '')}" autocomplete="off"><div class="chat-search-res">${(st.search.results || []).slice(0, 6).map((f, fi) => `<button type="button" class="chat-res" data-chat-pick="${fi}"><span>${esc(f.name)}</span><small>${f.calories == null ? '' : `${n0(f.calories)}kcal / ${MASS.has(f.servingUnit) ? `100${f.servingUnit}` : `1${f.servingUnit}`}`}</small></button>`).join('')}${st.search.q.trim() ? `<button type="button" class="chat-res chat-guess" data-chat-guess><span>'${esc(st.search.q.trim())}'</span><small>AI 추정으로</small></button>` : '<p class="hint">이름을 적으면 바로 찾아요.</p>'}</div><button type="button" class="text-button" data-chat-swap-close>닫기</button></div>` : ''}</div>`;
 }).join('');
 return `<div class="chat-card"><div class="chat-card-head"><span>${d.fixOf ? esc(d.fixOf.slot) : '식사'}${at ? ` · ${at}` : ''}</span><span class="pill-kcal">${(d.parsedData.items || []).some(it => it.calories == null) ? (cardKcal(d) ? `${n0(cardKcal(d))}kcal+` : '열량 확인 필요') : `${n0(cardKcal(d))}kcal`}</span></div>${shareRow(d, mi, ci, open, esc)}${rows}${cardActions(d, mi, ci)}</div>`;
}
function bodyCardHTML(d, mi, ci, esc) {
 const p = d.parsedData, open = d.status === 'open';
 const vals = [p.weight != null && `체중 ${Number(p.weight).toFixed(1)}kg`, p.bodyFatPct != null && `체지방률 ${r1(p.bodyFatPct)}%`, p.skeletalMuscle != null && `골격근량 ${r1(p.skeletalMuscle)}kg`, p.waistCm != null && `허리 ${r1(p.waistCm)}cm`].filter(Boolean).join(' · ');
 return `<div class="chat-card"><div class="chat-card-head"><span>체중·인바디</span></div><div class="chat-item"><div class="chat-item-main"><b>${esc(vals || '수치')}</b><small>${esc(p.date || '')}</small></div>${open && p.weight != null ? `<div class="chips chat-chips"><button type="button" class="chip" data-chat-w="${mi}|${ci}|-0.1">− 0.1</button><button type="button" class="chip active" disabled>${Number(p.weight).toFixed(1)}</button><button type="button" class="chip" data-chat-w="${mi}|${ci}|0.1">+ 0.1</button></div>` : ''}</div>${cardActions(d, mi, ci)}</div>`;
}
function workoutCardHTML(d, mi, ci, esc) {
 const ex = d.parsedData.exercises || [];
 return `<div class="chat-card"><div class="chat-card-head"><span>운동 · ${esc(d.parsedData.title || '')}</span></div>${ex.map(e => `<div class="chat-item"><div class="chat-item-main"><b>${esc(e.name)}</b><small>${e.kind === 'cardio' ? `${e.durationMin ?? '-'}분` : `${(e.sets || []).length}세트 · ${(e.sets || []).map(s => isBlankSet(s) ? blankText(s) : `${r1(s.weight)}${s.unit || 'kg'}×${s.reps}`).slice(0, 3).join(', ')}`}</small></div></div>`).join('')}${cardActions(d, mi, ci)}</div>`;
}
/* 5.13.59 F-20·T-02: 고쳐 말하면 새 카드가 와서 앞 기록과 둘 다 남았다 → 같은 날·같은 끼니(또는 90분 안)에 앞서 기록한 카드가 있으면 '앞 기록 바꾸기 / 따로 기록하기'를 고르게 */
let curMsgs = [];
const dayOfCard = d => { const p = d.parsedData || {}; if (d.type === 'meal') { const it = (p.items || [])[0] || {}; return {day: String(it.date || it.loggedAt || '').slice(0, 10), at: Date.parse(it.loggedAt || '') || 0, mt: it.mealType || ''}; } return {day: String(p.date || '').slice(0, 10), at: 0, mt: ''}; };
export function priorSaved(msgs, d, mi) {
 const me = dayOfCard(d); if (!me.day) return '';
 for (let i = mi - 1; i >= Math.max(0, mi - 8); i--) {
  const cs = msgs[i]?.cards || [];
  for (let j = cs.length - 1; j >= 0; j--) { const c = cs[j]; if (c.status !== 'saved' || c.type !== d.type) continue; const o = dayOfCard(c); if (o.day !== me.day) continue;
   if (d.type === 'meal' && !((me.mt && me.mt === o.mt) || (!me.mt && me.at && o.at && Math.abs(me.at - o.at) <= 90 * 60e3))) continue;
   return `${i}|${j}`; }
 }
 return '';
}
/* 5.18.25 대표님: 메이트 사진에서 온 식사는 저장할 때 같이 먹은 사람(같은 방, 한 명씩 고름)에게도 보낸다 */
function mateSendHTML(d, mi, ci) {
 const ppl = d.type === 'meal' ? d.mate?.ppl || [] : []; if (!ppl.length) return '';
 const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
 const on = new Set(d.sendTo || []);
 return `<div class="chat-mate"><b>같이 먹은 사람에게도 보내기</b><div class="chat-mate-ppl">${ppl.map(p => `<button type="button" class="chip${on.has(p.uid) ? ' active' : ''}" data-chat-mate="${mi}|${ci}|${esc(p.uid)}" aria-pressed="${on.has(p.uid)}"><span class="mate-av sm" style="--c:${esc(p.c || '#8ce4e0')}">${esc((p.name || '?').slice(0, 1))}</span>${esc(p.name)}</button>`).join('')}</div></div>`;
}
function cardActions(d, mi, ci) {
 if (d.status === 'replaced') return '<div class="chat-done">아래 기록으로 바꿨어요</div>';
 if (d.status === 'saved') return `<div class="chat-done">✓ ${d.suggest ? '먹을 것 미리에 넣었어요' : d.fixedFrom ? `${String(d.fixOf?.slot || '식사').replace(/[&<>"']/g, '')} 기록을 바꿨어요` : '기록했어요'}${d.sentTo?.length ? ` · ${d.sentTo.map(u => d.mate?.ppl?.find(p => p.uid === u)?.name || '메이트').join(', ').replace(/[&<>"']/g, '')}에게 보냄` : ''} <button type="button" class="text-button" data-chat-undo="${mi}|${ci}">되돌리기</button></div>`;
 if (d.status === 'later') return '<div class="chat-done">검토함에 넣었어요</div>';
 if (d.status === 'kept') return '<div class="chat-done">원래 기록을 그대로 뒀어요</div>';
 /* 6.6.0 저장한 식사 고치기: 원래 끼니를 바꾸거나(같은 자리·시각), 그대로 둔다. 말만 하고 맞춰 짐작한 경우엔 '따로 기록하기'도 */
 if (d.fixOf) return `${mateSendHTML(d, mi, ci)}<div class="actions chat-actions"><button type="button" class="button" data-chat-fix="${mi}|${ci}">${String(d.fixOf.slot).replace(/[&<>"']/g, '')} 기록 바꾸기</button>${d.fixOf.guessed ? `<button type="button" class="button secondary" data-chat-save="${mi}|${ci}">따로 기록하기</button>` : `<button type="button" class="button secondary" data-chat-keep="${mi}|${ci}">그대로 두기</button>`}</div>`;
 /* 6.3.1 다음 식사 추천 카드: 먹은 게 아니라 '먹을 것 미리'(예정)로만 넣는다 */
 if (d.suggest) return `<div class="actions chat-actions"><button type="button" class="button" data-chat-save="${mi}|${ci}">먹을 것 미리에 넣기</button></div>`;
 const prev = priorSaved(curMsgs, d, mi), keep = keepRowHTML(d, `chat:${mi}|${ci}`);
 if (prev) return `${keep}${mateSendHTML(d, mi, ci)}<div class="actions chat-actions"><button type="button" class="button" data-chat-replace="${mi}|${ci}|${prev}">앞 기록 바꾸기</button><button type="button" class="button secondary" data-chat-save="${mi}|${ci}">따로 기록하기</button></div>`;
 return `${keep}${mateSendHTML(d, mi, ci)}<div class="actions chat-actions"><button type="button" class="button" data-chat-save="${mi}|${ci}">기록하기</button><button type="button" class="button secondary" data-chat-later="${mi}|${ci}">나중에 확인</button></div>`;
}
const SUGGEST = [['🍚 점심 기록', '점심에 '], ['⚖️ 체중계 사진', '#photo'], ['🏋️ 오늘 운동', '오늘 운동: '], ['🤔 저녁 뭐 먹지?', '!오늘 저녁 뭐 먹으면 좋을까?'], ['📊 이번 주 어땠어?', '!이번 주 기록 어땠어?']];
// 6.0.2 대표님(시안): 맨 위는 짧게, 바로 쓰는 버튼은 주제마다 셋만 입력칸 위에
const GREET = {meal: '무엇을 드셨어요? 말하듯 적거나 사진을 보내 주세요.', gym: '오늘 무슨 운동 하세요? 기구를 찍어 보내면 지난 기록을 보고 무게를 알려 드려요.', body: '체중을 적거나 체중계 사진을 보내 주세요.'};
function dialHeadHTML(st, left) {
 const last = (st.msgs || []).filter(m => topicOf(m) === st.topic).at(-1), pic = st.asking ? 'think' : last?.role === 'note' && !last.action ? 'sorry' : 'hi';
 return `<div class="dl-head"><img src="art/milo-${pic}.webp" alt="" width="52" height="52"><div><b>마일로 코치</b><small>참고용이에요. 진단이나 처방이 아니에요.</small></div>${left != null ? `<small class="dl-left">오늘 ${left}번 남음</small>` : ''}</div>`;
}
function dialChipsHTML(st, plus) {
 const b = (l, v) => `<button type="button" class="chip" data-chat-suggest="${v}" ${st.asking ? 'disabled' : ''}>${l}</button>`;
 // 무료는 질문을 받지 않는다(서버가 거절하면서 하루 횟수만 줄어듦) → 소개로
 const q = (l, v) => plus ? b(l, v) : `<button type="button" class="chip off" data-dial-intro>${l}<small>플러스</small></button>`;
 const rows = {
  meal: [(plus ? `<button type="button" class="chip" data-chat-next ${st.asking ? 'disabled' : ''}>다음 식사 추천</button>` : q('다음 식사 추천', '')), b('사진으로 기록', '#cam'), q('지난 식사 찾기', '지난 식사에서 ')],
  gym: [`<button type="button" class="chip" data-chat-machine ${st.asking ? 'disabled' : ''}>기구 찍고 무게 추천</button>`, b('말로 기록', '오늘 운동: '), q('지난 운동 찾기', '지난 운동에서 ')],
  body: [b('체중계 찍기', '#cam'), b('말로 기록', '오늘 체중 '), q('체중 흐름 보기', '!최근 체중이 어떻게 변했는지 알려 줘')],
 };
 return `<div class="dl-chips">${(rows[st.topic] || rows.meal).join('')}</div>`;
}
const dayKey = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export function dayLabel(t, now = Date.now()) { const k = dayKey(t), gap = Math.round((dayKey(now) - k) / 864e5), d = new Date(t); return gap === 0 ? '오늘' : gap === 1 ? '어제' : `${d.getMonth() + 1}/${d.getDate()}`; }
export function chatHTML(st, esc, {plus = false, left = null, connected = true, adminView = null, page = false} = {}) {
 curMsgs = st.msgs || []; curPins = {};
 const lastMe = curMsgs.map(m => m.role).lastIndexOf('user');
 curMsgs.forEach((m, i) => { if (m.role === 'user' && (m.photos || []).length) for (const p of photoPins(curMsgs, i)) curPins[p.key] = p; });
 /* 5.22.3 아일로그 화면에서는 최근 대화만 펴 두고 앞의 것은 눌러서 본다(열자마자 옛 대화부터 보이지 않게) */
 const topic = st.topic || 'meal', vis = curMsgs.map((m, i) => topicOf(m) === topic ? i : -1).filter(i => i >= 0), hid = page && !st.all ? Math.max(0, vis.length - 6) : 0, from = vis[hid] ?? 0; let day = 0;
 const msgs = (hid ? `<button type="button" class="text-button chat-older" data-chat-all>이전 대화 ${hid}개 보기</button>` : '') + st.msgs.map((m, mi) => {
  if (mi < from || topicOf(m) !== topic) return '';
  const turn = page && m.at && dayKey(m.at) !== day ? `<div class="chat-day">${dayLabel(day = m.at)}</div>` : ''; if (m.at) day = dayKey(m.at);
  return turn + (() => {
  if (m.role === 'user') return `<div class="chat-msg me">${photoHTML(m, mi, st, esc, !!st.asking && mi === lastMe)}${m.text ? `<p>${esc(m.text).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
  if (m.fixHead) return `<div class="chat-note">${esc(m.text)}</div>`;
  if (m.role === 'note') return `<div class="chat-note">${esc(m.text)}${m.action === 'meal' ? ' <button type="button" class="text-button" data-modal="meal">식사 직접 입력 ›</button>' : ''}</div>`;
  return `<div class="chat-msg ai">${page ? '' : '<span class="who">마일로 코치</span>'}<p>${esc(m.text).replace(/\n/g, '<br>')}</p></div>${m.text && !$s.DEMO ? `<div class="mate-acts chat-acts" style="justify-content:flex-start;align-self:flex-start;margin:-4px 0 0"><button type="button" data-chat-more="${mi}" aria-label="이 답 메뉴" aria-expanded="${st.moreAt === mi}">⋯</button>${st.moreAt === mi ? `<button type="button" data-chat-report="${mi}">이 답 신고</button>` : ''}</div>` : ''}${(m.cards || []).map((d, ci) => d.type === 'meal' ? mealCardHTML(d, mi, ci, st, esc) : d.type === 'body' ? bodyCardHTML(d, mi, ci, esc) : d.type === 'workout' ? workoutCardHTML(d, mi, ci, esc) : '').join('')}${m.start ? `<button type="button" class="text-button chat-start" data-chat-start="${mi}">${esc(m.start.name)} 시작 ›</button>` : ''}${m.places && !m.placeDone ? `<div class="chips chat-places">${PLACES.map(([k, l]) => `<button type="button" class="chip" data-chat-place="${mi}|${k}" ${st.asking ? 'disabled' : ''}>${l}</button>`).join('')}</div>` : ''}${m.grip && !m.gripDone ? `<button type="button" class="text-button chat-start" data-chat-grip="${mi}" ${st.asking ? 'disabled' : ''}>${esc(m.grip.label)} ›</button>` : ''}`;
  })();
 }).join('');
 const empty = !vis.length && page ? `<div class="chat-msg ai"><p>${GREET[topic]}</p></div>` : !vis.length ? `<div class="chat-msg ai"><span class="who">마일로 코치</span><p>먹은 것, 한 운동, 체중을 말하듯 적거나 사진을 보내 주세요. 포장지나 체중계 사진도 읽어요. 확정은 언제나 직접 해요.</p></div><div class="chips chat-suggest">${SUGGEST.map(([l, v]) => `<button type="button" class="chip" data-chat-suggest="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : '';
 /* 5.18.2 대표님(목업 1안): 고른 사진은 바로 보내지 않고 입력칸 안에 붙는다(✕ 빼기·＋ 더 넣기). 보내기 = 사진과 말을 함께 AI에게 */
 const tray = st.thumbs.length ? `<div class="chat-tray" role="group" aria-label="보낼 사진 ${st.thumbs.length}장">${st.thumbs.map((p, i) => `<span class="chat-tray-th"><img src="${esc(p)}" alt="보낼 사진 ${i + 1}"><button type="button" class="chat-tray-x" data-chat-photo-x="${i}" aria-label="사진 ${i + 1} 빼기">✕</button></span>`).join('')}${st.thumbs.length < CHAT_PHOTO_MAX ? '<button type="button" class="chat-tray-add" data-chat-cam aria-label="사진 더 넣기">＋</button>' : ''}</div>` : '';
 const switchBar = st.pickAsk ? `<div class="ai-switch-warn" role="alertdialog" aria-label="다른 방법으로 입력"><b>다른 방법으로 입력할까요?</b><span>지금 대화와 고른 사진이 지워져요. 이미 저장한 기록은 그대로예요.</span><div class="actions"><button type="button" class="button" data-ai-pick-ok>지우고 바꾸기</button><button type="button" class="button secondary" data-ai-pick-no>계속 입력</button></div></div>` : '';
 const back = '<button type="button" class="ai-back" data-ai-pick aria-label="뒤로 가서 다른 방법으로 입력">‹ 다른 방법으로 입력</button>';
 return `<div class="ai-chat-wrap${page ? ' dl-page' : ''}">${page ? dialHeadHTML(st, plus ? null : left) : `${back}${switchBar}<div class="chat-top">${adminView ? `<span class="seg chat-view" role="group" aria-label="슈퍼관리자 보기 기준">${[['free', '일반'], ['plus', '플러스']].map(([k, l]) => `<button type="button" class="${adminView === k ? 'active' : ''}" data-plan-view="${k}" aria-pressed="${adminView === k}">${l}</button>`).join('')}</span>` : plus ? '<span class="status-badge info plus-cap">✦ 플러스</span>' : ''}${left != null ? `<span class="hint">오늘 AI ${left}번 남음</span>` : ''}</div>`}
 ${connected ? '' : '<p class="hint warn">AI가 아직 연결되지 않았어요. 연결되면 바로 대화할 수 있어요.</p>'}
 ${st.report ? `<div class="mate-ov" style="position:fixed;inset:0;z-index:999" data-chat-repclose><div class="mate-sheet" role="dialog" aria-label="답 신고"><div class="mate-sh"><b>답 신고</b><button type="button" class="mate-ib" data-chat-repclose aria-label="닫기">✕</button></div><div style="display:grid;gap:8px;padding:4px 0 8px"><p class="hint" style="margin:0 0 4px">이유를 누르면 질문과 답이 운영자에게 가요.</p>${[['wrong', '틀린 정보'], ['danger', '건강에 위험한 조언'], ['rude', '불쾌한 말'], ['etc', '기타']].map(([k, l]) => `<button type="button" class="button secondary" data-chat-rep="${k}" ${st.report.busy ? 'disabled' : ''}>${l}</button>`).join('')}</div></div></div>` : ''}<div class="chat-log" id="chat-log" aria-live="polite">${empty}${msgs}${st.asking && (st.askTopic || topic) === topic ? `<div class="chat-msg ai typing">${page ? '' : '<span class="who">마일로 코치</span>'}<p>정리하는 중…</p></div>` : ''}</div>${page ? dialChipsHTML({...st, topic}, plus) : ''}
 ${st.camMenu ? `<div class="chat-cam-menu" role="menu" aria-label="사진 넣기">${cameraSupported()?`<button type="button" class="chat-cam-item" role="menuitem" id="chat-cam-live">사진 찍기</button>`:`<label class="chat-cam-item" role="menuitem">사진 찍기<input id="chat-photo-cam" type="file" accept="image/*" capture="environment" hidden></label>`}<label class="chat-cam-item" role="menuitem">앨범에서 고르기<input id="chat-photo" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label><button type="button" class="chat-cam-item" role="menuitem" data-mate-picker>메잇로그에서 가져오기</button>${st.thumbs.length ? '<button type="button" class="chat-cam-item" role="menuitem" data-chat-photo="only">AI 없이 사진만 남기기</button>' : ''}${page ? '<button type="button" class="chat-cam-item" role="menuitem" data-ai-pick>다른 방법으로 입력</button>' : ''}</div>` : ''}<div class="chat-input${tray ? ' has-photos' : ''}">${tray}<button type="button" class="chat-cam" data-chat-cam aria-label="사진 넣기(찍기·앨범·메잇로그)" aria-expanded="${!!st.camMenu}">${CAM}</button><textarea id="chat-text" rows="1" placeholder="${st.thumbs.length ? '사진에 한마디 (없어도 돼요)' : topic === 'meal' && st.freeLeft > 0 ? `고쳐 말하기 ${st.freeLeft}번 무료` : '말하듯 적어 주세요'}" ${st.asking ? 'disabled' : ''}>${esc(st.input || '')}</textarea><button type="button" class="chat-send" id="chat-send" aria-label="보내기" ${st.asking ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
 ${page ? '' : '<p class="hint chat-foot">AI 답은 참고용이에요. 진단이나 처방이 아니에요.</p>'}</div>`;
}
