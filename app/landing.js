// 4.9.0 로그인 전 첫 화면(랜딩)과 '둘러보기' 체험.
// - 랜딩: 로그인하지 않았고, 이 기기에 기록이 없고, '로그인 없이 시작'을 고르지 않았을 때만 보인다(기존 게스트 기록은 그대로).
// - 둘러보기: 예시 기록을 'demo-tour' 저장 칸에 따로 만들어 실제 앱 화면을 써 보게 한다. 진짜 기록과 섞이지 않고, 끝내면 지운다.
// 문구 원칙: 기록만으로도 이미 절반을 해낸 거라고 말해 준다. 플러스는 '필요하면' 정도로만.
import {recStore} from './rec-store.js';
import {personaCardsHTML} from './personas.js';
import {PRICE} from './plan.js';
export const DEMO_ACCOUNT = 'demo-tour';
const SKIP_KEY = 'mylogue.landing.skip', DEMO_FLAG = 'mylogue.demo', VIEW_FLAG = 'mylogue.landing.view';
const ls = {get:k => { try{ return localStorage.getItem(k); }catch{ return null; } }, set:(k, v) => { try{ localStorage.setItem(k, v); }catch{} }, del:k => { try{ localStorage.removeItem(k); }catch{} }};
const ss = {get:k => { try{ return sessionStorage.getItem(k); }catch{ return null; } }, set:(k, v) => { try{ sessionStorage.setItem(k, v); }catch{} }, del:k => { try{ sessionStorage.removeItem(k); }catch{} }};

export const demoRequested = () => ss.get(DEMO_FLAG)==='1';
export const startDemo = (persona = '') => { ss.set(DEMO_FLAG, '1'); if (persona) ss.set('mylogue.demo.persona', persona); };
export const demoPersona = () => ss.get('mylogue.demo.persona') || '';
// 둘러보기 중 인물 바꾸기: 예시 기록만 지우고 새 인물로(둘러보기는 유지)
export function switchDemoPersona(persona){ ss.set('mylogue.demo.persona', persona); try{ for(const k of recStore.keys()) if(k.includes(`.user.${DEMO_ACCOUNT}`)) recStore.removeItem(k); }catch{} }
export function endDemo(){
 ss.del(DEMO_FLAG); ss.del('mylogue.demo.persona');
 try{ for(const k of recStore.keys()) if(k.includes(`.user.${DEMO_ACCOUNT}`)) recStore.removeItem(k); }catch{}
}
export const landingSkipped = () => ls.get(SKIP_KEY)==='1';
export const skipLanding = () => ls.set(SKIP_KEY, '1');
export const hasRecords = db => !!((db.body||[]).length || (db.meals||[]).length || (db.workouts||[]).length);
// 설정의 '첫 화면 다시 보기'로 연 경우(viewing)는 기록이 있어도 보여 준다.
export const landingViewing = () => ss.get(VIEW_FLAG)==='1';
export const viewLanding = () => ss.set(VIEW_FLAG, '1');
export const closeLanding = () => ss.del(VIEW_FLAG);
export const showLanding = ({user, db, demo}) => !user && !demo && (landingViewing() || (!landingSkipped() && !hasRecords(db)));

// ---- 둘러보기 예시 기록: 8주 동안 꾸준히 기록한 가상의 사람 '마이'. 숫자는 화면을 보여 주기 위한 예시다. ----
// g 단위는 100g당 값(도메인 계약), 개·공기·그릇·인분·스쿱은 1단위당 값.
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const r1 = v => Math.round(v*10)/10;
export const DEMO_DAYS = 56;
export const DEMO_SETTINGS = {calorieGoal:1900, carbsGoal:200, proteinGoal:140, fatGoal:55, goalWeight:73};
// 같은 날짜면 늘 같은 값(새로고침해도 그래프가 흔들리지 않게)
const noise = (i, k=1) => { const x = Math.sin(i*12.9898 + k*78.233) * 43758.5453; return (x - Math.floor(x)) - 0.5; };
const BREAKFAST = [
 [['그릭요거트 (플레인)',150,'g',97,4,10,4],['바나나',1,'개',105,27,1,0],['아메리카노',1,'잔',10,2,0,0]],
 [['오트밀 (마른 것)',40,'g',379,68,13,7],['우유',200,'ml',60,5,3,3],['블루베리',80,'g',57,14,1,0]],
 [['삶은 달걀',2,'개',78,1,6,5],['식빵',1,'장',80,14,3,1],['사과',1,'개',95,25,0,0]]
];
const LUNCH = [
 [['닭가슴살 (익힌 것)',130,'g',165,0,31,4],['현미밥',1,'공기',315,68,7,2],['샐러드 채소',100,'g',20,4,1,0]],
 [['비빔밥',1,'그릇',600,90,20,16]],
 [['연어 포케',1,'그릇',560,62,32,18]],
 [['제육볶음 정식',1,'인분',720,85,34,24]],
 [['닭가슴살 샐러드',1,'그릇',380,22,38,14],['고구마 (찐 것)',150,'g',130,31,1,0]]
];
const SNACK = [['프로틴 쉐이크',1,'스쿱',120,3,24,1],['아몬드',1,'줌',165,6,6,14]];
const DINNER = [
 [['닭가슴살 (익힌 것)',150,'g',165,0,31,4],['고구마 (찐 것)',150,'g',130,31,1,0],['브로콜리 (데친 것)',100,'g',35,7,3,0]],
 [['두부',200,'g',84,2,9,5],['현미밥',1,'공기',315,68,7,2],['배추김치',50,'g',18,4,1,0]],
 [['소고기 우둔 구이',150,'g',180,0,30,6],['쌀밥 (백미)',1,'공기',300,66,5,1],['양배추',100,'g',25,6,1,0]],
 [['연어 구이',150,'g',206,0,22,12],['잡곡밥',1,'공기',320,68,8,2]]
];
const ROUTINE = {
 1:{title:'하체 데이', ex:[['스쿼트','하체',60,2.5,8],['레그프레스','하체',140,5,12],['루마니안 데드리프트','하체',50,2.5,10]]},
 2:{title:'등 데이', ex:[['랫풀다운','등',45,2.5,10],['시티드 로우 머신','등',40,2.5,12],['덤벨 로우','등',16,1,10]]},
 4:{title:'가슴·어깨', ex:[['벤치프레스','가슴',40,2.5,8],['인클라인 덤벨 프레스','가슴',14,1,10],['덤벨 숄더 프레스','어깨',10,1,10]]}
};
export function demoRecords(todayStr, now=new Date()){
 const base = new Date(`${todayStr}T12:00:00`), body = [], meals = [], workouts = [];
 const nowMin = now.getHours()*60 + now.getMinutes();
 // 오늘 기록은 지금 시각보다 앞에 오도록 당긴다(홈 헤일로가 오늘도 완성돼 보이게)
 const when = (date, h, m=0) => { let min = h*60 + m; if(date===todayStr){ const end = Math.max(nowMin - 10, 60); const start = Math.min(6*60+30, end - 120); min = start + Math.round((min - 6*60) / (16*60) * Math.max(end - start, 30)); min = Math.max(0, Math.min(min, end)); } return {iso:new Date(`${date}T${pad(Math.floor(min/60))}:${pad(min%60)}:00`).toISOString(), hm:`${pad(Math.floor(min/60))}:${pad(min%60)}`}; };
 const addMeal = (date, h, m, slot, items) => { const t = when(date, h, m); for(const [name, qty, unit, kcal, c, p, f] of items) meals.push({date, loggedAt:t.iso, name, servingQty:qty, servingUnit:unit, calories:kcal, carbs:c, protein:p, fat:f, slot, source:'demo'}); };
 for(let k=DEMO_DAYS-1; k>=0; k--){
  const d = new Date(base); d.setDate(base.getDate()-k); const date = ymd(d), i = DEMO_DAYS-1-k, dow = d.getDay(), prog = i/(DEMO_DAYS-1);
  // 체중: 78.6 → 74.9kg, 주말에 살짝 오르고 다시 내려가는 자연스러운 흔들림
  const w = r1(78.6 - 3.7*prog + noise(i)*0.5 + ((dow===0||dow===1) ? 0.25 : 0));
  const tb = when(date, 7, 20 + Math.round(noise(i, 2)*10));
  body.push({date, weight:w, measure:'scale', source:'demo', createdAt:tb.iso, updatedAt:tb.iso});
  if(i%14===0 || k===0){ const t = when(date, 8, 30); body.push({date, weight:w, bodyFatPct:r1(26.8 - 3.6*prog), skeletalMuscle:r1(30.4 + 1.2*prog), bodyFatMass:r1(w*(26.8 - 3.6*prog)/100), bmi:r1(w/(1.76*1.76)), visceralFatLevel:Math.round(9 - 2*prog), bmr:Math.round(1640 + 30*prog), measure:'inbody', source:'demo', createdAt:t.iso, updatedAt:t.iso}); }
  if(i%14===3) body.push({date, waistCm:r1(88 - 4*prog), source:'demo', createdAt:tb.iso, updatedAt:tb.iso});
  if(k===0){   // 오늘은 목표선에 고르게 닿는 하루(둘러보기 첫 화면)
   addMeal(date, 7, 50, '아침', BREAKFAST[0]);
   addMeal(date, 12, 20, '점심', LUNCH[4]);
   addMeal(date, 16, 0, '간식', SNACK);
   addMeal(date, 19, 0, '저녁', [['소고기 우둔 구이',150,'g',180,0,30,6],['현미밥',1,'공기',315,68,7,2],['브로콜리 (데친 것)',100,'g',35,7,3,0]]);
  } else {
   addMeal(date, 7, 50, '아침', BREAKFAST[i%BREAKFAST.length]);
   addMeal(date, 12, 20, '점심', LUNCH[(i*3)%LUNCH.length]);
   if(dow!==0) addMeal(date, 16, 0, '간식', [SNACK[i%2]]);
   addMeal(date, 19, 0, '저녁', DINNER[(i*5)%DINNER.length]);
  }
  const r = ROUTINE[dow] || (k===0 && dow!==6 ? ROUTINE[1] : null);   // 오늘은 늘 운동이 있게(헤일로 완성)
  if(r){ const t = when(date, 20, 0); const week = Math.floor(i/7);
   workouts.push({date, title:r.title, gymName:'우리 동네 헬스장', loggedAtTime:t.hm, exercises:r.ex.map(([name, part, w0, step, reps]) => ({name, part, kind:'strength', sets:[0,1,2,3].map(s => ({weight:r1(w0 + step*week + (s===3 ? -step : 0)), unit:'kg', reps:s===3 ? reps+2 : reps, completed:true}))}))}); }
  if(dow===6){ const t = when(date, 10, 0), lv = Math.min(5, 2 + Math.floor(i/21));
   workouts.push({date, title:'필라테스 리포머', gymName:'필라테스 스튜디오', loggedAtTime:t.hm, exercises:[{name:'필라테스 리포머', part:'필라테스', kind:'cardio', durationMin:50, sessionType:'개인', sets:[], moves:[
    {name:'풋워크', apparatus:'리포머', springs:i<28 ? [{c:'빨강', n:3}] : [{c:'빨강', n:2},{c:'파랑', n:1}], reps:10, level:lv, setup:'풋바 2'},
    {name:'헌드레드', apparatus:'리포머', springs:[{c:'파랑', n:1}], reps:100, level:lv},
    {name:'엘리펀트', apparatus:'리포머', springs:[{c:'빨강', n:1}], reps:8, level:lv},
    {name:'머메이드', apparatus:'리포머', springs:[{c:'파랑', n:1}], reps:6, side:'양쪽', level:lv}
   ]}]}); }
  if(dow===0 && k>0) workouts.push({date, rest:true, title:'의도적 휴식', loggedAtTime:'09:00', exercises:[]}); // 4.17.0 쉰 날도 '의도적 휴식'으로(빈칸이 아니게)
  if(dow===3 && k>0){ const t = when(date, 7, 0); workouts.push({date, title:'아침 러닝', loggedAtTime:t.hm, exercises:[{name:'러닝', part:'유산소', kind:'cardio', durationMin:30, distanceKm:r1(4.6 + 0.6*prog), sets:[]}]}); }
 }
 return {body, meals, workouts, settings:DEMO_SETTINGS};
}

// ---- 화면 ----
const mark = `<svg class="ld-halo" viewBox="-13 9 126 82.7" aria-hidden="true"><defs><linearGradient id="ldhg" gradientUnits="userSpaceOnUse" x1="16" x2="84" y1="0" y2="0"><stop offset="0" stop-color="#8ce4e0"/><stop offset="1" stop-color="#b8aaf2"/></linearGradient></defs><path d="M18 60V37A16 16 0 0 1 50 37V60V37A16 16 0 0 1 82 37V60" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/><path class="ld-arc" pathLength="420" d="M18 60V37A16 16 0 0 1 50 37V60V37A16 16 0 0 1 82 37V60" fill="none" stroke="url(#ldhg)" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/><circle class="ld-dot" cx="29" cy="82" r="6.8" fill="#f2b49b"/><circle class="ld-dot d2" cx="50" cy="82" r="6.8" fill="#8ce4e0"/><circle class="ld-dot d3" cx="71" cy="82" r="6.8" fill="#b8aaf2"/></svg>`;
// 4.29.0 줄바꿈(대표님 2026-11-25): 문장은 줄(ln) 단위로, 줄 안에서는 낱말 묶음(nb) 사이에서만 끊는다.
// '|'는 묶음 경계, 배열 한 칸이 한 줄. 좁은 폰에서는 묶음 사이에서, 넓은 화면에서는 줄 끝에서만 바뀐다.
const lines = (...ls) => ls.map(l => `<span class="ln">${l.split('|').map(p => `<span class="nb">${p.trim()}</span>`).join(' ')}</span>`).join('');
const feature = (k, t, d) => `<article class="ld-feat"><span class="ld-feat-k">${k}</span><h3>${t}</h3><p>${d}</p></article>`;

// 2026-11-27 대표님(목업 승인): 둘러보기 입구 정리, 베타 안내 한 줄, 기능은 이름만(설명은 CSS로 접음), 예시 사람은 옆으로 넘기기, 끝의 반복 버튼·설명 뺌
export function landingHTML({installHTML='', returning=false}={}){
 return `<div class="landing">
 <header class="ld-top"><span class="ld-brand"><img src="icon.svg" alt="">마이로그</span><button type="button" class="ld-login" id="landing-login">로그인</button></header>

 <section class="ld-hero">
  <div class="ld-sky" aria-hidden="true"></div>
  ${mark}
  <p class="ld-word" aria-label="Mylogue">My<b>log</b>ue</p>
  <p class="ld-what">${lines('체중·식단·운동을|한 줄로 남기는|건강 기록 앱')}</p>
  <h1>기록만으로,<br>이미 절반은 해냈어요.</h1>
  <p class="ld-lead">${lines('칼같은 식단,|땀 흘리는 운동이|필요한 날도 오겠지만,', '그 전에|오늘 남긴 한 줄이 먼저예요.', '기록하는 사람은|이미 남들보다|한 걸음 앞에 있어요.')}</p>
  <div class="ld-cta">
   <button type="button" class="ld-btn primary" id="landing-signup">무료로 시작하기</button>
   <button type="button" class="ld-btn" id="landing-demo">로그인 전에 둘러보기</button>
  </div>
  <div class="ld-price"><b>기록은 전부 무료 · 광고 없음</b><span>AI 코치·분석은 플러스 월 ${PRICE.monthly.toLocaleString('ko-KR')}원 · 결제는 곧 열려요</span>${globalThis.Capacitor?.isNativePlatform?.()?'':'<button type="button" class="ld-store" disabled>Google Play</button><small>스토어 등록 준비 중이에요. 지금은 웹에서 바로 써요.</small>'}</div><!-- 5.20.0 대표님(필라이즈 비교 C3·C4): 가격 먼저, 스토어는 등록 전이라 회색. 7.0.0 준비: 앱 안에선 스토어 배지 숨김(애플 심사 2.3.10) -->
  <p class="ld-beta1">지금은 베타예요${returning ? '' : ' · <button type="button" class="ld-inline" id="landing-guest">가입 없이 이 기기에서만 써 보기</button>'}</p>
  ${returning ? '<button type="button" class="ld-link" id="landing-back">내 기록으로 돌아가기</button>' : '<button type="button" class="ld-link" id="landing-more">예시 화면과 이야기 먼저 보기 ↓</button>'}
 </section>

 <section class="ld-sec">
  <p class="ld-eb">왜 기록인가요</p>
  <h2>숫자 하나가,<br>당신을 증명해요</h2>
  <div class="ld-quotes">
   <p><span class="nb"><b>“오늘 뭐 먹었더라?”</b>를</span> <span class="nb">아는 사람은</span> <span class="nb">이미 조절을 시작한 사람이에요.</span></p>
   <p><span class="nb"><b>지난주보다 1kg 더</b></span> <span class="nb">든 걸 아는 사람은,</span> <span class="nb">다음 주도 들어요.</span></p>
   <p><span class="nb"><b>빠진 날이 보이는 것</b>만으로,</span> <span class="nb">다시 시작할 이유가 생겨요.</span></p>
  </div>
  <p class="ld-note">${/* 5.13.38 대표님(출시 검토 F): 식사 기록·휴식 알림이 생겨 '조르는 알림은 없어요'와 어긋남 */lines('알림은 내가 켠 것만 와요.', '평소 식사 시간에 기록이 없을 때 한 번,|운동 중 쉬는 시간이 끝날 때 박수 한 번.', '점수보다 <b>‘기록했느냐’</b>를|먼저 봐요.')}</p>
 </section>

 <section class="ld-sec">
  <p class="ld-eb">마이로그로 할 수 있는 것</p>
  <h2>몸 · 식사 · 운동,<br>하루가 한 줄로 이어져요</h2>
  <div class="ld-feats">
   ${/* 6.1.0 간편·자세히를 맨 앞에(알림은 위 '왜 기록인가요'에 이미 있어 뺌, 12칸) */''}${feature('기록 방식', '간편하게, 또는 자세히', lines('찍고 골라서 빠르게,|또는 음식과 세트까지 하나하나.', '언제든 바꿀 수 있어요.'))}
   ${feature('식단', '사진·말 한마디로, 목표선까지', lines('칼로리와 탄단지를|목표선 막대로.', '다 못 적은 날은|일부만으로 남겨도 돼요.'))}
   ${feature('운동', '내 헬스장 머신·핀 번호 그대로', lines('그 헬스장 머신이|맨 위에.', '머신마다 지난번 무게·핀 번호가|자동으로 채워져요.'))}
   ${feature('실시간 운동', '세트 끝나면 쉬는 시간, 끝나면 박수', lines('세트 완료를 누르면|쉬는 시간이 흐르고,', '끝나면 박수 소리로|다음 세트를 알려 줘요.'))}
   ${/* 5.17.0 근육 지도·방식(2칸 더해 12칸) */''}${feature('근육 지도', '오늘 쓴 근육 · 회복 중 · 준비됨', lines('종목마다 근육이 쓰이는 비율로|오늘 쓴 곳, 쉬어야 할 곳,|준비된 곳을 한눈에.'))}
   ${feature('운동 방식', '그립·각도까지, 무게는 방식마다', lines('머신·케이블은|그립 너비·각도·발 위치를 고르면', '쓰이는 근육도, 기억되는 무게도|그 방식대로.'))}
   ${feature('인바디', '결과지 사진 한 장', lines('인바디 결과지를 찍으면|체중·골격근·체지방이 한 번에.'))}
   ${feature('AI', '말하듯 남기면, 초안으로', lines('“점심 비빔밥, 저녁 닭가슴살”|하고 남기면|AI가 받아 적어요.', '확정은 언제나 내가 해요.'))}
   ${feature('분석', '내 유지칼로리·목표 도달 예측', lines('계산식이 아니라|내 기록으로 유지칼로리를,', '지금 흐름이면|언제쯤 목표에 닿을지.'))}
   ${feature('메이트', '사진에 박수·따봉, 함께 남기기', lines('친구·가족과 방을 만들어|오늘 먹은 것, 운동한 것을|사진으로 나누고 반응해요.'))}
   ${feature('코치', '내 강사님과 연결', lines('PT·필라테스 강사님이|보낸 수업을 확인하고|확정하면 내 기록이 돼요.', '기록의 주인은 나예요.'))}
   ${feature('헤일로', '오늘 기록이 원호로 이어져요', lines('몸·식사·운동 세 점이 켜지면|오늘이 완성돼요.'))}
  </div>
  <div class="ld-try">
   <p><b>말보다 직접 보는 게 빠르죠.</b><br>${lines('예시 기록이 담긴|실제 화면을 마음껏 눌러 보세요.', '둘러본 기록은 저장되지 않아요.')}</p>
   <button type="button" class="ld-btn primary" id="landing-demo2">예시 기록으로 둘러보기 →</button>
  </div>
  <div class="ld-personas">
   <p><b>나와 비슷한 사람의 기록으로 보기</b></p>
   ${personaCardsHTML()}
  </div>
 </section>

 <section class="ld-sec ld-story">
  <p class="ld-eb">마이로그 이야기</p>
  <h2>log가 아니라, logue</h2>
  <p class="ld-split"><span>My</span><span class="m">log</span><span class="v">ue</span></p>
  <p>${lines('숫자 하나는 기록(log)이지만,', '그 기록이 하루, 한 주, 한 해로 이어지면|이야기(logue)가 돼요.', '그리고 logue 안에는|log가 그대로 숨어 있어요.')}</p>
  <a class="ld-btn" href="story.html">이야기 전체 보기 →</a>
 </section>

 <section class="ld-sec ld-end" id="ld-end">
  <h2>오늘의 한 줄부터.</h2>
  <div class="ld-cta">
   <button type="button" class="ld-btn primary" id="landing-signup2">무료로 시작하기</button>
  </div>
  ${installHTML}
  <p class="legal-foot"><a href="privacy.html">개인정보처리방침</a> · <a href="terms.html">이용약관</a> · <a href="story.html">마이로그 이야기</a> · <a href="mailto:studiohooje@gmail.com">문의</a><br>© 2026 Studio Hooje. All rights reserved.</p>
 </section>
 </div>`;
}

export function demoBannerHTML(){
 return `<div class="demo-banner" role="status"><span><b class="nb">둘러보는 중</b> <span class="nb">· 예시 기록이에요.</span> <span class="demo-more">마음껏 눌러 보세요. 내 기록에는 남지 않아요.</span></span><span class="demo-actions"><button type="button" class="demo-persona" data-modal="persona">인물 바꾸기</button><button type="button" class="demo-signup" id="demo-signup">시작하기</button><button type="button" class="demo-exit" id="demo-exit">끝내기</button></span></div>`;
}
