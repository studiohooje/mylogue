// 6.1.0 간편 입력(대표님 확정 목업 v5): 같은 '식사·운동·수치 기록' 창에서 내용만 쉬운 입력으로 바꾼다.
// - 계정의 입력 방식이 '간편'일 때만 움직인다. '자세히'면 easyOn()이 거짓이라 이 파일은 아무것도 하지 않는다.
// - 운동은 종목·세트 수·느낌(가볍다/보통/무겁다 → rpe 5/7/9)이 기본, 무게·횟수는 선택. 안 적은 값은 0이 아니라 null로 남긴다.
// - 이 파일은 app.js를 import하지 않는다.
import {$s,$f} from './app-state.js';
import {prefsOf,withPrefs,guessSlot} from './prefs.js';
import {uid,josa,MASS,FEEL,feelText,isBlankSet,cleanWorkout,isFuture} from './domain.js';
import {HOME,isDumbbellEx,defaultDumbbell,tickMove} from './dumbbells.js';
import {useCombos,quickTime,quickWorkoutRecord,lastMachineId,lastSession,miloLine,pastOrNear,setCompareHTML,findMachine,foodValues,mealToRow,gymAddHTML} from './quick-entry.js';
import {scaleEstimate} from './nutrition.js';
import {prefillFor} from './set-prefill.js';
import {planGroups} from './day-plan.js';
import {partOf} from './body-part.js';
import {knowHTML} from './exercise-knowledge.js';
import {exArtHTML} from './exercise-art-ui.js';
import {defaultNext,restMode,restTimerHTML,askRestNoticePermission} from './rest-screen.js';
import {setTipHTML,tipChipHTML,tipOn} from './set-tip.js';
import {ssAfterSet,ssEnd,ssActive,ssGroupsWith,ssSpan,ssDid,ssPlan,ssPlanLabel,ssGridHTML,ssBegin,ssRange,SS_MAX,LETTERS} from './superset.js';
import {tapSpan} from './superset-ui.js';
import {liveActive,liveHeadHTML} from './live-session.js';
import {perSideFor,pairLever} from './machines-catalog.js';
import {levelToKg} from './gym-machines.js';
import {tooSoon,setSavedFx} from './set-fx.js';
import {coachLive} from './coach-live.js';
import {openSnapCamera} from './snap-camera.js';
import {aiRequest,aiUsable} from './ai-client.js';
import {photoQuota,usePhoto} from './input-sources.js';
import {isPlus,isDemo} from './plan.js';
import {PICK_KEYS,pickAmount,pickKind,rememberPick,carryPicks,needsPick,amountLabel,brandAmounts} from './food-pick.js';
import {replyToMsg,swapItem,altSwap,undoDB,saidKcal,carrySpots,PIN_COLORS} from './ai-chat.js';
import {scanLayerHTML,FOOD_STEPS} from './scan-fx.js';
import {aiContextText} from './ai-paste.js';
import {chatContext} from './ai-coach-ui.js';
import {fullDB} from './app-chat.js';
import {micHTML,voiceClick} from './voice-input.js';
import {searchFoodDB,findFoodDB,findFoodByName} from './food-db.js';
import {tagsHTML,foodTags,foodCat,FOOD_CATS,exerciseTags} from './tags.js';
import {firstServing,servingChips,pizzaChips} from './serving-size.js';
import {pastMeals} from './meal-rank.js';
import {cloudState} from './cloud-sync.js';
import {openAuth} from './auth-ui.js';
import {resolveExercise} from './catalog.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=v=>Math.round(Number(v)||0).toLocaleString('ko-KR');
const fmt=v=>Number(v||0).toLocaleString('ko-KR',{maximumFractionDigits:1});
const CAM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const pill=(label,attr,on=false,cls='')=>`<button type="button" class="ez-p${on?' on':''}${cls?` ${cls}`:''}" ${attr} aria-pressed="${!!on}">${label}</button>`;
const txt=(label,attr)=>`<button type="button" class="ez-t" ${attr}>${label}</button>`;
const clock=d=>String(d).slice(0,5);

export const easyOn=()=>prefsOf($s.db).inputMode==='easy';
const modeSeg=easy=>`<div class="ez-sw" role="group" aria-label="입력 방식">${[['1','간편'],['0','자세히']].map(([k,l])=>`<button type="button" class="${(k==='1')===easy?'on':''}" data-ez-mode="${k}" aria-pressed="${(k==='1')===easy}">${l}</button>`).join('')}</div>`;
// 설정 맨 위 한 줄(어느 방식이든 보임 — 여기서 바꾼다)
export const inputModeRowHTML=()=>{const e=easyOn();return `<div class="ez-set"><b>입력 방식</b><div class="ez-sw" role="group" aria-label="입력 방식">${[['easy','간편'],['detail','자세히']].map(([k,l])=>`<button type="button" class="${(k==='easy')===e?'on':''}" data-ez-account="${k}" aria-pressed="${(k==='easy')===e}">${l}</button>`).join('')}</div></div>`};

// ── 어느 창을 간편으로 그릴지
const workoutFits=s=>!!s&&!s.coachRoutine&&!coachLive()&&(!!s.ez||!(s.sets||[]).length&&!s.workoutId&&!s.exerciseId);
const canSwitchWorkout=s=>!!s&&!s.coachRoutine&&!coachLive()&&(liveActive(s,$s.db)||!(s.sets||[]).length&&!s.workoutId);
const bodyFits=()=>!$s.bodyEditId&&!$s.bodyPreset&&!$s.bodyKind;
const mode=()=>{ // 'easy' | 'detail'(전환 단추만 얹음) | ''
 if(!easyOn())return '';
 if($s.modal==='quick-meal'&&$s.quickMeal){const s=$s.quickMeal;return $s.coachMeal||s.joinLabel||s.altOf||s.joinPlanned||s.groupId||s.when==='plan'&&!s.ezSeen?'':s.detail?'detail':'easy'}
 if($s.modal==='quick-workout'&&$s.quickWorkout){const s=$s.quickWorkout;return !s.detail&&workoutFits(s)?'easy':canSwitchWorkout(s)?'detail':''}
 if($s.modal==='body')return $s.bodyEditId||$s.bodyPreset?'':$s.bodyDetail?'detail':bodyFits()?'easy':'';
 return '';
};
const sheet=(title,body,{kind='',head='',sw=true}={})=>`<div class="modal-backdrop quick-palette ez-sheet ${kind}" id="backdrop"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">${head||`<div class="sheet-head"><h2>${esc(title)}</h2>${sw?modeSeg(true):''}<button class="close" id="close" aria-label="닫기">×</button></div>`}<div class="ez">${body}</div></div></div>`;
export function easyModal({scaleSheet}={}){
 /* 간편으로 하던 운동을 계정 설정을 '자세히'로 바꾼 뒤 이어 하면, 빈 무게를 지난 무게로 채워 넘긴다 */{const s=$s.quickWorkout;if($s.modal==='quick-workout'&&s?.ez&&!s.detail&&!easyOn())toDetail(s)}
 if(mode()!=='easy')return null;
 if($s.modal==='quick-meal')return mealHTML($s.quickMeal);
 if($s.modal==='body')return bodyHTML(scaleSheet);
 return workoutHTML($s.quickWorkout);
}
// '자세히'로 잠깐 바꾼 창에는 돌아올 단추만
export function withEasySwitch(html){
 if(!html||mode()!=='detail')return html;
 return /live-head/.test(html)?html.replace(/<div class="(rest-screen|quick-flow)/,m=>`<div class="ez-swrow">${modeSeg(false)}</div>${m}`):html.replace('<button class="close"',`${modeSeg(false)}<button class="close"`);
}
export const easySheetKind=requested=>!easyOn()?null:({batch:'quick-meal',meal:'quick-meal',workout:'quick-workout'})[requested]||null;

// ── 수치
function bodyHTML(scaleSheet){
 const today=$f.today(),date=$s.selectedDate>today?today:$s.selectedDate,last=$s.lastScaleW(),d=$s.bodyDup&&$s.bodyDupForm,ok=aiUsable()&&(!!cloudState.user||isDemo());
 return sheet(date===today?'수치 기록':`${Number(date.slice(5,7))}/${Number(date.slice(8))} 수치 기록`,`<form id="body-form" class="ez-body"><input type="hidden" name="measure" value="scale"><input type="hidden" name="date" value="${esc(d?.date||date)}">
 <div class="ez-big"><button type="button" class="ez-r" data-ez-wt="-0.1" aria-label="0.1 줄이기">−</button><label><input name="weight" type="number" inputmode="decimal" step="any" min="20" max="400" ${last?'':'required '}placeholder="${last?Number(last).toFixed(1):'0.0'}" value="${esc(d?.weight??'')}" aria-label="체중 kg"><small>kg</small></label><button type="button" class="ez-r" data-ez-wt="0.1" aria-label="0.1 늘리기">+</button></div>
 ${$s.bodyDup?`<p class="ez-ask" role="alert">${esc($s.bodyDup.label)} 기록이 이미 있어요</p><div class="ez-g2"><button type="submit" class="ez-go" name="dup" value="fix">그 기록 고치기</button><button type="submit" class="ez-p" name="dup" value="add">하나 더 남기기</button></div>`:'<button class="ez-go">저장</button>'}
 <div class="ez-g2">${ok?pill('체중계 사진','data-scale-cam'):pill('체중계 사진<small>로그인하면 쓸 수 있어요</small>','data-scale-cam aria-disabled="true" data-why="로그인하면 쓸 수 있어요"',false,'off')}${pill('인바디 사진','data-inbody-ai')}</div>${scaleSheet?.()||''}</form>`);
}

// ── 식사
const PORTION=[[0.7,'적게'],[1,'보통'],[1.3,'많이']];
const sized=(r,k)=>{const q=r.ezBase*k;return MASS.has(r.servingUnit)?Math.max(1,Math.round(q)):Math.round(q*1000)/1000/* 6.10.8 피자 3조각=0.375판 */};
/* 6.10.8 대표님(자세히와 같이): 피자 크기·도우를 줄 안에서 바꾸기 — 같은 메뉴의 다른 줄로 갈아 끼우고 양은 그대로 */
const varOf=r=>r.doughIds||r.sizeIds?r:(id=>id.startsWith('fooddb:')&&findFoodDB(id))(String(r.id||r.foodId||''))||(MASS.has(r.servingUnit)?null:(f=>f?.servingUnit===r.servingUnit?f:null)(findFoodByName(r.name)));
const varHTML=(r,i)=>{const v=varOf(r);if(!v)return '';const g=(ids,cur,lab)=>ids?`<div class="ez-var" role="group" aria-label="${lab}">${Object.entries(ids).map(([k,id])=>pill(esc(k),`data-ez-var="${i}|${esc(id)}"`,cur===k)).join('')}</div>`:'';return g(v.sizeIds,v.size,'크기')+g(v.doughIds,v.dough,'도우')};
const rowOf=x=>{const f=MASS.has(x.servingUnit)?Number(x.servingQty)/100:Number(x.servingQty)||1;return {...mealToRow(x),...(x.aiEstimate?{aiEstimate:scaleEstimate(x.aiEstimate,1/f)}:{}),...(x.foodId?{foodId:x.foodId}:{}),ez:true,ezBase:Number(x.servingQty)||1,ezK:1}};
const pic=()=>$s.ezPic?.s===$s.quickMeal?$s.ezPic:null;
/* 6.9.0 자세히와 같은 사진 스캔·이름표. 간편은 사진 칸 높이(168px, 잘라 채움)를 그대로 두고, 잘린 사진 기준으로 자리를 맞춘다(--ar=세로/가로).
   이름표를 누르면 그 음식의 '다른 음식' 찾기가 열린다(헷갈릴 만한 이름은 찾기 칸 위에). 빠진 음식은 아래 '말로 고치기'로(좁은 사진 칸에 버튼이 겹쳐서 뺌) */
const PDOT='<i class="pick-dot" aria-hidden="true"></i>',ezDots=s=>needsPick(s.rows);
const ezPhoto=(s,scan)=>{const p=pic();if(!p?.url)return '';const ar=Number(p.ar)||1;
 if(scan)return `<figure class="scan-frame ez-ptag"><img class="ez-ph" src="${p.url}" alt="AI가 보는 사진">${scanLayerHTML(FOOD_STEPS)}</figure>`;
 const dots=ezDots(s),pins=s.rows.map((r,i)=>({r,i})).filter(x=>Array.isArray(x.r.spot));
 if(!pins.length)return `<img class="ez-ph" src="${p.url}" alt="찍은 사진">`;
 return `<figure class="chat-ptag ez-ptag${s.ezSwap!=null?' picking':''}" style="--ar:${ar}"><img class="ez-ph" src="${p.url}" alt="찍은 사진">${pins.map((x,n)=>`<button type="button" class="chat-pin${s.ezSwap===x.i?' on':''}" style="left:${Math.min(92,Math.max(8,x.r.spot[0]))}%;top:clamp(18px,calc(50% + ${x.r.spot[1]-50} * 1cqw * var(--ar)),calc(100% - 18px));--c:${PIN_COLORS[n%PIN_COLORS.length]}" data-ez-swap="${x.i}" aria-label="${n+1}번 ${esc(x.r.name)} 고치기"><b>${n+1}</b><span>${esc(String(x.r.name).split(' · ')[0])}</span>${dots.has(x.i)?PDOT:''}</button>`).join('')}</figure>`};
const ezPinNo=(s,i)=>{const k=s.rows.slice(0,i+1).filter(r=>Array.isArray(r.spot)).length;return Array.isArray(s.rows[i]?.spot)&&pic()?.url?`<i class="chat-pinno" style="--c:${PIN_COLORS[(k-1)%PIN_COLORS.length]}">${k}</i>`:''};
const recentHTML=(s,go)=>{/* 이미 담은 식사는 빼고 */const list=pastMeals($s.db.meals||[],s.date,s.time,{limit:3+(s.ezAdded||[]).length}).filter(g=>!(s.ezAdded||[]).includes(g.key)).slice(0,3);return list.length?`<h3 class="ez-h">지난 식사</h3><div class="ez-list">${list.map(g=>`<div class="ez-row ez-rec"><span><b>${esc(g.label)}</b><small>${esc(g.items.map(x=>x.name).join(' · '))}</small></span><span class="ez-v">${n0(g.kcal)}<small>kcal</small></span><button type="button" class="ez-p ez-goal" data-ez-again="${esc(g.key)}">${go}</button></div>`).join('')}</div>${txt('지난 식사 더 보기','data-ez-past')}`:''};
/* 초심자 검토: 로그인 전이면 사진 단추에서 바로 로그인. 오늘 몫을 다 썼으면 회색 + 이유 */
const camGate=()=>{const login=!cloudState.user&&!isDemo(),q=photoQuota(isPlus()),why=login?'':!aiUsable()?'지금은 사진을 읽을 수 없어요':q.left<=0?`오늘 ${q.limit}번을 다 썼어요 · 내일 다시 열려요`:'';return {login,why,off:why?` aria-disabled="true" data-ez-why="${esc(why)}"`:login?' data-ez-login':''}};
const camHTML=(sub='')=>{const g=camGate();return `<button type="button" class="ez-cam ez-hideq${g.why?' off':''}" data-ez-cam${g.off}>${CAM}<b>${g.login?'로그인하고 찍기':'찍어서 기록'}</b>${g.why||sub?`<small>${g.why||sub}</small>`:''}</button>`};
const foodAdd=(s,ph)=>`<div class="ez-find"><input type="search" id="ez-food-q" autocomplete="off" placeholder="${ph}" aria-label="${ph}" value="${esc(s.ezQ||'')}"><div id="ez-hits">${s.ezQ?foodHits(s.ezQ):''}</div></div>`;
function mealHTML(s){
 s.ezSeen=true;const now=s.when!=='past'&&s.when!=='plan'&&s.date===$f.today(),day=s.date===$f.today()?'':`${Number(s.date.slice(5,7))}/${Number(s.date.slice(8))} `;
 /* 6.7.1 대표님 목업: 자세히와 같은 방금·전에·미리 전환(누르면 자세히와 같은 처리) */const slot=s.slot||guessSlot(Number(String(s.time||'12').slice(0,2))),seg=`<div class="q-seg ez-seg" role="group" aria-label="언제 먹은 것">${[['now','방금 먹은 것'],['past','전에 먹은 것'],['plan','먹을 것 미리']].map(([k,l])=>`<button type="button" class="${(s.when||'now')===k?'on':''}" data-q-when="${k}" aria-pressed="${(s.when||'now')===k}">${l}</button>`).join('')}</div>`;
 const when=`${seg}<div class="ez-when"><span>${now&&!s.ezTouched?'지금 ':''}${day}${esc(clock(s.time))}<small>${esc(slot)}</small></span>${txt(s.ezWhen?'닫기':'바꾸기','data-ez-when')}</div>${s.ezWhen?`<div class="ez-g2 ez-dt"><input type="date" data-ez-date value="${esc(s.date)}" aria-label="날짜"><input type="time" data-ez-time value="${esc(s.time)}" aria-label="시각"></div>`:''}`;
 if($s.ezBusy===s)return sheet('식사 기록',pic()?.url?ezPhoto(s,true):'<p class="ez-wait" role="status">음식을 읽는 중…</p>',{sw:false});
 if(s.rows.length){const dots=ezDots(s),total=s.rows.reduce((a,r)=>a+(Number(foodValues(r).calories)||0),0);
  return sheet('식사 기록',`${when}${ezPhoto(s,false)}<div class="ez-list">${s.rows.map((r,i)=>{if(r.ezBase==null){r.ezBase=Number(r.servingQty)||1;r.ezK=1}const v=foodValues(r).calories;return `<div class="ez-it"><${r.amts?`button type="button" data-ez-swap="${i}" aria-expanded="${s.ezSwap===i}"`:'div'} class="ez-l1"><b>${ezPinNo(s,i)}${esc(r.name)}${r.from?` <em class="chat-tag">${esc(r.from)}</em>`:''}${!Array.isArray(r.spot)&&dots.has(i)?PDOT:''}${r.amts?`<small>${esc(amountLabel(r)||'')}</small>`:''}</b><span class="ez-v">${v==null?'–':n0(v)}<small>kcal</small></span></${r.amts?'button':'div'}>${r.amts?'':`<div class="ez-g4">${PORTION.map(([k,l])=>pill(l,`data-ez-por="${i}|${k}"`,r.ezK===k)).join('')}${pill('다른 음식',`data-ez-swap="${i}" aria-expanded="${s.ezSwap===i}"`,s.ezSwap===i)}</div>`}${r.amts&&s.ezSwap!==i?'':varHTML(r,i)}${r.amts?'':(sv=>sv.length?`<div class="ez-g3${sv.length>3?' ez-var':''}">${sv.map(c=>pill(esc(c.label),`data-ez-sv="${i}|${c.qty}"`,Math.abs(r.ezBase-c.qty)<1e-6)).join('')}</div>`:'')(MASS.has(r.servingUnit)?servingChips(r):pizzaChips(r))}${s.ezSwap===i?`<div class="ez-find">${r.amts?`<div class="ez-g3${r.amts.length>3?' ez-var':''}" role="group" aria-label="먹은 양">${r.amts.map((a,j)=>pill(esc(a.label),`data-ez-amt="${i}|${j}"`,Math.abs(r.servingQty-a.qty)<1e-6)).join('')}</div>`:''}${r.kinds?`<div class="ez-g3" role="group" aria-label="음식 종류">${r.kinds.map((k,j)=>pill(esc(k[0]),`data-ez-kind="${i}|${j}"`,k[1]===r.kind)).join('')}</div>`:''}${!r.kinds&&(r.alts||[]).length?`<div class="ez-g3 ez-alts">${r.alts.map((a,j)=>pill(esc(a.name),`data-ez-alt="${j}"`)).join('')}</div>`:''}<input type="search" id="ez-food-q" autocomplete="off" placeholder="음식 이름" aria-label="음식 이름" value="${esc(s.ezQ||'')}"><div id="ez-hits">${foodHits(s.ezQ)}</div>${r.dbWas?txt('AI 값으로',`data-ez-undb="${i}"`):''}${txt('이 음식 빼기',`data-ez-drop="${i}"`)}</div>`:''}</div>`}).join('')}</div>
  ${s.ezSwap==null?foodAdd(s,'음식 더 넣기'):''}${aiUsable()&&pic()?.url?`<div class="ez-say"><input id="ez-say" autocomplete="off" enterkeyhint="send" placeholder="말로 고치기" aria-label="말로 고치기"><button type="button" class="ez-r" data-ez-say aria-label="보내기">↑</button></div>`:''}${recentHTML(s,'더하기')}<button type="button" class="ez-go ez-save" id="q-save-meal">${esc(slot)} ${s.when==='plan'?'미리 저장':'저장'} · 약 ${n0(total)}kcal</button>`)}
 if(s.ezPast){const list=pastMeals($s.db.meals||[],s.date,s.time,{limit:12});
  return sheet('지난 식사에서',`${txt('‹ 돌아가기','data-ez-past')}<div class="ez-list">${list.map(g=>`<button type="button" class="ez-row" data-ez-again="${esc(g.key)}"><span><b>${esc(g.label)}</b><small>${esc(g.items.map(x=>x.name).join(' · '))}</small></span><span class="ez-v">${n0(g.kcal)}<small>kcal</small></span></button>`).join('')||'<p class="ez-wait">최근 일주일 식사가 없어요</p>'}</div>`,{sw:false})}
 const g=camGate();
 return sheet('식사 기록',`${when}${camHTML()}${foodAdd(s,'음식 이름')}<div class="ez-g2 ez-hideq">${pill('앨범에서',`data-ez-album${g.off}`,false,g.why?'off':'')}${pill('메잇로그에서','data-mate-picker')}</div><div class="ez-hideq">${recentHTML(s,'그대로')}</div>`);
}
const foodHitList=q=>{q=String(q||'').trim();if(!q)return [];const c=$s.quickMeal?.ezCat||'',low=q.toLowerCase(),mine=c?[]:($s.db.foods||[]).filter(f=>String(f.name).toLowerCase().includes(low)).slice(0,3),names=new Set(mine.map(f=>f.name));return [...mine,...searchFoodDB(q,{limit:c?80:8}).filter(f=>!names.has(f.name)&&(!c||foodCat(f)===c))].slice(0,8)};
// 6.9.4 대표님: 자세히와 같은 분류 칩(전체·요리·브랜드·마트·재료)과 태그
const foodHits=q=>{const c=$s.quickMeal?.ezCat||'',mine=new Set($s.db.foods||[]),list=foodHitList(q);return (q?.trim()?`<div class="ez-g5 ez-cats">${['',...FOOD_CATS].map(x=>pill(x||'전체',`data-ez-cat="${x}"`,c===x)).join('')}</div>`:'')+(list.map((f,i)=>`<button type="button" class="ez-row" data-ez-food="${i}"><span class="ez-nm"><b>${esc(f.name)}</b>${tagsHTML(foodTags(f,{mine:mine.has(f)}))}</span>${f.calories==null?'':(o=>`<span class="ez-v">${n0(o?o.kcal:f.calories)}<small>kcal / ${o?esc(o.label):MASS.has(f.servingUnit)?`100${esc(f.servingUnit)}`:`1${esc(f.servingUnit||'회')}`}</small></span>`)(firstServing(f))}</button>`).join('')||(c&&q?.trim()?`<p class="ez-wait">${esc(c)}에는 찾는 음식이 없어요</p>`:''))+(q?.trim()&&aiUsable()?`<button type="button" class="ez-row" data-ez-guess><b>'${esc(q.trim())}'</b><span class="ez-v"><small>AI 추정으로</small></span></button>`:'')};
async function askMeal(s,{data=null,say=''}={}){
 if(!s||$s.quickMeal!==s||$s.ezBusy===s)return;
 if(data){$s.ezPic={s,url:`data:image/jpeg;base64,${data}`,msgs:[],id:`ez${uid()}`};const im=new Image(),ep=$s.ezPic;im.onload=()=>{ep.ar=im.naturalHeight/im.naturalWidth||1};im.src=ep.url}
 const p=pic()||($s.ezPic={s,url:'',msgs:[],id:''}),list=s.rows.map(r=>`${r.name} ${r.servingQty}${r.servingUnit||''}`).join(', ');
 const text=data?'(사진)':`지금 목록: ${list}\n고칠 것: ${say}\n목록 전체를 다시 정리해 줘.`;
 $s.ezBusy=s;s.ezSwap=null;$f.render();
 try{
  await fullDB();const d=new Date(),pad=n=>String(n).padStart(2,'0');
  const r=await aiRequest('converse',{messages:[...p.msgs,{role:'user',text}],images:data?[{media_type:'image/jpeg',data}]:[],...(p.id?{mealSession:p.id}:{}),context:`지금은 식단 대화예요.\n${aiContextText($s.db)}\n${chatContext($s.db,$f.today())}`.slice(0,6000),today:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,now:`${pad(d.getHours())}:${pad(d.getMinutes())}`});
  if(data&&!r?.refunded)usePhoto();
  const msg=replyToMsg(r.text,$s.db,{match:!saidKcal(say),skip:s.noDB||[],who:cloudState.user?.uid||''}),items=(msg.cards||[]).filter(c=>c.type==='meal').flatMap(c=>c.parsedData?.items||[]).filter(x=>x.name);
  if($s.quickMeal!==s)return;
  if(!items.length)$f.toast(msg.text);
  else{if(!data){carrySpots(s.rows,items);carryPicks(s.rows.map(r=>({...r,...foodValues(r)})),items,say)}s.rows=items.map(aiRow);p.msgs=[...p.msgs,{role:'user',text},{role:'assistant',text:r.text}].slice(-6)}
 }catch(e){if($s.quickMeal===s)$f.toast(e.message||'AI에게 보내지 못했어요.')}
 finally{if($s.ezBusy===s)$s.ezBusy=null;if($s.quickMeal===s)$f.render()}
}
// 고른 때의 식사에만 붙인다 — 그사이 창을 닫고 새로 열면 버린다
const onPhoto=async(file,s)=>{try{await askMeal(s,{data:await $f.aiPhotoData(file)})}catch(e){$f.toast(e.message||'사진을 읽지 못했어요.')}};
function pickAlbum(s){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{if(i.files?.[0])onPhoto(i.files[0],s)};i.click()}

// ── 운동
const exOf=id=>$f.allExercises().find(x=>(x.id||x.name)===id);
const same=(x,it)=>x.exerciseId===it.exerciseId&&(x.machineId||'')===(it.machineId||'');
const doneOf=(s,it)=>(s.sets||[]).filter(x=>same(x,it));
const DAY='일월화수목금토';
const homeDb=x=>$s.quickWorkout?.gymName===HOME&&isDumbbellEx(x)?defaultDumbbell($s.db)?.id||'':''/* 6.10.0 홈트 덤벨 종목은 내 덤벨로 */;
const aiRow=x=>({...rowOf(x),...Object.fromEntries(PICK_KEYS.filter(k=>x[k]!=null).map(k=>[k,x[k]])),source:x.source||'ai-reviewed',...(x.spot?{spot:x.spot}:{}),...(x.alts?{alts:x.alts}:{}),...(x.dbWas?{dbWas:x.dbWas}:{})});
/* 말한 운동을 간편 줄로: 말한 무게·횟수·세트를 펼쳐서 보여 준다. 이미 있는 종목이면 그 줄의 값만 바꾼다 */
const sayItems=(s,list)=>{const ez=s.ez;for(const e of list){const x=(e.sets||[]).find(y=>y.type!=='웜업')||e.sets?.[0],n=itemOf(e.exerciseId,{machineId:e.machineId||null,sets:(e.sets||[]).filter(y=>y.type!=='웜업').length||3,min:e.durationMin});if(!n)continue;if(n.cardio){n.km=e.distanceKm||null;if(!e.durationMin)n.min=null}if(x){Object.assign(n,{w:x.weight>0?x.weight:null,r:x.reps>0?x.reps:null,u:x.unit||'kg'});if(n.w!=null||n.r!=null)n.open=true;const all=e.sets.map(y=>({w:y.weight>0?y.weight:null,r:y.reps>0?y.reps:null,u:y.unit||'kg',warm:y.type==='웜업'}));/* 세트마다 다르게 말했으면 세트별 값을 그대로 */if(n.open&&all.some(y=>y.warm||y.w!==n.w||y.r!==n.r||y.u!==n.u)){n.said=all;n.sets=all.length}}const old=ez.items.find(i=>same(i,n));if(old)Object.assign(old,{said:null,...n,sets:Math.max(n.sets,doneOf(s,old).length)});else ez.items.push(n)}if(ez.items.length>1)for(const o of ez.items)o.simple=false;ez.add=null;ez.dup=null;$s.sheetDirty=true};
const itemOf=(id,{machineId=null,sets=3,min=null}={})=>{const x=exOf(id);if(!x)return null;return {exerciseId:id,machineId:machineId||(x.kind==='cardio'?'':lastMachineId($s.db.workouts,id,$s.quickWorkout?.gymName)||homeDb(x)||''),name:x.name,cardio:x.kind==='cardio',sets:x.kind==='cardio'?1:Math.max(1,Math.min(20,sets)),min:min||30,feel:7,open:false,w:null,r:null,u:'kg'}};
// 지난번처럼: 최근 한 달, 부위 구성이 다른 운동 3개(오래 쉰 것부터). 그날 계획이 있으면 맨 앞
export function recentSets(db,date,limit=3){
 const from=new Date(new Date(`${date}T12:00:00`)-30*864e5).toISOString().slice(0,10),seen=new Set(),out=[];
 for(const w of [...(db.workouts||[])].filter(w=>!w.rest&&!w.planned&&!w.recalled&&w.date<date&&w.date>=from).sort((a,b)=>String(b.date).localeCompare(String(a.date)))){
  const ex=(w.exercises||[]).map(e=>({exerciseId:e.exerciseId||e.name,machineId:e.machineId||'',n:(e.sets||[]).filter(x=>x.completed!==false&&x.type!=='웜업').length,min:e.durationMin,cardio:e.kind==='cardio',part:partOf(e)||'기타'})).filter(e=>e.cardio||e.n);if(!ex.length)continue;
  const by=new Map();for(const e of ex)by.set(e.part,(by.get(e.part)||0)+(e.n||1));
  const name=[...by].sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join('·');if(seen.has(name))continue;seen.add(name);
  out.push({key:w.id,date:w.date,lift:ex.some(e=>!e.cardio),label:`${name} · ${DAY[new Date(`${w.date}T12:00:00`).getDay()]}`,ex});
 }
 /* 웨이트 먼저, 모자라면 유산소·필라테스 */return [...out.filter(x=>x.lift).slice(0,limit).reverse(),...out.filter(x=>!x.lift)].slice(0,limit);
}
const picks=s=>{let plan=[];try{plan=planGroups($s.db,{date:s.date}).flatMap(g=>g.ids)}catch{}return [...(plan.length?[{key:'plan',label:'오늘 계획',ex:plan.map(id=>({exerciseId:id,machineId:null,n:3}))}]:[]),...recentSets($s.db,s.date,plan.length?2:3)]};
const itemsFrom=p=>{const m=new Map();for(const e of p.ex){const k=`${e.exerciseId}|${e.machineId??''}`,o=m.get(k);if(o&&!e.cardio)o.sets=Math.min(20,o.sets+e.n);else{const it=itemOf(e.exerciseId,{machineId:e.machineId,sets:e.n||3,min:e.min});if(it)m.set(k,it)}}return [...m.values()]};
function ezOf(s){
 if(!s.ez){s.ez={tab:s.date===$f.today()?'live':'after',items:[],cur:0,from:''};if(!(s.sets||[]).length){const p=picks(s)[0];if(p){s.ez.items=itemsFrom(p);s.ez.from=p.key}}}
 /* 자세히에서 하던 세트도 줄로 — 섞여도 이미 한 것은 그대로 보인다 */
 for(const x of s.sets||[]){let it=s.ez.items.find(i=>same(x,i));if(!it){it=itemOf(x.exerciseId,{machineId:x.machineId||''})||{exerciseId:x.exerciseId,machineId:x.machineId||'',name:x.exercise?.name||'',feel:7,u:'kg'};it.sets=1;s.ez.items.push(it)}it.sets=Math.max(it.sets||1,doneOf(s,it).length)}
 for(const m of s.ss?.members||[])if(!s.ez.items.some(i=>i.exerciseId===m.exerciseId)){const it=itemOf(m.exerciseId,{machineId:m.machineId});if(it)s.ez.items.push(it)}
 s.ez.cur=Math.max(0,Math.min(s.ez.cur||0,s.ez.items.length-1));
 return s.ez;
}
const step=u=>u==='lb'?5:u==='level'?1:2.5,unitT=u=>u==='level'?'단계':u||'kg';
const stepper=(v,u,attr,name)=>`<div class="ez-st"><button type="button" class="ez-r" data-ez-${attr}|-1" aria-label="${name} 줄이기">−</button><span><b>${v==null?'–':fmt(v)}</b><small>${u}</small></span><button type="button" class="ez-r" data-ez-${attr}|1" aria-label="${name} 늘리기">+</button></div>`;
const saidRow=(it,i)=>`<div class="ez-said"><span>${it.said.slice(0,it.sets).map(y=>`${y.warm?'웜업 ':''}${y.w==null?'':`${fmt(y.w)}${unitT(y.u)} × `}${y.r??'–'}회`).join(' / ')}</span>${txt('모두 같게',`data-ez-unsaid="${i}"`)}</div>`;
/* 말한 세트별 값: 지금 할 세트의 값을 칸에 올리고, 칸을 고치면 그 세트에 돌려 적는다 */
const saidNow=(s,it)=>{const p=it?.said?.[doneOf(s,it).length];if(p)Object.assign(it,{w:p.w,r:p.r,u:p.u})},saidSet=(s,it)=>{const k=doneOf(s,it).length;if(it.said?.[k])it.said[k]={...it.said[k],w:it.w,r:it.r,u:it.u}};
const minT=x=>x.min||x.durationMin?`${fmt(x.min||x.durationMin)}분`:`${fmt(x.km||x.distanceKm)}km`;
const weightRow=(it,i)=>`<div class="ez-g2">${stepper(it.w,unitT(it.u),`w="${i}`,'무게')}${stepper(it.r,'회',`reps="${i}`,'횟수')}</div>${/* 6.10.15 이 종목이 처음이면 가까운 기록을 자세히와 같은 표로 */(ps=>ps[0]?.src?setCompareHTML(ps,[],{exerciseId:it.exerciseId,machineId:it.machineId||'',noToday:true,pastAttr:`data-ez-near="${i}" data-ez-set`}):'')(pastOrNear($s.db,{...$s.quickWorkout,exerciseId:it.exerciseId,machineId:it.machineId||''},2))}`;
const feels=(attr,cur)=>FEEL.map(([v,l])=>pill(l,`${attr}${v}"`,cur===v)).join('');
/* 초심자 검토: 운동 이름을 몰라도 그림을 고르거나 찍어서. 시간으로 하는 운동은 시간·느낌만 */
const QUICK=[['걷기'],['필라테스'],['요가'],['러닝머신'],['실내 자전거','자전거'],['수영'],['','헬스'],['달리기']];
const FEEL2=[[5,'가벼웠어요'],[7,'적당했어요'],[9,'힘들었어요']],PIL=[['exercise:필라테스 매트','매트'],['exercise:필라테스 리포머','기구']];
const wpic=s=>$s.ezWpic?.s===s?$s.ezWpic.url:'';
const saveHTML=(ez,after=true)=>ez.dup?`<p class="ez-ask" role="alert">오늘 ${esc(ez.dup.name)} 기록이 이미 있어요</p><div class="ez-g2"><button type="button" class="ez-go" data-ez-save="join">이어서 더하기</button>${pill('따로 남기기','data-ez-save="new"')}</div>`:`<button type="button" class="ez-go ez-save" ${after?'data-ez-save=""':'data-ez-start'}${ez.items.length?'':' disabled'}>${after?'저장':'운동 시작'}</button>`;
const pastChips=(ps,ez)=>ps.length?`<section><h3>지난번처럼</h3><div class="ez-g3">${ps.map(p=>pill(esc(p.label),`data-ez-from="${esc(p.key)}"`,ez.from===p.key)).join('')}</div></section>`:'';
const firstHTML=(s,ez,title)=>sheet(title,`${camHTML('운동 기구나 운동 앱 화면')}<div class="ez-quick">${QUICK.map(([n,l],i)=>`<button type="button" data-ez-quick="${i}"><i>${exArtHTML(resolveExercise(n||'벤치프레스'),'ex-art-md',{fallback:true})}</i>${l||n}</button>`).join('')}</div>${pastChips(picks(s),ez)}<button type="button" class="ez-t ez-mid" data-ez-add>다른 운동 찾기</button>`);
const timedHTML=(s,ez,it,title)=>{const url=wpic(s),pil=PIL.some(([id])=>id===it.exerciseId);return sheet(title,`${url?`<img class="ez-ph" src="${url}" alt="찍은 사진">`:''}<div class="ez-ex1">${exArtHTML(exOf(it.exerciseId)||it,'ex-art-md',{fallback:true})}<b>${pil?'필라테스':esc(it.name)}${it.km?` ${fmt(it.km)}km`:''}</b>${txt('바꾸기','data-ez-restart')}</div>${pil?`<div class="ez-g2">${PIL.map(([id,l])=>pill(l,`data-ez-pil="${id}"`,id===it.exerciseId)).join('')}</div>`:''}<section><div class="ez-lh"><h3>얼마나 했어요?</h3>${stepper(it.min,'분','min="0','시간')}</div><div class="ez-g4">${[30,40,50,60].map(m=>pill(m===60?'1시간':`${m}분`,`data-ez-dur="${m}"`,it.min===m)).join('')}</div></section><section><h3>어땠어요?</h3><div class="ez-g3">${FEEL2.map(([v,l])=>pill(l,`data-ez-feel="0|${v}"`,it.feel===v)).join('')}</div></section>${saveHTML(ez)}`)};
const SHOT_ASK='(운동 사진) 이 사진의 운동을 운동 기록 하나로 적어 줘. 러닝머신·자전거 계기판, 시계, 운동 앱 화면이면 보이는 시간(minutes)·거리(km)만 그대로 옮겨. 운동 기구만 보이면 그 기구로 하는 가장 흔한 운동 하나를 "sets":3으로만 적고 무게·횟수·시간은 넣지 마. 안 보이는 숫자는 짐작하지 마. 운동 사진이 아니면 코드 없이 한 줄로 말해 줘.';
async function askWorkout(s,data){
 if(!s||$s.quickWorkout!==s||$s.ezBusy===s)return;const ez=ezOf(s);
 $s.ezWpic={s,url:`data:image/jpeg;base64,${data}`};$s.ezBusy=s;$f.render();
 try{
  await fullDB();const d=new Date(),pad=n=>String(n).padStart(2,'0');
  const r=await aiRequest('converse',{messages:[{role:'user',text:SHOT_ASK}],images:[{media_type:'image/jpeg',data}],context:`지금은 운동 대화예요.\n${aiContextText($s.db)}\n${chatContext($s.db,$f.today())}`.slice(0,6000),today:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,now:`${pad(d.getHours())}:${pad(d.getMinutes())}`});
  if(!r?.refunded)usePhoto();if($s.quickWorkout!==s)return;
  const msg=replyToMsg(r.text,$s.db),list=(msg.cards||[]).filter(c=>c.type==='workout').flatMap(c=>c.parsedData?.exercises||[]).filter(e=>exOf(e.exerciseId));
  if(!list.length){$s.ezWpic=null;$f.toast(msg.cards?.length?'어떤 운동인지 못 알아봤어요. 그림에서 골라 주세요.':msg.text);return}
  sayItems(s,list);const one=ez.items.length===1&&ez.items[0];if(one?.cardio){one.simple=true;one.min??=30}
 }catch(e){if($s.quickWorkout===s){$s.ezWpic=null;$f.toast(e.message||'사진을 읽지 못했어요.')}}
 finally{if($s.ezBusy===s)$s.ezBusy=null;if($s.quickWorkout===s)$f.render()}
}
function workoutHTML(s){
 const ez=ezOf(s);
 if(ez.add?.ss&&!ez.add.span)ez.add=null; // 6.13 때 고르던 중이던 창
 if(ez.add)return addHTML(s,ez);
 if(ez.going||liveActive(s,$s.db))return liveHTML(s,ez);
 const past=s.date!==$f.today(),tab=past?'after':ez.tab,after=tab==='after',ps=picks(s),title=past?`${Number(s.date.slice(5,7))}/${Number(s.date.slice(8))} 운동 기록`:'운동 기록',g=camGate();
 if($s.ezBusy===s)return sheet(title,`<figure class="scan-frame ez-ptag"><img class="ez-ph" src="${wpic(s)}" alt="AI가 보는 사진"></figure><p class="ez-wait" role="status">운동을 읽는 중…</p>`,{sw:false});
 if(!ez.items.length)return firstHTML(s,ez,title);
 if(ez.items.length===1&&ez.items[0].simple)return timedHTML(s,ez,ez.items[0],title);
 return sheet(title,`${wpic(s)?`<img class="ez-ph" src="${wpic(s)}" alt="찍은 사진">`:''}${/* 6.7.1 대표님 목업: 자세히처럼 날짜·헬스장 줄(헬스장은 바로 바꾸기) */(()=>{const gyms=$s.db.settings?.gyms||[],dt=`<span>${past?'':'오늘 '}${Number(s.date.slice(5,7))}/${Number(s.date.slice(8))}</span>`;if(s.gymAdding)return `<div class="ez-when">${dt}</div>${gymAddHTML(s)}`;return gyms.length?`<label class="ez-when ez-gym">${dt}<select data-q-work="gymName" aria-label="헬스장"><option value="">헬스장 미지정</option>${gyms.map(g=>`<option ${g===s.gymName?'selected':''}>${esc(g)}</option>`).join('')}<option value="__new__">＋ 새 헬스장 추가</option></select></label>`:`<div class="ez-when">${dt}<button type="button" class="ez-t" id="q-gym-add-open">＋ 헬스장 추가</button></div>`})()}${past?'':`<div class="ez-g2">${pill('지금 하는 중','data-ez-tab="live"',!after)}${pill('끝난 운동','data-ez-tab="after"',after)}</div>`}
 ${pastChips(ps,ez)}
 <section><h3>${after?'종목':'오늘 할 종목'}</h3><div class="ez-list">${ez.items.map((it,i)=>`<div class="ez-ex"><div class="ez-ex1">${exArtHTML(exOf(it.exerciseId)||it,'ex-art-md',{fallback:true})}<button type="button" class="ez-name" data-ez-know="${i}" aria-expanded="${!!it.know}">${esc(it.name)}${it.km?` ${fmt(it.km)}km`:''}${after?ssPastTag(ez,it):''}</button>${it.cardio?stepper(it.min,'분',`min="${i}`,'시간'):stepper(it.sets,'세트',`sets="${i}`,'세트')}</div>${/* 6.8.0 대표님: 간편에서도 이름을 누르면 사용법·영상·바꿔 할 운동 */it.know?knowHTML(exOf(it.exerciseId)||it.exerciseId,esc).replace('<details class="ex-know">','<details class="ex-know" open>').replace(/data-q-ex="/g,`data-ez-swap="${i}|`):''}${after&&!it.cardio?`${it.open?it.said?saidRow(it,i):weightRow(it,i):''}<div class="${it.open?'ez-g4':'ez-g5'}">${feels(`data-ez-feel="${i}|`,it.feel)}${it.open?'':pill('＋ 중량',`data-ez-open="${i}"`)}${ssKin(ez,it).length?pill('풀기',`data-ez-sscut="${i}"`,false,'ez-ssp'):pill('슈퍼세트',`data-ez-ss="${i}"`,false,'ez-ssp')}</div>`:''}</div>`).join('')}<div class="vo-s vo-add"><button type="button" class="ez-row ez-plus" data-ez-add><i aria-hidden="true">＋</i><b>종목 추가</b></button><button type="button" class="ez-r ez-shot${g.why?' off':''}" data-ez-cam${g.off} aria-label="찍어서 추가">${CAM}</button>${micHTML('workout')}</div></div></section>
 ${saveHTML(ez,after)}
 <button type="button" class="ez-t ez-mid" id="q-rest">오늘은 의도적 휴식</button>`);
}
/* 6.3.1 간편에도 같은 마일로 한 줄(자세히와 같은 계산, 첫 세트 전에만) */
const ezGoal=(s,x)=>miloLine($s.db,{...s,exerciseId:x.exerciseId,machineId:x.machineId||'',name:x.name});
/* 6.17.0 마일로 코칭: 자세히와 같은 계산. 남은 세트는 이 종목에 정한 세트 수로 */
const ezTip=(s,ez,mode)=>{const x=s.sets.at(-1),it=x&&ez.items.find(i=>same(x,i)),cur=ez.items[ez.cur];return it?setTipHTML($s.db,s,{left:it.sets-doneOf(s,it).length,same:cur===it,cur:it.w,mode,canW:!!it.open&&!it.said&&(it.u||'kg')===(x.unit||'kg')}):''};
const ssTag=(s,x)=>{const k=ssActive(s.ss).findIndex(m=>m.exerciseId===x.exerciseId);return k<0?'':`<span class="ss-tag">${LETTERS[k]}${x.ssLabel?` ${x.ssLabel}`:''}</span>`};
/* 6.14.0 지난 운동에서 묶은 종목: ssKey 같은 줄끼리 한 묶음, ssOn은 같이 한 세트 자리 */
const ssKin=(ez,it)=>it.ssKey?ez.items.filter(x=>x!==it&&x.ssKey===it.ssKey):[];
const ssOnOf=it=>(it.ssOn||[]).filter(k=>k<it.sets);
const ssPastTag=(ez,it)=>{const kin=ssKin(ez,it),base=kin.find(x=>x.ssBase);return kin.length?`<span class="ss-tag">⇄ ${it.ssBase?ssRange(ssOnOf(it)):esc(josa((base||kin[0]).name,'과','와'))}</span>`:''};
function liveHTML(s,ez){
 const it=ez.items[ez.cur];saidNow(s,it);const n=it?doneOf(s,it).length:0,full=!it||n>=it.sets,allDone=ez.items.every(x=>doneOf(s,x).length>=x.sets),md=restMode($s.db),t=s.rest?restTimerHTML(s,md,s.restCfg||''):null;
 const cell=(x,i,k,done)=>{const d=done[k];return `<button type="button" class="ez-c${d?' d':i===ez.cur&&k===done.length?' n':''}" data-ez-cell="${i}|${k}" aria-label="${esc(x.name)} ${k+1}세트${d?' 고치기':''}">${d?d.timed?minT(d):isBlankSet(d)?feelText(d.rpe):`${fmt(d.weight)}×${d.reps}`:x.cardio?minT(x):k+1}</button>`};
 const card=(x,i)=>{const done=doneOf(s,x),cur=i===ez.cur,fix=ez.fix?.i===i?done[ez.fix.k]:null;return `<div class="ez-lv${cur?' cur':''}"><div class="ez-ex1" data-ez-cur="${i}">${exArtHTML(exOf(x.exerciseId)||x,'ex-art-md',{fallback:true})}<b>${ssTag(s,x)}${esc(x.name)}</b>${cur&&!x.cardio?txt(x.open?'중량 접기':'＋ 중량 · 횟수',`data-ez-open="${i}"`):''}</div><div class="ez-cells">${Array.from({length:Math.max(x.sets,done.length)},(_,k)=>cell(x,i,k,done)).join('')}${cur&&!x.cardio?`<button type="button" class="ez-c m" data-ez-more="${i}" aria-label="세트 늘리기">+</button>`:''}</div>${fix?`<div class="ez-fix"><b>${ez.fix.k+1}세트 고치기</b>${fix.timed?'':`<div class="ez-g3">${feels('data-ez-fixfeel="',fix.rpe)}</div>`}<input id="ez-memo" class="xs-input" maxlength="60" autocomplete="off" aria-label="이 세트 메모" placeholder="이 세트 메모" value="${esc(fix.note||'')}"><div class="ez-fixb">${txt('지우기','data-ez-fixdel')}${txt('닫기','data-ez-fixx')}</div></div>`:cur&&!full?`${!done.length&&!x.cardio?ezGoal(s,x):''}${x.open&&!x.cardio?weightRow(x,i):''}${x.cardio?stepper(x.min,'분',`min="${i}`,'시간'):`<div class="ez-g3">${feels(`data-ez-feel="${i}|`,x.feel)}</div>`}`:''}</div>`};
 const go=allDone||!it?`<button type="button" class="rt-fire rt-done" id="${(s.sets||[]).length?'q-end':'ez-none'}"><b>운동 종료</b></button>`:`<button type="button" class="rt-fire rt-done" id="ez-done"><b><span aria-hidden="true">💪</span> ${it.cardio?`${minT(it)} 완료`:`${n+1}세트 완료`}</b><span>${esc(it.name)}${it.cardio?'':` · ${it.open&&it.w!=null&&it.r!=null?`${fmt(it.w)}${unitT(it.u)} × ${it.r}회 · `:''}${feelText(it.feel)}`}</span></button>`;
 const LH=(s.sets||[]).length?liveHeadHTML(s,tipChipHTML(tipOn($s.db))):'',E=LH.indexOf('<button type="button" class="live-end-bar"'),head=LH?(E<0?LH:LH.slice(0,E)):'<div class="sheet-head"><h2>운동 중</h2><button class="close" id="close" aria-label="닫기">×</button></div>';
 return sheet('운동 기록',`<div class="rt-stick"><div class="ez-lh"><b>${esc(it?.name||'')}</b>${/* 6.13.2 대표님: 간편에도 간단한 슈퍼세트 */s.ss?'<button type="button" class="q-pill ss-chip" data-ss-off>⇄ 풀기</button>':it&&!it.cardio&&!full?'<button type="button" class="q-pill ss-chip" data-ez-ss>⇄ 슈퍼세트</button>':''}${modeSeg(true)}</div>${t?`<section class="rt-top rt-top2${md==='off'?' off':''}">${t.bar}${t.timeCfg}</section>${ezTip(s,ez,md)}`:''}</div><div class="ez-lvs">${ez.items.map(card).join('')}<div class="vo-s vo-add"><button type="button" class="ez-row ez-plus" data-ez-add><i aria-hidden="true">＋</i><b>종목 추가</b></button>${micHTML('workout')}</div></div><div class="rt-go-row">${t&&md!=='off'?`<button type="button" class="rt-stop" data-rest-stop><span aria-hidden="true">${s.rest.stop?'▶':'⏹'}</span>${s.rest.stop?'휴식 재개':'휴식 종료'}</button>`:''}${go}<button type="button" class="rt-other2" data-ez-next><span aria-hidden="true">🔄</span>다른 운동</button></div>`,{kind:'live-sheet',head});
}
const PARTS=['자주','가슴','등','어깨','하체','팔','복근','유산소'],ARM=new Set(['팔','이두','삼두','전완']);
const FIRST=['바벨 백스쿼트','레그프레스','벤치프레스','랫풀다운','시티드 로우','숄더프레스','덤벨 사이드 레터럴 레이즈','케이블 푸시다운','걷기','달리기'];
function addList(s){
 const all=$f.allExercises(),a=s.ez.add,q=String(a.q||'').replace(/\s+/g,'').toLowerCase();
 if(q)return all.filter(x=>[x.name,...(x.aliases||[])].some(n=>String(n).replace(/\s+/g,'').toLowerCase().includes(q))).slice(0,30);
 const use=new Map();for(const w of $s.db.workouts||[])if(!w.planned)for(const e of w.exercises||[])if(e.exerciseId)use.set(e.exerciseId,(use.get(e.exerciseId)||0)+1);
 const cnt=x=>use.get(x.id||x.name)||0,first=x=>{const i=FIRST.findIndex(n=>n.replace(/\s/g,'')===x.name.replace(/\s/g,''));return i<0?99:i};
 if(a.part==='자주'){const m=all.filter(cnt).sort((x,y)=>cnt(y)-cnt(x)).slice(0,12);return m.length>=4?m:[...m,...all.filter(x=>!cnt(x)&&first(x)<99).sort((x,y)=>first(x)-first(y))]}
 return all.filter(x=>a.part==='유산소'?x.kind==='cardio'&&x.part==='유산소':x.kind!=='cardio'&&(a.part==='팔'?ARM.has(x.part):x.part===a.part||(x.alsoParts||[]).includes(a.part))).sort((x,y)=>cnt(y)-cnt(x)||first(x)-first(y)).slice(0,40);
}
/* 슈퍼세트로 묶을 때: 오늘 할 종목을 맨 앞에, 하던 종목·유산소는 빼고 */
const ssBaseOf=ez=>ez.items[ez.add.base],ssSpanOf=(s,ez,it)=>{const live=ez.going||liveActive(s,$s.db),done=live?doneOf(s,it).length:it.sets;return {done,live,total:Math.max(it.sets,done),more:false,rest:live&&!!s.rest&&s.sets.at(-1)?.exerciseId===it.exerciseId}};
const ssPicked=ez=>[...new Set(ez.add.pick.map(k=>k.split('\u0001')[0]))];
const ssList=s=>{const ez=s.ez,cur=ssBaseOf(ez)?.exerciseId,today=!ez.add.q&&ez.add.part==='자주'?ez.items.map(i=>exOf(i.exerciseId)).filter(Boolean):[];return [...new Set([...today,...addList(s)])].filter(x=>x.kind!=='cardio'&&(x.id||x.name)!==cur)};
const addRows=s=>{const use=new Map();for(const w of $s.db.workouts||[])if(!w.planned)for(const e of w.exercises||[])if(e.exerciseId)use.set(e.exerciseId,(use.get(e.exerciseId)||0)+1);
 /* 6.9.4 대표님: 이 헬스장에서 같은 운동을 여러 기구로 했으면 기구별로 따로 줄(간편엔 방식 칸이 없어 기구만) */const cb=useCombos($s.db,s.gymName,$s.sharedCatalog?.machineAlias||{});
 return (s.ez.add.ss?ssList(s):addList(s)).flatMap(x=>{const id=x.id||x.name,ms=x.kind==='cardio'?[]:[...new Set([...(cb.get(id)?.values()||[])].map(c=>c.mid))].slice(0,3);return ms.length>1?ms.map(mid=>({x,id,mid,key:`${id}\u0001${mid}`,split:true})):[{x,id,mid:x.kind==='cardio'?'':lastMachineId($s.db.workouts,id,s.gymName)||homeDb(x),key:id}]}).map(({x,id,mid,key,split})=>{const on=s.ez.add.pick.includes(key),m=mid?findMachine($s.db,$s.sharedCatalog,mid,{...s,exerciseId:id,machineId:mid}):null;return `<button type="button" class="ez-row ez-pick${on?' on':''}" data-ez-pick="${esc(key)}" aria-pressed="${on}">${exArtHTML(x,'ex-art-md',{fallback:true})}<span class="ez-nm"><b>${esc(x.name)}</b>${/* 6.9.4 자세히와 같은 태그(머신은 쓰던 기구의 제조사) */tagsHTML(exerciseTags(x,{machine:m,often:(use.get(id)||0)>=3,split}))}</span><i aria-hidden="true">${on?'✓':''}</i></button>`}).join('')||'<p class="ez-wait">찾는 종목이 없어요</p>'};
const addHTML=(s,ez)=>sheet(ez.add.ss?'함께 할 종목':'종목 추가',`${txt('‹ 돌아가기','data-ez-addx')}${ez.add.ss?ssGridHTML(ez.add.span,ssSpanOf(s,ez,ssBaseOf(ez)),ssBaseOf(ez).name,ssPicked(ez).map(id=>({id,name:exOf(id)?.name||''}))):''}<input type="search" id="ez-ex-q" autocomplete="off" placeholder="종목 검색" aria-label="종목 검색" value="${esc(ez.add.q||'')}"><div class="ez-g4">${PARTS.filter(p=>!ez.add.ss||p!=='유산소').map(p=>pill(p,`data-ez-part="${p}"`,!ez.add.q&&ez.add.part===p)).join('')}</div><div class="ez-list" id="ez-ex-hits">${addRows(s)}</div><button type="button" class="ez-go ez-save" data-ez-addok${ez.add.pick.length&&(!ez.add.ss||ez.add.span.sel.some(Boolean))?'':' disabled'}>${ez.add.pick.length?ez.add.ss?ssPlanLabel(ez.add.span,ssSpanOf(s,ez,ssBaseOf(ez))):`${ez.add.pick.length}개 추가`:'종목을 골라 주세요'}</button>`,{sw:false});

function setRow(s,it,k=doneOf(s,it).length,feel=it.feel){
 const item=exOf(it.exerciseId);if(!item)throw Error('종목을 다시 선택해 주세요.');
 const base={id:uid(),exerciseId:it.exerciseId,machineId:it.machineId||'',completedAt:!s.ez?.going&&s.sayAt?.startsWith(s.date)?s.sayAt:quickTime(s.date)},p=it.said?.[k];
 if(it.cardio)return {...base,timed:true,machineId:'',exercise:structuredClone(item),durationMin:it.min,distanceKm:it.km||null,effort:it.simple?feel:null,avgHr:null,sessionType:'',note:''};
 const m=findMachine($s.db,$s.sharedCatalog,it.machineId,{...s,exerciseId:it.exerciseId,machineId:it.machineId}),w=it.open?(p||it).w:null,r=it.open?(p||it).r:null,u=w==null?'kg':(p||it).u,lv=w!=null&&u==='level'?levelToKg(m||{},w):null;
 return {...base,exercise:{...structuredClone(item),...(perSideFor(m,item)?{weightBasis:'per-hand',handCount:2,...(pairLever(m)?{oneLever:true}:{})}:{})},weight:w,reps:r,unit:u,type:p?.warm?'웜업':'본세트',easy:true,rpe:feel,...(lv?{levelKg:lv.kg,...(lv.est?{levelEst:true}:{})}:{})};
}
const storeLive=s=>{if(!s.sets.length){$s.db=$f.save({...$s.db,workouts:$s.db.workouts.filter(w=>w.id!==s.workoutId)});s.workoutId=null;s.rest=null;s.next=null;$f.syncRestNotice(s);return}const w=quickWorkoutRecord(s,$s.db);$s.db=$f.save({...$s.db,workouts:s.workoutId?$s.db.workouts.map(x=>x.id===s.workoutId?w:x):[...$s.db.workouts,w]});s.workoutId=w.id};
/* 6.13.2 간편 슈퍼세트. 6.14.0 몇 번째 세트부터 같이 했는지 골라서(지난 운동은 표시만, 실시간은 이미 한 짝을 적고 남은 차례로) */
function ssPair(s,ez,it){
 const o=ssSpanOf(s,ez,it),{span}=ez.add,plan=ssPlan(span,ssPicked(ez),o),rows=doneOf(s,it),pair=[],n=plan.on.length;
 for(const k of ez.add.pick){const [id,mid]=k.split('\u0001');if(id===it.exerciseId||pair.some(x=>x.exerciseId===id))continue;
  const left=o.live?(plan.now.includes(id)?1:0)+plan.future.length:n,did=n-left;
  let x=ez.items.find(i=>i.exerciseId===id&&(mid==null||i.machineId===mid));const old=!!x;
  if(!x){x=itemOf(id,{machineId:mid,sets:n});if(!x)continue;ez.items.splice(ez.items.indexOf(it)+1+pair.length,0,x)}
  if(o.live)for(const k of plan.past.slice(0,did)){const at=rows[k];s.sets.splice(s.sets.indexOf(at)+1+pair.length,0,{...setRow(s,x,0),completedAt:at.completedAt,ss:true})}
  if(old)x.sets=Math.min(20,Math.max(x.sets,o.live?doneOf(s,x).length+left:n));
  pair.push(x)}
 ez.add=null;ez.fix=null;ez.cur=ez.items.indexOf(it);if(!pair.length||!n)return;
 if(!o.live){const used=new Set(ez.items.map(x=>x.ssKey)),key='ABCDEFGHIJKLMNOPQRST'.split('').find(c=>!used.has(c));[it,...pair].forEach((x,i)=>Object.assign(x,{ssKey:key,ssBase:!i,ssOn:i?plan.on.map((_,q)=>q):plan.on}));return}
 for(const k of plan.past)rows[k].ss=true;
 it.ssLabel=n<o.total?ssRange(plan.on):'';const members=[it,...pair].map(x=>({exerciseId:x.exerciseId,machineId:x.machineId}));
 s.ssGroups=ssGroupsWith(s.ssGroups||{},{members});s.ssRoundEnd=false;if(plan.past.length)storeLive(s);
 if(plan.now.length||plan.future.length){const r=ssBegin(members,plan);s.ss=r.ss;if(plan.now.length){ez.cur=ez.items.findIndex(x=>x.exerciseId===r.next);s.rest=null;s.next=null;$f.syncRestNotice(s)}}
 nextOf(s,ez);
}
/* 묶은 종목의 세트를 마친 뒤: 이번 라운드에 남은 종목이 있으면 쉬지 않고 그 종목으로. 세트를 다 한 종목은 묶음에서 빠진다 */
function ssTurn(s,ez,it,full){
 const ss=s.ss;if(!ssActive(ss).some(m=>m.exerciseId===it.exerciseId))return null;
 const left=ssActive(ss).some(m=>m.exerciseId!==it.exerciseId&&!ss.done.includes(m.exerciseId)&&!ss.skip.includes(m.exerciseId)),r=(full?ssEnd:ssAfterSet)(ss,it.exerciseId),j=ez.items.findIndex(x=>x.exerciseId===r.next&&doneOf(s,x).length<x.sets);
 s.ss=r.ss;s.ssRoundEnd=r.roundEnd&&!!r.ss;/* 묶음이 끝나도 이번 라운드에 남은 짝 세트까지는 같이 한 것 */s.ssTail=r.single&&left?r.next:'';if(j>=0)ez.cur=j;return left&&j>=0?{gap:ss.gap}:null;
}
const nextOf=(s,ez)=>{const it=ez.items[ez.cur];if(s.rest)s.next=it?{exerciseId:it.exerciseId,machineId:it.machineId||'',weight:null,reps:null,unit:'kg',kind:'main',side:'both',easy:true}:null};
function saveAfter(s,how){
 const ez=s.ez,rows=ez.items.flatMap(it=>Array.from({length:it.cardio?1:it.sets},(_,k)=>({...setRow(s,it,k),...(ssKin(ez,it).length&&ssOnOf(it).includes(k)?{ss:true}:{})}))),ssGroups=Object.fromEntries(ez.items.filter(it=>ssKin(ez,it).length).map(it=>[it.exerciseId,it.ssKey]));if(!rows.length)throw Error('종목을 하나 이상 골라 주세요.');
 const day=($s.db.workouts||[]).filter(w=>w.date===s.date&&!w.planned&&!w.rest),old=day.find(w=>(w.exercises||[]).some(e=>ez.items.some(it=>it.exerciseId===e.exerciseId)));
 if(old&&!how){ez.dup={id:old.id,name:old.exercises.find(e=>ez.items.some(it=>it.exerciseId===e.exerciseId)).name};$f.render();return}
 const now=new Date().toISOString(),rec=quickWorkoutRecord({...s,workoutId:null,sets:rows,ssGroups},$s.db),join=how==='join'&&day.find(w=>w.id===ez.dup?.id);
 if(join){const ex=structuredClone(join.exercises);/* 이어 붙일 때 원래 있던 묶음 글자와 겹치지 않게 */const letters={},twin=e=>ex.find(x=>x.kind!=='cardio'&&x.exerciseId===e.exerciseId&&(x.machineId||'')===(e.machineId||'')&&(x.variant||'')===(e.variant||''));for(const e of rec.exercises)if(e.supersetGroup)letters[e.supersetGroup]||=twin(e)?.supersetGroup;for(const g in letters)letters[g]||='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c=>!ex.some(x=>x.supersetGroup===c)&&!Object.values(letters).includes(c));for(const e of rec.exercises){if(e.supersetGroup)e.supersetGroup=letters[e.supersetGroup];const o=e.kind!=='cardio'&&ex.find(x=>x.kind!=='cardio'&&x.exerciseId===e.exerciseId&&(x.machineId||'')===(e.machineId||'')&&(x.variant||'')===(e.variant||''))/* 6.10.5 덱스 5차 12: 방식(그립)이 다른 줄에는 합치지 않음 */;if(o){if(e.supersetGroup){if(o.supersetGroup&&!o.sets.some(x=>x.ss))o.sets.forEach(x=>{x.ss=true});o.supersetGroup=e.supersetGroup}o.sets=[...o.sets,...e.sets]}else ex.push(e)}
  const w=cleanWorkout({...join,exercises:ex,updatedAt:now});$s.db=$f.save({...$s.db,workouts:$s.db.workouts.map(x=>x.id===w.id?w:x)})}
 else $s.db=$f.save({...$s.db,workouts:[...$s.db.workouts,rec.planned?rec:{...rec,finishedAt:now}]});
 $s.quickWorkout=null;$s.sheetDirty=false;$s.modal=null;$f.render();$f.recordHint();$f.toast(rec.planned?'예정으로 넣었어요.':'운동을 기록했어요. 잘했어요!');
}
// 실시간을 '자세히'로: 다음 세트 칸을 지난 무게·횟수로 채워 넘긴다
function toDetail(s){
 s.detail=true;const ez=s.ez,on=ez&&(ez.going||liveActive(s,$s.db));/* 6.10.15 시작 전이라도 직접 고른 종목이 있으면 자세히에서 다시 묻지 않는다(지난 운동이 알아서 채운 목록은 그대로 첫 화면부터) */if(!ez||!on&&!(ez.items.length&&!ez.from))return;
 const it=ez.items[ez.cur],last=s.sets.at(-1);s.live=on||(s.date===$f.today()&&ez.tab==='live');s.queue=ez.items.filter(x=>x!==it&&!doneOf(s,x).length).map(x=>x.exerciseId);if(!it)return;
 const ps={...s,exerciseId:it.exerciseId,machineId:it.machineId||''},f=prefillFor(ps,$s.db,{warm:false,lastSession,machineUnit:findMachine($s.db,$s.sharedCatalog,it.machineId,ps)?.unit||''}),own=it.open&&it.w!=null,blank=s.sets.some(x=>x.easy&&x.exerciseId===it.exerciseId),v={weight:own?it.w:blank?null:f.weight??exOf(it.exerciseId)?.defaultWeight??null,reps:it.open&&it.r!=null?it.r:f.reps??10,unit:own?it.u:f.unit||'kg'};ez.fill={...v,id:it.exerciseId};
 if(last&&s.rest){s.exerciseId=last.exerciseId;s.machineId=last.machineId||'';s.next={...defaultNext({...s,exerciseId:it.exerciseId,machineId:it.machineId||'',...v},{lastSession,db:$s.db}),...v};s.restPanel='main'}
 else{Object.assign(s,{exerciseId:it.exerciseId,machineId:it.machineId||'',...v,editing:true,editIndex:-1})}
}
function toEasy(s){
 const typed=s.editing?{exerciseId:s.exerciseId,machineId:s.machineId,weight:s.weight,reps:s.reps,unit:s.unit}:s.next,was=s.ez?.fill;
 s.detail=false;s.ssPick=null;s.restPick=false;s.restPanel='main';s.restCfg='';s.editing=false;s.editIndex=-1;const ez=ezOf(s);if(!(s.sets||[]).length){if(s.live){ez.tab='live'}s.exerciseId='';return}
 /* 6.10.5 덱스 5차 11: 같은 종목의 다른 기구가 있으면 기구까지 맞춰 찾는다 */const id=s.next?.exerciseId||s.exerciseId,mid=(s.next?.exerciseId?s.next.machineId:s.machineId)||'',i=[ez.items.findIndex(x=>x.exerciseId===id&&(x.machineId||'')===mid),ez.items.findIndex(x=>x.exerciseId===id)].find(n=>n>=0)??-1;if(i>=0)ez.cur=i;
 /* 자세히에서 직접 바꾼 무게·횟수는 들고 온다(지난 기록으로 채워진 값 그대로면 빈칸 유지) */const it=ez.items[ez.cur];
 if(it&&!it.cardio&&typed?.weight!=null&&typed.exerciseId===it.exerciseId&&(typed.machineId||'')===(it.machineId||'')&&!typed.easy&&!(was&&was.id===it.exerciseId&&Number(was.weight)===Number(typed.weight)&&Number(was.reps)===Number(typed.reps)))Object.assign(it,{open:true,w:Number(typed.weight)||0,r:Number(typed.reps)||null,u:typed.unit||'kg'});
 ez.fill=null;nextOf(s,ez);
}
const fillWeight=(s,it)=>{if(it.w!=null||it.r!=null)return;const ps={...s,exerciseId:it.exerciseId,machineId:it.machineId||''},f=prefillFor(ps,$s.db,{warm:false,lastSession,machineUnit:findMachine($s.db,$s.sharedCatalog,it.machineId,ps)?.unit||''});it.w=f.weight??null;it.r=f.reps??null;it.u=f.unit||'kg'};

// ── 누르기
export const EZ_VOICE={rowOf:x=>aiRow(x),easy:(s,list)=>sayItems(s,list)};
export function easyClick(t){
 const d=t.dataset||{};
 if(d.ezAccount){if((d.ezAccount==='easy')!==easyOn()){$s.db=$f.save(withPrefs($s.db,{inputMode:d.ezAccount}));if(d.ezAccount==='easy'&&$s.quickWorkout?.detail)toEasy($s.quickWorkout);$f.render()}return true}
 if(!easyOn())return false;
 if(d.ezMode){const easy=d.ezMode==='1';if($s.modal==='body'){$s.bodyDetail=!easy;if(easy)$s.bodyKind=null}else if($s.modal==='quick-meal'){const m=$s.quickMeal;m.detail=!easy;/* 6.10.15 간편에서 이미 보고 있던 '언제'를 자세히에서 다시 묻지 않는다(바꾼 날짜·시각은 그대로) */if(!easy&&!m.when){m.when=m.date===$f.today()&&!m.ezTouched?'now':'past';m.whenPicked=true}}else if($s.quickWorkout)(easy?toEasy:toDetail)($s.quickWorkout);$f.render();return true}
 if(mode()!=='easy')return false;
 if(d.ezWhy){$f.toast(d.ezWhy);return true}
 if(d.ezLogin!==undefined){openAuth('pick');return true}
 if($s.modal==='body'){if(!d.ezWt)return false;const i=document.querySelector('#body-form [name="weight"]'),v=Number(i.value||$s.lastScaleW()||60)+Number(d.ezWt);i.value=v.toFixed(1);$s.sheetDirty=true;$s.dirtyModal='body';return true}
 if($s.modal==='quick-meal')return mealClick(t,d,$s.quickMeal);
 return workoutClick(t,d,$s.quickWorkout);
}
function mealClick(t,d,s){
 const again=()=>{$f.render();return true};
 if(d.ezWhen!==undefined){s.ezWhen=!s.ezWhen;return again()}
 if(d.ezCam!==undefined){openSnapCamera(file=>onPhoto(file,s),{title:'음식이 다 보이게',album:true});return true}
 if(d.ezAlbum!==undefined){pickAlbum(s);return true}
 if(d.ezPast!==undefined){s.ezPast=!s.ezPast;return again()}
 if(d.ezAgain){const g=pastMeals($s.db.meals||[],s.date,s.time,{limit:12}).find(x=>x.key===d.ezAgain);if(g){/* 6.7.1 담은 뒤에도 더하기 */if(!s.rows.length)$s.ezPic=null;s.rows=[...s.rows,...g.items.map(m=>rowOf(m))];s.ezAdded=[...(s.ezAdded||[]),g.key];s.ezPast=false}return again()}
 if(d.ezCat!==undefined){s.ezCat=d.ezCat;const b=document.getElementById('ez-hits');if(b)b.innerHTML=foodHits(s.ezQ);return true}
 if(d.ezSv){const [i,q]=d.ezSv.split('|').map(Number),r=s.rows[i];/* 2026-12-25 치킨 1마리·반 마리·순살·윙봉 — 고른 양이 '보통' */if(r){r.ezBase=q;r.ezK=1;r.servingQty=q}return again()}
 if(d.ezVar){const k=d.ezVar.indexOf('|'),i=Number(d.ezVar.slice(0,k)),f=findFoodDB(d.ezVar.slice(k+1)),r=s.rows[i];if(f&&r)s.rows[i]={...r,dbWas:undefined,...f,servingQty:r.servingQty,ezBase:r.ezBase,ezK:r.ezK,ez:true};if(f&&r?.amts){/* 6.18.0 크기·도우를 바꾸면 양 버튼도 그 피자 값으로 */const n=s.rows[i];s.rows[i]={...aiRow({...brandAmounts({...n,...foodValues(n)},f,{...r,spot:[50,50,1],qtySaid:false}),ask:false}),...f,foodId:f.id,servingQty:undefined};const b=s.rows[i];b.servingQty=b.ezBase;if(r.spot)b.spot=r.spot}return again()}
 if(d.ezPor){const [i,k]=d.ezPor.split('|').map(Number),r=s.rows[i];if(r){r.ezK=k;r.servingQty=sized(r,k)}return again()}
 if(d.ezAmt||d.ezKind){const [i,j]=(d.ezAmt||d.ezKind).split('|').map(Number),r=s.rows[i];if(r){const x=(d.ezAmt?pickAmount:pickKind)({...r,...foodValues(r)},j);rememberPick(x,cloudState.user?.uid||'');s.rows[i]=aiRow(x)}return again()}
 if(d.ezSwap!==undefined){const i=Number(d.ezSwap),was=s.rows[s.ezSwap];if(was)was.ask=false;s.ezSwap=s.ezSwap===i?null:i;s.ezQ='';$f.render();/* 6.18.0 양을 고르러 연 것이라 자판은 올리지 않는다 */if(!s.rows[i]?.amts)document.getElementById('ez-food-q')?.focus();return true}
 if(d.ezUndb!==undefined){const i=Number(d.ezUndb),r=s.rows[i];if(r?.dbWas){const x=undoDB({...r,servingQty:r.ezBase});s.noDB=[...(s.noDB||[]),x.name];s.rows[i]={...rowOf(x),source:'ai-reviewed',ezK:r.ezK,...(x.alts?{alts:x.alts}:{}),...(r.spot?{spot:r.spot}:{})};s.rows[i].servingQty=sized(s.rows[i],r.ezK)}s.ezSwap=null;return again()}
 if(d.ezDrop!==undefined){s.rows.splice(Number(d.ezDrop),1);s.ezSwap=null;return again()}
 if(d.ezFood!==undefined){const f=foodHitList(s.ezQ)[Number(d.ezFood)],i=s.ezSwap,r=s.rows[i];if(f&&i==null){if(!s.rows.length)$s.ezPic=null;s.rows.push({...rowOf(swapItem({servingQty:1,servingUnit:''},f)),source:f.source||'food-db'});$s.sheetDirty=true}if(f&&r){const x=swapItem({...r,...foodValues(r)},f);s.rows[i]={...rowOf(x),source:f.source||'food-db',...(r.spot?{spot:r.spot}:{})}}s.ezSwap=null;s.ezQ='';return again()}
 if(d.ezAlt!==undefined){const i=s.ezSwap,r=s.rows[i],a=r?.alts?.[Number(d.ezAlt)];if(!a)return true;/* 6.9.1 후보 값은 AI가 처음 본 양 기준 → 그 양에서 바꾸고 고른 양(ezK)은 그대로 */const sw=altSwap({...r,...foodValues({...r,servingQty:r.ezBase}),servingQty:r.ezBase},a);if(sw){s.rows[i]={...aiRow(sw),source:'ai-reviewed',...(sw.amts?{}:{ezK:r.ezK,servingQty:r.servingQty}),...(r.spot?{spot:r.spot}:{}),alts:sw.alts};s.ezSwap=null;s.ezQ='';return again()}s.ezQ=a.name;$f.render();const q=document.getElementById('ez-food-q');if(q){q.value=a.name;q.dispatchEvent(new Event('input',{bubbles:true}))}return true}
 if(d.ezGuess!==undefined){const r=s.rows[s.ezSwap],q=String(s.ezQ||'').trim();if(q)askMeal(s,{say:r?`${r.name} 말고 ${q}야`:`${q}도 먹었어`});return true}
 if(d.ezSay!==undefined){const v=document.getElementById('ez-say')?.value.trim();if(v)askMeal(s,{say:v});return true}
 return false;
}
function workoutClick(t,d,s){
 const ez=ezOf(s),again=()=>{$f.render();return true},ix=v=>v.split('|').map(Number),clear=()=>{ez.dup=null},it=ez.items[ez.cur];
 if(d.ezCam!==undefined){openSnapCamera(async file=>{try{await askWorkout(s,await $f.aiPhotoData(file))}catch(e){$f.toast(e.message||'사진을 읽지 못했어요.')}},{title:'기구나 화면이 다 보이게',album:true});return true}
 if(d.ezQuick!==undefined){const n=QUICK[Number(d.ezQuick)][0];if(!n){ez.add={part:'자주',q:'',pick:[]};return again()}const x=itemOf(resolveExercise(n)?.id);if(x){ez.items=[{...x,min:n==='필라테스'||n==='요가'?50:30,simple:true}];ez.from='';clear();$s.sheetDirty=true}return again()}
 if(d.ezPil){const o=ez.items[0];ez.items=[{...itemOf(d.ezPil),min:o.min,feel:o.feel,simple:true}];clear();return again()}
 if(d.ezDur){ez.items[0].min=Number(d.ezDur);return again()}
 if(d.ezRestart!==undefined){ez.items=[];ez.from='';$s.ezWpic=null;clear();return again()}
 if(d.ezTab){ez.tab=d.ezTab;ez.dup=null;return again()}
 if(d.ezFrom){const p=picks(s).find(x=>x.key===d.ezFrom);if(p){ez.items=itemsFrom(p);ez.from=p.key;clear()}return again()}
 if(d.ezSets){const [i,v]=ix(d.ezSets),x=ez.items[i];clear();if(x.sets+v<1)ez.items.splice(i,1);else x.sets=Math.min(20,x.sets+v);return again()}
 if(d.ezMin){const [i,v]=ix(d.ezMin),x=ez.items[i];if(x.min+v*5<5){if(!ez.going&&!s.sets.length)ez.items.splice(i,1)}else x.min=Math.min(600,x.min+v*5);return again()}
 if(d.ezFeel){const [i,v]=ix(d.ezFeel);ez.items[i].feel=v;return again()}
 if(d.ezKnow!==undefined){const x=ez.items[Number(d.ezKnow)];if(x)x.know=!x.know;return again()}if(d.ezSwap){const [i,id]=d.ezSwap.split('|'),n=itemOf(id);if(n&&ez.items[i])ez.items[i]={...n,know:true};return again()}if(d.ezOpen!==undefined){const x=ez.items[Number(d.ezOpen)];x.open=!x.open;if(x.open)fillWeight(s,x);return again()}
 if(d.ezUnsaid!==undefined){const x=ez.items[Number(d.ezUnsaid)];if(x)x.said=null;return again()}
 if(d.ezNear){const x=ez.items[Number(d.ezNear)],[w,r,u]=d.ezSet.split('|');x.w=Number(w);x.r=Number(r)||x.r;x.u=u;saidSet(s,x);return again()}
 if(d.ezW){const [i,v]=ix(d.ezW),x=ez.items[i],dm=x.machineId&&$s.db.machines.find(m=>m.id===x.machineId&&m.ticks?.length&&m.unit===x.u)/* 6.10.0 덤벨 눈금 */;x.w=dm?tickMove(dm,x.w??0,Math.sign(v)):x.w==null?20:Math.max(0,Math.round((x.w+v*step(x.u))*100)/100);saidSet(s,x);return again()}
 if(d.ezReps){const [i,v]=ix(d.ezReps),x=ez.items[i];x.r=x.r==null?10:Math.max(1,Math.min(999,x.r+v));saidSet(s,x);return again()}
 if(d.ezAdd!==undefined){ez.add={part:'자주',q:'',pick:[]};$f.render();document.querySelector('.sheet')?.scrollTo?.({top:0});return true}
 if(d.ezSscut!==undefined){const x=ez.items[Number(d.ezSscut)];for(const y of [...ssKin(ez,x),x]){delete y.ssKey;delete y.ssOn;delete y.ssBase}clear();return again()}
 if(d.ssCell!==undefined&&ez.add?.ss){tapSpan(ez.add,Number(d.ssCell),ssSpanOf(s,ez,ssBaseOf(ez)));return again()}
 if(d.ssDid&&ez.add?.ss){const v=ez.add.span;ez.add.span={...v,did:{...v.did,[d.ssDid]:!ssDid(v,d.ssDid,ssSpanOf(s,ez,ssBaseOf(ez)))}};return again()}
 if(d.ezSs!==undefined){const b=d.ezSs===''?ez.cur:Number(d.ezSs);if(!ez.items[b])return true;clear();ez.add={part:'자주',q:'',pick:[],ss:true,base:b,span:ssSpan(ssSpanOf(s,ez,ez.items[b]))};$f.render();document.querySelector('.sheet')?.scrollTo?.({top:0});return true}
 if(d.ezAddx!==undefined){ez.add=null;return again()}
 if(d.ezPart){ez.add.part=d.ezPart;ez.add.q='';return again()}
 if(d.ezPick){const p=ez.add.pick,i=p.indexOf(d.ezPick);if(i<0&&ez.add.ss&&p.length>=SS_MAX-1){$f.toast(`최대 ${SS_MAX}종목까지 묶을 수 있어요.`);return true}i<0?p.push(d.ezPick):p.splice(i,1);return again()}
 if(d.ezAddok!==undefined&&ez.add.ss){ssPair(s,ez,ssBaseOf(ez));return again()}
 if(d.ezAddok!==undefined){const add=ez.add.pick.map(k=>{const [id,mid]=k.split('\u0001');return itemOf(id,mid!=null?{machineId:mid}:{})}).filter(x=>x&&!ez.items.some(i=>same(x,i)));for(const o of ez.items)o.simple=false;ez.items.push(...add);if(ez.items.length===1&&add[0]?.cardio&&!ez.going)add[0].simple=true;ez.add=null;ez.dup=null;if(add.length&&ez.going&&(!it||doneOf(s,it).length>=it.sets)){ez.cur=ez.items.indexOf(add[0]);nextOf(s,ez)}return again()}
 if(d.ezSave!==undefined){saveAfter(s,d.ezSave);return true}
 if(d.ezStart!==undefined){if(!ez.items.length)return true;ez.going=true;ez.cur=0;s.live=true;return again()}
 if(d.ezCell){const [i,k]=ix(d.ezCell);if(k<doneOf(s,ez.items[i]).length)ez.fix=ez.fix?.i===i&&ez.fix.k===k?null:{i,k};else{ez.cur=i;ez.fix=null;nextOf(s,ez)}return again()}
 if(d.ezCur!==undefined){ez.cur=Number(d.ezCur);ez.fix=null;nextOf(s,ez);return again()}
 if(d.ezMore!==undefined){const x=ez.items[Number(d.ezMore)];x.sets=Math.min(20,x.sets+1);nextOf(s,ez);return again()}
 if(d.ezNext!==undefined){const n=ez.items.length;for(let j=1;j<=n;j++){const i=(ez.cur+j)%n;if(i!==ez.cur&&doneOf(s,ez.items[i]).length<ez.items[i].sets){ez.cur=i;ez.fix=null;nextOf(s,ez);return again()}}ez.add={part:'자주',q:'',pick:[]};return again()}
 if(d.ezFixx!==undefined){ez.fix=null;return again()}
 if((d.ezFixfeel||d.ezFixdel!==undefined)&&ez.fix){const x=doneOf(s,ez.items[ez.fix.i])[ez.fix.k];if(x){if(d.ezFixfeel){x.rpe=Number(d.ezFixfeel);x.easy=true}else s.sets=s.sets.filter(y=>y!==x);storeLive(s)}ez.fix=null;return again()}
 if(t.id==='ez-none'){ez.going=false;s.live=undefined;return again()}
 if(t.id==='ez-done'){
  if(tooSoon($s.lastSetSave)||!it)return true;
  const row=setRow(s,it);if(s.rest&&!it.cardio&&restMode($s.db)!=='off'){const sec=Math.round(((s.rest.stop||Date.now())-s.rest.at)/1000);if(sec>0)row.restSec=sec}
  if(ssActive(s.ss).some(m=>m.exerciseId===it.exerciseId)||s.ssTail===it.exerciseId)row.ss=true;s.ssTail='';
  s.sets.push(row);ez.going=true;s.exerciseId=it.exerciseId;s.machineId=it.machineId||'';storeLive(s);ez.fix=null;
  const n=doneOf(s,it).length;if(n>=it.sets){const j=ez.items.findIndex(x=>doneOf(s,x).length<x.sets);if(j>=0)ez.cur=j}
  const turn=ssTurn(s,ez,it,n>=it.sets);s.rest=turn&&!turn.gap?null:{at:Date.now(),target:turn?.gap||prefsOf($s.db).restSec};if(!s.rest)s.next=null;s.restPanel='main';s.restCfg='';nextOf(s,ez);$s.restAlarmed=false;if(!$s.restAsked){$s.restAsked=true;askRestNoticePermission()}$f.syncRestNotice(s);
  $s.lastSetSave=Date.now();$f.render();setSavedFx(it.cardio?'완료':`${n}세트 완료`);$f.recordHint();$f.buzz?.();return true;
 }
 return false;
}
// ── 적기(다시 그리지 않고 결과 자리만 — 한글 조합이 끊기지 않게)
let memoT;
export function easyInput(t){
 if(!easyOn())return false;const d=t.dataset||{};
 if(t.id==='ez-say')return true;
 if(t.id==='ez-memo'){const s=$s.quickWorkout,ez=s?.ez,x=ez?.fix&&doneOf(s,ez.items[ez.fix.i])[ez.fix.k];if(x){x.note=t.value.trim();clearTimeout(memoT);memoT=setTimeout(()=>storeLive(s),400)}return true}
 if(t.id==='ez-food-q'&&$s.quickMeal){$s.quickMeal.ezQ=t.value;const b=document.getElementById('ez-hits');if(b)b.innerHTML=foodHits(t.value);fullDB().then(()=>{if(b?.isConnected&&t.value===$s.quickMeal?.ezQ)b.innerHTML=foodHits(t.value)});return true}
 if(t.id==='ez-ex-q'&&$s.quickWorkout?.ez?.add){$s.quickWorkout.ez.add.q=t.value;const b=document.getElementById('ez-ex-hits');if(b)b.innerHTML=addRows($s.quickWorkout);return true}
 if((d.ezDate!==undefined||d.ezTime!==undefined)&&$s.quickMeal){const s=$s.quickMeal;if(t.value){d.ezDate!==undefined?s.date=t.value:s.time=t.value;s.ezTouched=true;s.when=isFuture(`${s.date}T${s.time}:00`)?'plan':s.date===$f.today()?'now':'past';const l=document.querySelector('.ez-when span');if(l)l.textContent=`${s.date===$f.today()?'':`${Number(s.date.slice(5,7))}/${Number(s.date.slice(8))} `}${clock(s.time)}`}return true}
 return false;
}
