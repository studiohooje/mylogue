import {ssPreview} from './superset.js';
import {briefLines,briefListHTML,briefToggleHTML,briefOpen} from './briefing.js';
import {supps,dayLog} from './extras.js';
import {goalsOn} from './macro-plan.js';
import {isShot} from './shots.js';
import {extraRows, homeTracksHTML, fastCardHTML, tlFilter, schedShown, headerExtrasHTML, headerAddHTML, slimRow} from './extras.js';
import {dayTone} from './kr-holidays.js';
import {partOf} from './body-part.js';
import {pickParts} from './workout-name.js';
import {workoutMenuHTML} from './workout-menu.js';
import {mealMenuHTML} from './meal-more.js';
import {REST_ICON,catOf} from './quick-entry.js';
import {workoutBurn} from './exercise-burn.js';
import {exArtHTML} from './exercise-art-ui.js';
import {mealTotals,workoutTotals,actualDB} from './domain.js';
import {heroSlot,emptyArt,brandIcon} from './brand-icons.js';
import {emptyLine,emptyAction} from './motivation.js';
import {dayRecords,rhythmFor,haloMessage} from './halo.js';
import {bloomHeroHTML} from './halo-bloom.js';
import {phaseStatus} from './phase.js';
import {prefsOf} from './prefs.js';
import {macroMiniHTML,plannedToggle} from './nutrition-goals.js';
import {scaleRecords,inbodyRecords,weightSpark,daysAgo,isInbody,weightTrend,paceText} from './body-series.js';
import {anatomySvg,MUSCLE_LABELS} from './exercise-ui.js';
import {muscleState,workoutDoses,viewLists,viewUnits,cleanMuscleView,VIEW_GROUPS,SMALL_MUSCLES,recoveryEta,etaWords,recoveryLeft as loadRecoveryLeft} from './muscle-load.js';
import {longRestOn} from './rest-rules.js';
import {planAltChipsHTML} from './plan-alts.js';
import {kg1,volTxt} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:d});
// 4.2.1 시각 비교는 실제 시점으로: UTC('…Z')와 현지 시각 문자열이 섞여 있어도 순서가 맞게 현지 'YYYY-MM-DDTHH:MM:SS'로 맞춘다
const localISO=v=>{const d=new Date(v);if(Number.isNaN(d.getTime()))return String(v||'');const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
const when=item=>localISO(item.loggedAt||(item.exercises||[]).map(e=>e.completedAt||(e.sets||[]).find(x=>x.completedAt)?.completedAt).find(Boolean)||item.createdAt||`${item.date}T12:00:00`);
const clock=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'—':`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};

// 4.6.0 끼니 부르는 법(대표님: 7·9·12·15·18시처럼 여러 번 먹는 사람은 번호가 편함 → 처음 문답·설정에서 고름).
// slot: 먹은 시각으로 아침(4~10:30)·점심(~14:30)·간식(~17)·저녁(~21)·야식. 같은 이름이 또 나오면 '간식 2'처럼 번호를 붙인다.
export const SLOT_OF = at => { const d = new Date(at), m = Number.isNaN(d.getTime()) ? 720 : d.getHours()*60 + d.getMinutes(); return m>=240&&m<630 ? '아침' : m>=630&&m<870 ? '점심' : m>=870&&m<1020 ? '간식' : m>=1020&&m<1260 ? '저녁' : '야식'; };
/* 5.13.47 대표님(사례 확인 후 확정): '이름으로'는 시각만 보지 않고 양도 본다.
   구간 아침 04–10:30 · 점심 10:30–14:30 · 간식 14:30–17 · 저녁 17–21 · 야식 21–04, 큰 끼니 = 하루 목표의 15%(목표 없으면 300kcal) 이상.
   아침·점심·저녁·야식 구간: 가장 큰 식사가 그 이름(양이 적어도), 큰 끼니가 둘 이상이면 시각 순서로 '저녁·저녁 2', 나머지 작은 건 간식.
   간식 구간: 그날 점심이 없고 크면 '점심'(늦은 점심), 아니면 간식. 간식은 번호 없음. 예정 식사도 같게. 식사 수정에서 고른 이름이 늘 먼저. */
const kcalOf = g => (g.items||[]).reduce((s, x) => s + (Number(x.calories)||0), 0);
export function autoMealNames(groups = [], goal = 0){
 const thr = Number(goal) > 0 ? Number(goal) * 0.15 : 300, out = new Map(), win = {};
 for(const g of groups) (win[SLOT_OF(g.at)] ||= []).push(g);
 const byTime = (a, b) => String(a.at).localeCompare(String(b.at));
 for(const name of ['아침', '점심', '저녁', '야식']){
  const list = (win[name]||[]).slice().sort(byTime); if(!list.length) continue;
  const bigs = list.filter(g => kcalOf(g) >= thr);
  if(bigs.length >= 2) bigs.forEach((g, i) => out.set(g.key, i ? `${name} ${i+1}` : name));
  else { const top = list.reduce((a, g) => kcalOf(g) > kcalOf(a) ? g : a, list[0]); out.set(top.key, name); }
  for(const g of list) if(!out.has(g.key)) out.set(g.key, '간식');
 }
 let lateLunch = !(win['점심']||[]).length;
 for(const g of (win['간식']||[]).slice().sort(byTime)){ if(lateLunch && kcalOf(g) >= thr){ out.set(g.key, '점심'); lateLunch = false; } else out.set(g.key, '간식'); }
 return out;
}
export function mealNames(groups = [], mode = 'number', picked = {}, goal = 0){
 const out = new Map(), auto = mode === 'slot' ? autoMealNames(groups.filter(g => !picked?.[g.key]), goal) : null; // 직접 고른 식사는 빼고 나머지끼리
 /* 5.13.46 식사 수정에서 고른 이름(아침·점심·간식·저녁·야식)이 있으면 그 식사만 그 이름 */
 groups.forEach((g, i) => { const own = picked?.[g.key]; out.set(g.key, own || (auto ? auto.get(g.key) : `식사${i+1}`)); });
 return out;
}
// 4.7.0 헤일로 옆 '이번 주 n일 기록'(연속 기록 대신 — 하루 빠져도 끊기지 않는 말)
export function weekDays(db, date){ const d = new Date(`${date}T12:00:00`), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay()+6)%7)); const p = n => String(n).padStart(2,'0'), f = x => `${x.getFullYear()}-${p(x.getMonth()+1)}-${p(x.getDate())}`, from = f(mon); return new Set([...(db.meals||[]), ...(db.workouts||[]), ...(db.body||[])].filter(x => !x.planned && x.date>=from && x.date<=date).map(x => x.date)).size; }
export function mealGroups(meals=[]){
 const map=new Map();for(const meal of meals){const key=meal.mealGroupId||`legacy:${meal.slot||'식사'}`;if(!map.has(key))map.set(key,{key,at:when(meal),items:[]});const group=map.get(key);group.items.push(meal);group.planned=group.items.every(x=>x.planned);/* 2026-11-29 대표님(김민규님 화면): 한 끼 안에 예정·먹은 것이 섞이면 '예정'이 안 보였다 → part */group.part=!group.planned&&group.items.some(x=>x.planned);if(when(meal)<group.at)group.at=when(meal)}
 return [...map.values()].sort((a,b)=>a.at.localeCompare(b.at));
}
export function workoutTitle(workout){const custom=String(workout.title||'').trim();if(custom&&custom!=='오늘의 운동')return custom;const names=(workout.exercises||[]).filter(e=>e.name&&((e.sets||[]).some(s=>s.completed!==false)||e.kind==='cardio')).map(e=>e.name);return names.length?`${names[0]}${names.length>1?` 외 ${names.length-1}종`:''}`:'운동 기록'}
// 5.1.0 대표님 C-3안: 테두리 없이 시간 축 위에 바로(아이콘 원 + 세로 점선), 음식은 한 줄에 하나(앞부분… + 양), 2개까지 + '외 N개'
const TL3_ICON={/* 5.4.9 대표님: 홈 버튼과 같은 새 아이콘(기울인 덤벨·밥그릇)을 함께 쓴다 */meal:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3v5.5a3.5 3.5 0 0 0 7 0V3M7 3v5.5M7 12v9"/><path d="M19.5 21V3c-2 1.6-3 4.2-3 7.2V13h3"/></svg>'/* 2026-11-27 대표님: 타임라인 식사는 포크·나이프 */,workout:brandIcon('workout','',true),rest:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" fill="currentColor"/></svg>'};
const tl3Wrap=(kind,html)=>`<div class="tl3-step tl3-${kind}"><span class="tl3-axis"><span class="tl3-ico">${TL3_ICON[kind]||''}</span></span><div class="tl3-body">${html}</div></div>`;
export function foodLines(items=[],max=4,{mark=false}={}){const q=x=>`${fmt(x.servingQty,1)}${esc(x.servingUnit||'회')}`,rest=items.slice(max);return `<ul class="tl3-foods">${items.slice(0,max).map(x=>`<li title="${esc(x.name)} ${q(x)}"${mark&&x.planned?' class="pl"':''}><span class="nm">${esc(x.name)}</span><span class="q">${q(x)}</span>${mark&&x.planned?'<span class="plan-badge sm">예정</span>':''}</li>`).join('')}${rest.length?`<li class="more"><button type="button" class="tl3-more" title="${esc(rest.map(x=>`${x.name} ${q(x)}`).join(', '))}" data-tl3-more>외 ${rest.length}개</button><span class="tl3-tip" role="tooltip">${rest.map(x=>`<span>${esc(x.name)} <b>${q(x)}</b></span>`).join('')}</span></li>`:''}</ul>`}
/* 5.13.40 대표님(목업 C 확정): 일정(외식·회식·인바디·약·D-day 등)을 타임라인 안에 시간 순서로 얇게 한 줄씩. 그날 기록이 메인이라 예정은 자리를 적게.
   한 것은 빠진다 — 식사 약속은 그 무렵 식사를 기록하면, 운동 계획은 운동을 기록하면, 인바디·눈바디는 그날 몸 기록이 있으면. 누르면 일정 화면 */
const SLOT_AT={아침:'08:00',점심:'12:30',저녁:'19:00',야식:'22:00'};
/* 5.13.67 대표님: 식사 약속이 이름이 같아 두 개가 똑같아 보였다 → 이름을 안 바꿨으면 끼니로(점심 약속·저녁 약속) */
/* 홈 운동 칸 요일 목록에도 같이 씀 */
/* 5.13.67 대표님: 달력 한 칸에 '어깨·가슴·삼두'처럼 부위가 셋 이상이면 두 줄이 돼 보기 싫다 → 큰 부위 먼저 두 개만(전체 이름은 누르면·올리면) */
const BIG_FIRST = ['하체', '가슴', '등', '전신', '어깨'];
export const shortParts = t => { const a = String(t || '').split('·'); if (a.length < 3) return t; const rank = x => { const i = BIG_FIRST.indexOf(x); return i < 0 ? 9 : i; }; return a.map((x, i) => [x, i]).sort((p, q) => rank(p[0]) - rank(q[0]) || p[1] - q[1]).slice(0, 2).sort((p, q) => p[1] - q[1]).map(x => x[0]).join('·'); };
export const slotAbout=slot=>{const t=SLOT_AT[slot];if(!t)return '';const [h,m]=t.split(':');return `${+h}시${m==='30'?' 반':''}쯤`};
export const evTitle=e=>e?.kind==='meal'&&(!e.title||e.title==='식사 약속')&&e.slot?`${e.slot} 약속`:e?.title||'';
const toMin=s=>{const m=/(\d{2}):(\d{2})/.exec(String(s||''));return m?Number(m[1])*60+Number(m[2]):null};
/* 5.13.40 대표님(보이는 때·자리): 그날 일정은 시각 자리에(시각 없으면 위), 한 것은 빠짐.
   D-day는 날짜가 남아 있는 한 매일 맨 위(가장 가까운 1개, 'D-45'). 인바디(눈바디 빼고)와 센터 휴관은 전날 맨 아래에 '내일'로 미리, 휴관 당일은 맨 위.
   생리 주기는 타임라인에서 숨길 수 있고(설정 › 화면에서 다시 보이기) */
export function schedRows(db,date,events=[],groups=[],workouts=[],{next=[],ddays=[]}={}){
 const ateNear=at=>{const t=toMin(at);return groups.some(g=>!g.planned&&(t==null||((x=>x!=null&&x>=t-90&&x<=t+180)(toMin(String(g.at).slice(11,16))))))};
 const sc=db?.settings?.schedule||{},out=[];
 const dd=ddays.filter(e=>e.date>=date).sort((a,b)=>a.date.localeCompare(b.date))[0];
 if(dd){const n=Math.round((new Date(`${dd.date}T12:00:00`)-new Date(`${date}T12:00:00`))/864e5);out.push({...dd,pos:'top',right:n?`D-${n}`:'D-day'})}
 for(const e of events){
  if(e.kind==='dday')continue;
  if(e.kind==='period'){if(!sc.hidePeriod)out.push({...e,pos:'top',right:'종일',hideBtn:true});continue}
  if(e.kind==='meal'&&ateNear(e.time||SLOT_AT[e.slot]||''))continue;
  if(e.kind==='workout'&&workouts.some(w=>!w.planned&&w.status!=='planned'&&!w.rest))continue;
  if(e.kind==='measure'&&(db.body||[]).some(b=>b.date===date))continue;
  /* 5.13.67 대표님: 식사 약속은 시각을 안 넣어도 '종일'이 아니라 그 끼니 무렵에 */
  if(e.kind==='meal'&&!e.time&&SLOT_AT[e.slot]){out.push({...e,title:evTitle(e),time:SLOT_AT[e.slot],pos:'time',right:slotAbout(e.slot)});continue}
  out.push({...e,title:evTitle(e),pos:e.kind==='closed'||!e.time?'top':'time',right:e.kind==='closed'||!e.time?'종일':e.time});
 }
 for(const e of next){
  if((e.kind==='measure'&&!/눈바디/.test(e.title||''))||e.kind==='closed')out.push({...e,pos:'bottom',right:`내일${e.time?` ${e.time}`:''}`});
 }
 return out;
}
const evAt=(e,date)=>e.pos==='time'?`${date}T${e.time}:00`:e.pos==='bottom'?`${date}T99`:'';
function evRowHTML(e){/* 종류 이름은 제목과 겹쳐서 빼고 메모만(같은 말 두 번 안 보이게) */const sub=e.kind==='period'?`${e.day||1}일째${e.predicted?' · 예상':''}`:(e.note||'');return `<div class="tl3-step tl3-ev${e.pos==='bottom'?' tl3-ev-next':''}" data-page="calendar" role="link" tabindex="0" aria-label="${esc(e.title)} 일정 보기"><span class="tl3-axis"><span class="tl3-ico"><i style="background:${esc(e.color||'#9aa7b8')}"></i></span></span><div class="tl3-body"><div class="tl-ev"><b>${esc(e.title)}</b>${sub?`<small>${esc(sub)}</small>`:''}${e.hideBtn?'<button type="button" class="tl-ev-hide" data-period-hide aria-label="생리 주기를 타임라인에서 숨기기">숨기기</button>':''}<time${e.kind==='dday'?' class="dd"':''}>${esc(e.right||e.time||'종일')}</time><button type="button" class="tl-more" data-page="calendar" aria-label="${esc(e.title)} 일정 고치기">⋯</button></div></div></div>`}
const addBtn=(modal,name)=>`<button type="button" class="hs-add hs-${modal}" data-modal="${modal}" aria-label="${name} 기록"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>`;
export function renderHomeTimeline(db,date,opts={}){
 const big=db.settings?.homeMode==='simple';
 const pf=prefsOf(db);
 // 4.12 운동 대략 소모 칼로리: 그날까지의 최근 체중으로
 const bw=[...(db.body||[])].filter(x=>x.weight&&String(x.date)<=date).sort((a,b)=>String(a.date).localeCompare(String(b.date))).at(-1)?.weight||null;
 const groups=mealGroups((db.meals||[]).filter(m=>m.date===date));const mealNm=mealNames(groups,pf.mealLabel,db.settings?.mealNames,db.settings?.calorieGoal);const workouts=(db.workouts||[]).filter(w=>w.date===date);
 /* 5.13.45 대표님: 타임라인 필터(기본 운동·식단만, 계정에 저장) + 영양제·음주·장 리듬·수치는 얇은 한 줄 */const tf=tlFilter(db);
 const events=[...(tf.meal?groups.map((g,i)=>({type:'meal',at:localISO(g.at)/* 5.13.48 대표님: 식사(UTC 저장)와 영양제·일정(한국 시각)을 같은 기준으로 — 안 그러면 9시간 어긋나 한쪽에 몰림 */,group:g,index:i+1})):[]),...(tf.workout?workouts.map(w=>({type:'workout',at:w.rest?'':when(w),workout:w})):[]),...schedRows(db,date,opts.events||[],groups,workouts,{next:opts.eventsNext||[],ddays:opts.ddays||[]}).filter(e=>!isShot(e)&&schedShown(db,e)).map(e=>({type:'ev',at:evAt(e,date),ev:e})),...extraRows(db,date,opts.today||date,opts.events||[]).map(r=>({type:'x',at:r.at,html:r.html})),...(tf.coach?(opts.coach||[]):[]).map(x=>{const t=String(x.startAt||'').slice(11,16);return {type:'x',at:`${date}T${t}:00`,html:slimRow({cls:'tl3-coach',ico:'<i style="display:block;width:8px;height:8px;border-radius:50%;background:#ff9466"></i>',color:'#ff9466',title:'코치 수업',sub:x.trainerName||'',time:t,more:'data-page="calendar"'})}})].sort((a,b)=>a.at.localeCompare(b.at));
 const cards=events.map(item=>{if(item.type==='x')return item.html;if(item.type==='ev')return evRowHTML(item.ev);const kind=item.type==='meal'?'meal':item.workout?.rest?'rest':'workout';return tl3Wrap(kind,(()=>{
  const planBadge=on=>on?'<span class="plan-badge">예정</span>':'',planBtn=(on,key)=>on?`<button type="button" class="tl-confirm tl-ok" data-plan-confirm="${esc(key)}">${String(key).startsWith('meal')?'먹었어요':'했어요'}</button>`:'';
  if(item.type==='meal'){const g=item.group,m=mealTotals(g.items),names=g.items.map(x=>`${esc(x.name)} ${fmt(x.servingQty,1)}${esc(x.servingUnit||'회')}`).join(' · ');return `<article class="timeline-card tl-go${g.planned?' planned':''}" data-page="food" title="식단 화면으로"><div class="timeline-card-top"><strong>${esc(mealNm.get(g.key)||`식사${item.index}`)}${planBadge(g.planned)+((g.items||[]).some(x=>x.importBatch)?'<em class="imp-tag">가져온 기록</em>':'')}</strong><span class="tl-right">${g.planned||g.part?`<button type="button" class="tl-confirm tl-ok" data-plan-confirm="${esc('meal:'+g.key)}">먹었어요</button>`:''}<time>${clock(g.at)}</time>${mealMenuHTML(g,date,mealNm.get(g.key)||`식사${item.index}`)}</span></div><div class="tl3-row">${foodLines(g.items,4,{mark:g.part})}<strong class="tl3-val">${fmt(m.calories)}<small>kcal</small></strong></div><div class="macrobar" aria-label="탄수화물 ${m.percent.carbs}%, 단백질 ${m.percent.protein}%, 지방 ${m.percent.fat}%"><i style="width:${m.percent.carbs}%"></i><i style="width:${m.percent.protein}%"></i><i style="width:${m.percent.fat}%"></i></div><p class="timeline-macros">탄수 ${fmt(m.carbs,1)}g · 단백질 ${fmt(m.protein,1)}g · 지방 ${fmt(m.fat,1)}g</p>${g.planned?planAltChipsHTML(db,g.key,esc):''}</article>`}/* 2026-11-27 대표님: '수정' 글자 대신 ⋯(운동과 같게), '먹었어요'는 카드 아래 오른쪽 */
  if(item.workout.rest)return `<article class="timeline-card rest-card"><div class="timeline-card-top"><span>휴식 <small class="rest-day">· 하루</small></span><span class="tl-right"><button type="button" class="text-button tl-edit" data-delete="workouts:${esc(item.workout.id)}" aria-label="휴식 기록 지우기">지우기</button></span></div><h3>${REST_ICON} 의도적 휴식</h3></article>`;
  const w=item.workout,burn=w.planned?null:workoutBurn(w,bw)?.kcal,t=workoutTotals(w),names=(w.exercises||[]).filter(e=>e.name).map(e=>e.name),preview=ssPreview(w.exercises||[],esc);return `<article class="timeline-card tl-go${w.planned?' planned':''}" data-page="workout" title="운동 화면으로"><div class="timeline-card-top"><span>운동${planBadge(w.planned)}${w.importBatch?'<em class="imp-tag">가져온 기록</em>':''}</span><span class="tl-right">${planBtn(w.planned,'workout:'+w.id)}<time>${clock(item.at)}</time>${workoutMenuHTML(w,db)}</span></div><div class="tl3-row tl3-wrow"><h3>${esc(workoutTitle(w))}</h3>${/* 2026-11-28 대표님: 소모 칼로리도 식사 칼로리와 같은 자리(오른쪽)에, 색은 다르게 */burn!=null?`<strong class="tl3-val tl3-burn" title="운동으로 쓴 칼로리(추정)">${fmt(burn)}<small>kcal</small></strong>`:''}</div>${(()=>{/* 4.18.0 대표님: 한 운동을 차례대로 전부(그림이 없으면 부위 글자). 많으면 8개 + 나머지 수 */const ex=(w.exercises||[]).filter(e=>e.name),a=ex.slice(0,8).map(e=>exArtHTML(e,'ex-art-sm',{fallback:true})).join('');return a?`<div class="tl-art">${a}${ex.length>8?`<span class="tl-art-more">+${ex.length-8}</span>`:''}</div>`:''})()}<p class="timeline-metrics">${(()=>{const c=(w.exercises||[]).filter(e=>e.kind==='cardio'),min=c.reduce((a,e)=>a+(Number(e.durationMin)||0),0),km=c.reduce((a,e)=>a+(Number(e.distanceKm)||0),0),parts=[];if(t.sets)parts.push(`${t.exercises-c.length}종목 · ${t.sets}세트${/* 6.10.15 무게 없이 남긴 운동(간편·맨몸)은 '볼륨 0kg'을 쓰지 않음 */t.volume?` · 볼륨 ${volTxt(t.volume)}`:''}`);if(min)parts.push(`${fmt(min)}분`);if(km)parts.push(`${fmt(km,2)}km`);const mv=c.reduce((a,e)=>a+(e.moves?.length||0),0);if(mv)parts.push(`필라테스 동작 ${mv}개`);return parts.join(' · ')||(w.recalled?'기억나는 만큼 적음':`${t.exercises}종목`)})()}</p><p class="timeline-preview">${preview}${names.length>3?` 외 ${names.length-3}종`:''}</p><button class="text-button timeline-link" data-detail="${esc(w.id)}">전체 운동 보기 →</button></article>`
 })())}).join('');
 const body=(db.body||[]).filter(x=>x.date<=date).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const mealTotal=mealTotals((db.meals||[]).filter(x=>x.date===date&&!x.planned));
 const doneWorkouts=workouts.filter(w=>!w.planned),workoutSets=doneWorkouts.reduce((sum,w)=>sum+workoutTotals(w).sets,0),adb=actualDB(db);
 /* 2026-11-27 대표님(헤일로 카드 목업 승인): 오늘도 큰 글씨는 늘 '가장 쉬운 건강 관리의 시작, 기록.', 동기부여 말은 그 아래 작게. 글 묶음과 헤일로를 위아래 가운데로(halo.js hero-v2) */
 const v2=opts.voiceHtml?String(opts.voiceHtml).replace('<div class="home-voice','<div class="hero-copy home-voice').replace('<p class="hv-title">','<h2 class="hero-slogan">가장 쉬운 건강 관리의 시작, <em>기록.</em></h2><p class="hv-title">').replace(/(<p class="hv-title">[\s\S]*?)<\/p>/,(m,a)=>a+briefToggleHTML(briefOpen())+'</p>'):'';
 /* 5.13.53 대표님(목업 확정): 브리핑 — 펼치면 위쪽 영역 아래 카드에 오늘을 한 줄씩 */const brief=v2&&briefOpen()?(()=>{const wt=weightTrend(db,date),dw=workouts.filter(w=>!w.planned&&!w.rest),dn=new Date(`${date}T12:00:00`),mon=new Date(dn);mon.setDate(dn.getDate()-((dn.getDay()+6)%7));const ymd=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`,from=ymd(mon),tm=new Date(dn);tm.setDate(dn.getDate()+1);const tmd=ymd(tm),week=new Set((db.workouts||[]).filter(w=>!w.planned&&!w.rest&&w.date>=from&&w.date<=date).map(w=>w.date)).size,tw=(db.workouts||[]).find(w=>w.planned&&w.date===tmd),st=goalsOn(db.settings,date),sp=(st.extraTracks||[]).includes('meds')&&date===(opts.today||date)?(()=>{const s=supps(db),log=dayLog(db,date).supp,names=new Map(s.items.map(i=>[i.id,i.name]));return s.combos.filter(c=>!log[c.id]).flatMap(c=>(c.items||[]).map(id=>names.get(id)).filter(Boolean))})():[];const ml=(db.meals||[]).filter(m=>m.date===date&&!m.planned);return briefListHTML(briefLines({weight:wt&&!wt.stale?{now:wt.now,trend:wt.trend}:null,kcal:mealTotal.calories,goal:Number(st.calorieGoal)||0,protein:mealTotal.protein,pgoal:Number(st.proteinGoal)||0,meals:ml.length,workout:dw.length?{title:dw.map(workoutTitle).join(' · '),sets:workoutSets}:null,week,tomorrow:tw?workoutTitle(tw):'',suppLeft:sp}))})():'';
 return `${/* 5.21.0 대표님(목업 확정): 하루의 아치 + 가운데 꽃 + 이번 주 꽃밭(halo-bloom.js). 헤일로를 끈 사람은 예전 모양 */v2&&pf.halo?`<section class="timeline-hero hero-art hero-${heroSlot()} hero-bloom">${bloomHeroHTML({db:adb,date,tracks:pf.tracks,phase:phaseStatus(adb,date),voiceTitle:(String(opts.voiceHtml).match(/<p class="hv-title">([\s\S]*?)<\/p>/)||[])[1]||'',toggleHTML:briefToggleHTML(briefOpen())})}</section>`:`<section class="timeline-hero hero-art hero-${heroSlot()}${v2?' hero-v2':''}">${v2||'<h2>가장 쉬운 건강 관리의 시작,<br><em>기록.</em></h2>'}<p class="hero-msg${opts.voiceHtml?' small':''}">${esc(pf.halo?haloMessage(dayRecords(adb,date),rhythmFor(adb,date),pf.tracks):'한 끼, 한 세트씩 내 흐름을 알아가요.')}${(n=>n>=2?`<span class="hero-week">이번 주 ${n}일 기록</span>`:'')(weekDays(adb,date))}</p><div class="hero-glow" aria-hidden="true"></div><svg class="halo-art" aria-hidden="true" focusable="false"></svg></section>`}${brief}${/* 6.0.4 대표님: 기록 버튼 줄을 없애고 한눈에 보기 칸마다 ＋로(심플 홈만 큰 버튼 그대로) */(extra=>big||extra?`<section class="section home-quick" aria-label="기록하기">${big?`<div class="actions">${pf.tracks.includes('body')?`<button class="button home-rec secondary" data-modal="body">${brandIcon('body','rec-ico',true)}<b class="rec-label">수치 기록</b></button>`:''}${pf.tracks.includes('meal')?`<button class="button home-rec" data-modal="batch">${brandIcon('food','rec-ico',true)}<b class="rec-label">식사 기록</b></button>`:''}${pf.tracks.includes('workout')?`<button class="button home-rec ${pf.tracks.includes('meal')?'secondary':''}" data-modal="workout">${brandIcon('workout','rec-ico',true)}<b class="rec-label">운동 기록</b></button>`:''}</div>`:''}${extra}</section>`:'')(homeTracksHTML(db,date,opts.today||date))}<section class="section home-overview"><div class="section-title"><h3>${opts.dateBar?'한눈에 보기':'오늘 한눈에 보기'}</h3>${plannedToggle(opts.plannedCount||0,!!opts.showPlanned)}</div>${opts.motivHtml||''}${opts.dateBar||''}<div class="home-stat-grid">${weightStatHTML(db,date)}${pf.tracks.includes('body')?addBtn('body','수치'):''}${pf.tracks.includes('meal')?macroMiniHTML(mealTotal,goalsOn(db.settings,date),{planned:opts.planned,showPlanned:opts.showPlanned,proteinFirst:pf.glp1})+addBtn('batch','식사'):''}${/* 5.13.59 F-30: 기록 항목에서 운동을 뺐으면 운동 칸도 뺌(식사 칸과 같은 규칙) */pf.tracks.includes('workout')?workoutStatHTML(doneWorkouts,workoutSets,db,date)+addBtn('workout','운동'):''}</div>${pf.tracks.includes('workout')?muscleRowHTML(db,date):''}</section>${fastCardHTML(db,date,opts.today||date)}<section class="section timeline-section"><div class="section-title"><h3>타임라인</h3><span class="tl-head-acts">${headerAddHTML(db)}${headerExtrasHTML(db)}<button type="button" class="tl-sched-link" data-page="calendar">일정 ›</button></span></div><div class="timeline-list">${cards||(k=>emptyArt('timeline',emptyLine(k),'card',emptyAction(k)))((db.body||[]).some(b=>b.date===date)?'meal':'any')}</div></section>`;
}

// 3.18.0 홈 체중 칸: 체중계 체중(인바디 제외) + 최근 30일 작은 그래프, 'N일 전'
function weightStatHTML(db,date){
 /* 5.13.69 검사: 오늘 인바디로 잰 체중이 있으면 어제 체중계 값보다 오늘 값 */const sc=scaleRecords(db).filter(b=>b.date<=date).at(-1),ib=inbodyRecords(db).filter(b=>b.date<=date&&b.weight).at(-1),rec=sc&&(!ib||sc.date>=ib.date)?sc:ib||sc;
 /* 2026-11-27 대표님: 숫자는 직접 잰 값(추세 체중 아님), 옆에 언제 잰 값인지 */const spark=weightSpark(db,date,30,{trend:false});
 return `<button type="button" class="home-stat home-stat-weight" data-page="body" aria-label="체중 ${rec?`${kg1(rec.weight)}kg, ${daysAgo(rec.date,date)}`:'기록 없음'}, 자세히 보기"><span class="stat-head"><small>체중</small>${rec&&(rec.date!==date||(isInbody(rec)&&!rec.alsoScale))?`<em>${esc(daysAgo(rec.date,date))}${isInbody(rec)&&!rec.alsoScale?' · 인바디':''}</em>`:''}</span><strong>${rec?`${kg1(rec.weight)}<span>kg</span>`:'—'}</strong><div class="stat-vis">${spark||'<span class="stat-empty" aria-hidden="true"></span>'}</div></button>`;
}
// 3.18.3 그날 운동 요약: 웨이트는 부위를 괄호로, 나머지는 대분류 이름. 예) 웨이트(하체·가슴) + 필라테스
const CAT_LABEL={'러닝·유산소':'러닝·유산소','필라테스':'필라테스','요가':'요가','기타':'기타'};
// 4.2.0 부위는 완료한 세트가 많은 순서로 · 6.17.2 몇 개까지 적을지는 운동 이름과 같은 규칙(pickParts)
export function daySummary(workouts=[]){
 const sets=new Map(),cats=[];
 for(const w of workouts)for(const e of w.exercises||[]){const c=catOf(e);if(c==='웨이트'){const p0=partOf(e),p=p0&&p0!=='기타'?p0:'';const n=(e.sets||[]).filter(x=>x.completed!==false).length||((e.sets||[]).length?0:1);if(p)sets.set(p,(sets.get(p)||0)+n);if(!cats.includes('웨이트'))cats.push('웨이트')}else if(!cats.includes(c))cats.push(c)}
 const parts=pickParts([...sets.entries()].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]));
 return cats.map(c=>c==='웨이트'?`웨이트${parts.length?`(${parts.join('·')})`:''}`:CAT_LABEL[c]||c).join(' + ');
}
// 3.11.0 홈 운동 칸: 오늘 많이 쓴 부위를 작은 앞·뒤 그림에 색으로.
const PART_MUSCLES={'가슴':['chest'],'등':['back','traps'],'하체':['quads','glutes','hamstrings'],'어깨':['shoulders'],'팔':['biceps','triceps'],'이두':['biceps'],'삼두':['triceps'],'복근':['abs','obliques'],'전신':['quads','glutes','back','shoulders']};
/* 5.17.0 종목별 근육 개입 비율(muscle-load.js)로 계산. 예전 모양({muscleId,sets,score}) 그대로 돌려준다: score 6 = 많이, 3 = 조금, 1 = 필라테스처럼 가볍게 */
export function todayMuscleLoads(workouts=[]){
 const m=new Map(),light=new Set();
 for(const w of workouts){const r=workoutDoses(w);for(const [id,v] of Object.entries(r.dose))m.set(id,(m.get(id)||0)+v);r.light.forEach(id=>light.add(id))}
 const max=Math.max(0,...m.values());
 return [...[...m.entries()].filter(([,v])=>v>=.5&&v>=max*.12).map(([muscleId,v])=>({muscleId,sets:Math.round(v*10)/10,score:v>=max*.6?6:3})),...[...light].filter(id=>!m.has(id)).map(muscleId=>({muscleId,sets:1,score:1}))].sort((a,b)=>b.sets-a.sets);
}
/* 5.17.0 회복 계산은 muscle-load.js 한 곳에서(코치·인사이트는 이 이름으로 계속 쓴다) */
export const recoveryLeft=loadRecoveryLeft;
/* 5.4.6 대표님: 그날 한 부위(제목의 부위 우선) + 운동 종류. 짧게는 2개까지 '…' */
// 2026-11-28 대표님: 제목을 '가슴 삼두'처럼 띄어 쓰면 '가슴·삼두'와 다르게 보였다 → 낱말이 모두 부위 이름이면 띄어쓰기도 나눔
const PART_WORDS=new Set(['가슴','등','하체','어깨','팔','이두','삼두','전완','복근','코어','전신','상체','엉덩이','둔근','허벅지','종아리','광배','후면','전면','측면','승모','유산소']);
export const splitTitle=t=>String(t||'').split(/\s*[·\/,+]\s*/).flatMap(x=>{x=x.replace(/\s*(데이|day)$/i,'');const w=x.split(/\s+/);return w.length>1&&w.every(y=>PART_WORDS.has(y))?w:[x]}).filter(Boolean);
export function dayParts(real=[]){
 const parts=[],cats=[],by=new Map();const add=(a,x)=>{x=String(x||'').trim();if(x&&!a.includes(x))a.push(x)};
 for(const w of real){const hasW=(w.exercises||[]).some(e=>catOf(e)==='웨이트'),t0=hasW?String(w.title||'').trim():'',t=t0==='오늘의 운동'||t0==='운동 기록'?'':t0;if(t)for(const x of splitTitle(t))add(parts,x.replace(/\s*(데이|day)$/i,''));for(const e of w.exercises||[]){const c=catOf(e);if(c==='웨이트'){add(cats,'웨이트');/* 6.17.2 이름 없는 날: 한 순서가 아니라 이름과 같은 규칙으로 */if(!t&&e.part&&e.part!=='기타')by.set(e.part,(by.get(e.part)||0)+((e.sets||[]).filter(x=>x.completed!==false).length||1))}else add(cats,c==='러닝·유산소'?'유산소':c)}}
 for(const p of pickParts([...by].sort((a,b)=>b[1]-a[1])))add(parts,p);
 const extra=cats.filter(c=>c!=='웨이트'&&!parts.includes(c)),items=[...parts,...extra];
 return {cats,parts,items,head:cats.includes('웨이트')?`웨이트 ${parts.join('·')}${extra.length?` + ${extra.join(' + ')}`:''}`.trim():items.join(' + ')};
}
const $wlOpen={};export function toggleWeekPart(k){$wlOpen[k]=!$wlOpen[k]}
/* 5.17.0 대표님 확정(②번): 통계 줄 아래 한 줄을 반으로.
   운동 전·쉬는 날 = 왼쪽 '회복 중' / 오른쪽 '준비됨'. 운동을 적으면 = 왼쪽 '오늘 쓴 근육' / 오른쪽 '회복 중 · 준비됨'.
   준비된 부위는 전부 적는다. 기록이 한 번도 없으면 줄을 내지 않는다. 숫자·퍼센트 없음 */
export function muscleRowHTML(db,date){
 const m0=muscleState(db,date);if(!m0.hasHistory)return '';
 /* 5.18.9 대표님(근육 보기 1안): 보이는 칸은 설정(묶어서·나눠서·일부만, 작은 근육은 켠 것만)대로. 한 칸은 한 곳에만(오늘 씀 > 회복 중 > 준비됨) */
 const view=db.settings?.preferences?.muscleView,shown=new Set(viewUnits(view).flatMap(u=>u.ids)),V=viewLists(m0,view);
 const pick=(...k)=>Object.fromEntries(Object.entries(m0.state).filter(([id,v])=>shown.has(id)&&k.includes(v)));
 const figs=(st,key)=>`<span class="mr-figs" aria-hidden="true">${anatomySvg([],[],{side:'front',mode:'load',states:st,key:`mr-${key}f`})}${anatomySvg([],[],{side:'back',mode:'load',states:st,key:`mr-${key}b`})}</span>`;
 /* 5.18.9 대표님(목업 A-1 확정): 제목을 색으로(오늘 쓴 근육 주황·회복 중 파랑·준비됨 청록), 회복 중은 '이름 | %' 두 줄 맞춤, 누르면(마우스는 올리면) 다 회복되는 때 */
 const sec=(c,t,body)=>`<span class="mr-sec"><b class="mr-h ${c}"><i class="mr-dot ${c}"></i>${t}</b>${body||'<span class="mr-ln mr-none">–</span>'}</span>`;
 const names=(us,cls='')=>us.length?`<span class="mr-ln${cls}">${esc(us.map(u=>u.name).join(' · '))}</span>`:'';
 const rows=us=>us.length?`<span class="mr-rows">${us.map(g=>{const e=recoveryEta(m0,g.ids);return `<span class="mr-r"${e?` data-tip-tap data-tip="${esc(`${g.name} ${e.pct}% · ${etaWords(e.at,m0.t0)} 다 회복`)}"`:''}><span>${esc(g.name)}</span><em>${e?`${e.pct}%`:''}</em></span>`}).join('')}</span>`:'';
 const used=V.used.length>0,strong=V.used.filter(u=>u.state==='use1'),lightUse=V.used.filter(u=>u.state==='use2');
 const L=used?[pick('use1','use2'),sec('o','오늘 쓴 근육',names(strong)+names(lightUse,' mr-light'))]:[pick('rec1','rec2'),sec('b','회복 중',rows(V.recovering))];
 const R=used?[pick('rec1','rec2','ready'),(V.recovering.length?sec('b','회복 중',rows(V.recovering)):'')+sec('r','준비됨',names(V.ready))]:[pick('ready'),sec('r','준비됨',names(V.ready))];
 const half=([st,body],k)=>`<span class="mr-half">${figs(st,k)}<span class="mr-txt">${body}</span></span>`;
 const say=(t,us)=>us.length?`${t} ${us.map(u=>u.name).join(', ')}`:'';
 return `<div class="mr-wrap"><button type="button" class="muscle-row" data-page="workout" aria-label="${esc([say('오늘 쓴 근육',V.used),say('회복 중',V.recovering),say('준비됨',V.ready)].filter(Boolean).join(' · ')||'근육 상태')}">${half(L,'l')}${half(R,'r')}</button><button type="button" class="mr-set" data-modal="muscle-view" aria-label="근육 보기 설정" data-tip="근육 보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></div>`;
}
/* 5.18.9 대표님(근육 보기 1안 확정): 큰 근육은 묶어서·나눠서·일부만(일부만이면 아래에 고를 칸), 가슴은 나눌 게 없어 이름만. 작은 근육은 켠 것만 */
export function muscleViewHTML(db){
 const v=cleanMuscleView(db.settings?.preferences?.muscleView);
 const seg=(g,cur)=>`<span class="mv-seg" role="group" aria-label="${g} 보기">${[['','묶어서'],['split','나눠서'],['some','일부만']].map(([k,t])=>`<button type="button" data-mv-mode="${g}|${k}" aria-pressed="${cur===k}" class="${cur===k?'on':''}">${t}</button>`).join('')}</span>`;
 const chip=(on,attr,t)=>`<button type="button" class="mv-chip${on?' on':''}" ${attr} aria-pressed="${on}">${t}</button>`;
 const rows=VIEW_GROUPS.map(([g,kids])=>{const multi=kids.length>1,cur=multi?(v.mode[g]||''):'';return `<div class="mv-row"><div class="mv-name"><b>${g}</b>${multi?`<small>${kids.map(k=>k[0]).join(' · ')}</small>`:''}</div>${multi?seg(g,cur):''}${cur==='some'?`<div class="mv-kids">${kids.map(([n])=>chip((v.some[g]||[]).includes(n),`data-mv-some="${g}|${n}"`,n)).join('')}</div>`:''}</div>`}).join('');
 return `<div class="mv">${rows}<p class="mv-sub">작은 근육</p><div class="mv-kids mv-small">${SMALL_MUSCLES.map(([n])=>chip(v.small.includes(n),`data-mv-small="${n}"`,n)).join('')}</div></div>`;
}
export function muscleViewPatch(view,target){
 const v=cleanMuscleView(view),d=target.dataset;
 if(d.mvMode!==undefined){const [g,m]=d.mvMode.split('|');if(m)v.mode[g]=m;else delete v.mode[g];if(m==='some'&&!v.some[g]?.length){const kids=VIEW_GROUPS.find(x=>x[0]===g)?.[1]||[];v.some[g]=[kids[0][0]]}}
 else if(d.mvSome){const [g,n]=d.mvSome.split('|'),l=v.some[g]||[];v.some[g]=l.includes(n)?l.filter(x=>x!==n):[...l,n]}
 else if(d.mvSmall){const n=d.mvSmall;v.small=v.small.includes(n)?v.small.filter(x=>x!==n):[...v.small,n]}
 return cleanMuscleView(v);
}
function workoutStatHTML(workouts,sets,db={},date=''){
 const real=workouts.filter(w=>!w.rest),loads=todayMuscleLoads(real),top=loads.filter(x=>x.score>=6).slice(0,3).map(x=>MUSCLE_LABELS[x.muscleId]).filter(Boolean),rest=workouts.some(w=>w.rest);
 // 어제까지 최근 3일 부하가 남은 부위: 파랑·초록으로 가볍게 깜빡임(글자 없이)
 // 4.18.0 대표님: 의도적 휴식일에만. 운동한 날·아무것도 안 적은 날엔 파란색 자체가 없어야 한다
 // 최근 7일: 요일은 고정, 그 오른쪽에 그날 한 운동 요약(웨이트(하체) + 필라테스), 휴식은 달, 없으면 빈칸
 const base=date||new Date().toISOString().slice(0,10),ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const days=[6,5,4,3,2,1,0].map(n=>{const d=new Date(`${base}T12:00:00`);d.setDate(d.getDate()-n);const k=ymd(d),ws=(db.workouts||[]).filter(w=>w.date===k&&!w.planned),real=ws.filter(w=>!w.rest);return {k,wd:'일월화수목금토'[d.getDay()],today:n===0,done:real.length>0,rest:!real.length&&ws.some(w=>w.rest),lr:!real.length&&!!longRestOn(db,k),label:daySummary(real),dp:dayParts(real)}});
 const week=/* 5.13.44 전수검사(하 27): 7일 내내 아무것도 없으면 요일 글자만 세로로 쌓여 깨져 보임 → 비움 */!days.some(x=>x.done||x.rest||x.lr)?'':`<span class="week-list">${days.map(x=>`<span class="wl-row${x.today?' today':''}${(t=>t?' '+t:'')(dayTone(x.k))}${x.done?' done':x.rest||x.lr?' rest':''}${x.done&&$wlOpen[x.k]?' open':''}"${x.done?` data-wl-more="${x.k}"`:''}${x.label?` title="${esc(`${x.wd} · ${x.dp.items.join('·')||x.label}`)}"`:x.rest?` title="${x.wd} · 의도적 휴식"`:''}><b>${x.wd}</b><em>${x.done?(it=>{const open=!!$wlOpen[x.k],more=it.length>2/* 5.13.67 대표님: 셋 이상이면 큰 부위 두 개만, …로 펼치기 */,cat=(x.dp.cats[0]||'운동').replace('필라테스','필라')+(x.dp.cats.length>1?'+':'');/* 5.4.6 대표님: 좁은 칸(접은 화면)은 '웨이트'처럼 종류만, 누르거나 마우스를 올리면 부위 */const wt=x.dp.cats[0]==='웨이트'&&x.dp.parts.length/* 5.17.0 대표님: 칸이 넓어져 '웨이트 (하체·어깨)'로 */,tx=open?it.join('·'):shortParts(it.join('·'));return `<span class="wl-txt">${wt&&!open?`웨이트 <i class="wl-parts">(${esc(shortParts(x.dp.parts.join('·')))})</i>`:esc(tx)}${more?`<i class="wl-more" data-wl-more="${x.k}" role="button" tabindex="0" aria-label="${x.wd}요일 부위 ${open?'접기':'모두 보기'}">${open?'‹':'…'}</i>`:''}</span><span class="wl-cat">${esc(cat)}</span><span class="wl-pop" role="tooltip">${esc(it.join('·'))}</span>`})(x.dp.items.length?x.dp.items:[String(x.label||'운동')]):x.rest?`${REST_ICON}<span class="sr">휴식</span><span class="wl-rest">휴식</span>`:x.lr?`<span class="wl-rest">장기 휴식</span>`:''}</em></span>`).join('')}</span>`;
 /* 5.17.0 대표님: 근육 그림은 통계 줄 아래 한 줄(muscleRowHTML)로 옮김 — 이 칸은 세트 수와 최근 7일만 */
 return `<button type="button" class="home-stat home-stat-work" data-page="workout" aria-label="운동 ${sets}세트${top.length?`, 많이 쓴 부위 ${top.join(', ')}`:''}${rest?', 의도적 휴식':''}, 최근 7일 중 ${days.filter(x=>x.done).length}일 운동"><span class="stat-head"><small>운동</small>${rest?`<em>${REST_ICON}휴식</em>`:longRestOn(db,date)&&!real.length?`<em>${REST_ICON}장기 휴식</em>`:(t=>t?`<em class="wk-today">${esc(t).replace(/^웨이트 /,'<b>웨이트</b> ')}</em>`:top.length?`<em>${esc(top.join('·'))}</em>`:'')(dayParts(real.filter(w=>!w.planned)).head)}</span><strong>${sets}<span>세트</span></strong><div class="stat-vis work-vis"><span class="wv-half wv-week">${week}</span></div></button>`;
}
