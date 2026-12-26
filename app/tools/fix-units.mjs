// 2026-12-26 대표님: "외식에 단위가 이상하게 되어 있는 것들 싹 다 고쳐야 해" — 프랜차이즈 공공데이터(f)는 '1회 제공량'이라 단위가 '회'(1만 1천여 줄).
// 메뉴 종류로 사람이 쓰는 단위(판·조각·잔·개·컵·그릇·인분·줄·마리)로 바꾼다. 무게·영양값은 그대로(그 1회가 곧 그 단위 1개).
// 패밀리(F)·파티(P)는 예전에 '판'으로 읽었지만 실제 값은 한 조각(150g 안팎)이라 조각으로.
const PIZZA_SHOPS = /피자|파파존스|피자헛|도미노/;
const SIDE_P = /(사이드|파스타|스파게티|소스|피클|디핑|음료|콜라|사이다|스프라이트|코울슬로|샐러드|리조또|떡볶이|그라탕|윙|너겟|텐더|1\.25L|0\.5L|1\.5L)/;
const BAKERY = /(뚜레쥬르|파리바게뜨|던킨|크리스피크림|롤링핀|앤티앤스|성심당|신라명과|베러댄와플|크로플)/;
const CAFE = /(커피|카페|다방|스타벅스|투썸|할리스|이디야|파스쿠찌|탐앤탐스|요거프레소|팔공티|아임일리터|더리터|공차|바나프레소|더벤티|매머드|토프레소|드롭탑|달콤|빽다방|컴포즈|메가|폴바셋|따삐오|띠아모|봄봄|커피니|쥬씨|청자)/;
const SIDE = /(사이드|콤보|세트|치킨|윙|봉|너겟|텐더|스트립|파스타|스파게티|샐러드|리조또|볶음밥|소스|피클|디핑|음료|콜라|사이다|스틱|브레드|빵|감자|웨지|치즈볼|오븐|그라탕|도우볼|떡볶이)/;
export function fixUnit(r){
 const [name, brand, unit, g] = r, n = String(name), w = Number(g) || 0;
 if (r[8] !== 'f' || !brand) return null;
 if (unit === '패밀리' || unit === '파티') return w >= 400 ? '판' : '조각';
 if (unit === 'oz' || unit === 'G') return '잔';
 if (unit === '베이스') return '그릇';
 if (unit === '인용' || unit === '인' || unit === '-count') return '인분';
 if (unit === '닭가슴살') return '개';
 if (unit !== '회' && unit !== '회분') return null;
 // 공공데이터가 '100g당'으로 준 줄(1회=정확히 100g)은 g로 — 영양값이 곧 100g당이고, 치킨이면 마리·조각 칩이 붙는다
 if (w === 100 && !/(조각|\d\s?(개|ea|입)|컵|스쿱|1회용)/i.test(n)) return 'g';
 if (/(코카-?콜라|(?<![가-힣])콜라(?![가-힣])|사이다|스프라이트|환타|펩시|탄산수|생수)/.test(n)) return /\d(\.\d+)?\s?L\b|\dL/.test(n) || w >= 500 ? '병' : '캔';
 const sized = /(\s|\()(R|L|M|F|P|S|XL)(\)|\s|$)|라지|레귤러|미디엄|패밀리|파티|씬|골드링|치즈롤|크러스트|오리지널|오리지날|도우|엣지|석쇠|골드스윗|치즈링|리코타링|치즈캡|크림치즈|에그타르트|오리진|라이스골드|팬$/;
 const pizzaish = (/피자/.test(n) && !SIDE_P.test(n)) || (PIZZA_SHOPS.test(brand) && (sized.test(n) ? !SIDE_P.test(n) : !SIDE.test(n)));
 if (pizzaish) return w >= 260 || /1인|바이트/.test(n) ? '판' : '조각';
 if (/\d+\s?개입/.test(n)) return /\(1\s?개입\)/.test(n) ? '개' : '봉';
 if (/(콤보|세트|팩$|박스)/.test(n)) return '인분';
 if (/(빙수|빙설)/.test(n)) return '그릇';
 if (/(케이크|케익|치즈케|롤케|티라미수)/.test(n)) return /\d\s?호|홀|원형|미니\s?케/.test(n) || w >= 300 ? '개' : '조각';
 if (/(파인트|쿼터|패밀리|하프\s?갤론)/.test(n) && /(아이스크림|젤라또)/.test(n)) return '통';
 if (/(아이스크림|젤라또|소프트|선데|파르페|요거트 아이스|프로즌|샤베트|소르베|솔베)/.test(n) && !/(라떼|쉐이크|셰이크|프라페|스무디|블렌디드|와플|크로플|케이크|빵|샌드|마카롱|호떡|롤\s|롤$|바$|콘$)/.test(n)) return /콘\b|콘\)|\(콘/.test(n) ? '개' : '컵';
 if (/(마카롱|쿠키|도넛|도너츠|샌드위치|베이글|스콘|머핀|크로플|와플|휘낭시에|마들렌|까눌레|다쿠아즈|타르트)/.test(n) && !/(쉐이크|셰이크|프라페|블렌디드|스무디|라떼$|음료|티$|ICED|HOT)/i.test(n)) return '개';
 if (/김밥/.test(n)) return '줄';
 if (/(한\s?마리|1마리)/.test(n) && /(치킨|닭)/.test(n)) return '마리';
 if (/(밥$|밥\s|덮밥|파스타|스파게티|리조또|샐러드|포케|보울|볼\s?\(|라면|우동|국수|면$|탕$|찌개|국$|카레|도시락|비빔|플레이트|반\s?마리|떡볶이|그라탕|퀘사디아|라자냐)/.test(n)) return '인분';
 if (/(라떼|커피|아메리카노|에스프레소|카푸치노|마키아또|모카|콜드브루|브루|밀크티|버블티|에이드|주스|쥬스|스무디|쉐이크|셰이크|프라페|프라푸치노|블렌디드|아이스티|레모네이드|소다|차$|차\s|티$|녹차|홍차|ICED|HOT|아이스$|음료|드링크|우유|요구르트|하이볼|맥주|와인|프로스트|라임|레몬)/i.test(n)) return '잔';
 if (/(소스|피클|디핑|시럽|드레싱|잼|토핑|가루|추가|1회용|머스터드|케첩|코울슬로)/.test(n)) return '개';
 if (/\(\d+\s?(조각|ea)\)|\d+\s?ea\b/i.test(n)) return '조각';
 if (/(빵|도넛|쿠키|마카롱|샌드위치|샌드|크로플|와플|슈$|슈\s|버거|와퍼|베이글|머핀|스콘|크루아상|크로와상|타르트|파이|롤$|롤 |번$|토스트|핫도그|브레드|휘낭시에|마들렌|브라우니|떡|바$|꽈배기|고로케|크로켓|소보로|식빵|츄러스|에그|브리또|부리또|타코|랩$|너겟|텐더|윙|봉|스틱|볼$|치즈볼|감자|프라이|튀김|만두|교자|딤섬|푸딩|젤리|초콜릿|캔디|크레페|다쿠아즈|까눌레|양갱|약과|모찌|찹쌀|호떡|붕어빵|주먹밥|프레즐|프레첼|도너츠|팡도르|로프|설기|스마일)/.test(n)) return '개';
 if (BAKERY.test(brand) || /(버거킹|맥도날드|롯데리아|맘스터치|KFC|노브랜드버거|쉐이크쉑|프랭크버거|로띠번|츄러스|크로플)/.test(brand) || /(츄로|아츄)/.test(n)) return '개';
 if (/배스킨|나뚜루|하겐다즈|요거트아이스크림|디저트39/.test(brand)) return '컵';
 if (CAFE.test(brand)) return w >= 200 || /(\s)(R|L|M|XL|ML|S)$/.test(n) ? '잔' : '개';
 return '인분';
}
export function fixRows(rows){ let c = 0; for (const r of rows){ const u = fixUnit(r); if (u && u !== r[2]){ r[2] = u; c++; } } return c; }
const direct = import.meta.url === `file://${process.argv[1]}`;
if (direct && process.argv[2]) { const fs = await import('node:fs'); const f = process.argv[2]; const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (process.argv[3] === '--dry') { const out = {}; for (const r of d.rows){ const u = fixUnit(r); if (u && u !== r[2]) (out[`${r[2]}→${u}`] ??= []).push(`${r[1]} ${r[0]} ${r[3]}g`); }
    for (const [k, v] of Object.entries(out).sort((a, b) => b[1].length - a[1].length)) console.log(k, v.length, '\n   ', v.filter((_, i) => i % Math.max(1, Math.floor(v.length / 12)) === 0).slice(0, 12).join(' / ')); }
  else { const c = fixRows(d.rows); fs.writeFileSync(f, JSON.stringify(d)); console.log('fixed', c); } }
