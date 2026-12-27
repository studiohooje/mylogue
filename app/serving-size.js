// 2026-12-18 대표님: 프랜차이즈 음식이 100g·100ml 기준이면 입력이 어렵다 → '1잔 레귤러·라지', '1마리·반 마리', '1인분' 칩을 붙인다.
// 값은 tools 조사(docs/worklog/5.21.3.md 출처 표)에서 왔다. 확실치 않은 값은 est:true(칩에 '약')로 둔다.
// servingChips(food) → [{label, qty, est}] (qty는 food.servingUnit 기준 g·ml). 첫 칩이 기본값.

const CAFE = {
 // 브랜드: {hot:[[이름, ml, 추정]...], ice:[...], big:[이름, ml, 추정, 이름정규식]} — 첫 줄이 기본. 공식 누리집 컵 용량(2026-12-18)
 '컴포즈커피': {hot: [['레귤러', 591, 1]], ice: [['레귤러', 591, 1]], big: ['빅포즈', 946, 1, /빅포즈/]}, // 공식 확인 못 함(2차 출처)
 '메가MGC커피': {hot: [['레귤러', 591]], ice: [['레귤러', 710]], iceMilk: [['레귤러', 591]], big: ['메가', 946, 0, /메가리카노|왕메가/]},
 '빽다방': {hot: [['레귤러', 510]], ice: [['레귤러', 660]], big: ['빽사이즈', 990, 0, /빽사이즈/]},
 '폴바셋': {hot: [['스탠다드', 360], ['그랑데', 460]], ice: [['스탠다드', 360], ['그랑데', 460]], fixed: [[/플랫\s?화이트/, 230], [/에스프레소 마키아토|마키아토/, 70], [/리스트레토/, 26], [/에스프레소/, 60]]},
 '이디야': {hot: [['레귤러', 520], ['엑스트라', 650]], ice: [['레귤러', 520], ['엑스트라', 670]]},
};
const CHICKEN = new Set(['또래오래','bhc','교촌치킨','BBQ','맘스터치','호식이두마리치킨','바른치킨','굽네','멕시카나','페리카나','처갓집양념치킨','푸라닭','KFC','가마치통닭','쌀통닭','오꾸닭','꾸브라꼬']);
// 조리 후 실측(2026 소비자단체협의회·2022 한국소비자원). 없는 브랜드는 평균(한 마리 800g·순살 650g)으로 '약'
const WHOLE_BY = {'교촌치킨': 695, 'bhc': 914, 'BBQ': 869, '굽네': 735, '처갓집양념치킨': 783, '호식이두마리치킨': 679};
// 6.10.9 외식 단위 고침으로 100g당 치킨이 g로 바뀐 가게(자담치킨·치킨플러스 등)도 치킨집으로
const chickenShop = b => CHICKEN.has(b) || /(치킨|통닭|닭강정|닭$)/.test(b || '');
const BONELESS_BY = {'꾸브라꼬': 560, '교촌치킨': 462, 'bhc': 529, 'BBQ': 847, '굽네': 559, '처갓집양념치킨': 821};
const WHOLE = 800, BONELESS = 650, PIECE = 100;
const PORTION = [ // [브랜드 또는 '', 이름 정규식, 이름, g, 추정]
 ['', /소스|드레싱|잼/, '1개', 30, 1],
 ['', /피자/, '1조각', 140, 1],
 ['', /(케이크|케익|타르트|치즈케|롤케)/, '1조각', 100, 1],
 ['', /식빵/, '1장', 45, 1],
 ['', /(떡볶이|라볶이)/, '1인분', 400, 1],
 ['', /(찌개|전골|탕)/, '1그릇', 600, 1],
 ['', /(국수|소바|라면|쫄면|냉면|볶음밥)/, '1그릇', 500, 1],
 ['', /돈까스/, '1인분', 250, 1],
 ['', /(족발|오뎅|어포|닭껍데기|닭깡정|골뱅이)/, '1인분', 250, 1],
 ['', /(콜팝|나쵸|치로스|콰삭|소떡|핫도그|해쉬브라운|샐러드)/, '1개', 150, 1],
 ['', /(카스테라|쉬폰|크로플|브레드)/, '1조각', 80, 1],
 ['', /라이스/, '1그릇', 300, 1],
 ['', /(컵과일|생과일)/, '1컵', 200, 1],
 ['', /(사이드|튀김|볼|감자|프라이|새우|진미채|폭립|갈비|가라아게|칩|웨지)/, '1인분', 150, 1],
 ['', /(Bakery|스콘|롤|토스트|샌드위치|와플|파이|파운드|빵|번|크루아상|크로와상|머핀|도넛|쿠키|브라우니|마카롱|휘낭시에|마들렌|베이글)/i, '1개', 100, 1],
 ['', /김밥/, '1줄', 240, 1],
 ['', /(해장국|육개장|국밥|순대국|내장탕|닭개장|우동|칼국수|냉면|만두국)/, '1그릇', 700, 1],
 ['', /(비빔밥|덮밥|컵밥|도시락)/, '1그릇', 400, 1],
];
/* 6.10.16 외식 메뉴 이름(가게 이름 뺀 것)으로 먼저 본다 — 전복죽·짜장면·돈가스처럼 양이 없어 100g으로 담기던 것, '튀김우동 1인분 150g'·'고봉민김밥 우동 1줄'처럼 잘못 잡히던 것. 모두 추정.
   끝에 1이면 이름의 '(3개)'만큼 곱한다 */
const DISH = [
 [/소스( \(|$)|드레싱|시럽/, '1개', 30],
 [/추가|토핑|사리(?!곰탕)|가니쉬/, '1인분', 100],
 [/주먹(김)?밥|미니.*덮밥/, '1인분', 200],
 [/김밥|1줄/, '1줄', 240],
 [/(볶이|맵떡|뽀끼)(?!.*(푸드|튀김))/, '1인분', 400],
 [/볶음밥|비빔밥|덮밥|컵밥|잡채밥|짜장밥|진밥|치킨마요|도시락|카레$|필라프/, '1그릇', 400],
 [/한정식|한상|반상/, '1상', 500],
 [/1\.5배.*죽/, '1그릇', 750],
 [/죽(?!치킨)([\s\](]|$)/, '1그릇', 500],
 [/파스타|스파게티|아라비아따/, '1접시', 400],
 [/쫄면|냉면|라면/, '1그릇', 500],
 [/짬뽕/, '1그릇', 800],
 [/우동|국밥|해장국|육개장|순대국|내장탕|닭개장|칼국수|만두국|닭볶음탕/, '1그릇', 700],
 [/짜장|찌개|뚝배기|어묵탕/, '1그릇', 600],
 [/돈가스|돈까|까스$/, '1인분', 250],
 [/먹태|치룽지/, '1인분', 100],
 [/멘보샤/, '1개', 45, 1],
 [/닭날개/, '1개', 40, 1],
 [/스테이크|블랙라벨|김치 그릴러|바비큐 립/, '1인분', 250],
 [/퀘사디아|치킨 핑거/, '1조각', 60],
 [/꿔바로우|닭발|불닭|맵닭|닭갈비|똥집|숯불장각|닭강정|족마호크/, '1인분', 250],
 [/만두|순대|김말이|잡채말이|어묵(?!탕)|계란찜|텐더/, '1인분', 200],
 [/크로플|와플/, '1개', 100],
 [/젤라[또토]|아이스크림|샤베트/, '1컵', 115],
 [/빙수/, '1그릇', 500],
 [/뚱카롱/, '1개', 60],
 [/찰도그|쫀도그|프레즐|츄|꽈배기|콘립|치즈스틱|고추킹|페이스트리|(치즈|칠리)덕$/, '1개', 80, 1],
 [/고로케|범벅|크로칸|수플레|카스텔라|퀸아망|쫀득바|쇼콜라$/, '1개', 100],
 [/치킨$/, '1인분', 200],
 [/후렌치후라이|후라이즈|포테이토$|모짜감짜/, '1인분', 150],
];
const SHAKE = [[/버거|쉑$|치킨|살$/, '1개', 220], [/Double/, '1컵', 400], [/Single/, '1컵', 240], [/플로트|티|쉐이크|라떼|에이드|콜드브루/, '1잔', 450]];
const DRINK = /(라떼|라테|에이드|주스|쥬스|스무디|프라페|프라푸치노|아메리카노|아이스티|식혜|뱅쇼|탄산수|카푸치노|카페모카|마끼아또|콜드브루|더치|쉐이크|미숫가루|크러쉬|커피$|음료|[가-힣]차( HOT)?$|(?<!게)티( [ML])?$|말차$|마시는 요거트)(?!.*(젤라[또토]|아이스크림|도넛|케이크|빵|쿠키|뚱카롱|수플레|푸드|타르트|와플|마카롱))/;
const DRINK_SHOP = /^(쥬씨|청자다방|카페봄봄)$/;
const PIZZA_MENU = /피자(?!.*고로케)|\s[LMRF]$|1인\(단품\)/, NO_PIZZA = /사이드|파스타|스파게티/;
const dishChips = (f, brand, menu) => {
 const one = (label, qty) => [{label, qty, est: true}];
 if(PIZZA_MENU.test(menu) && !NO_PIZZA.test(menu) && (/피자/.test(menu) || /피자/.test(brand))) return null;
 if(brand !== '쉐이크쉑' && f.calories < 200 && DRINK.test(menu)) return /\bXL\b/.test(menu) ? one('1잔 XL', 900) : one(/\bM\b/.test(menu) ? '1잔 M' : '1잔', 450);
 const d = (brand === '쉐이크쉑' ? SHAKE : DISH).find(([re]) => re.test(menu)), n = Number((menu.match(/(\d+)\s?(?:개|ea)\)?$/i) || [])[1]);
 if(d) return d[3] && n > 1 ? [...one(`${n}개`, d[2] * n), ...one(d[1], d[2])] : one(d[1], d[2]);
 return DRINK_SHOP.test(brand) && f.calories < 200 ? one('1잔', 450) : null;
};
const BRANDS = [...Object.keys(CAFE), ...CHICKEN];
const brandOf = f => f?.brand || BRANDS.find(b => String(f?.name || '').startsWith(b + ' ')) || '';
const isIce = n => /(^|\s)I-|ICE|ICED|아이스|콜드브루|에이드|스무디|프라페|쉐이크|주스|빙수|티샷/i.test(n) && !/(^|\s)H-|HOT/i.test(n);

export function servingChips(f){
 const unit = String(f?.servingUnit || ''), name = String(f?.name || '');
 if(!/^(g|ml|mL)$/.test(unit)) return [];
 // 1) 이름에 양이 적힌 것(스타벅스 '190ML', 피자스쿨 '405g') → 그대로 1개
 const m = name.match(/(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])/i);
 if(m && m[2].toLowerCase() === unit.toLowerCase()) return [{label: '1개', qty: Number(m[1])}];
 const brand = brandOf(f);
 const cafe = CAFE[brand];
 if(cafe && /^m[lL]$/.test(unit)){
  const rest = name.slice(name.startsWith(brand) ? brand.length : 0), mk = (l, q, e) => ({label: `1잔 ${l}`, qty: q, est: !!e});
  const fx = (cafe.fixed || []).find(([re]) => re.test(rest)); if(fx) return [{label: '1잔', qty: fx[1]}];
  if(brand === '이디야' && /(주스|콤부차|뽀로로)/.test(rest)) return [{label: '1병', qty: 245, est: true}];
  if(cafe.big && cafe.big[3].test(rest)) return [mk(cafe.big[0], cafe.big[1], cafe.big[2])];
  const ice = isIce(rest), list = (ice && cafe.iceMilk && /(라떼|스무디|쉐이크|프라페|모카|마끼아또|초코|요거트)/.test(rest) ? cafe.iceMilk : ice ? cafe.ice : cafe.hot).map(r => mk(...r));
  return cafe.big ? [...list, mk(cafe.big[0], cafe.big[1], cafe.big[2])] : list;
 }
 if(unit === 'g'){
  const menu = name.startsWith(brand + ' ') ? name.slice(brand.length + 1) : name; /* '교촌치킨 볶음밥'의 가게 이름 '치킨'은 빼고 본다 */
  if(chickenShop(brand) && /(치킨|마리|콤보|순살|구이|통닭|후라이드|양념|간장|뼈|크런치|로스트|윙|스틱|봉|다리|뿜|꾸브)/.test(menu) && !/(콘립|\(\d+개\))/.test(menu)){ /* 2026-12-25 BBQ 쏘이뿜·뿜치킹도 치킨, 콘립·'(4개)'는 아님 */
   const W = WHOLE_BY[brand] || WHOLE, B = BONELESS_BY[brand] || BONELESS, ew = !WHOLE_BY[brand], eb = !BONELESS_BY[brand] || brand === '꾸브라꼬';
   if(/두\s?마리/.test(name)) return [{label: '2마리', qty: W*2, est: ew}, {label: '1마리', qty: W, est: ew}];
   if(/\[S\]/.test(name)) return [{label: '1마리(S)', qty: Math.round((/순살/.test(name) ? B : W)/2), est: true}, {label: '1조각', qty: PIECE, est: true}];
   if(/순살/.test(name)) return [{label: '1마리', qty: B, est: eb}, {label: '반 마리', qty: Math.round(B/2), est: eb}, {label: '1조각', qty: 30, est: true}];
   if(brand !== 'KFC' && /윙\s?(&\s?)?봉/.test(name) && !/(한\s?마리|콤보)/.test(name)) return [{label: '윙봉 1마리', qty: Math.round(W*0.9), est: true}, {label: '1조각', qty: 40, est: true}];
   if(brand === 'KFC' || /(윙|스틱|봉|다리)/.test(name) && !/(한\s?마리|콤보)/.test(name)) return [{label: '1조각', qty: PIECE, est: true}, {label: '5조각', qty: PIECE*5, est: true}];
   /* 2026-12-25 대표님: 뼈 메뉴도 순살·윙봉으로 바꿔 시키니 고를 수 있게(100g 값은 같은 양념이라 그대로, 윙봉 무게는 조리 전 굽네 850/955 비율로 추정) */
   const parts = [...(/콤보/.test(name) ? [] : [{label: '순살 1마리', qty: B, est: eb}, {label: '윙봉 1마리', qty: Math.round(W*0.9), est: true}]), {label: '1조각', qty: PIECE, est: true}];
   if(/반\s?마리/.test(name)) return [{label: '반 마리', qty: Math.round(W/2), est: ew}, {label: '1마리', qty: W, est: ew}, ...parts];
   return [{label: '1마리', qty: W, est: ew}, {label: '반 마리', qty: Math.round(W/2), est: ew}, ...parts];
  }
  const own = brand && /^[fx]$/.test(f.dbTag || '') && dishChips(f, brand, menu); if(own) return own;
  const p = PORTION.find(([b, re]) => (!b || b === brand) && re.test(name));
  if(p) return [{label: p[2], qty: p[3], est: !!p[4]}];
  if(chickenShop(brand) && /^[fx]$/.test(f.dbTag || '')) return [{label: '1마리', qty: WHOLE_BY[brand] || WHOLE, est: !WHOLE_BY[brand]}, {label: '1조각', qty: PIECE, est: true}];
 }
 return [];
}
// 칩 이름(예: '1잔 레귤러 591ml', '1마리 약 900g')
export const chipLabel = (c, unit) => `${c.label} ${c.est ? '약 ' : ''}${c.qty}${unit}`;

/* 6.10.8 대표님: 피자는 판으로도 조각으로도(몇 조각 먹었는지로 영양 계산), 치킨도 조각으로.
   pizzaSlices(food) → 1판 조각 수(판 단위 피자만, 아니면 0). L 8·M/R 6·F 10·S 4, 크기를 모르면 8 — 업체가 조각 수를 안 줘서 흔한 기준(추정) */
const PIZZA_SHOPS = new Set(['도미노피자','피자헛','파파존스','미스터피자','피자마루','피자알볼로','7번가피자','지정환피자','임실N치즈피자','피자스쿨','피자나라치킨공주','반올림피자','청년피자','피자에땅','피자파는집','맘스피자','킹스타피자','피자는치즈빨','서오릉피자']);
const NOT_PIZZA = /(치킨|윙|봉|파스타|스파게티|샐러드|사이드|세트|리조또|브레드|빵|소스|피클|음료|1인|바이트|subzza)/i;
const SLICES = {L: 8, F: 10, P: 12, M: 6, R: 6, S: 4};
const sizeIn = f => f.size || (String(f.name).match(/(?:^|\s|\()([LMRFPS])(?=\)|\s|$)/) || [])[1];
const isPizza = f => (PIZZA_SHOPS.has(f.brand) || /피자/.test(f.name)) && !NOT_PIZZA.test(f.name);
export function pizzaSlices(f){
 if(!f || !isPizza(f)) return 0;
 const u = f.servingUnit;
 if(u !== '판' && !((u === '회' || u === '인분') && Number(f.unitGrams) >= 400)) return 0;
 return SLICES[sizeIn(f)] || 8;
}
// 양 칩 [{label, qty}] — qty는 음식 단위 기준(판 피자면 판의 몇 분의 몇, 조각 피자면 조각 수). 해당 없으면 []
export function pizzaChips(f){
 const sl = pizzaSlices(f);
 if(sl) return [...[1, 2, 3].filter(n => n < sl / 2).map(n => ({label: `${n}조각`, qty: n / sl})), {label: '반 판', qty: 0.5}, {label: '1판', qty: 1}];
 if(f && f.servingUnit === '조각' && isPizza(f)){ const n = SLICES[sizeIn(f)] || 8; return [1, 2, 3, 4].map(k => ({label: `${k}조각`, qty: k})).concat([{label: '1판', qty: n}]); }
 return [];
}
// 치킨(g 단위)을 조각으로 세기 — 양 단위에 '조각 | g' 전환이 생긴다(뼈 1조각 약 100g, 순살 약 30g · 추정)
export function chickenPiece(f){
 if(!f || !(f.servingUnit === 'g' || !f.servingUnit) || !chickenShop(f.brand)) return null;
 if(!servingChips(f).some(c => c.label === '1조각')) return null;
 const g = /순살/.test(f.name) ? 30 : PIECE;
 return {unit: '조각', grams: g, steps: [1, 2, 3, 4, 6, 8]};
}
// 6.10.16 검색 목록의 열량: 외식 메뉴는 눌렀을 때 처음 들어갈 양(1그릇·1마리)으로, 나머지는 예전처럼 100g. 없으면 null
export function firstServing(f){
  const c = /^[fx]$/.test(f?.dbTag || '') && f.calories != null && /^(g|ml)$/.test(f.servingUnit || '') && servingChips(f)[0];
  return c ? {kcal: Math.round(f.calories * c.qty / 100), label: c.label} : null;
}
