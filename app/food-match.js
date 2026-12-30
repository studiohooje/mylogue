// 6.10.10 대표님: 사진·말로 온 AI 답을 외식·제품 DB 값에 맞춘다 — 가게와 메뉴가 둘 다 확실할 때만.
// 확실하지 않으면 값은 그대로 두고 후보(alts)로만 보탠다. AI를 다시 부르지 않는다(비용 0).
import {foodRows, rowToFood, sizeOf, doughOf, brandedName} from './food-db.js';
import {pizzaSlices, servingChips} from './serving-size.js';
import {MASS} from './domain.js';

const SHORT = {도미노:'도미노피자', 교촌:'교촌치킨', 굽네치킨:'굽네', 비비큐:'BBQ', bbq치킨:'BBQ', bhc치킨:'bhc', 비에이치씨:'bhc', 네네:'네네치킨', 처갓집:'처갓집양념치킨', 푸라닭치킨:'푸라닭', '60계':'60계치킨', 맘터:'맘스터치', 버커킹:'버거킹', 맥날:'맥도날드', 써브웨이:'서브웨이', 스벅:'스타벅스', 투썸:'투썸플레이스', 메가커피:'메가MGC커피', 메가엠지씨커피:'메가MGC커피', 컴포즈:'컴포즈커피', 빽다방커피:'빽다방', 이디야커피:'이디야', 할리스커피:'할리스', 배라:'배스킨라빈스', 파바:'파리바게뜨', 던킨도너츠:'던킨', 엽떡:'동대문엽기떡볶이', 엽기떡볶이:'동대문엽기떡볶이', 신전:'신전떡볶이', 아웃백:'아웃백스테이크하우스', 홍콩반점:'홍콩반점0410', 역전우동:'역전우동0410', 한솥도시락:'한솥', 노브랜드:'노브랜드버거', 알볼로:'피자알볼로', 피자알볼로:'피자알볼로', 쉑쉑:'쉐이크쉑', 쉑쉑버거:'쉐이크쉑', kfc치킨:'KFC'};
const VAGUE = new Set(['달콤', '피자애', '버거리', '아침']); // 흔한 말과 겹치는 가게 이름
const plain = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const key = t => { const s = String(t || '').normalize('NFKC').replace(/라테/g, '라떼'), ice = /아이스(?!크림|박스)|\bICED?\b/i.test(s);
  const p = plain(s.replace(/아이스(?!크림|박스)|\bICED?\b|\bHOT\b/gi, ' ')).replace(/(드링크메뉴|음료|커피)$/, ''); return (ice && p ? 'ice ' : '') + p; };
const loose = k => k.replace(/(피자|치킨|버거)$/, '');
let built = 0, brands = new Map(), index = new Map(); // brands: 붙여 쓴 가게 이름 → 가게, index: 가게 → [{r, k, size, dough}]
function build(){
  const rows = foodRows(); if(built === rows.length) return; built = rows.length; brands = new Map(); index = new Map();
  for(const r of rows){ if(!r[1] || !'fspxm'.includes(r[8]) || r[10] === 1 || !(r[4] >= 0)) continue; if(!index.has(r[1])){ index.set(r[1], []); const b = plain(r[1]); if(b.length > 1 && !VAGUE.has(b)) brands.set(b, r[1]); } index.get(r[1]).push(r); }
  for(const [a, b] of Object.entries(SHORT)) if(index.has(b)) brands.set(plain(a), b);
}
// '도미노 라구 스테이크 피자', '와퍼 · 버거킹' → {brand, menu}. 가게가 안 적혔으면 null
export function splitBrand(name){
  build(); const s = String(name || '').trim(), dot = s.split(' · ');
  if(dot.length > 1){ const b = brands.get(plain(dot.at(-1))) || (index.has(dot.at(-1).trim()) ? dot.at(-1).trim() : ''); if(b){ const head = splitBrand(dot[0]); return head?.brand === b ? head : {brand:b, menu:dot.slice(0, -1).join(' ')}; } }
  const w = s.replace(/[()]/g, ' ').trim().split(/\s+/);
  for(let n = Math.min(4, w.length - 1); n > 0; n--){ const b = brands.get(plain(w.slice(0, n).join(''))); if(b) return {brand:b, menu:s.slice(cut(s, w.slice(0, n)))}; }
  return null;
}
const cut = (s, head) => { let i = 0; for(const h of head) i = s.indexOf(h, i) + h.length; return i; };
const parts = (name, brand) => { const n = (String(name).startsWith(brand) ? String(name).slice(brand.length).trim() : String(name)).replace(/\s*한 마리(\s*\([^)]*\))?$/, ''), z = sizeOf(n), d = doughOf(brand, z ? z.base : n); return {size:z?.label || '', dough:d?.dough || '', k:key(d ? d.menu : z ? z.base : n)}; };
const COUNT = new Set(['개', '인분', '회', '회분', '세트', '접시', '그릇', '잔', '컵', '줄', '봉', '팩', '캔', '병', '공기']);
// AI가 적은 양(내 몫)을 DB 음식 단위로. 못 바꾸면 null
export function qtyFor(item, f){
  const q = Number(item.servingQty) || 1, u = item.servingUnit || '', g = MASS.has(u) ? q : (Number(item.unitGrams) || 0) * q;
  /* 6.18.0 '반 마리'인데 무게를 안 적었으면 그 가게 한 마리 무게로 */const bird = u === '마리' && !(g > 0) && MASS.has(f.servingUnit) && servingChips(f).find(c => c.label === '1마리'); if(bird) return bird.qty * q;
  if(MASS.has(f.servingUnit)) return g > 0 ? g : null;
  if(u === f.servingUnit) return q;
  if(/한 마리/.test(f.name) && u !== '회') return u === '마리' ? q : u === '조각' ? q / 8 : null;
  if(u === '조각' && f.servingUnit === '판'){ const n = pizzaSlices(f); return n ? q / n : null; }
  if(u === '판' && f.servingUnit === '조각'){ const n = pizzaSlices({...f, servingUnit:'판'}); return n ? q * n : null; }
  if(MASS.has(u)) return f.unitGrams > 0 ? g / f.unitGrams : null;
  return COUNT.has(u) && COUNT.has(f.servingUnit) ? q : null;
}
const kcalAt = (f, q) => f.calories * (MASS.has(f.servingUnit) ? q / 100 : q);
// AI 추정과 이만큼 넘게 다르면(0.6배 미만·1.67배 초과) 양이나 메뉴를 잘못 짚은 것으로 보고 바꾸지 않는다
const near = (a, b) => { const x = Math.max(a, 15), y = Math.max(b, 15); return x / y >= 0.6 && x / y <= 1.67; };
// → {food, qty} (확실) | {alt} (후보) | null
export function matchFood(item){
  if(!foodRows().length || item.calories == null || (item.fromMine && !item.minePast) || item.mine || item.options) return null;
  const at = splitBrand(item.name); if(!at) return null;
  const me = parts(at.menu, at.brand); if(me.k.replace('ice ', '').length < 2) return null;
  const all = index.get(at.brand).map(r => ({r, ...parts(r[0], at.brand)}));
  let hit = all.filter(x => x.k === me.k); if(!hit.length) hit = all.filter(x => loose(x.k) === loose(me.k) && loose(me.k).length > 1);
  if(me.size) hit = hit.filter(x => x.size === me.size || !x.size);
  if(hit.some(x => x.dough)) hit = me.dough ? hit.filter(x => x.dough === me.dough) : hit.some(x => x.dough === '오리지널') ? hit.filter(x => x.dough === '오리지널') : hit;
  const c = hit.map(x => { const food = rowToFood(x.r), qty = qtyFor(item, food); return qty > 0 ? {food, qty, kcal:kcalAt(food, qty), tag:x.r[8]} : null; }).filter(Boolean)
    .sort((a, b) => (a.food.dbMaybeGone ? 1 : 0) - (b.food.dbMaybeGone ? 1 : 0) || Math.abs(a.kcal - item.calories) - Math.abs(b.kcal - item.calories)); // 지금은 없을 수 있는 메뉴는 다른 게 없을 때만
  const ok = c.find(x => x.tag !== 'x' && near(x.kcal, item.calories)); if(ok) return {food:ok.food, qty:ok.qty};
  if(!c.length) return null;
  const r1 = v => v == null ? null : Math.round(v * 10) / 10, {food:f, qty} = c[0], k = MASS.has(f.servingUnit) ? qty / 100 : qty;
  return {alt:{name:brandedName(f.name, f.brand), calories:Math.round(f.calories * k), carbs:r1(f.carbs == null ? null : f.carbs * k), protein:r1(f.protein == null ? null : f.protein * k), fat:r1(f.fat == null ? null : f.fat * k)}};
}
