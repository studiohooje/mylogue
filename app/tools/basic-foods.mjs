// 6.16.0 전수조사: '고추장·버터·두부·연어'처럼 가장 흔한 재료가 음식 DB에 없어 찌개·과자가 먼저 떴다.
// 값은 집밥 레시피가 이미 쓰던 재료값 그대로(식약처 가공식품 이름이 맞는 제품들의 100g당 중앙값, 간장·새우·식용유는 국가표준식품성분표, 연어는 흔히 파는 노르웨이 양식 줄).
// 다시 만들기: node tools/basic-foods.mjs → tools/basic-foods.json
import fs from 'node:fs'; import {fileURLToPath} from 'node:url'; import path from 'node:path';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'basic-foods.json');
// [보이는 이름, 재료 이름, 별칭]
const LIST = [['고추장', '고추장', ''], ['간장', '간장', '진간장 양조간장 국간장'], ['두부', '두부', '모두부 부침두부 찌개두부'], ['연어(생것)', '연어', '생연어 연어회'], ['새우(생것)', '새우', '생새우 칵테일새우'], ['식용유', '식용유', '콩기름 카놀라유 포도씨유 해바라기유'], ['치즈(슬라이스)', '치즈', '슬라이스치즈 체다치즈'], ['모짜렐라 치즈', '모짜렐라', '모차렐라 피자치즈'], ['버터', '버터', '무염버터 가염버터'], ['마요네즈', '마요네즈', '마요'], ['케첩', '케첩', '케찹 토마토케첩'], ['굴소스', '굴소스', ''], ['쌈장', '쌈장', ''], ['춘장', '춘장', ''], ['오트밀', '오트밀', '오트'], ['땅콩버터', '땅콩버터', '피넛버터'], ['그릭요거트', '그릭요거트', '그릭요구르트'], ['참치캔', '참치캔', '참치 통조림'], ['햄', '햄', '슬라이스햄'], ['캔햄', '런천미트', '스팸 런천미트'], ['베이컨', '베이컨', ''], ['소시지', '소시지', '비엔나 비엔나소시지'], ['맛살', '맛살', '크래미 게맛살'], ['어묵', '어묵', '오뎅'], ['또띠아', '또띠아', '토르티야'], ['스파게티면(마른 것)', '스파게티면', '파스타면'], ['밀가루', '밀가루', ''], ['부침가루', '부침가루', ''], ['물엿', '물엿', '']];
export const BASIC = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : [];
export const addBasic = rows => { let n = 0; for (const e of BASIC) if (!rows.some(r => r[0] === e[0] && !r[1] && r[2] === e[2])) { rows.push(e); n++; } const o = rows.find(r => r[0] === '올리브유' && !r[1]); if (o) { o[9] = '올리브오일 올리브기름'; o[10] = 0; } const k = rows.find(r => r[0] === '배추김치' && !r[1]); if (k && !String(k[9] || '').split(' ').includes('김치')) k[9] = `김치 ${k[9] || ''}`.trim(); return n; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2]) { const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); console.log('더함', addBasic(d.rows)); fs.writeFileSync(process.argv[2], JSON.stringify(d)); }
  else { const {resolveIngredients} = await import('./recipe-build.mjs'), B = path.resolve(HERE, '../../research_notes/마이로그 음식 데이터베이스/mfds/out'), read = f => JSON.parse(fs.readFileSync(path.join(B, f), 'utf8'));
    const rawAll = read('foods-raw.json'), sal = rawAll.find(x => x.name === '연어류(연어, 양식,전체, 생것, 수입(노르웨이), 평균)');
    const {values, report} = resolveIngredients({raw: rawAll, dish: read('foods-dish.json'), processed: fs.readFileSync(path.join(B, 'foods-processed.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))});
    if (sal) { values.연어 = sal.per100; report.연어 = `원재료 '${sal.name}'`; }
    const r1 = v => v == null ? null : Math.round(v * 10) / 10;
    const out = LIST.filter(([, k]) => values[k]).map(([name, k, al]) => { const v = values[k]; console.log(name, report[k], v.kcal, v.carbs, v.protein, v.fat); return [name, "", "g", 0, Math.round(v.kcal), r1(v.carbs) ?? 0, r1(v.protein), r1(v.fat), /^원재료/.test(report[k]) ? 'r' : 'b', al, 0, [r1(v.sugar), r1(v.fiber), r1(v.satFat), v.sodium == null ? null : Math.round(v.sodium)]]; });
    fs.writeFileSync(OUT, '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'); }
}
