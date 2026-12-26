// 2026-11-27 대표님: 좁은 칸에서는 제조사 한글명만(예: 해머 스트렝스), ⓘ(또는 제조사 이름)를 누르면
// 제조사(영문) / 모델(영문) / 방식 전체 이름. 제조사 글자는 그 회사 대표색(어두운 바탕에서 읽히게 밝기 보정).
// 이 파일은 app.js를 import하지 않는다.

// 각 회사 로고·홈페이지에서 쓰는 대표색(어림값). 없으면 마이로그 기본 글자색.
/* 2026-12-18 대표님: 회사끼리 색이 겹치면 안 됨 — 대표색이 빨강인 곳이 11곳이라, 대표색 계열을 살리되 색 계열·밝기(진한/연한)로 나눔.
   뉴텍=진한 파랑, 드랙스=연한 하늘. 서로 색 차이(Lab ΔE) 21 이상, 앱 민트·최고기록 금색과도 21 이상, 바탕 대비 4.5 이상 */
const CI = {
 'Hammer Strength': '#FF5A60', 'Life Fitness': '#FF9C9C', 'Matrix': '#F0559E', 'Panatta': '#FFA6D6', 'Cybex': '#F07A2E', 'gym80': '#FFBE8A',
 'Prime Fitness': '#DDE23A', 'Watson': '#47EB47', 'Atlantis': '#3FBF6E', 'DHZ': '#CAEA9A', 'Impulse': '#99DB57', 'BH Fitness': '#2EC4C4',
 '뉴텍(Newtech Wellness)': '#5C8DF6', 'DRAX(드랙스)': '#9EDCFF', 'Precor': '#A47CFF', 'Hoist': '#D6C2FF', 'Technogym': '#E4E7EC', 'Nautilus': '#EB47EB',
 '파워블럭': '#FFD166', '누오벨': '#FF9F6B', '보우플렉스': '#FF7A7A', /* 6.10.0 홈트 덤벨 */
};
const BG = [27, 42, 68]; // 카드 바탕(#1b2a44) 근처
const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
// 대표색이 바탕과 너무 비슷하면 흰색 쪽으로 조금씩 섞어 대비 4.5 이상으로
export function readable(h, bg = BG){
 let c = hex(h);
 for(let i = 0; i < 20 && ratio(c, bg) < 4.5; i++) c = c.map(v => v + (255 - v) * 0.12);
 return toHex(c);
}
const cache = new Map();
export function makerColor(maker){
 if(!CI[maker]) return '';
 if(!cache.has(maker)) cache.set(maker, readable(CI[maker]));
 return cache.get(maker);
}
export const makerKo = (maker, m = null) => m?.makerKo || String(maker || '').replace(/\(.*\)$/, '').trim();

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// m: 머신(브랜드면 manufacturer·makerLabel·modelLabel·lineLabel, 일반 종류면 name), spec: '원판식 · kg' 같은 한 줄
const fullOf = (m, maker, spec) => [m.makerLabel || maker, m.modelLabel || m.model || '', [...new Set([m.lineLabel, ...String(spec).split(' · ')].filter(Boolean))].join(' · ')].filter(Boolean);
const moreHTML = (full, col) => `<span class="m-more" role="button" tabindex="0" aria-label="${esc(full.join(', '))}" title="${esc(full.join('\n'))}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4M8 4.8v.01" stroke-linecap="round"/></svg><span class="m-tip" role="tooltip"><b${col ? ` style="color:${col}"` : ''}>${esc(full[0])}</b>${full.slice(1).map(x => `<span>${esc(x)}</span>`).join('')}</span></span>`;
export function machineTagHTML(m, spec = ''){
 if(!m) return '';
 const maker = m.manufacturer || '', short = maker ? makerKo(maker, m) : (m.name || m.model || '');
 if(!maker) return `<span class="m-tag"><b class="m-mk">${esc(short)}</b></span>`;
 const col = makerColor(maker);
 return `<span class="m-tag has-more"><b class="m-mk"${col ? ` style="color:${col}"` : ''}>${esc(short)}</b>${moreHTML(fullOf(m, maker, spec), col)}</span>`;
}
// 6.9.4 목록 태그 줄: 다른 태그와 같은 알약 모양, 색만 회사 색. 누르면 위와 같이 전체 이름(ⓘ는 숨김)
export function machinePillHTML(m, spec = ''){
 const maker = m?.manufacturer || ''; if(!maker) return '';
 const col = makerColor(maker);
 return `<em class="tg m-tag has-more" data-k="제조사"${col ? ` style="--c:${col}"` : ''}>${esc(makerKo(maker, m))}${moreHTML(fullOf(m, maker, spec), col)}</em>`;
}
