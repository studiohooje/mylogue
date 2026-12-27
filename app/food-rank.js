// 6.10.15 가게 이름만 치면 대표 메뉴부터(예전엔 이름이 짧은 순이라 소스·토핑·음료·포장 제품이 위에 떴다).
// 대표 메뉴 → 보통 메뉴 → 곁들임(소스·토핑·사이드·음료) 순. 메뉴 이름까지 치면 예전 순서 그대로.
const plain = t => String(t || '').toLowerCase().replace(/[\s·()[\]\-_/.,]/g, '');
const STORE = new Set(['f', 'x']); // 외식(공식·추정)
const TAIL = /^(치킨|피자|커피|버거|도넛|떡볶이|핫도그|김밥|족발|보쌈|도시락|버거앤치킨|두마리치킨|n치즈피자)$/;
// 가게마다 많이 찾는 메뉴(이름의 일부, 앞이 먼저)
const SIGN = {
 'bhc': '뿌링클 맛초킹 골드킹 후라이드콤보 양념치킨 콰삭킹', '교촌치킨': '허니콤보 레드콤보 교촌콤보 교촌오리지날 허니순살 간장콤보', 'BBQ': '황금올리브 자메이카 양념 크런치',
 '굽네': '고추바사삭 오리지널뼈 양념히어로', '또래오래': '후라이드 양념 갈릭', '던킨': '글레이즈드 보스톤크림 스트로베리필드 먼치킨', '맘스터치': '싸이버거 휠렛버거 언빌리버블버거 후라이드치킨 맘스양념치킨', '버거킹': '와퍼 불고기와퍼 치즈와퍼 통새우와퍼 몬스터와퍼 프렌치프라이',
 '맥도날드': '빅맥 상하이버거 맥스파이시 불고기버거 치즈버거 1955 후렌치', '롯데리아': '리아새우 리아불고기 데리버거 한우불고기 치즈스틱', 'KFC': '징거 오리지널치킨 핫크리스피 타워 텐더', '서브웨이': '에그마요 이탈리안비엠티 터키 스테이크 로스트치킨',
 '도미노피자': '포테이토 슈퍼디럭스 페퍼로니 슈퍼슈프림 블랙타이거 베스트콰트로', '피자헛': '페퍼로니 슈퍼슈프림 콤비네이션 치즈포켓 불고기', '미스터피자': '포테이토골드 페퍼로니 슈퍼콤비네이션 쉬림프골드 불고기',
 '스타벅스': '카페아메리카노 카페라떼 자몽허니블랙티 자바칩프라푸치노 돌체라떼 콜드브루', '배스킨라빈스': '엄마는외계인 아몬드봉봉 민트초콜릿칩 뉴욕치즈케이크 체리쥬빌레', '설빙': '인절미 팥인절미 딸기설빙 애플망고치즈', '공차': '블랙밀크티 타로밀크티 제주그린 망고',
 '동대문엽기떡볶이': '엽기떡볶이 엽기로제떡볶이 마라떡볶이 마라로제떡볶이', '성심당': '튀김소보로 판타롱부추빵 명란바게트', '미분당': '차돌박이쌀국수 양지쌀국수 차돌양지쌀국수',
 '한솥': '치킨마요 돈까스 제육 도련님', '본죽': '전복죽 소고기야채죽 쇠고기야채죽 단호박죽', '파리바게뜨': '소보루 단팥빵 소금빵 크루아상 우유식빵', '뚜레쥬르': '소보로 단팥빵 소금빵 크루아상 우유식빵'
};
const CAFE = '아메리카노 카페라떼 라떼 바닐라라떼 카페모카 카푸치노 콜드브루', PIZZA = '페퍼로니 콤비네이션 포테이토 불고기 치즈 고구마', CHICK = '후라이드 양념 간장';
const FULL = {'서브웨이': /15cm/}, WHOLE = /한마리|오리지[널날]|콤보|치킨$|뼈/; // 같은 메뉴면 이 모양부터
const SIDE = /소스|시럽|드레싱|토핑|피클|치킨무|시즈닝|디핑|케찹|케첩|머스타드|사이드|샷추가|추가|엣지[LM]?$|나폴리[LM]$|씬[LM]$|패티$|치즈볼|스틱|감자|콘샐러드|코울슬로|잼$/, DRINK = /콜라|사이다|스프라이트|환타|음료|쥬스|주스|생수|맥주|에이드/;

const CHICKEN = new Set(['bhc', 'BBQ', '굽네', '또래오래']);
let from = null, names = null;
// 검색어가 가게 이름이면 그 가게 이름, 아니면 ''
export function brandAsked(q, rows) {
 if (from !== rows) { // 행이 더 붙을 때마다 새로
  from = rows; names = new Map(); const n = new Map(), al = new Map();
  for (const r of rows) { if (!STORE.has(r[8]) || !r[1]) continue; n.set(r[1], (n.get(r[1]) || 0) + 1); for (const a of String(r[9] || '').split(' ')) if (a) al.set(`${r[1]}|${a}`, (al.get(`${r[1]}|${a}`) || 0) + 1); }
  for (const b of n.keys()) { const p = plain(b); names.set(p, b); for (let i = 2; i < p.length; i++) if (TAIL.test(p.slice(i)) && !names.has(p.slice(0, i))) names.set(p.slice(0, i), b); }
  for (const [k, c] of al) { const [b, a] = k.split('|'), p = plain(a); if (p.length > 1 && c >= n.get(b) * .8 && !names.has(p)) names.set(p, b); } // 거의 모든 메뉴에 붙은 별명만(메뉴 하나의 별명은 빼기)
 }
 const p = plain(q), b = names.get(p); if (!b || plain(b) === p) return b || '';
 const others = new Set(); for (const r of rows) if (r[1] !== b && r[0].includes(p)) { others.add(r[1]); if (others.size > 9) return ''; } // '샐러드'·'포케'처럼 음식 말이면 가게로 보지 않는다
 return b;
}
// 그 가게 메뉴를 대표 메뉴부터. 대표 메뉴마다 하나씩 먼저, 그다음 나머지
export function brandMenu(brand, rows, limit) {
 const mine = rows.filter(r => STORE.has(r[8]) && r[1] === brand), share = f => mine.filter(f).length / mine.length;
 const pizza = share(r => r[2] === '판') > .3, cafe = share(r => r[2] === '잔') > .45, sign = (SIGN[brand] || (pizza ? PIZZA : cafe ? CAFE : /치킨|통닭/.test(brand) ? CHICK : '')).split(' ').filter(Boolean);
 const full = FULL[brand] || (/치킨/.test(brand) || CHICKEN.has(brand) ? WHOLE : null);
 const side = r => SIDE.test(r[0].replace(/\s/g, '')) || (!cafe && DRINK.test(r[0])) || (pizza && r[2] !== '판') || (pizza && r[4] < 300) ? 1 : 0;
 const list = mine.map(r => ({r, n: plain(r[0]), s: side(r), f: full && !full.test(plain(r[0])) ? 1 : 0, d: r[10] === 1 ? 2 : r[10] ? 1 : 0})).sort((a, b) => a.s - b.s || a.d - b.d || a.f - b.f || a.n.length - b.n.length);
 const first = []; for (const w of sign) { const x = list.find(x => x.d < 2 && !first.includes(x) && x.n.startsWith(w)) || list.find(x => x.d < 2 && !first.includes(x) && x.n.includes(w)); if (x) first.push(x); }
 return [...first, ...list.filter(x => !first.includes(x))].slice(0, limit).map(x => x.r);
}
// 6.10.16 사람들이 부르는 다른 이름·흔한 오타 → 음식 DB의 가게 이름. '비비큐 황금올리브'처럼 메뉴를 붙여 써도 된다
const NICK = {비비큐치킨:'BBQ', 비비큐:'BBQ', 비에이치씨:'bhc', 케이에프씨:'KFC', 써브웨이:'서브웨이', 섭웨이:'서브웨이', 메가엠지씨커피:'메가MGC커피', 매머드커피:'매머드', 베스킨라빈스:'배스킨라빈스', 배스킨라빈스31:'배스킨라빈스', 베라:'배스킨라빈스', 배라:'배스킨라빈스', 던킨도너츠:'던킨', 던킨도넛:'던킨', 파리바게트:'파리바게뜨', 뚜쥬:'뚜레쥬르', 한솥도시락:'한솥', 엽떡:'동대문엽기떡볶이', 엽기떡볶이:'동대문엽기떡볶이', 응떡:'응급실국물떡볶이', 응급실떡볶이:'응급실국물떡볶이', 본죽앤비빔밥:'본죽&비빔밥', 맥날:'맥도날드', 역할맥:'역전할머니맥주', 스벅:'스타벅스', 투썸:'투썸플레이스'};
export function nickQuery(q) { const s = String(q || '').trim(), k = Object.keys(NICK).sort((a, b) => b.length - a.length).find(k => s === k || s.startsWith(k + ' ') || k.length > 2 && s.startsWith(k)); return k ? `${NICK[k]} ${s.slice(k.length).trim()}`.trim() : ''; }
