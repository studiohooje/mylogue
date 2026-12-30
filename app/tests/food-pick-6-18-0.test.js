// 6.18.0 사진·말 기록의 값은 음식 DB에서, 양은 쉬운 말로, 없는 음식은 가까운 음식 값으로
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setFoodRows} from '../food-db.js';
import {replyToMsg, newChat, chatHTML, toDB, altSwap, reshare} from '../ai-chat.js';
import {pickAmount, pickKind, needsPick, amountLabel, carryPicks, rememberPick, applyLast, groundItem} from '../food-pick.js';
import {fixCards} from '../meal-fix.js';
import {cleanMeal} from '../domain.js';
setFoodRows(JSON.parse(readFileSync(new URL('../food-db.json', import.meta.url), 'utf8')).rows);
const F = '`'.repeat(3), esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rec = items => `${F}json\n${JSON.stringify({mylogue: 1, records: [{type: 'meal', date: '2026-12-30', time: '12:30', items}]})}\n${F}`;
const ai = (name, o = {}) => ({name, qty: 1, unit: '인분', kcal: 999, carbs: 9, protein: 9, fat: 9, ...o});
const read = (items, opt) => replyToMsg(rec(items), opt?.db || null, opt).cards[0].parsedData.items;
const one = (name, o, opt) => read([ai(name, o)], opt)[0];

test('AI가 적은 열량 대신 음식 DB 값을 쓰고 출처를 적는다', () => {
 const a = one('김치찌개', {spot: [50, 50], ask: true});
 assert.deepEqual([a.calories, a.from, amountLabel(a), a.aiEstimate], [244, '식약처', '한 그릇', undefined]);
 assert.deepEqual(a.amts.map(x => x.label), ['몇 숟갈', '반 그릇', '한 그릇']);
 assert.equal(one('흰쌀밥', {unit: '공기'}).calories, 349);
 assert.equal(one('순두부찌개').calories, 284, '국물 값만 있던 대표값은 집밥 레시피 값으로');
 assert.ok(cleanMeal(a)); assert.equal('amts' in cleanMeal(a), false, '고르기 정보는 저장 기록에 안 남음');
});
test('양을 누르면 DB 값에서 다시 계산하고, 왔다 갔다 해도 값이 변하지 않는다', () => {
 let a = one('김치찌개', {spot: [50, 50], ask: true});
 a = pickAmount(a, 0); assert.deepEqual([a.calories, a.ask], [61, false]);
 for (const i of [1, 0, 2]) a = pickAmount(a, i); assert.equal(a.calories, 244);
});
test('종류를 바꿔도 고른 양과 그릇 크기는 그대로(1인분 무게가 다른 줄도 같은 무게로)', () => {
 const a = pickAmount(one('김치찌개', {spot: [50, 50], ask: true}), 1), b = pickKind(a, 1);
 assert.deepEqual([b.name, b.kind, amountLabel(b)], ['참치 김치찌개', '참치 김치찌개', '반 그릇']);
 assert.equal(b.calories, Math.round(105 / 270 * 400 / 2)); assert.equal(pickKind(b, 0).calories, a.calories);
});
test('없는 음식은 가까운 음식 값으로 하고 그렇게 표시한다', () => {
 const a = one('묵사발전골탕', {near: '묵국'}); assert.deepEqual([a.name, a.calories, a.from], ['묵사발전골탕', 88, '비슷한 묵국 값']);
 assert.equal(a.aiEstimate.estimated, true);
 assert.equal(one('소고기 버섯 된장찌개').from, '비슷한 된장찌개 값', 'AI가 가까운 음식을 안 적어도 끝말로');
 const z = one('정체불명요리', {kcal: 300}); assert.deepEqual([z.from, z.calories], ['AI 추정', 300]);
});
test('사용자가 말한 양은 그대로, 사진 짐작은 가장 가까운 말로', () => {
 const a = one('김치찌개', {qty: 1.4, unit: '그릇', said: true}); assert.deepEqual([a.servingQty, amountLabel(a), a.calories], [1.4, '1.4그릇', 342]);
 assert.equal(amountLabel(one('김치찌개', {qty: 0.4, spot: [1, 1]})), '반 그릇');
 const g = one('쌀밥', {qty: 150, unit: 'g', said: true}); assert.equal(g.calories, Math.round(349 * 150 / 210)); assert.equal(amountLabel(g), '150g');
});
test('과일·치킨·피자·술도 쉬운 말로', () => {
 const t = (n, o) => { const x = one(n, o); return [x.calories, amountLabel(x), x.amts.map(a => a.label).join('·')]; };
 assert.deepEqual(t('사과', {unit: '개'}), [143, '한 개', '반 개·한 개·두 개']);
 assert.deepEqual(t('후라이드치킨', {qty: 0.5, unit: '마리'}), [1156, '반 마리', '두세 조각·반 마리·한 마리']);
 assert.deepEqual(t('피자', {qty: 2, unit: '조각'}), [343, '2조각', '1조각·2조각·반 판·한 판']);
 assert.deepEqual(t('소주', {unit: '병'}), [324, '한 병', '한 잔·반 병·한 병']);
 assert.deepEqual(t('삼겹살구이', {}), [806, '1인분', '반 인분·1인분·2인분']);
 assert.equal(t('콩자반', {unit: '접시'})[0], 84);
});
test('가게 메뉴도 g 없이 고르고, 포장 제품 라벨 값은 건드리지 않는다', () => {
 const a = one('도미노피자 페퍼로니 피자 L', {qty: 2, unit: '조각', kcal: 480}); if (a.dbWas) { assert.equal(a.from, '브랜드 값'); assert.ok(a.amts.every(x => !/\dg/.test(x.label))); }
 const p = one('닭가슴살 · 하림', {unit: '팩', grams: 100, kcal: 105}); assert.equal(p.calories, 105);
});
test('매장 자료가 있는 치킨은 반 마리도 매장 값, 김밥·샌드위치는 줄·개로', () => {
 const a = one('60계치킨 간지치킨', {qty: 0.5, unit: '마리', kcal: 1000, near: '후라이드치킨'}); assert.deepEqual([a.calories, a.from, amountLabel(a)], [1055, '브랜드 값', '반 마리']); assert.deepEqual([a.name, a.servingQty, a.servingUnit], ['60계치킨 간지치킨', 0.5, '마리']);
 const again = one('60계치킨 간지치킨', {qty: 1, unit: '마리', kcal: 1900, near: '후라이드치킨'}, {db: {foods: [], meals: [{name: '60계치킨 간지치킨', servingQty: 0.5, servingUnit: '마리', calories: 1055, date: '2026-12-01', source: 'ai-reviewed'}]}}); assert.deepEqual([again.calories, again.from], [2110, '브랜드 값'], '두 번째 기록도 매장 값');
 assert.deepEqual(one('김치김밥').amts.map(x => x.label), ['반 줄', '한 줄', '두 줄']); assert.equal(amountLabel(one('BLT샌드위치')), '한 개');
 assert.equal(one('묵사발', {unit: '그릇'}).from, '비슷한 묵국 값');
});
test('나눠 먹은 음식은 내 몫 그대로 DB 값, 크기 선택지가 있으면 AI 값을 둔다', () => {
 const a = one('김치찌개', {qty: 0.5, unit: '그릇', share: 2}); assert.deepEqual([a.calories, a.amts], [122, undefined]); assert.equal(reshare(a, 4).calories, 61);
 const o = one('감자탕', {qty: 0.25, unit: '대', share: 4, options: [{label: '중', kcal: 400}, {label: '대', kcal: 520}], pick: '대', kcal: 520}); assert.equal(o.calories, 520); assert.equal(o.options.length, 2);
});
test('직접 등록한 내 음식은 그대로, 예전에 AI가 어림한 기록은 DB 값이 먼저', () => {
 const meal = source => ({id: '1', name: '김치찌개', servingQty: 1, servingUnit: '인분', calories: 777, date: '2026-12-01', source});
 assert.equal(one('김치찌개', {}, {db: {foods: [], meals: [meal('ai-reviewed')]}}).calories, 244);
 assert.equal(one('김치찌개', {}, {db: {foods: [], meals: [meal('manual')]}}).calories, 777);
 assert.equal(one('김치찌개', {}, {db: {foods: [{name: '김치찌개', servingUnit: '인분', calories: 555}], meals: []}}).calories, 555);
});
test('빨간 점은 안 고른 음식 중 크게 달라지는 것만 4개까지', () => {
 const l = read([...['김치찌개', '제육볶음', '삼겹살구이', '비빔밥', '볶음밥'].map(n => ai(n, {ask: true})), ai('오이무침', {ask: true}), ai('쌀밥', {unit: '공기', ask: false})]);
 const s = needsPick(l); assert.equal(s.size, 4); assert.ok(!s.has(5) && !s.has(6));
});
test('화면: 점 있는 이름표 → 펼침 → 고르면 점이 사라짐, 목록엔 버튼 줄이 없다', () => {
 const st = newChat(); st.msgs.push({role: 'user', text: '', photos: ['x.jpg']}, replyToMsg(rec([ai('김치찌개', {spot: [50, 50], ask: true}), ai('쌀밥', {unit: '공기', spot: [20, 50], ask: false})])));
 const h = () => chatHTML(st, esc, {connected: true}); assert.equal((h().match(/pick-dot/g) || []).length, 1); assert.doesNotMatch(h(), /data-chat-qty|data-chat-amt/);
 st.pin = '1|0|0'; assert.match(h(), /chat-pinpop[\s\S]*data-chat-amt="1\|0\|0\|0"[\s\S]*몇 숟갈[\s\S]*data-chat-kind="1\|0\|0\|1"[\s\S]*참치/);
 const its = st.msgs[1].cards[0].parsedData.items; its[0] = pickAmount(its[0], 1); assert.doesNotMatch(h(), /pick-dot/);
 st.pinRow = true; assert.match(h(), /chat-rowpick/); assert.doesNotMatch(h(), /chat-pinpop/);
});
test('다른 음식을 말로 고쳐도 골라 둔 음식은 그대로, 그 음식의 양을 고치면 새 값', () => {
 const prev = [pickAmount(one('김치찌개', {ask: true}), 0)];
 assert.equal(carryPicks(prev, [one('김치찌개', {ask: true})])[0].calories, 61); assert.equal(carryPicks(prev, [one('김치찌개', {qty: 2, said: true})])[0].calories, 488);
});
test('지난번에 고른 종류·양을 계정마다 기억한다', () => {
 const m = {}; globalThis.localStorage = {getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; }};
 const q = () => one('김치찌개', {ask: true}, {who: 'a'}); rememberPick(pickKind(pickAmount(q(), 1), 1), 'a');
 const n = q(); assert.deepEqual([n.name, amountLabel(n), n.ask], ['참치 김치찌개', '반 그릇', false]);
 assert.equal(one('김치찌개', {ask: true}, {who: 'b'}).ask, true); assert.equal(one('김치찌개', {ask: false}, {who: 'a'}).name, '김치찌개', 'AI가 확실하다고 한 음식엔 안 씀'); delete globalThis.localStorage;
});
test('덱스 검사: 단위·개수·말한 양을 잘못 바꾸지 않는다', () => {
 const k = (n, q, u, o) => one(n, {qty: q, unit: u, said: true, ...o}).calories, rice = g => Math.round(349 * g / 210);
 assert.deepEqual([k('쌀밥', 0.1, 'kg'), k('쌀밥', 100, '그램'), k('쌀밥', 100, 'g')], [rice(100), rice(100), rice(100)]);
 assert.deepEqual([k('맥주', 1, 'L'), k('맥주', 350, 'cc'), k('맥주', 2, '캔', {grams: 355})], [370, 130, 263]);
 assert.deepEqual([k('김밥', 1, '조각'), k('고기만두', 6, '개')], [44, 374]);
 assert.deepEqual([k('제육볶음', 3, '점', {kcal: 60}), one('제육볶음', {qty: 3, unit: '점', said: true, kcal: 60}).from], [60, 'AI 추정']);
 const p = one('피자', {qty: 0.1, unit: '판', share: 10}); assert.equal(p.calories, 137); assert.equal(reshare(p, 5).calories, 274);
});
test('내가 고른 뒤 그 음식의 양을 다시 말하면 말한 양이 먼저', () => {
 const prev = [pickAmount(one('쌀밥', {unit: '공기', ask: true}), 0)], next = () => [one('쌀밥', {unit: '공기', said: true})];
 assert.equal(carryPicks(prev, next(), '밥은 한 공기 먹었어')[0].calories, 349); assert.equal(carryPicks(prev, next(), '콜라는 제로였어')[0].calories, 175);
});
test('저장한 식사를 말로 고칠 때는 AI가 조정한 값(튀김옷 벗김)을 지킨다', () => {
 const db = {foods: [], meals: [{id: '1', name: '돈가스', date: '2026-12-30', slot: '점심', mealGroupId: 'g', loggedAt: '2026-12-30T03:00:00.000Z', servingQty: 1, servingUnit: '인분', calories: 560, source: 'ai-reviewed'}]};
 const m = replyToMsg(rec([ai('돈가스', {kcal: 400})]), db); for (const i of m.cards[0].parsedData.items) i.slot = '점심'; assert.equal(m.cards[0].parsedData.items[0].calories, 560);
 const n = structuredClone(m.cards); fixCards(n, db, null, '점심 돈가스'); assert.equal(n[0].parsedData.items[0].calories, 560, '조정한 말이 없으면 DB 값');
 fixCards(m.cards, db, null, '점심 돈가스 튀김옷 벗겼어'); const it = m.cards[0].parsedData.items[0]; assert.ok(m.cards[0].fixOf); assert.deepEqual([it.calories, it.amts], [400, undefined]);
});
