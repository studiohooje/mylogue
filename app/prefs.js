import {atOf} from './day-reset.js';
// 3.4.0 나에게 맞춘 마이로그: 시작 문답으로 기본값을 정하고, 설정 '나의 기록 방식'에서 언제든 바꾼다.
// 저장 위치: db.settings.preferences (백업·동기화에 함께 포함). 데이터 기록 형식은 바꾸지 않는다.
// 계획: docs/plans/2026-11-20_맞춤시작_준비.md, 목업: mockups/onboarding-modes/index.html

import {cleanMeal, cleanWorkout, uid} from './domain.js';

export const PREF_DEFAULTS = Object.freeze({
 tracks:['workout','meal','body'], // 기록할 것 → 하단 탭·헤일로 완성 기준
 level:'mid',                      // new | mid | pro → 운동 설명(사용 근육) 기본 표시
 workoutMode:'set',                // set | after | guide(3.5.0 계획→안내)
 mealMode:'exact',                 // exact | simple | photo(예정, 지금은 exact) | off
 glp1:false,                       // 4.7.0 GLP-1 계열 약 사용 중 → 단백질 먼저(식단 목표·식단 화면)
 mealLabel:'number',               // 4.6.0 끼니 부르는 법: number(식사1·식사2) | slot(아침·점심·간식·저녁·야식)
 place:'gym',                      // gym | home | multi
 sports:[],                        // 3.7.0 평소 하는 운동(복수, 비워도 됨). 지금은 수요 파악·지도 근처 검색에만 씀
 halo:true,                        // 홈 헤일로 표시
 restSec:90,                       // 기본 휴식 시간(초)
 cue:'voice',                      // 안내 방식: voice(소리+음성) | sound | vibrate | silent
 keepAwake:true,                   // 계획→안내 중 화면 켜 두기
 aiLinked:false,                   // 3.8.0 AI 도구를 연결한 적 있음 → 종 알림 표시(계정에 동기화)
 life:'',                          // 5.13.12 생활 패턴: regular | irregular | ''(모름)
 wake:null, sleepAt:null,          // 규칙적이면 보통 일어나는·자는 시각(정각, 0~23)
 onboarded:false,                  // 시작 문답을 마쳤거나 건너뛰었는지
 hintShown:false                   // 첫 주 '바꾸는 방법' 말풍선을 보여 줬는지
});

export const SPORTS = [['weight','웨이트(헬스)'],['run','야외 러닝'],['cardio','러닝머신·실내 유산소'],['cycle','사이클·스피닝'],['swim','수영'],['pilates','필라테스'],['yoga','요가'],['ballet','발레·바레'],['crossfit','크로스핏'],['hyrox','하이록스'],['hike','등산·트레킹'],['climb','클라이밍'],['home','맨몸·홈트'],['combat','복싱·격투기'],['ball','구기(축구·테니스·골프 등)']];
const ALLOWED = {sports:SPORTS.map(x=>x[0]), tracks:['workout','meal','body'], level:['new','mid','pro'], workoutMode:['set','after','guide'], mealMode:['exact','simple','photo','off'], place:['gym','home','multi'], life:['regular','irregular',''], mealLabel:['number','slot'], cue:['voice','sound','vibrate','silent']};

export function prefsOf(db){
 const raw = (db && db.settings && db.settings.preferences) || {};
 const p = {...PREF_DEFAULTS, ...raw};
 p.tracks = Array.isArray(raw.tracks) ? raw.tracks.filter(x=>ALLOWED.tracks.includes(x)) : [...PREF_DEFAULTS.tracks];
 if(!p.tracks.length) p.tracks = [...PREF_DEFAULTS.tracks];
 for(const k of ['level','workoutMode','mealMode','place','cue','mealLabel']) if(!ALLOWED[k].includes(p[k])) p[k] = PREF_DEFAULTS[k];
 p.keepAwake = p.keepAwake !== false;
 p.usualFoods = Array.isArray(raw.usualFoods) ? raw.usualFoods.filter(x=>USUAL_FOODS.some(f=>f[0]===x)).slice(0,5) : [];
 p.sports = Array.isArray(raw.sports) ? [...new Set(raw.sports.filter(x=>ALLOWED.sports.includes(x)))] : [];
 if(p.mealMode==='off' && p.tracks.includes('meal')) p.tracks = p.tracks.filter(x=>x!=='meal');
 if(!p.tracks.includes('meal')) p.mealMode = 'off';
 p.restSec = Math.min(600, Math.max(15, Number(p.restSec)||PREF_DEFAULTS.restSec));
 p.halo = p.halo !== false;
 const hr = v => v === null || v === undefined || v === '' ? null : (n => Number.isInteger(n) && n >= 0 && n <= 23 ? n : null)(Number(v));
 p.life = ALLOWED.life.includes(p.life) ? p.life : ''; p.wake = hr(p.wake); p.sleepAt = hr(p.sleepAt);
 p.glp1 = p.glp1 === true || (Array.isArray(db?.settings?.nutritionProfile?.diets) && db.settings.nutritionProfile.diets.includes('glp1'));
 return p;
}

// 실제로 동작할 방식(아직 준비 중인 방식은 가장 가까운 방식으로)
export const effectiveWorkoutMode = p => ['after','guide'].includes(p.workoutMode) ? p.workoutMode : 'set';
export const effectiveMealMode = p => p.mealMode==='simple' ? 'simple' : p.mealMode==='off' ? 'off' : 'exact';

export function withPrefs(db, patch){
 const next = {...prefsOf(db), ...patch};
 if(patch.mealMode==='off') next.tracks = next.tracks.filter(x=>x!=='meal');
 if(patch.mealMode && patch.mealMode!=='off' && !next.tracks.includes('meal')) next.tracks = [...next.tracks, 'meal'];
 if(patch.tracks){ if(!next.tracks.includes('meal')) next.mealMode='off'; else if(next.mealMode==='off') next.mealMode='exact'; }
 return {...db, settings:{...db.settings, preferences:next}};
}

export const USUAL_FOODS = [['쌀밥','🍚'],['현미밥','🍙'],['닭가슴살','🍗'],['삶은 달걀','🥚'],['샐러드','🥗'],['고구마','🍠'],['바나나','🍌'],['그릭요거트','🥛'],['프로틴 쉐이크','🥤'],['라면','🍜'],['김치찌개','🍲'],['돼지고기','🥩'],['김밥','🍱'],['떡볶이','🌶'],['치킨','🍖'],['피자','🍕'],['빵','🍞'],['커피','☕']];
export const QUESTIONS = [
 {key:'inputMode', q:'기록은 어떻게 할래요?', s:'언제든 바꿀 수 있어요.', o:[
  ['easy','1','간편','찍고 골라서 빠르게'], ['detail','2','자세히','음식과 세트까지 하나하나']]},
 {key:'tracks', multi:true, q:'무엇을 기록하고 싶나요?', s:'여러 개 골라도 돼요. 고른 것만 채우면 오늘의 헤일로가 완성돼요.', o:[
  ['workout','운','운동','세트 · 무게 · 머신'], ['meal','식','식단','끼니 · 음식 · 열량'], ['body','수치','수치','체중 · 체성분 · 눈바디']]},
 {key:'sports', multi:true, optional:true, chips:true, q:'평소에 어떤 운동을 해요?', s:'여러 개 골라도 되고, 건너뛰어도 돼요. 지금은 웨이트 기록을 중심으로 지원해요. 고른 운동은 다음에 무엇부터 만들지 정하는 데 쓰고, 지도에서 운동 장소를 찾을 때도 써요.', o:SPORTS.map(([v,t])=>[v,'',t,''])},
 {key:'level', q:'운동은 얼마나 해 봤어요?', s:'운동 설명을 얼마나 보여 줄지 정해요.', o:[
  ['new','1','이제 시작해요','운동마다 쓰는 근육을 함께 보여 줘요'], ['mid','2','1년 안 됐어요','필요할 때 설명을 펼쳐 봐요'], ['pro','3','꾸준히 해 왔어요','설명은 접고 기록에 집중해요']]},
 {key:'workoutMode', q:'운동할 때 기록은 어떻게 할래요?', s:'언제든 바꿀 수 있어요.', o:[
  ['set','A','실시간 입력','한 세트 끝날 때마다 무게·횟수를 남겨요'], ['after','B','운동 후 입력','“45kg × 10회 × 3세트”처럼 몰아서 입력'], ['guide','C','미리 계획하고 안내 따라가기','세트·휴식을 정해 두면 소리로 알려 줘요. 폰은 거의 안 봐도 돼요']]},
 {key:'mealMode', q:'식단은 어떻게 남길래요?', s:'', o:[
  ['exact','정','음식과 양까지 정확히','음식 검색 · g 단위 · 영양 성분'], ['simple','간','끼니만 간단히','“점심 · 약 700kcal”처럼 빠르게'], ['photo','사','사진 먼저, 정리는 나중에','곧 제공돼요 · 그전까지는 정확히로 기록해요'], ['off','×','식단은 안 할래요','식단 탭을 숨겨요']]},
 {key:'mealLabel', q:'끼니는 어떻게 부를까요?', s:'언제든 설정에서 바꿀 수 있어요.', o:[
  ['number','1','식사1 · 식사2 순서대로','하루에 여러 번 나눠 먹는다면 이쪽이 편해요'], ['slot','아','아침 · 점심 · 저녁으로','먹은 시각에 따라 아침·점심·간식·저녁·야식으로 불러요']]},
 /* 5.20.0 대표님(필라이즈 비교 B1): 평소 자주 먹는 것 — 첫 식사 기록 때 검색 바로가기로 써요 */
 {key:'usualFoods', multi:true, optional:true, cards:true, q:'평소 자주 먹는 걸 골라 주세요', s:'5개까지. 처음 식사를 남길 때 바로 찾을 수 있게 해 둘게요.', o:USUAL_FOODS.map(([v,ic])=>[v,ic,v])},
 {key:'glp1', q:'GLP-1 계열 약(위고비·마운자로 등)을 쓰고 있나요?', s:'쓰고 있다면 적게 먹어도 단백질은 먼저 채우도록 목표와 화면을 맞춰요. 언제든 설정에서 바꿀 수 있어요.', o:[
  ['no','아','아니요','일반 기준으로 제안해요'], ['yes','네','네, 쓰고 있어요','단백질을 체중 기준으로 먼저 정하고, 식단 화면에 단백질을 먼저 보여 줘요']]},
 {key:'place', q:'주로 어디서 운동해요?', s:'운동 장소는 설정의 ‘내 운동 장소’에서 이름이나 지도로 찾아 추가해요.', o:[
  ['gym','헬','헬스장','헬스장 머신 위주로 보여 줘요'], ['home','집','집에서','홈트 장소를 미리 만들어 둘게요'], ['multi','여','여러 곳','장소를 여러 개 등록해요']]},
 /* 5.13.12 대표님: 생활 패턴 — 필수(규칙적/불규칙), 규칙적이면 선택 심화(일어나는·자는 시각). 하루가 바뀌는 시각(리셋)을 자는 시간 한가운데 정각으로 */
 {key:'life', q:'평소 생활은 어떤 편이에요?', s:'하루가 바뀌는 시각을 맞추는 데 써요.', o:[
  ['regular','규','규칙적인 편','대체로 비슷한 시각에 일어나고 자요'], ['irregular','불','불규칙한 편','교대 근무 등으로 날마다 달라요']]},
 {key:'wake', optional:true, chips:true, q:'보통 몇 시쯤 일어나요?', s:'나중에 입력해도 돼요. 설정 › 기록 항목·목표 › 생활 패턴에서 언제든 바꿀 수 있어요.', o:[4,5,6,7,8,9,10,11,12].map(x=>[String(x),'',`${x}시`])},
 {key:'sleepAt', optional:true, chips:true, q:'보통 몇 시쯤 자요?', s:'나중에 입력해도 돼요. 설정 › 기록 항목·목표 › 생활 패턴에서 언제든 바꿀 수 있어요.', o:[21,22,23,0,1,2,3,4].map(x=>[String(x),'',x===0?'밤 12시':x<12?`새벽 ${x}시`:`${x-12===0?12:x-12}시`.replace(/^(\d+)시$/,'밤 $1시')])},
 /* 5.17.0 대표님: 가입할 때 성별·나이를 묻되 선택 입력임을 알리고, 안 넣어도 가입된다(근육 회복 시간 보정에 씀) */
 {key:'sex', optional:true, chips:true, q:'성별을 알려 주세요', s:'선택 입력이에요. 고르지 않고 다음으로 넘어가도 돼요. 근육 회복 시간과 영양 계산을 맞추는 데 써요.', o:[['female','','여성'],['male','','남성']]},
 {key:'ageBand', optional:true, chips:true, q:'나이대를 알려 주세요', s:'선택 입력이에요. 고르지 않고 다음으로 넘어가도 돼요. 근육 회복 시간을 맞추는 데 써요.', o:[['10','','10대'],['20','','20대'],['30','','30대'],['40','','40대'],['50','','50대'],['60','','60대 이상']]}
];

const LABELS = {
 tracks:{workout:'운동', meal:'식단', body:'수치'},
 level:{new:'이제 시작', mid:'1년 미만', pro:'꾸준히'},
 workoutMode:{set:'실시간 입력', after:'운동 후 입력', guide:'계획하고 안내 따라가기'},
 mealMode:{exact:'음식과 양까지 정확히', simple:'끼니만 간단히', photo:'사진 먼저(곧 제공)', off:'식단 기록 안 함'},
 place:{gym:'헬스장', home:'집', multi:'여러 곳'},
 mealLabel:{number:'식사1·식사2 순서대로', slot:'아침·점심·저녁으로'}
};
export const sportsLabel = list => (list||[]).length ? list.map(v=>(SPORTS.find(x=>x[0]===v)||[])[1]).filter(Boolean).join(' · ') : '고르지 않음';
export const prefLabel = (key, value) => key==='tracks' ? value.map(v=>LABELS.tracks[v]).join(' · ') : key==='sports' ? sportsLabel(value) : (LABELS[key]||{})[value] || '';

const h = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// 시작 문답 화면(모달 본문). step 0~4, 5 = 결과
export function onboardingHTML(state){
 const {step, answers} = state;
 if(step >= QUESTIONS.length){
  const p = {...PREF_DEFAULTS, ...answers};
  const ez = p.inputMode==='easy', rows = [['기록할 것', prefLabel('tracks', p.tracks)], ez ? ['입력 방식', '간편'] : ['운동 기록', prefLabel('workoutMode', p.workoutMode)], ['운동 설명', p.level==='new'?'사용 근육 함께 보기':p.level==='pro'?'접어 두기':'필요할 때 펼치기'], ...(ez?[]:[['식단 입력', prefLabel('mealMode', p.mealMode)]]), ...(state.more?[['운동 장소', prefLabel('place', p.place)]]:[]), ...(state.more||(p.sports||[]).length?[['평소 하는 운동', sportsLabel(p.sports)]]:[]), ...((p.tracks||[]).includes('meal')&&(p.usualFoods||[]).length?[['자주 먹는 것', p.usualFoods.join(' · ')]]:[])];
  return `<div class="onb"><p class="onb-q">이렇게 시작할게요</p><p class="onb-s">${state.skipped?'기본값으로 시작해요':'답에 맞춰 기본값을 정했어요'}. 언제든 바꿀 수 있어요.</p><div class="onb-sum">${rows.map(([k,v])=>`<div class="onb-row"><span>${k}</span><b>${h(v)}</b></div>`).join('')}</div>${changeGuideHTML()}<div class="onb-btns"><button type="button" class="button" id="onb-finish">시작하기</button>${state.more?'':'<button type="button" class="button secondary" id="onb-more">더 맞추기</button>'}</div></div>`;
 }
 const Q = QUESTIONS[step], cur = answers[Q.key], seen = QUESTIONS.map((_,i)=>i).filter(i=>i===step||!hiddenQ(state,i));
 const on = v => Q.multi ? (cur||[]).includes(v) : cur===v;
 /* 5.20.0 대표님(필라이즈 비교 C1): 대화처럼 — 바로 앞에서 고른 답을 내 말풍선으로 */
 const prev = (()=>{ for(let i=step-1;i>=0;i--){ if(hiddenQ(state,i)) continue; const P=QUESTIONS[i], v=answers[P.key]; if(v==null||v===''||(Array.isArray(v)&&!v.length)) continue; const lab=x=>{const o=P.o.find(o=>String(o[0])===String(x));return o?o[2]:''}; const t=(Array.isArray(v)?v.map(lab):[lab(v)]).filter(Boolean).join(' · '); return t||''; } return ''; })();
 return `<div class="onb"><div class="onb-top"><div class="onb-dots" aria-label="${seen.indexOf(step)+1} / ${seen.length}">${seen.map(i=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div><button type="button" class="text-button" id="onb-skip">건너뛰기</button></div>${prev?`<p class="onb-me">${h(prev)}</p>`:''}<p class="onb-q">${Q.q}</p>${Q.s?`<p class="onb-s">${Q.s}</p>`:''}${Q.cards?`<div class="onb-cards" role="group">${Q.o.map(([v,ic,t])=>`<button type="button" class="onb-card ${on(v)?'on':''}" data-onb-pick="${h(v)}" aria-pressed="${on(v)}"><i aria-hidden="true">${ic}</i>${h(t)}</button>`).join('')}</div>`:Q.chips?`<div class="onb-chips" role="group">${Q.o.map(([v,,t])=>`<button type="button" class="onb-chip ${on(v)?'on':''}" data-onb-pick="${v}" aria-pressed="${on(v)}">${t}</button>`).join('')}</div>`:`<div class="onb-opts" role="${Q.multi?'group':'radiogroup'}">${Q.o.map(([v,ic,t,d])=>`<button type="button" class="onb-opt ${on(v)?'on':''}" data-onb-pick="${v}" aria-pressed="${on(v)}"><span class="onb-ic" aria-hidden="true">${ic}</span><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>`}<div class="onb-btns">${step?'<button type="button" class="button secondary" id="onb-prev">이전</button>':''}${Q.optional&&!Q.multi?'<button type="button" class="button secondary" id="onb-later">나중에 입력할게요</button>':''}<button type="button" class="button" id="onb-next">${step===QUESTIONS.length-1?'완료':'다음'}</button></div></div>`;
}

// 4.7.0 식단을 기록하지 않으면 식단 질문(입력 방식·끼니 부르는 법·GLP-1)은 건너뛴다
const MEAL_Q = new Set(['mealMode','mealLabel','glp1','usualFoods']);
// 6.16.0 전수조사: 처음엔 꼭 필요한 다섯 개만 묻고, 나머지는 결과 화면의 '더 맞추기'에서
const CORE_Q = new Set(['inputMode','tracks','level','workoutMode','mealMode']);
const hiddenQ = (state, i) => CORE_Q.has(QUESTIONS[i].key)===!!state.more || ((state.answers.inputMode==='easy' && ['workoutMode','mealMode'].includes(QUESTIONS[i].key)) || (MEAL_Q.has(QUESTIONS[i].key) && !(state.answers.tracks||PREF_DEFAULTS.tracks).includes('meal')) || (['wake','sleepAt'].includes(QUESTIONS[i].key) && state.answers.life!=='regular'));
export function onboardingMore(state){ state.more = true; state.skipped = false; state.step = -1; return onboardingMove(state, 1); }
export function onboardingMove(state, dir = 1){
 let s = state.step + dir;
 while(s>=0 && s<QUESTIONS.length && hiddenQ(state, s)) s += dir;
 state.step = s<0 ? (state.more ? QUESTIONS.length : 0) : s;
 return state;
}
export function onboardingPick(state, value){
 const Q = QUESTIONS[state.step];
 if(Q.multi){ const cur = state.answers[Q.key]||[]; let next = cur.includes(value) ? cur.filter(x=>x!==value) : Q.key==='usualFoods' && cur.length>=5 ? cur : [...cur, value]; if(!next.length && !Q.optional) next = cur; state.answers[Q.key] = next; }
 else state.answers[Q.key] = Q.optional && state.answers[Q.key]===value ? null : value;
 if(Q.key==='mealMode' && value==='off') state.answers.tracks = (state.answers.tracks||PREF_DEFAULTS.tracks).filter(x=>x!=='meal');
}

export const newOnboarding = db => {
 const p = prefsOf(db);
 return {step:0, answers:{inputMode:p.inputMode==='easy'?'easy':'detail', tracks:[...p.tracks], level:p.level, workoutMode:p.workoutMode, mealMode:p.mealMode==='off'&&p.tracks.includes('meal')?'exact':p.mealMode, mealLabel:p.mealLabel, glp1:p.glp1?'yes':'no', place:p.place, sports:[...p.sports], usualFoods:Array.isArray(p.usualFoods)?[...p.usualFoods]:[], sex:['female','male'].includes(db?.settings?.nutritionProfile?.sex)?db.settings.nutritionProfile.sex:null, ageBand:p.ageBand||null, life:p.life||'', wake:p.wake==null?null:String(p.wake), sleepAt:p.sleepAt==null?null:String(p.sleepAt)}};
};

export function finishOnboarding(db, answers){
 const a = {...answers};
 /* 6.1.0 '자세히'는 예전과 똑같이 저장(간편이던 사람이 바꿀 때만 적음) */if(a.inputMode!=='easy' && prefsOf(db).inputMode!=='easy') delete a.inputMode;
 if(!(a.tracks||[]).includes('meal')) a.mealMode = 'off';
 else if(a.mealMode==='off') a.mealMode = 'exact';
 const glp = a.glp1==='yes'; delete a.glp1;
 const sex = a.sex; delete a.sex; a.ageBand = ['10','20','30','40','50','60'].includes(a.ageBand) ? a.ageBand : null;
 for(const k of ['wake','sleepAt']) a[k] = a.life==='regular' && a[k]!=null && a[k]!=='' ? Number(a[k]) : null;
 let next = withPrefs(db, {...a, glp1:glp, onboarded:true});
 { const prof = next.settings.nutritionProfile||{}, diets = new Set(prof.diets||[]); glp ? diets.add('glp1') : diets.delete('glp1'); next = {...next, settings:{...next.settings, nutritionProfile:{...prof, ...(sex==='female'||sex==='male'?{sex}:{}), diets:[...diets]}}}; }
 if(a.place==='home'){ const gyms = next.settings.gyms||[]; if(!gyms.includes('집')) next = {...next, settings:{...next.settings, gyms:[...gyms, '집']}}; }
 return next;
}

export const skipOnboarding = db => withPrefs(db, {onboarded:true});

export function changeGuideHTML(){
 return `<div class="pref-guide"><b>나중에 바꾸려면</b><div class="pref-crumb"><span>설정</span><i aria-hidden="true">›</i><span>기록 항목·목표</span><i aria-hidden="true">›</i><span>바꿀 항목 누르기</span></div><p>운동·식단 화면 맨 아래 <b>‘더 보기 › 기록 방식’</b>에서도 바꿀 수 있어요.</p></div>`;
}

// 설정 화면: 나의 기록 방식
/* 2026-11-27 대표님(목업 승인): 항목 설명은 ⓘ(올리기·누르기)로 */
export function prefsSettingsHTML(db){
 const p = prefsOf(db);
 const seg = (key, opts) => `<div class="pref-seg" role="radiogroup">${opts.map(v=>`<button type="button" class="${(key==='tracks'?p.tracks.includes(v):p[key]===v)?'on':''}" data-pref="${key}" data-pref-value="${v}" aria-pressed="${key==='tracks'?p.tracks.includes(v):p[key]===v}">${h(key==='tracks'?LABELS.tracks[v]:shortLabel(key,v))}</button>`).join('')}</div>`;
 return `<section class="section card pref-card" id="my-record-style"><h3>나의 기록 방식</h3>
 <div class="pref-item"><div><b>기록할 것<i class="i-tip" tabindex="0" title="고른 것만 하단 탭에 보이고, 헤일로도 이것만 채우면 완성돼요">ⓘ</i></b></div>${seg('tracks',['workout','meal','body'])}</div>
 <div class="pref-item pref-sports"><div><b>평소 하는 운동<i class="i-tip" tabindex="0" title="지금은 웨이트·맨몸 운동을 세트로 기록해요. 고른 운동은 지도 근처 검색에 쓰고, 다음에 무엇부터 만들지 정하는 데 참고해요">ⓘ</i></b></div><div class="pref-chips">${SPORTS.map(([v,t])=>`<button type="button" class="${p.sports.includes(v)?'on':''}" data-pref="sports" data-pref-value="${v}" aria-pressed="${p.sports.includes(v)}">${h(t)}</button>`).join('')}</div></div>
 <div class="pref-item"><div><b>운동 기록 방식<i class="i-tip" tabindex="0" title="세트마다 바로 / 다 끝나고 한 번에 / 미리 계획하고 소리 안내">ⓘ</i></b></div>${seg('workoutMode',['set','after','guide'])}</div>
 <div class="pref-item"><div><b>식단 입력 방식<i class="i-tip" tabindex="0" title="${p.mealMode==='photo'?'‘사진 먼저’는 곧 제공돼요. 그전까지는 정확히로 기록해요':'정확히 = 음식 검색 · 간단히 = 끼니와 대략 열량'}">ⓘ</i></b></div>${seg('mealMode',['exact','simple','photo','off'])}</div>
 <div class="pref-item"><div><b>끼니 부르는 법<i class="i-tip" tabindex="0" title="순서대로 = 식사1·식사2 · 이름으로 = 먹은 시각에 따라 아침·점심·간식·저녁·야식">ⓘ</i></b></div>${seg('mealLabel',['number','slot'])}</div>
 <div class="pref-item"><div><b>GLP-1 계열 약 사용<i class="i-tip" tabindex="0" title="쓰는 중이면 단백질을 체중 기준으로 먼저 채우도록 보여 줘요(식단 목표 문답의 제안도 바뀌어요)">ⓘ</i></b></div><div class="pref-seg"><button type="button" class="${p.glp1?'on':''}" data-pref="glp1" data-pref-value="on" aria-pressed="${p.glp1}">쓰고 있어요</button><button type="button" class="${!p.glp1?'on':''}" data-pref="glp1" data-pref-value="off" aria-pressed="${!p.glp1}">안 써요</button></div></div>
 <div class="pref-item" id="pref-life"><div><b>생활 패턴<i class="i-tip" tabindex="0" title="하루가 바뀌는 시각을 자는 시간 한가운데로 맞춰요(지금 ${resetHour(p)}시). 모르면 새벽 4시">ⓘ</i></b></div><div class="pref-seg">${[['regular','규칙적'],['irregular','불규칙']].map(([v,t])=>`<button type="button" class="${p.life===v?'on':''}" data-pref="life" data-pref-value="${v}" aria-pressed="${p.life===v}">${t}</button>`).join('')}</div>${p.life==='regular'?`<div class="pref-life"><span>일어나는 시각</span><div class="pref-chips">${[4,5,6,7,8,9,10,11,12].map(x=>`<button type="button" class="${p.wake===x?'on':''}" data-pref="wake" data-pref-value="${x}" aria-pressed="${p.wake===x}">${x}시</button>`).join('')}</div><span>자는 시각</span><div class="pref-chips">${[21,22,23,0,1,2,3,4].map(x=>`<button type="button" class="${p.sleepAt===x?'on':''}" data-pref="sleepAt" data-pref-value="${x}" aria-pressed="${p.sleepAt===x}">${x}시</button>`).join('')}</div></div>`:''}</div>
 <div class="pref-item"><div><b>운동 설명<i class="i-tip" tabindex="0" title="운동을 고를 때 쓰는 근육 그림을 바로 보여 줄지">ⓘ</i></b></div>${seg('level',['new','mid','pro'])}</div>
 <div class="pref-item"><div><b>기본 휴식 시간<i class="i-tip" tabindex="0" title="세트를 마치면 이 시간으로 휴식 타이머가 시작돼요">ⓘ</i></b></div><div class="pref-seg">${[60,90,120,180].map(s=>`<button type="button" class="${p.restSec===s?'on':''}" data-pref="restSec" data-pref-value="${s}" aria-pressed="${p.restSec===s}">${s<120?s+'초':(s/60)+'분'}</button>`).join('')}</div></div>
 <div class="pref-item"><div><b>안내 방식<i class="i-tip" tabindex="0" title="계획→안내 모드의 휴식·세트 알림. 진동은 Android만 돼요">ⓘ</i></b></div>${seg('cue',['voice','sound','vibrate','silent'])}</div>
 <div class="pref-item"><div><b>화면 켜 두기<i class="i-tip" tabindex="0" title="계획→안내 중 화면이 꺼지지 않게 해요(배터리 사용 증가)">ⓘ</i></b></div><div class="pref-seg"><button type="button" class="${p.keepAwake?'on':''}" data-pref="keepAwake" data-pref-value="on" aria-pressed="${p.keepAwake}">켜 두기</button><button type="button" class="${!p.keepAwake?'on':''}" data-pref="keepAwake" data-pref-value="off" aria-pressed="${!p.keepAwake}">기기 설정대로</button></div></div>
 <div class="pref-item"><div><b>오늘의 헤일로<i class="i-tip" tabindex="0" title="홈 맨 위 카드의 기록 고리">ⓘ</i></b></div><div class="pref-seg"><button type="button" class="${p.halo?'on':''}" data-pref="halo" data-pref-value="on" aria-pressed="${p.halo}">보이기</button><button type="button" class="${!p.halo?'on':''}" data-pref="halo" data-pref-value="off" aria-pressed="${!p.halo}">숨기기</button></div></div>
 <button type="button" class="button secondary" id="onb-restart">시작 문답 다시 하기</button></section>`;
}
const shortLabel = (key, v) => ({cue:{voice:'소리+음성',sound:'소리만',vibrate:'진동만',silent:'화면만'},workoutMode:{set:'실시간 입력',after:'운동 후 입력',guide:'계획→안내'}, mealMode:{exact:'정확히',simple:'간단히',photo:'사진 먼저(곧)',off:'안 함'}, mealLabel:{number:'순서대로',slot:'이름으로'}, level:{new:'근육 함께 보기',mid:'필요할 때',pro:'접어 두기'}}[key]||{})[v]||v;

export function applyPrefClick(db, target){
 const key = target.dataset.pref, v = target.dataset.prefValue;
 if(key==='tracks'){ const p = prefsOf(db); let next = p.tracks.includes(v) ? p.tracks.filter(x=>x!==v) : [...p.tracks, v]; if(!next.length) return {db, message:'하나 이상은 기록해야 해요.'}; return {db:withPrefs(db,{tracks:next}), message:`기록할 것: ${prefLabel('tracks', next)}`}; }
 if(key==='sports'){ const p = prefsOf(db); const next = p.sports.includes(v) ? p.sports.filter(x=>x!==v) : [...p.sports, v]; return {db:withPrefs(db,{sports:next}), message:`평소 하는 운동: ${sportsLabel(next)}`}; }
 if(key==='wake'||key==='sleepAt'){ const n = Number(v); const next = withPrefs(db,{[key]:n}); return {db:next, message:`하루가 바뀌는 시각: ${resetHour(prefsOf(next))}시`}; }
 if(key==='life'){ const next = withPrefs(db,{life:v}); return {db:next, message:v==='regular'?'일어나는·자는 시각을 고르면 하루가 바뀌는 시각을 맞춰요':'하루가 바뀌는 시각은 새벽 4시로 둬요'}; }
 if(key==='restSec') return {db:withPrefs(db,{restSec:Number(v)}), message:`기본 휴식 ${Number(v)}초`};
 if(key==='glp1'){ const on = v==='on', prof = db.settings?.nutritionProfile||{}, diets = new Set(prof.diets||[]); on ? diets.add('glp1') : diets.delete('glp1'); const next = withPrefs({...db, settings:{...db.settings, nutritionProfile:{...prof, diets:[...diets]}}}, {glp1:on}); return {db:next, message:on?'단백질을 먼저 챙기도록 보여 줄게요. 식단 목표도 다시 제안받을 수 있어요.':'GLP-1 기준을 껐어요'}; }
 if(key==='halo') return {db:withPrefs(db,{halo:v==='on'}), message:v==='on'?'헤일로를 보여 줘요':'헤일로를 숨겼어요'};
 if(key==='keepAwake') return {db:withPrefs(db,{keepAwake:v==='on'}), message:v==='on'?'안내 중 화면을 켜 둬요':'화면은 기기 설정대로 꺼져요'};
 if(!ALLOWED[key]?.includes(v)) return {db};
 const soon = key==='mealMode'&&v==='photo';
 return {db:withPrefs(db,{[key]:v}), message: soon ? '곧 제공될 방식이에요. 그전까지는 지금 방식으로 기록해요.' : `${key==='workoutMode'?'운동':key==='mealMode'?'식단':key==='mealLabel'?'끼니 부르는 법':key==='cue'?'안내 방식':'운동 설명'}: ${shortLabel(key,v)}`};
}

// 운동·식단 화면 위 바로가기 칩
export function modeChipHTML(db, kind){
 const p = prefsOf(db);
 const label = kind==='workout' ? shortLabel('workoutMode', effectiveWorkoutMode(p)) : shortLabel('mealMode', effectiveMealMode(p));
 return `<button type="button" class="mode-chip" data-page="settings" data-pref-jump="1" aria-label="기록 방식 바꾸기: 지금 ${label}">${kind==='workout'?'운동':'식단'} 기록 방식 · ${h(label)} ›</button>`;
}

// ── 운동: 다 끝나고 한 번에 ──
export const emptyAfterWorkout = (date, gym='') => ({date, gymName:gym, rows:[{name:'',weight:'',reps:'',sets:3,unit:'kg'}]});
export function afterWorkoutFromLast(db, date, gym=''){
 const last = [...(db.workouts||[])].sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!last) return emptyAfterWorkout(date, gym);
 const rows = (last.exercises||[]).filter(e=>e.kind!=='cardio'&&(e.sets||[]).length).map(e=>{const done=(e.sets||[]).filter(s=>s.completed!==false);const s=done[done.length-1]||e.sets[0];return {name:e.name,weight:s.originalWeight??s.weight??'',reps:s.reps??'',sets:done.length||e.sets.length,unit:s.originalUnit||s.unit||'kg'}});
 return {date, gymName:gym||last.gymName||'', rows:rows.length?rows:emptyAfterWorkout(date).rows};
}
export function afterWorkoutHTML(state, exerciseNames=[], gyms=[]){
 return `<form id="after-workout-form" class="gap" novalidate><p class="hint">운동이 끝난 뒤 한 번에 남겨요. 같은 무게·횟수는 세트 수만 적으면 돼요.</p>
 <div class="after-meta"><label class="field">날짜<input name="date" type="date" value="${h(state.date)}" required></label>${gyms.length?`<label class="field">장소<select name="gymName"><option value="">선택 안 함</option>${gyms.map(g=>`<option ${g===state.gymName?'selected':''}>${h(g)}</option>`).join('')}</select></label>`:''}</div>
 <datalist id="after-ex-names">${exerciseNames.slice(0,400).map(n=>`<option value="${h(n)}"></option>`).join('')}</datalist>
 <div class="after-rows">${state.rows.map((r,i)=>`<div class="after-row" data-after-row="${i}"><label class="field after-name">종목<input name="name" list="after-ex-names" value="${h(r.name)}" placeholder="예: 벤치프레스" autocomplete="off"></label><label class="field">무게<input name="weight" type="number" inputmode="decimal" min="0" step="0.5" value="${h(r.weight)}" placeholder="0"></label><label class="field">단위<select name="unit"><option ${r.unit!=='lb'?'selected':''}>kg</option><option ${r.unit==='lb'?'selected':''}>lb</option></select></label><label class="field">횟수<input name="reps" type="number" inputmode="numeric" min="1" step="1" value="${h(r.reps)}" placeholder="10"></label><label class="field">세트<input name="sets" type="number" inputmode="numeric" min="1" max="20" step="1" value="${h(r.sets)}"></label><button type="button" class="after-del" data-after-del="${i}" aria-label="${i+1}번째 종목 지우기">×</button></div>`).join('')}</div>
 <div class="actions"><button type="button" class="button secondary" id="after-add">＋ 종목</button><button type="button" class="button secondary" id="after-last">지난 운동 불러오기</button></div>
 <button type="submit" class="button" id="after-save">저장</button></form>`;
}
export function readAfterWorkoutForm(form){
 const fd = n => form.querySelector(`[name="${n}"]`)?.value ?? '';
 const rows = [...form.querySelectorAll('[data-after-row]')].map(el=>({name:el.querySelector('[name=name]').value.trim(), weight:el.querySelector('[name=weight]').value, reps:el.querySelector('[name=reps]').value, sets:el.querySelector('[name=sets]').value, unit:el.querySelector('[name=unit]').value}));
 return {date:fd('date'), gymName:fd('gymName'), rows};
}
export function afterWorkoutRecord(state, nowIso=new Date().toISOString()){
 const rows = state.rows.filter(r=>String(r.name||'').trim());
 if(!rows.length) throw Error('종목을 하나 이상 입력해 주세요.');
 const loc = new Date(nowIso).toLocaleString('sv-SE').replace(' ','T').slice(0,16), setTime = /^\d{4}-\d{2}-\d{2}$/.test(state.date||'')&&state.date!==loc.slice(0,10) ? `${state.date}${loc.slice(10)}` : nowIso;
 const exercises = rows.map(r=>{
  const weight = r.weight===''||r.weight==null ? 0 : Number(r.weight), reps = Number(r.reps), sets = Number(r.sets);
  if(!Number.isFinite(weight)||weight<0) throw Error(`${r.name}: 무게를 확인해 주세요.`);
  if(!Number.isInteger(reps)||reps<1) throw Error(`${r.name}: 횟수를 확인해 주세요.`);
  if(!Number.isInteger(sets)||sets<1||sets>20) throw Error(`${r.name}: 세트 수는 1~20이에요.`);
  const unit = r.unit==='lb'?'lb':'kg';
  return {name:String(r.name).trim(), sets:Array.from({length:sets}, ()=>({id:uid(), weight, originalWeight:weight, unit, originalUnit:unit, reps, type:'본세트', completed:true, completedAt:setTime}))};
 });
 return cleanWorkout({date:state.date, gymName:state.gymName||'', title:'오늘의 운동', exercises, note:'끝나고 한 번에 입력', updatedAt:nowIso});
}

// ── 식단: 끼니만 간단히 ──
export const SIMPLE_SLOTS = ['아침','점심','저녁','간식'];
export const guessSlot = (hour=new Date().getHours()) => hour<10?'아침':hour<15?'점심':hour<21?'저녁':'간식';
export function simpleMealHTML(date, time, slot=guessSlot()){
 return `<form id="simple-meal-form" class="gap" novalidate><p class="hint">무엇을 먹었는지와 대략적인 열량만 남겨요. 정확한 음식 기록은 언제든 ‘정확히’로 바꿔서 할 수 있어요.</p>
 <div class="pref-seg" role="radiogroup">${SIMPLE_SLOTS.map(s=>`<button type="button" class="${s===slot?'on':''}" data-simple-slot="${s}" aria-pressed="${s===slot}">${s}</button>`).join('')}</div><input type="hidden" name="slot" value="${h(slot)}">
 <label class="field">무엇을 먹었나요<input name="name" placeholder="예: 김치찌개 정식" autocomplete="off"></label>
 <label class="field">대략 열량 (모르면 비워 두세요)<input name="calories" type="number" inputmode="numeric" min="0" step="10" placeholder="예: 700"></label>
 <div class="chip-row">${[300,500,700,900].map(k=>`<button type="button" class="chip" data-simple-kcal="${k}">약 ${k}kcal</button>`).join('')}</div>
 <div class="after-meta"><label class="field">날짜<input name="date" type="date" value="${h(date)}"></label><label class="field">시각<input name="time" type="time" value="${h(time)}"></label></div>
 <button type="submit" class="button">저장</button></form>`;
}
export function simpleMealRecord(form, nowIso=new Date().toISOString()){
 const v = n => form.querySelector(`[name="${n}"]`)?.value ?? '';
 const slot = v('slot')||'식사', name = v('name').trim() || slot, date = v('date'), time = v('time')||'12:00';
 const kcal = v('calories')==='' ? null : Number(v('calories'));
 if(kcal!==null && (!Number.isFinite(kcal)||kcal<0)) throw Error('열량을 확인해 주세요.');
 const at = atOf(date, time);
 return cleanMeal({date, slot, name, servingQty:1, servingUnit:'끼', calories:kcal, mealGroupId:uid(), loggedAt:Number.isNaN(at.getTime())?nowIso:at.toISOString(), source:'manual-simple', note:kcal===null?'':'대략 열량(간단히 입력)', createdAt:nowIso, updatedAt:nowIso});
}

// 5.13.12 대표님: 하루가 바뀌는 시각(리셋) = 자는 시간 한가운데를 정각으로(반은 올림). 모르면 새벽 4시. 예: 0시~7시 잠 → 3시 반 → 4시
export function resetHour(p){
 if(p?.life==='regular' && p.wake!=null && p.sleepAt!=null){ const len = ((p.wake - p.sleepAt) + 24) % 24 || 24; return Math.floor(p.sleepAt + len/2 + 0.5) % 24; }
 return 4;
}
export const lifeLabel = p => p.life==='irregular' ? '불규칙한 편' : p.life==='regular' ? `규칙적인 편${p.wake!=null&&p.sleepAt!=null?` · ${p.wake}시~${p.sleepAt}시`:''}` : '정하지 않음';
