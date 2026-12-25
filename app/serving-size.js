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
const CHICKEN = new Set(['또래오래','bhc','교촌치킨','BBQ','맘스터치','호식이두마리치킨','바른치킨','굽네','멕시카나','페리카나','처갓집양념치킨','푸라닭','KFC','가마치통닭','쌀통닭','오꾸닭']);
// 조리 후 실측(2026 소비자단체협의회·2022 한국소비자원). 없는 브랜드는 평균(한 마리 800g·순살 650g)으로 '약'
const WHOLE_BY = {'교촌치킨': 695, 'bhc': 914, 'BBQ': 869, '굽네': 735, '처갓집양념치킨': 783, '호식이두마리치킨': 679};
const BONELESS_BY = {'교촌치킨': 462, 'bhc': 529, 'BBQ': 847, '굽네': 559, '처갓집양념치킨': 821};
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
  if(CHICKEN.has(brand) && /(치킨|마리|콤보|순살|구이|통닭|후라이드|양념|간장|뼈|크런치|로스트|윙|스틱|봉|다리|뿜)/.test(menu) && !/(콘립|\(\d+개\))/.test(menu)){ /* 2026-12-25 BBQ 쏘이뿜·뿜치킹도 치킨, 콘립·'(4개)'는 아님 */
   const W = WHOLE_BY[brand] || WHOLE, B = BONELESS_BY[brand] || BONELESS, ew = !WHOLE_BY[brand], eb = !BONELESS_BY[brand];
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
  const p = PORTION.find(([b, re]) => (!b || b === brand) && re.test(name));
  if(p) return [{label: p[2], qty: p[3], est: !!p[4]}];
 }
 return [];
}
// 칩 이름(예: '1잔 레귤러 591ml', '1마리 약 900g')
export const chipLabel = (c, unit) => `${c.label} ${c.est ? '약 ' : ''}${c.qty}${unit}`;
