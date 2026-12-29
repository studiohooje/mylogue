// 6.16.0 전수조사: 양념·감미료·스프레드가 '한 통 = 1개'로 들어 있어 굴소스를 고르면 나트륨 15,000mg이 기록됐다.
// 통째 단위인 양념 줄만 100g 기준으로 바꾼다(값 ÷ 무게 × 100, 새로 짐작한 값 없음). 한 번 먹는 음식(도시락·김밥·닭가슴살…)은 그대로.
const END = /(시럽|소스|드레싱|간장|고추장|초고추장|된장|쌈장|춘장|오일 스프레이|오일|올리브유|포도씨유|카놀라유|참기름|들기름|식초|발사믹|마요|마요네즈|케첩|케찹|토스트마요|불마요|알룰로스|올리고당|물엿|스테비아|농축액|에리스리톨|자일로스|설탕|땅콩버터|아몬드버터|스프레드|머스타드|머스터드|[가-힣]+청|잼|양념장|액젓|미림|맛술)$/;
const MEAL = /(닭가슴살|김밥|도시락|덮밥|볶음밥|비빔밥|국밥|주먹밥|삼각|샐러드(?! ?드레싱)|버거|샌드|식빵|만두|캔디|사탕|초콜릿|음료|탄산|커피|요거트|닭다리|갈비|구이|볶음|찜|먹놀잼|오트|단백질|프로틴|파스타|떡볶이|우동|국수|면$|돈까스|치킨|스테이크(?!소스)|곤약밥|젤리|과자|쿠키|두유|콩국물|컵밥|영양밥|브레드|요구르트)/;
export function perGram(r){
 const [name, , unit, w] = r, g = Number(w) || 0;
 if (!['개', '병', '통', '팩', '봉'].includes(unit) || g < 150 || !['m', 'p'].includes(r[8]) || MEAL.test(name)) return null;
 const base = String(name).replace(/\([^)]*\)/g, '').replace(/\s*\d+(\.\d+)?\s?(g|ml|kg|L)\b/gi, '').replace(/\s*(기본|요리용|시럽용|용기|대용량|소프트|크런치|스무스|바닐라빈|플러스|순한맛|매운맛|매콤한맛|고소한맛|오리지널|프리미엄)\s*/g, ' ').trim();
 if (!END.test(base)) return null;
 const p = v => v == null ? v : Math.round(v / g * 1000) / 10, out = [...r];
 out[2] = 'g'; out[3] = 0; out[4] = r[4] == null ? null : Math.round(r[4] / g * 100); for (const i of [5, 6, 7]) out[i] = p(r[i]);
 if (Array.isArray(r[11])) out[11] = r[11].map((v, i) => v == null ? v : i === 3 ? Math.round(v / g * 100) : p(v));
 return out;
}
export function fixRows(rows){
 const key = r => `${r[1]}|${r[0]}|${r[2]}`, have = new Set(rows.map(key)), out = [], changed = [], dropped = [];
 for (const r of rows){ const n = perGram(r); if (!n){ out.push(r); continue; } if (have.has(key(n))){ dropped.push(r); continue; } have.add(key(n)); out.push(n); changed.push([r, n]); }
 return {rows: out, changed, dropped};
}
if (import.meta.url === `file://${process.argv[1]}` && process.argv[2]) { const fs = await import('node:fs'), f = process.argv[2], d = JSON.parse(fs.readFileSync(f, 'utf8')), x = fixRows(d.rows);
 if (process.argv[3] === '--dry') { console.log(x.changed.map(([a]) => `${a[0]}|${a[2]}${a[3]}|${a[4]}`).join(' // ')); console.log('뺄 중복', x.dropped.map(r => r[0]).join(' // ')); }
 else { d.rows = x.rows; fs.writeFileSync(f, JSON.stringify(d)); }
 console.log('바꿈', x.changed.length, '중복 뺌', x.dropped.length); }
