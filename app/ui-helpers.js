import {partOf} from './body-part.js';
import {photoDatabaseName} from './storage-scope.js';
import {MASS,unitFactor} from './domain.js';
import {genericMachinesFor,brandsOf} from './machines-catalog.js';
import {exercisePickerHTML,muscleMapHTML,machineIconHTML} from './exercise-ui.js';
import {exArtHTML} from './exercise-art-ui.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const val = value => value ?? '';
/* 4.27.0 전수검사 DAT-10: 선택칸 목록에 없는 지금 값도 맨 앞에 두어, 열고 저장만 해도 값이 바뀌지 않게 */
const UNIT_LABEL = {level:'단계'};
const option = (items, selected) => (selected!=null&&selected!==''&&!items.includes(selected)?[selected,...items]:items).map(item => `<option value="${esc(item)}" ${item===selected?'selected':''}>${esc(UNIT_LABEL[item]||item)}</option>`).join('');
const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;

const MICRO=[['sugar','당류 g'],['fiber','식이섬유 g'],['sodium','나트륨 mg'],['satFat','포화지방 g']];
export function mealFormHTML({meal, date, recent=[], presets=[]}) {
  const m=meal||{};
  const qty=num(m.servingQty)||(MASS.has(m.servingUnit)?100:1);
  const base=k=>m[k]==null?'':Math.round((m[k]/unitFactor(qty,m.servingUnit||'회'))*10)/10;
  const choices=[...presets.map((x,i)=>({key:`preset:${i}`,name:x.name})),...recent.map((x,i)=>({key:`recent:${i}`,name:x.name}))];
  return `<div class="gap"><p class="hint">한 번 먹는 양의 영양값을 입력하고 수량을 정하세요. 총 섭취량을 저장해요.</p>
    ${choices.length?`<div class="chip-row" aria-label="음식 빠른 선택">${choices.slice(0,12).map(x=>`<button type="button" class="chip" data-food-choice="${x.key}">${esc(x.name)}</button>`).join('')}</div>`:''}
    <form id="meal-form" class="form-grid">
      <label class="field">날짜<input name="date" type="date" required value="${esc(m.date||date)}"></label>
      <label class="field">끼니<select name="slot">${option([...new Set([m.slot||'식사','식사','아침','점심','저녁','간식','보충제'])],m.slot||'식사')}</select></label>
      <label class="field wide">음식 이름<input name="name" required value="${esc(m.name||'')}" placeholder="예: 현미밥 1공기"></label>
      <label class="field">수량<input name="servingQty" type="number" min="0.01" step="any" value="${esc(qty)}"></label>
      <label class="field">단위<input name="servingUnit" value="${esc(m.servingUnit||'회')}" placeholder="회, 개, 접시"></label>
      <label class="field">1회 칼로리 kcal<input name="calories" type="number" min="0" step="0.1" value="${esc(base('calories'))}"></label>
      <label class="field">1회 탄수화물 g<input name="carbs" type="number" min="0" step="0.1" value="${esc(base('carbs'))}"></label>
      <label class="field">1회 단백질 g<input name="protein" type="number" min="0" step="0.1" value="${esc(base('protein'))}"></label>
      <label class="field">1회 지방 g<input name="fat" type="number" min="0" step="0.1" value="${esc(base('fat'))}"></label>
      <details class="reg-micro wide" ${MICRO.some(([k])=>m[k]!=null)?'open':''}><summary>상세 정보 · 당류·식이섬유·나트륨·포화지방</summary><div class="form-grid">${MICRO.map(([k,l])=>`<label class="field">1회 ${l}<input name="${k}" type="number" min="0" step="0.1" value="${esc(base(k))}"></label>`).join('')}</div></details>
      <label class="field wide">영양값 출처<select name="source">${(l=>(m.source&&!l.some(x=>x[0]===m.source)?[[m.source,`지금 값 그대로(${m.source})`],...l]:l))([['manual','사용자 직접 입력'],['label','제품 영양 라벨'],['estimate','추정값']]).map(([value,label])=>`<option value="${esc(value)}" ${(m.source||'manual')===value?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label class="field wide">메모<input name="note" value="${esc(m.note||'')}"></label>
      <div id="meal-preview" class="alert wide" role="status"></div>
      <button class="button wide">${meal?'저장':'식사 저장'}</button>${/* 5.13.41 대표님: 음식 하나 '수정'에서도 그 음식만 빼기(되돌리기·휴지통 30일) */meal?`<button type="button" class="text-button wide meal-del" data-delete="meals:${esc(meal.id)}">이 음식 빼기</button>`:''}
    </form></div>`;
}

export function mealPreview(form, scaleNutrition) {
  if(!form)return;
  const data=Object.fromEntries(new FormData(form));
  const quantity=Number(data.servingQty);
  const box=document.getElementById('meal-preview');
  if(!box)return;
  if(!Number.isFinite(quantity)||quantity<=0){box.textContent='수량은 0보다 커야 해요.';return}
  const scaled=scaleNutrition(Object.fromEntries(['calories','carbs','protein','fat'].map(k=>[k,data[k]===''?null:Number(data[k])])),unitFactor(quantity,data.servingUnit));
  box.textContent=`총 ${scaled.calories??'—'} kcal · 탄수화물 ${scaled.carbs??'—'} g · 단백질 ${scaled.protein??'—'} g · 지방 ${scaled.fat??'—'} g`;
}

export function workoutFormHTML({draft,meta={},routine=false,latest=()=>null,estimate=()=>0,catalog=[],barbellWeightKg=20,machines=[],favorites=[],recentExercises=[],selection={},checkin={},routines=[],workoutTitles=[],gyms=[]}) {
 const modes=[['basic','기본'],['build-up','빌드업'],['start-heavy','고중량 시작'],['5x5','5×5'],['top-set','탑세트'],['back-off','백오프']];
 const rating=(name,label,value)=>`<label class="field">${label}<select name="${name}"><option value="">미입력</option>${[1,2,3,4,5].map(n=>`<option value="${n}" ${Number(value)===n?'selected':''}>${n}</option>`).join('')}</select></label>`;
 return `<form id="workout-form" class="gap">${routine?'<div class="form-grid">':`<details class="wf-meta"><summary><span>날짜·시간·헬스장·컨디션</span><small>${esc(meta.date||'날짜 미정')}${meta.loggedAtTime?` ${esc(meta.loggedAtTime)}`:''} · ${esc(meta.gymName||'헬스장 미지정')}${meta.title?` · ${esc(meta.title)}`:''}</small></summary><div class="form-grid">`}
 ${routine?'':`<label class="field">날짜<input name="date" type="date" required value="${esc(meta.date||'')}"></label><label class="field">운동 시간 분<input name="duration" type="number" min="0" value="${esc(val(meta.duration))}"></label><label class="field">운동한 시각<input name="loggedAtTime" type="time" value="${esc(val(meta.loggedAtTime))}"></label>`}
 ${routine?'':`<label class="field wide">오늘의 헬스장<select name="gymName"><option value="">선택하지 않음</option>${gyms.map(name=>`<option value="${esc(name)}" ${meta.gymName===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`}
 <label class="field wide">${routine?'루틴 이름':'운동날 이름 · 선택 사항'}<input name="title" ${routine?'required':''} value="${esc(meta.title||'')}" placeholder="예: 하체, Push Day, 3분할 - 등"></label>
 ${routine?'':`<div class="wide title-presets" aria-label="저장한 운동날 이름">${workoutTitles.map((name,i)=>`<span class="title-preset"><button type="button" data-title-choice="${i}">${esc(name)}</button><button type="button" data-title-delete="${i}" aria-label="${esc(name)} 선택지 지우기">×</button></span>`).join('')}</div><p class="hint wide">이름을 비우면 첫 운동명과 나머지 종목 수를 표시해요. 새 이름은 저장하면 다음에도 선택할 수 있어요.</p>`}
 ${routine?'':`${rating('condition','오늘 컨디션 · 1 낮음 / 5 좋음',meta.condition)}${rating('sleep','수면 만족도 · 1 낮음 / 5 좋음',checkin.sleep)}${rating('energy','에너지 · 1 낮음 / 5 좋음',checkin.energy)}${rating('soreness','근육통 · 1 없음 / 5 심함',checkin.soreness)}<label class="field wide">통증·부상 우려<select name="pain"><option value="">미확인</option><option value="false" ${checkin.pain===false?'selected':''}>없음</option><option value="true" ${checkin.pain===true?'selected':''}>있음 · 증량 제안 제외</option></select></label>`}
 </div>${routine?'':'</details>'}${exercisePickerHTML({catalog,favorites,recentExercises,selection,routines})}
 ${routine?'':`<details class="wf-plate"><summary>바벨 원판 계산</summary><div class="plate-calc"><label class="field">바벨 총 중량 kg<input id="plate-total" type="number" min="${barbellWeightKg}" step="0.5" placeholder="예: 60"></label><button type="button" class="button secondary" id="plate-calc">한쪽 원판 계산</button><span id="plate-result" class="hint">바벨 ${barbellWeightKg} kg 기준</span></div></details>`}
 <datalist id="exercise-catalog">${catalog.map(x=>`<option value="${esc(x.name)}">${esc(x.part)}</option>`).join('')}</datalist>
 <div id="exercise-list">${draft.map((ex,ei)=>{
 const prev=latest(ex.name,ex),isCardio=ex.kind==='cardio',oneRM=estimate(ex.name,ex),definition=catalog.find(x=>x.id===ex.exerciseId||x.name===ex.name)||{},primary=ex.primaryMuscleIds?.length?ex.primaryMuscleIds:definition.primaryMuscleIds||[],secondary=ex.secondaryMuscleIds?.length?ex.secondaryMuscleIds:definition.secondaryMuscleIds||[];
 return `<section class="exercise" data-ei="${ei}"><div class="row"><span class="eyebrow">종목 ${ei+1}</span><div class="exercise-order"><button type="button" data-move-ex="${ei}:-1" ${ei===0?'disabled':''} aria-label="종목 위로">↑</button><button type="button" data-move-ex="${ei}:1" ${ei===draft.length-1?'disabled':''} aria-label="종목 아래로">↓</button><button type="button" data-remove-ex="${ei}" aria-label="종목 지우기">지우기</button></div></div><div class="form-grid">
 ${exArtHTML(ex.name,'ex-art-md')?`<div class="wide ex-head-art">${exArtHTML(ex.name,'ex-art-md')}</div>`:''}<label class="field wide">종목 검색·직접 입력<input data-ex="name" list="exercise-catalog" value="${esc(ex.name)}" placeholder="예: 벤치프레스"></label>
 </div><details class="ex-opts"${ex.name?'':' open'}><summary>부위·종류·머신·슈퍼세트 <small>${esc(ex.part||'가슴')} · ${isCardio?'유산소':'근력'}${ex.machineId?' · 머신 지정':''}${ex.supersetGroup?` · 슈퍼세트 ${esc(ex.supersetGroup)}`:''}</small></summary><div class="form-grid"><label class="field">부위<select data-ex="part">${option(['가슴','등','하체','어깨','이두','삼두','전완','복근','전신','유산소','기타'],ex.part==='팔'?partOf(ex):ex.part||'가슴')}</select></label>
 <label class="field">종류<select data-ex="kind"><option value="strength" ${isCardio?'':'selected'}>근력</option><option value="cardio" ${isCardio?'selected':''}>유산소</option></select></label>
 <label class="field wide">머신·장비 프로필<select data-ex="machineId"><option value="">미지정 / 모름 / 프리웨이트</option>${machines.filter(m=>!m.exerciseId||m.exerciseId===ex.exerciseId||m.id===ex.machineId).sort((a,b)=>Number(b.location===meta.gymName)-Number(a.location===meta.gymName)).map(m=>`<option value="${esc(m.id)}" ${m.id===ex.machineId?'selected':''}>${esc(m.location?`${m.location} · `:'')}${esc(m.name||[m.manufacturer,m.model].filter(Boolean).join(' ')||'사용자 머신')}</option>`).join('')}${(()=>{const g=genericMachinesFor(ex.exerciseId);return (g.length?`<optgroup label="일반 머신 · 어느 헬스장이나">${g.map(m=>`<option value="${esc(m.id)}" ${m.id===ex.machineId?'selected':''}>${esc(m.name)}</option>`).join('')}</optgroup>`:'')+(g.flatMap(m=>brandsOf(m.id)).length?`<optgroup label="제조사 모델">${g.flatMap(m=>brandsOf(m.id)).map(m=>`<option value="${esc(m.id)}" ${m.id===ex.machineId?'selected':''}>${esc(m.manufacturer+' '+m.model)}</option>`).join('')}</optgroup>`:'')})()}</select></label>
 <button type="button" class="text-button wide" data-new-machine="${ei}">＋ 머신 제조사·모델 등록</button>
 <label class="field wide">슈퍼세트 그룹<input data-ex="supersetGroup" value="${esc(ex.supersetGroup||'')}" placeholder="같은 그룹에 A 입력 · 선택사항"></label></div></details><div class="form-grid">
 ${isCardio?`<label class="field">운동 시간 분<input data-ex="durationMin" type="number" min="0" step="1" value="${esc(val(ex.durationMin))}"></label><label class="field">거리 km<input data-ex="distanceKm" type="number" min="0" step="0.01" value="${esc(val(ex.distanceKm))}"></label>`:''}</div>
 ${primary.length?`<details class="exercise-targets"><summary>주 타깃과 보조 타깃 보기</summary>${muscleMapHTML(primary,secondary,{key:`exercise-${ei}`})}</details>`:''}
 ${prev?`<div class="previous-record"><p>지난 기록: ${esc(prev)}${oneRM?` · 예상 1회 최대 ${oneRM} kg`:''}</p><button type="button" class="text-button" data-apply-previous="${ei}">지난 세트 적용</button></div>`:''}
 ${isCardio?'<p class="hint">유산소는 시간·거리로 기록해요.</p>':`<p class="hint">${routine?'목표 세트를 정하세요. 실제 완료 기록과 분리돼요.':'입력값은 직접 수정할 수 있어요. 수행한 세트만 완료로 표시하세요.'}</p>${ex.sets.map((s,si)=>`<div class="set-row set-card" data-si="${si}"><div class="set-card-head"><strong>${si+1}세트</strong>${s.targetWeight!=null||s.targetReps!=null?`<small>목표 ${esc(s.targetWeight??'—')} ${esc(s.targetUnit||s.unit||'kg')} × ${esc(s.targetReps??'—')}회</small>`:''}<label class="set-complete"><input data-set="completed" type="checkbox" ${s.completed===false?'':'checked'} aria-label="${si+1}세트 완료"><span>${routine?'목표':'완료'}</span></label></div>
 <div class="set-input-grid"><label class="field">${ex.weightBasis==='per-hand'?(ex.handCount===2?'한 손 중량 · 양손 각각':'한 손 중량'):'중량'}<div class="step-input"><button type="button" data-step-set="${ei}:${si}:weight:-2.5" aria-label="중량 2.5 줄이기">−</button><input data-set="weight" type="number" inputmode="decimal" min="0" step="any" value="${esc(val(s.weight))}" aria-label="${ex.weightBasis==='per-hand'?'한 손 중량':'중량'}"><button type="button" data-step-set="${ei}:${si}:weight:2.5" aria-label="중량 2.5 늘리기">＋</button></div></label>
 <label class="field">단위<select data-set="unit" aria-label="중량 단위">${option(['kg','lb'],s.unit||'kg')}</select></label>
 <label class="field">${ex.repBasis==='per-side'?'횟수 · 한쪽 다리 기준':'횟수'}<div class="step-input"><button type="button" data-step-set="${ei}:${si}:reps:-1" aria-label="횟수 줄이기">−</button><input data-set="reps" type="number" inputmode="numeric" min="0" step="1" value="${esc(val(s.reps))}" aria-label="반복 횟수"><button type="button" data-step-set="${ei}:${si}:reps:1" aria-label="횟수 늘리기">＋</button></div></label>
 <label class="field">RPE<select data-set="rpe" aria-label="RPE"><option value="">미입력</option>${[5,6,7,7.5,8,8.5,9,9.5,10].map(n=>`<option value="${n}" ${Number(s.rpe)===n?'selected':''}>${n}</option>`).join('')}${s.rpe!=null&&![5,6,7,7.5,8,8.5,9,9.5,10].includes(Number(s.rpe))?`<option selected value="${esc(s.rpe)}">${esc(s.rpe)}</option>`:''}</select></label></div>
 <div class="set-card-footer"><select data-set="type" aria-label="세트 유형">${option(['본세트','워밍업','드롭세트','맨몸'],s.type||'본세트')}</select><button type="button" data-copy-set="${ei}:${si}">복사</button><button type="button" data-remove-set="${ei}:${si}" aria-label="${si+1}세트 지우기">지우기</button></div>${routine?'':`<label class="field set-time">실제 세트 완료 시각 · 수정 가능<input data-set="completedAt" type="datetime-local" value="${esc(s.completedAt||'')}"></label>`}</div>`).join('')}
 <div class="chip-row">${modes.map(([key,label])=>`<button type="button" class="chip" data-assist="${ei}:${key}">${label}</button>`).join('')}</div><div class="actions"><button class="button secondary" type="button" data-add-set="${ei}">세트 추가</button></div>`}</section>`
 }).join('')}</div><button class="button secondary" type="button" id="add-ex">＋ 직접 종목 추가</button>
 ${routine?'':`<label class="field">운동 메모<input name="note" value="${esc(meta.note||'')}"></label>`}<button class="button">${routine?'저장':'완료한 세트 저장'}</button></form>`;
}

function photoDB(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(Error('이 기기에서는 사진 보관 기능을 사용할 수 없어요.'));const req=indexedDB.open(photoDatabaseName(),2);req.onupgradeneeded=()=>{for(const name of ['progress','recovery'])if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function saveProgressPhoto(file,date){if(!file?.type?.startsWith('image/'))throw Error('사진 파일을 선택해 주세요.');if(file.size>10*1024*1024)throw Error('사진은 10 MB 이하로 선택해 주세요.');const db=await photoDB();const item={id:globalThis.crypto?.randomUUID?.()||`${Date.now()}`,date,blob:file};await new Promise((resolve,reject)=>{const tx=db.transaction('progress','readwrite');tx.objectStore('progress').put(item);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close();return item.id}
export async function listProgressPhotos(){const db=await photoDB();const items=await new Promise((resolve,reject)=>{const req=db.transaction('progress').objectStore('progress').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});db.close();return items.sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({id:x.id,date:x.date,type:x.blob.type,url:URL.createObjectURL(x.blob)}))}
export async function deleteProgressPhoto(id){const db=await photoDB();await new Promise((resolve,reject)=>{const tx=db.transaction('progress','readwrite');tx.objectStore('progress').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}

/* 5.16.0 브라우저 기본 확인 창(주소가 찍힌 회색 창) 대신 앱 모양 확인 창. 지우는 물음은 버튼이 붉고 '취소'에 먼저 초점. 화면이 없는 곳(시험)에서는 기본 창 그대로 */
export function ask(msg,{ok,danger}={}){
 const d=globalThis.document;if(!d?.body?.append||!d.createElement||typeof d.createElement('div').addEventListener!=='function')return Promise.resolve(globalThis.confirm?globalThis.confirm(msg):true);
 const m=String(msg),w=/(지울|비울|버릴|뺄|반려할|해제할)까요/.exec(m),label=ok||(w?{지울:'지우기',비울:'비우기',버릴:'버리기',뺄:'빼기',반려할:'반려',해제할:'해제'}[w[1]]:/닫을까요/.test(m)?'닫기':'확인'),red=danger??!!w;
 return new Promise(res=>{const back=d.createElement('div');back.className='ask-back';back.innerHTML=`<div class="ask-box" role="alertdialog" aria-modal="true" aria-label="확인"><p class="ask-msg"></p><div class="ask-btns"><button type="button" class="button secondary" data-ask="0">취소</button><button type="button" class="button${red?' danger':''}" data-ask="1"></button></div></div>`;
  back.querySelector('.ask-msg').textContent=m;back.querySelector('[data-ask="1"]').textContent=label;
  const prev=d.activeElement,done=v=>{d.removeEventListener('keydown',key,true);back.remove();try{prev?.focus?.()}catch{}res(v)};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(false)}else if(e.key==='Tab'){const bs=[...back.querySelectorAll('button')];e.preventDefault();bs[(bs.indexOf(d.activeElement)+(e.shiftKey?-1:1)+bs.length)%bs.length].focus()}};
  back.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest?.('[data-ask]');if(b)done(b.dataset.ask==='1');else if(e.target===back)done(false)});
  d.addEventListener('keydown',key,true);d.body.append(back);back.querySelector(red?'[data-ask="0"]':'[data-ask="1"]').focus()})}
