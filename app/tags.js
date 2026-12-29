// 6.9.4 대표님(2026-12-25): 음식·운동 목록 줄마다 같은 모양의 태그 여러 개. 종류마다 색이 다르고, 머신 제조사도 같은 알약 모양에 회사 색.
// 이 파일은 app.js를 import하지 않는다.
import {machinePillHTML} from './machine-tag.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// t: '요리' 같은 글자, {k:'부위', l:'하체'}(색 종류와 글자가 다를 때), {html}(제조사 알약)
export const tagsHTML = list => {
 const t = (list || []).filter(Boolean);
 return t.length ? `<span class="tg-row">${t.map(x => x.html || `<em class="tg" data-k="${esc(x.k || x)}">${esc(x.l || x)}</em>`).join('')}</span>` : '';
};

// 음식 분류(위 칩과 같은 넷): 요리·브랜드·마트·재료
export const FOOD_CATS = ['요리', '브랜드', '마트', '재료'];
const CAT = {k: '요리', e: '요리', h: '요리', d: '요리', f: '브랜드', s: '브랜드', m: '마트', p: '마트', r: '재료', b: '재료'};
export const foodCat = x => CAT[x?.dbTag] || (x?.brand ? '브랜드' : '요리');
const trust = x => x.macroEst || x.dbTag === 'x' || x.dbTag === 'e' ? '추정' : x.dbDoubt ? '확인 필요' : x.dbMaybeGone ? '단종?' : 'pfsd'.includes(x.dbTag || '-') ? '공식' : '';
export const foodTags = (x, {mine = false, often = false} = {}) => [...(x?.dbTag ? [foodCat(x), trust(x)] : []), mine && '내 음식', often && '자주'];

// 운동: 머신이면 제조사(없으면 '머신'), 아니면 기구 + 부위 + 자주
const EQ = {'덤벨/케틀벨': '덤벨', '기타': ''};
const SIDE = {single: '한쪽씩', alt: '번갈아'};
/* 6.9.4 대표님: 같은 운동을 기구·방식·한쪽씩으로 나눈 줄은 무엇이 다른지만(제조사·방식) — 부위·자주는 뺌 */
export function exerciseTags(x, {machine = null, often = false, vr = '', side = '', split = false} = {}){
 const eq = EQ[x?.equipment] ?? (x?.equipment || ''), mk = machine?.manufacturer ? {html: machinePillHTML(machine)} : machine?.name ? {k: '머신', l: machine.name} : null;
 const part = x?.part && x.part !== eq && x.part !== '기타' ? {k: '부위', l: x.part} : null;
 const way = [vr && {k: '방식', l: vr}, SIDE[side] && {k: '방식', l: SIDE[side]}];
 return split ? [mk || eq, ...way] : [mk || eq, part, ...way, often && '자주'];
}
