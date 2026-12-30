// 6.18.0 대표님: AI가 어림한 열량은 믿기 어렵다 → AI는 '무슨 음식·얼마나'만 고르고 값은 음식 DB에서 가져온다.
// 양은 g 대신 반 공기·한 그릇·몇 젓가락 같은 말로 고르고, DB에 없는 음식은 가장 가까운 음식 값을 쓰고 그렇게 표시한다.
// AI를 다시 부르지 않는다(비용 0). 이 파일은 app.js·ai-chat.js를 import하지 않는다.
import {foodRows} from './food-db.js';
import {servingChips, pizzaChips} from './serving-size.js';
import {MASS} from './domain.js';

const plain = t => String(t || '').normalize('NFKC').toLowerCase().replace(/\(집밥\)/g, '').replace(/[^0-9a-z가-힣]/g, '');
const r1 = v => Math.round(Number(v) * 10) / 10, r3 = v => Math.round(Number(v) * 1000) / 1000;
const NUT = ['calories', 'carbs', 'protein', 'fat', 'sugar', 'fiber', 'satFat', 'sodium'];
const FROM = {k: '식약처', d: '식약처', b: '식약처', h: '집밥 표준', r: '식품성분표', e: '추정값', x: '추정값', m: '제품 값', p: '제품 값', f: '브랜드 값', s: '브랜드 값'};
const RANK = 'kehdxb';
// 무게가 없거나 1인분으로 보기 어려운 줄(말린 면 무게, 240g짜리 콩자반 등) — 대신 다른 줄이나 AI 값을 쓴다
const SKIP = new Set(['콩나물해장국', '도가니탕', '짜장라면', '비빔면', '토마토스파게티', '콩자반']);

/* 부르는 말 → DB 줄. g는 보통 한 번 먹는 양(과일 1개 무게 등은 흔한 크기 기준의 가정), u는 AI가 다른 단위로 적었을 때 1단위가 몇 배인지 */
const HALF = u => [[0.5, `반 ${u}`], [1, `한 ${u}`], [2, `두 ${u}`]];
const D = (names, db, o = {}) => names.split(' ').map(n => [plain(n), {db, ...o}]);
const CHICK = {w: [[0.3, '두세 조각'], [0.5, '반 마리'], [1, '한 마리']], unit: '마리', u: {조각: 0.125, 개: 0.125, 인분: 0.375}};
const SPECIAL = new Map([
 ...D('밥 공기밥 공깃밥 흰쌀밥', '쌀밥'),
 ...D('치킨 후라이드 후라이드치킨 프라이드치킨 통닭', '후라이드치킨 한 마리', CHICK), ...D('양념치킨', '양념치킨 한 마리', CHICK),
 ...D('피자', '피자', {w: [[0.125, '1조각'], [0.25, '2조각'], [0.5, '반 판'], [1, '한 판']], unit: '판', u: {조각: 0.125, 개: 0.125, 인분: 0.25}}),
 ...D('생맥주 맥주', '생맥주 500cc(4.5도)', {w: HALF('잔'), u: {ml: 1 / 500}}), ...D('캔맥주', '맥주 1캔 500ml(4.5도)', {w: HALF('캔')}),
 ...D('소주', '소주 1잔(16도)', {w: [[1, '한 잔'], [3.6, '반 병'], [7.2, '한 병']], u: {병: 7.2}}),
 ...D('와인 레드와인', '레드와인 1잔(13도)', {w: HALF('잔'), u: {병: 5}}), ...D('화이트와인', '화이트와인 1잔(12도)', {w: HALF('잔'), u: {병: 5}}),
 ...D('위스키', '위스키 1잔(40도, 30ml)', {w: HALF('잔')}), ...D('하이볼', '하이볼 1잔(위스키+토닉·진저에일)', {w: HALF('잔')}),
 ...D('콜라 코카콜라', '코카콜라|코카콜라', {w: [[1, '한 잔'], [1.775, '한 캔'], [2.5, '한 병']], u: {캔: 1.775, 병: 2.5}}), ...D('사이다', '칠성사이다|롯데칠성', {w: [[0.5, '반 캔'], [1, '한 캔'], [2, '두 캔']], unit: '캔', u: {잔: 0.56, 컵: 0.56}}),
 ...D('비빔면', '팔도비빔면|팔도', {w: HALF('봉지'), unit: '봉지'}), ...D('콩자반 콩조림', '콩조림(콩자반)'),
 ...D('보쌈 보쌈고기', '수육', {near: 1}), ...D('햇반 즉석밥', '쌀밥', {near: 1}), ...D('파스타 토마토스파게티 스파게티', '토마토파스타(집밥)'), ...D('크림파스타 까르보나라', '크림파스타(집밥)'), ...D('오일파스타 알리오올리오', '알리오올리오(집밥)'),
 ...D('묵국', '묵국(메밀묵)'), ...D('묵사발', '묵국(메밀묵)', {near: 1}), ...D('초밥 모둠초밥', '초밥'), ...D('배추김치 김치 포기김치', '배추김치'), ...D('계란후라이 달걀프라이 달걀후라이', '계란프라이'),
 ...D('고구마 군고구마 찐고구마', '찐고구마', {g: 150, w: HALF('개'), unit: '개'}), ...D('감자 찐감자', '찐감자', {g: 150, w: HALF('개'), unit: '개'}), ...D('옥수수 찐옥수수', '찐옥수수', {g: 150, w: HALF('개'), unit: '개'}),
 ...D('사과', '사과', {g: 250, w: HALF('개'), unit: '개', u: {조각: 0.125, 쪽: 0.125}}), ...D('바나나', '바나나', {w: HALF('개'), unit: '개'}), ...D('귤 감귤', '귤', {g: 80, w: [[1, '한 개'], [2, '두 개'], [3, '세 개']], unit: '개'}),
 ...D('배', '배', {g: 400, w: [[0.25, '두 조각'], [0.5, '반 개'], [1, '한 개']], unit: '개', u: {조각: 0.125, 쪽: 0.125}}), ...D('참외', '참외', {g: 250, w: HALF('개'), unit: '개'}), ...D('수박', '수박', {g: 200, w: [[1, '한 쪽'], [2, '두 쪽'], [3, '세 쪽']], unit: '쪽', u: {조각: 1}}),
 ...D('딸기', '딸기', {g: 150, w: [[0.5, '몇 개'], [1, '한 접시'], [2, '두 접시']], unit: '접시', u: {개: 0.1, 알: 0.1}}), ...D('포도 거봉', '포도', {g: 150, w: [[0.5, '몇 알'], [1, '반 송이'], [2, '한 송이']], unit: '접시', u: {송이: 2}}), ...D('방울토마토', '방울토마토', {g: 100, w: [[0.5, '몇 개'], [1, '한 줌'], [2, '두 줌']], unit: '줌', u: {개: 0.15, 알: 0.15}}),
 ...D('토마토', '토마토(생것)', {g: 200, w: HALF('개'), unit: '개'}), ...D('키위', '키위(그린, 생것)', {g: 80, w: HALF('개'), unit: '개'}), ...D('오렌지', '오렌지(생것)', {g: 200, w: HALF('개'), unit: '개', u: {조각: 0.125, 쪽: 0.125}}), ...D('복숭아', '복숭아(백도, 생것)', {g: 250, w: HALF('개'), unit: '개'}),
 ...D('망고', '망고(생것)', {g: 200, w: HALF('개'), unit: '개'}), ...D('블루베리', '블루베리(생것)', {g: 50, w: HALF('줌'), unit: '줌'}), ...D('아보카도', '아보카도(생것)', {g: 140, w: HALF('개'), unit: '개'}),
 ...D('두부', '두부', {g: 150, w: [[0.5, '몇 조각'], [1, '반 모'], [2, '한 모']], unit: '접시', u: {모: 2}}), ...D('그릭요거트 요거트', '그릭요거트', {g: 100, w: [[0.5, '몇 숟갈'], [1, '한 컵'], [2, '두 컵']], unit: '컵'}),
 ...D('치즈 슬라이스치즈', '치즈(슬라이스)', {g: 20, w: HALF('장'), unit: '장'}), ...D('베이컨', '베이컨', {g: 15, w: [[1, '한 줄'], [2, '두 줄'], [4, '네 줄']], unit: '줄', u: {장: 1}}),
 ...D('아몬드 견과류 견과', '아몬드', {g: 25, w: HALF('줌'), unit: '줌', u: {알: 0.05, 개: 0.05}}),
]);

/* 이름만으로 갈리는 종류: [칩, 기록에 남는 이름, DB 줄]. 줄마다 1인분 무게가 달라 같은 무게로 맞춰 비교한다. 첫 줄이 기본 */
const KINDS = [
 [['돼지고기', '돼지고기 김치찌개', '김치찌개'], ['참치', '참치 김치찌개', '김치찌개(참치)'], ['김치만', '김치찌개(김치만)', '김치찌개(김치만)']],
 [['기본', '된장찌개', '된장찌개'], ['차돌', '차돌 된장찌개', '차돌된장찌개'], ['우렁', '우렁 된장찌개', '된장찌개(우렁)']],
 [['기본', '미역국', '미역국'], ['소고기', '소고기 미역국', '소고기미역국'], ['참치', '참치 미역국', '참치 미역국']],
 [['기본', '김밥', '김밥'], ['참치', '참치김밥', '참치김밥'], ['치즈', '치즈김밥', '치즈김밥']],
 [['기본', '볶음밥', '볶음밥'], ['김치', '김치볶음밥', '김치볶음밥'], ['새우', '새우볶음밥', '볶음밥(새우)']],
 [['기본', '라면', '라면'], ['치즈', '치즈라면', '라면(치즈)'], ['만두', '만두라면', '라면(만두)']],
 [['토마토', '토마토파스타', '토마토파스타(집밥)'], ['크림', '크림파스타', '크림파스타(집밥)'], ['오일', '오일파스타', '알리오올리오(집밥)']],
 [['후라이드', '후라이드치킨', '후라이드치킨 한 마리'], ['양념', '양념치킨', '양념치킨 한 마리']],
 [['고기', '고기만두', '고기만두'], ['김치', '김치만두', '김치만두'], ['군만두', '군만두', '군만두']],
 [['기본', '돈가스', '돈가스'], ['치즈', '치즈돈가스', '치즈돈가스']],
 [['물냉면', '물냉면', '물냉면'], ['비빔냉면', '비빔냉면', '비빔냉면']],
 [['기본', '샌드위치', '샌드위치'], ['햄치즈', '햄치즈샌드위치', '샌드위치(햄, 치즈)'], ['참치', '참치샌드위치', '샌드위치(참치)']],
 [['돼지고기', '카레라이스', '카레라이스'], ['채소', '채소 카레라이스', '카레라이스(채소)'], ['소고기', '소고기 카레라이스', '카레라이스(소고기)']],
 [['쌀밥', '쌀밥', '쌀밥'], ['현미밥', '현미밥', '현미밥'], ['잡곡밥', '잡곡밥', '잡곡밥']],
];
const kindBy = new Map(KINDS.flatMap(list => list.map((k, i) => [plain(k[1]), {list, i}])));
for (const [a, b] of [['김치찌개', '돼지고기 김치찌개'], ['치킨', '후라이드치킨'], ['후라이드', '후라이드치킨'], ['만두', '고기만두'], ['냉면', '물냉면'], ['파스타', '토마토파스타'], ['카레', '카레라이스'], ['밥', '쌀밥'], ['공기밥', '쌀밥'], ['공깃밥', '쌀밥'], ['흰쌀밥', '쌀밥']]) kindBy.set(plain(a), kindBy.get(plain(b)));

let built = 0, exact = new Map(), full = new Map(), alias = new Map();
function build() {
 const rows = foodRows(); if (built === rows.length) return; built = rows.length; exact = new Map(); full = new Map(); alias = new Map();
 const put = (m, k, r) => { if (k && !m.has(k)) m.set(k, r); };
 for (const r of rows) { put(full, r[1] ? `${r[0]}|${r[1]}` : r[0], r); }
 for (const t of RANK) for (const r of rows) if (!r[1] && r[8] === t && r[4] >= 0 && !SKIP.has(r[0])) put(exact, plain(r[0]), r);
 for (const t of 'keh') for (const r of rows) if (!r[1] && r[8] === t && !SKIP.has(r[0])) for (const a of String(r[9] || '').split(' ')) if (a.length > 1) put(alias, plain(a), r);
 /* 대표 한 그릇 값이 집밥 레시피의 60%도 안 되면(건더기가 거의 없는 국물 값) 레시피 값을 쓴다 — 순두부찌개 70 → 284 */
 for (const h of rows) if (h[8] === 'h') { const k = plain(h[0]), a = exact.get(k); if (a && 'ke'.includes(a[8]) && ['그릇', '인분'].includes(a[2]) && a[4] < h[4] * 0.6) exact.set(k, h); }
}
const rowOfDb = db => { const r = full.get(db); return !r ? null : (r[1] || /\(/.test(r[0])) ? r : exact.get(plain(db)) || r; };
// 이름 → {r, o} (o: 양·단위 지정)
function lookup(name) {
 build(); const k = plain(name); if (!k) return null;
 const s = SPECIAL.get(k); if (s) { const r = rowOfDb(s.db); if (r) return {r, o: s}; }
 const kd = kindBy.get(k); if (kd) { const r = rowOfDb(kd.list[kd.i][2]), o = SPECIAL.get(plain(kd.list[kd.i][1])); if (r) return {r, o: o || {}}; }
 const r = exact.get(k) || alias.get(k); return r ? {r, o: {}} : null;
}
// '소고기 버섯 된장찌개'처럼 끝말이 흔한 음식이면 그 음식을 가까운 음식으로
function tail(name) { build(); const k = plain(name); for (let i = 1; i <= k.length - 2; i++) { const r = exact.get(k.slice(i)); if (r && 'keh'.includes(r[8])) return {r, o: {}}; } return null; }

const MAIN = /(밥|면|국수|우동|스파게티|파스타|짬뽕|수제비|떡국|만둣국|죽|누룽지|라이스|국밥|소바|리조또|올리오|라면사리)$/, SOUP = /(국|찌개|탕|전골|청국장|샤브샤브|스튜|스프|수프)$/, MEAT = /(구이|갈비|불고기|스테이크|수육|족발|육회|생선회|연어회|초밥|훈제오리|롤|꼬치)$/, PIECE = /(전|튀김|만두|가스|까스|탕수육|깐풍기|강정|빈대떡|동그랑땡|빵|떡|순대|인절미|송편|백설기|약식)$/, SPOON = /(계란찜|두부|카레|샐러드|콩자반|콩조림)$/;
/* 음식 이름·단위에 맞는 양 [배, 말] — 숟갈·젓가락은 한 그릇·한 접시의 1/4로 잡은 가정 */
export function amountWords(name, unit) {
 const n = String(name || '').replace(/\([^)]*\)/g, '').trim(), u = String(unit || '');
 if (/밥$/.test(n) && u === '공기') return [[0.5, '반 공기'], [1, '한 공기'], [1.5, '고봉밥']];
 if (u === '줄' || u === '토막' || u === '잔' || u === '컵' || u === '캔' || u === '병' || u === '마리' || u === '판' || u === '팩' || u === '장' || u === '조각' || u === '개') return HALF(u);
 if (u === '봉' || u === '봉지' || u === '포') return HALF('봉지');
 if (/김밥$/.test(n)) return HALF('줄');
 if (/(샌드위치|토스트|버거|랩|퀘사디아|핫도그|달걀|계란)$/.test(n)) return HALF('개');
 if (/스무디$/.test(n)) return HALF('잔');
 if (/(도시락|정식|백반)/.test(n)) return [[0.5, '반 인분'], [1, '1인분'], [2, '2인분']];
 if (MAIN.test(n)) return [[0.5, '반 그릇'], [1, '한 그릇'], [1.5, '곱빼기']];
 if (SOUP.test(n) || u === '그릇') return [[0.25, '몇 숟갈'], [0.5, '반 그릇'], [1, '한 그릇']];
 if (MEAT.test(n)) return [[0.5, '반 인분'], [1, '1인분'], [2, '2인분']];
 if (MASS.has(u)) return [[0.5, '적게'], [1, '보통'], [1.5, '많이']];
 const plate = PIECE.test(n) ? '몇 조각' : SPOON.test(n) ? '몇 숟갈' : '몇 젓가락';
 return u === '회' ? [[0.5, plate], [1, '한 접시'], [2, '두 접시']] : [[0.25, plate], [0.5, '반 접시'], [1, '한 접시']];
}
const WHOLE = new Set(['인분', '그릇', '공기', '접시', '회', '회분', '대접', '뚝배기', '줄', '토막', '잔', '컵', '봉', '봉지', '마리', '판', '병', '캔', '줌', '쪽', '송이', '모']);
// AI가 적은 양 → 한 번 먹는 양의 몇 배인지. 모르면 null
const BIG = {kg: 1000, 킬로: 1000, l: 1000, 리터: 1000}, SMALL = new Set(['g', 'ml', 'cc', '㎖', '그램', '그람', '밀리리터']), CAN = new Set(['캔', '병', '잔', '컵', '팩', '봉', '봉지']);
/* 무게 없이 개수로만 적은 것의 흔한 한 개 크기(가정): 김밥 한 알은 한 줄의 1/10, 만두 30g, 초밥 한 점은 1인분의 1/10 */
const BIT = [[/김밥$/, 0.1], [/만두$/, 0.2], [/초밥$/, 0.1]], BITS = new Set(['개', '알', '조각', '점', '피스', '쪽']);
function times(it, unit, g, o, name = '') {
 let q = Number(it.servingQty) || 1, u = it.servingUnit || ''; const lo = u.toLowerCase();
 if (BIG[lo] || SMALL.has(lo)) return g > 0 ? q * (BIG[lo] || 1) / g : null;
 if (CAN.has(u) && g > 0 && Number(it.unitGrams) > 0) return q * Number(it.unitGrams) / g;
 if (o.u?.[u] != null) return q * o.u[u];
 if (u === unit) return q;
 if (WHOLE.has(u) && !(o.unit && u !== '인분' && u !== '회')) return q;
 if (g > 0 && Number(it.unitGrams) > 0) return q * Number(it.unitGrams) / g;
 const bit = BITS.has(u) && BIT.find(([re]) => re.test(name)); return bit ? q * bit[1] : null;
}
const mul = (per, q) => Object.fromEntries(NUT.filter(k => per[k] != null).map(k => [k, k === 'calories' ? Math.round(per[k] * q) : r1(per[k] * q)]));
const snap = (list, q) => list.reduce((a, b) => Math.abs(Math.log(b.qty / q)) < Math.abs(Math.log(a.qty / q)) ? b : a).qty;
const perOf = (r, f) => Object.fromEntries([['calories', r[4]], ['carbs', r[5]], ['protein', r[6]], ['fat', r[7]], ...(Array.isArray(r[11]) ? ['sugar', 'fiber', 'satFat', 'sodium'].map((k, i) => [k, r[11][i]]) : [])].filter(([, v]) => v != null).map(([k, v]) => [k, v * f]));
const shown = r => String(r[0]).replace(/\([^)]*\)/g, '').replace(/ 1(잔|캔|병).*$| 500cc$| 한 마리$/, '').trim();

function fill(it, {r, o}, near, G = 0) {
 near ||= !!o.near;
 const mass = MASS.has(r[2]) || !r[2], rg = mass ? 100 : Number(r[3]) || 0, g = G || o.g || rg, unit = o.unit || (mass ? '접시' : r[2]);
 const said = it.qtySaid || it.share >= 2, t = times(it, unit, g, o, shown(r)); if (said && !(t > 0)) return null; /* 말한 양을 바꿔 셀 수 없으면 지어내지 않고 AI 값을 둔다 */
 let amts = (o.w || amountWords(shown(r), unit)).map(([qty, label]) => ({label, qty})), qty = t > 0 ? r3(t) : 1;
 const same = amts.find(a => Math.abs(a.qty / qty - 1) < 0.05);
 if (!said) qty = snap(amts, qty); else if (same) same.qty = qty; else amts = [...amts, {label: `${r1(it.servingQty)}${it.servingUnit}`, qty}].sort((a, b) => a.qty - b.qty);
 const per = perOf(r, rg > 0 && g > 0 ? g / rg : 1), out = {...it, servingQty: qty, servingUnit: unit, base: {per, g}, from: near ? `비슷한 ${shown(r)} 값` : FROM[r[8]] || ''};
 for (const k of [...NUT, 'aiEstimate', 'options', 'pick', 'foodId', 'unitGrams', 'amts', 'aiVals', 'fromMine']) delete out[k];
 Object.assign(out, mul(per, qty)); if (g > 0) out.unitGrams = Math.round(g);
 if (!(it.share >= 2)) out.amts = amts;
 if (near || 'ex'.includes(r[8])) out.aiEstimate = {estimated: true, basis: near ? `${out.from}으로 계산` : '공식 값이 없어 비슷한 음식으로 계산'};
 return out;
}
/* 대화·사진으로 온 음식 하나를 DB 값으로. 못 찾으면 AI 값 그대로 + '추정' 표시. branded: 가게 이름이 있는데 DB에 없는 메뉴 */
export function groundItem(it, {branded = false} = {}) {
 if (!foodRows().length || it.mine || (it.fromMine && !it.minePast) || (it.share >= 2 && it.options)) return it;
 const packed = / · /.test(it.name), own = branded || packed ? null : lookup(it.name), near = own ? null : (it.near && lookup(it.near)) || (packed || branded ? null : tail(it.name));
 const kd = !branded && !packed && kindBy.get(plain(it.name)), hit = own || near, done = hit && fill(it, hit, !own);
 if (!done) return it.options || it.share >= 2 ? it : aiAmounts(it);
 /* 저장한 식사를 말로 고치는 것('튀김옷 벗겼어')으로 밝혀지면 AI가 조정한 값으로 되돌린다(meal-fix) */const aiVals = it.aiVals || Object.fromEntries(['calories', 'carbs', 'protein', 'fat', 'servingQty', 'servingUnit'].map(k => [k, it[k]]));
 return ask({...done, aiVals, aiName: it.name, aiQty: `${it.servingQty}${it.servingUnit}`, ...(kd ? {kinds: kd.list.map(k => [k[0], k[1]]), kind: kd.list[kd.i][1]} : {})}, it);
}
const ask = (out, it) => ({...out, ask: it.qtySaid && !out.kinds ? false : it.ask ?? !!(it.spot && !it.qtySaid)});
function aiAmounts(it) {
 const q = Number(it.servingQty) || 1; if (it.calories == null) return it;
 const mass = MASS.has(it.servingUnit), one = mass || it.qtySaid ? q : 1, per = Object.fromEntries(NUT.filter(k => it[k] != null).map(k => [k, it[k] / q]));
 const amts = amountWords(it.name, it.servingUnit).map(([k, label]) => ({label, qty: r3(k * (mass ? one : 1))}));
 if (!amts.some(a => Math.abs(a.qty - q) < 0.03)) { amts.push({label: `${r1(q)}${it.servingUnit || ''}`, qty: q}); amts.sort((a, b) => a.qty - b.qty); }
 return ask({...it, amts, base: {per, g: Number(it.unitGrams) || 0}, from: it.minePast ? '지난 기록 값' : it.fromMine ? '' : 'AI 추정', aiName: it.name, aiQty: `${it.servingQty}${it.servingUnit}`}, it);
}
/* 가게·제품 값으로 맞춘 음식(f)에도 같은 말로 양을 붙인다 */
export function brandAmounts(out, f, it) {
 if (/ 한 마리/.test(f.name)) out = {...out, name: f.name.replace(/ 한 마리.*$/, ''), servingUnit: '마리'};
 if (it.share >= 2) return {...out, from: '브랜드 값'};
 const q = Number(out.servingQty), mass = MASS.has(f.servingUnit), sv = mass ? servingChips(f) : pizzaChips(f), whole = sv.find(c => c.label === '1마리')?.qty || (/한 마리/.test(f.name) ? 1 : 0);
 let amts = whole ? CHICK.w.map(([k, label]) => ({label, qty: whole === 1 ? k : Math.round(whole * k)})) : sv.length > 1 ? sv.map(c => ({label: c.label.replace(/^1판$/, '한 판'), qty: r3(c.qty)})).filter((c, i, a) => a.length < 5 || /판|^[12]조각/.test(c.label)).slice(0, 4)
  : mass ? amountWords(f.name, sv[0]?.label.replace(/^[\d\s]+/, '').split(' ')[0] || f.servingUnit).map(([k, label]) => ({label, qty: Math.round((sv[0]?.qty || q) * k)})) : amountWords(f.name, f.servingUnit).map(([qty, label]) => ({label, qty}));
 const per = Object.fromEntries(NUT.filter(k => f[k] != null).map(k => [k, f[k] / (mass ? 100 : 1)]));
 let qty = q; const same = amts.find(a => Math.abs(a.qty / q - 1) < 0.03);
 if (same) same.qty = q; else if (it.spot && !it.qtySaid) qty = snap(amts, q); else amts = [...amts, {label: `${r1(it.servingQty)}${it.servingUnit}`, qty: q}].sort((a, b) => a.qty - b.qty);
 return ask({...out, ...mul(per, qty), servingQty: qty, amts, base: {per, g: 0}, from: '브랜드 값', aiName: it.name, aiQty: `${it.servingQty}${it.servingUnit}`}, it);
}
export const pickAmount = (it, i) => { const a = it.amts?.[i]; return a ? {...it, ...mul(it.base.per, a.qty), servingQty: a.qty, ask: false, picked: true} : it; };
export function pickKind(it, i) {
 const name = it.kinds?.[i]?.[1], kd = kindBy.get(plain(name)), hit = kd && lookup(name); if (!hit) return it;
 const out = fill({...it, qtySaid: true}, {...hit, r: rowOfDb(kd.list[i][2]) || hit.r, o: {...hit.o, w: it.amts?.map(a => [a.qty, a.label]), unit: it.servingUnit}}, false, it.base?.g);
 return out ? {...out, name, kind: name, qtySaid: it.qtySaid, ask: false, picked: true} : it;
}
export const amountLabel = it => it.amts?.find(a => Math.abs(a.qty - Number(it.servingQty)) < 1e-6)?.label || '';
// 고르기에 따라 열량이 얼마나 달라지나
export function spread(it) {
 const ks = it.amts?.length ? it.amts.map(a => (it.base?.per.calories || 0) * a.qty) : (it.options || []).map(o => Number(o.calories) || 0);
 return ks.length ? Math.max(...ks) - Math.min(...ks) : 0;
}
/* 빨간 점: 아직 안 고른 음식 가운데 열량이 100kcal 넘게 달라지는 것만, 한 끼에 많이 달라지는 순으로 4개까지 */
export const needsPick = items => new Set(items.map((it, i) => [it.ask === true ? spread(it) : 0, i]).filter(([s]) => s >= 100).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, i]) => i));
/* 말로 다른 음식을 고쳐 목록이 통째로 다시 와도, 내가 골라 둔 음식은 AI가 그 음식을 바꾸지 않았으면 그대로 둔다 */
const told = (p, say) => { const s = plain(say); return [p.aiName, p.name].some(n => { const k = plain(n); return k && (s.includes(k.slice(-2)) || (/밥$/.test(k) && s.includes('밥'))); }); };
export function carryPicks(prev, next, say = '') {
 const left = (prev || []).filter(p => p.picked);
 for (const it of next || []) { const j = left.findIndex(p => p.aiName === it.aiName && p.aiQty === it.aiQty && it.aiName && !told(p, say)); if (j < 0) continue; const [p] = left.splice(j, 1), {date, loggedAt, slot} = it; for (const k of Object.keys(it)) delete it[k]; Object.assign(it, p, {date, loggedAt, slot}); }
 return next;
}

/* 지난번에 고른 답: AI가 잘 모르겠다고 한 음식에만 다시 쓴다. 이 기기에만, 계정마다 따로 */
const KEY = 'mylogue.foodPicks.v1';
const read = () => { try { return JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}') || {}; } catch { return {}; } };
export function rememberPick(it, who = '') {
 if (!it?.picked || !it.aiName) return; const all = read(), mine = all[who] || {}, k = plain(it.aiName);
 delete mine[k]; mine[k] = [it.kind || '', amountLabel(it)]; all[who] = Object.fromEntries(Object.entries(mine).slice(-200));
 try { globalThis.localStorage?.setItem(KEY, JSON.stringify(all)); } catch { /* 저장 칸이 없으면 기억만 안 한다 */ }
}
export function applyLast(it, who = '') {
 if (it.ask !== true) return it; const last = read()[who]?.[plain(it.aiName)]; if (!last) return it;
 let out = it; const k = (it.kinds || []).findIndex(x => x[1] === last[0]); if (k >= 0 && last[0] !== it.kind) out = pickKind(it, k);
 const a = it.qtySaid ? -1 : (out.amts || []).findIndex(x => x.label === last[1]); if (a >= 0) out = pickAmount(out, a);
 return out === it ? it : {...out, picked: true};
}
export const PICK_KEYS = ['amts', 'kinds', 'kind', 'ask', 'base', 'from', 'aiName', 'aiQty', 'picked', 'qtySaid'];
