// 3.18.2 AI 인사이트(플러스) 틀: 오늘 남은 식단 · 다음 운동 · 주간 코칭 · 체중 흐름.
// 대표님 결정: 나중에 AI 서버(ai-worker)와 구독이 준비되면 플러스 사용자만 쓴다.
// 지금은 '예시 화면'을 보여 준다. 사용자의 실제 기록 숫자(목표·오늘 먹은 양·최근 쓴 부위·자주 하는 종목·체중)를
// 예시 안에 넣어 '내 몸에 맞춰진다'는 느낌을 준다. 아래로 갈수록 흐려지고 '추후 공개 · 플러스' 막이 덮는다. 누를 수 있는 기능은 없다.
// 켤 때: COACH_ENABLED와 사용자의 구독 여부(premium)를 함께 확인하고, ai-worker에 /coach 엔드포인트를 더한다.
import {mealTotals, actualDB} from './domain.js';
import {goalsOn} from './macro-plan.js';
import {todayMuscleLoads, recoveryLeft} from './timeline-view.js';
import {goalWeight} from './premium-analysis.js';
import {rotOf, nextSlot} from './workout-rotation.js';
import {MUSCLE_LABELS} from './exercise-ui.js';
import {scaleRecords, inbodyRecords} from './body-series.js';

export const COACH_ENABLED = false; // 예전 버튼형 틀(쓰지 않음). 5.0.4부터 플러스는 아래 liveInsight로 실제 AI
import {scopedKey} from './storage-scope.js';
import {insights, nextWorkout} from './insight-engine.js';

// 5.0.4 대표님: AI 인사이트를 실제 AI로. 플러스 계정이 '인사이트 받기'를 눌렀을 때만 부른다(자동·실시간 없음, 하루 3번).
// 보내는 것: 앱이 계산한 숫자 요약(coachFacts)뿐. 결과는 이 기기에 남겨 새로고침해도 다시 부르지 않는다. 기록이 그대로면 다시 부르지 않는다.
const INSIGHT_KEY = () => scopedKey('mylogue.aiInsight');
export function lastInsight(){ try{ const v = JSON.parse(globalThis.localStorage?.getItem(INSIGHT_KEY()) || 'null'); return v && v.insight ? v : null; }catch{ return null; } }
export function saveInsight(insight, facts){ try{ globalThis.localStorage?.setItem(INSIGHT_KEY(), JSON.stringify({insight, facts, at: Date.now()})); }catch{} }
export const insightUnchanged = facts => { const v = lastInsight(); return !!v && v.facts === facts && Date.now() - v.at < 864e5 * 2; };
export function coachFactsText(db = {}, today){
 const f = coachFacts(db, today), n = v => v == null ? '모름' : Math.round(v * 10) / 10;
 return [
  `오늘 ${today}`,
  `최근 14일 기록: 식사 ${f.meals14}끼, 운동 ${f.works14}회, 체중 ${f.weigh14}회, 인바디 ${f.inbody}회`,
  `오늘 먹은 양: ${Math.round(f.eaten.calories || 0)}kcal, 탄수 ${Math.round(f.eaten.carbs || 0)}g, 단백질 ${Math.round(f.eaten.protein || 0)}g, 지방 ${Math.round(f.eaten.fat || 0)}g`,
  `하루 목표: ${f.goal.kcal}kcal, 탄수 ${f.goal.carbs}g, 단백질 ${f.goal.protein}g, 지방 ${f.goal.fat}g`,
  `오늘 남은 양: ${Math.round(f.left.kcal)}kcal, 단백질 ${Math.round(f.left.protein)}g, 탄수 ${Math.round(f.left.carbs)}g, 지방 ${Math.round(f.left.fat)}g`,
  `아직 회복 중인 부위: ${f.tired.join(', ') || '없음'}`,
  `최근 운동(오래된 → 최근): ${f.lastWorks.join(' / ') || '없음'}`,
  `운동 미리 입력의 다음 차례: ${f.nextPlan || '없음'}`,
  `최근 4주 가장 자주 한 근력 종목: ${f.top ? `${f.top.name}(최근 최고 ${n(f.top.best)}${f.top.unit})` : '없음'}`,
  `이번 주(7일) 운동: ${f.days7.map(d => `${d.wd}${d.done ? '○' : d.rest ? '휴식' : '-'}`).join(' ')}`,
  `체중: 지금 ${n(f.nowW)}kg, 7일 평균 변화 ${f.trend == null ? '모름' : (f.trend > 0 ? '+' : f.trend < 0 ? '−' : '') + n(Math.abs(f.trend)) + 'kg'}, 목표 ${n(f.target)}kg`,
  `골격근: 지금 ${n(f.muscleNow)}kg, 3주 전 ${n(f.muscleOld)}kg`,
 ].join('\n');
}
const whenText = ms => { const d = new Date(ms); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function liveInsightHTML({db = {}, today = '', busy = false, msg = '', left = null} = {}){
 const f = coachFacts(db, today || new Date().toISOString().slice(0, 10)), saved = lastInsight(), it = saved?.insight;
 const basis = `<div class="coach-basis"><span>분석 근거</span><i>식사 ${f.meals14}끼</i><i>운동 ${f.works14}회</i><i>체중 ${f.weigh14}회</i><i>인바디 ${f.inbody}회</i><small>최근 14일</small></div>`;
 const btn = `<button type="button" class="button coach-run" data-insight-run ${busy ? 'disabled' : ''}>${busy ? '인사이트를 만드는 중…' : it ? '다시 받기' : '오늘 인사이트 받기'}</button>`;
 const li = xs => (xs || []).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
 const body = it ? `<p class="coach-line">“${esc(it.headline)}”</p>
 ${it.meal?.title ? `<article class="coach-block"><h4><span class="coach-num">1</span>${esc(it.meal.title)}</h4><p class="coach-left">남은 목표 &nbsp;칼로리 ${n0(f.left.kcal)} · 단백질 ${n0(f.left.protein)}g · 탄수 ${n0(f.left.carbs)}g · 지방 ${n0(f.left.fat)}g</p>${it.meal.items?.length ? `<div class="coach-pick"><b>추천 구성</b><ul>${li(it.meal.items)}</ul></div>` : ''}${it.meal.note ? `<p class="coach-sub">${esc(it.meal.note)}</p>` : ''}</article>` : ''}
 ${it.workout?.title ? `<article class="coach-block"><h4><span class="coach-num">2</span>${esc(it.workout.title)}</h4>${it.workout.note ? `<p>${esc(it.workout.note)}</p>` : ''}${it.workout.plan?.length ? `<table class="coach-plan"><tbody>${it.workout.plan.map(([x, y]) => `<tr><td>${esc(x)}</td><td>${esc(y || '')}</td></tr>`).join('')}</tbody></table>` : ''}</article>` : ''}
 ${it.week?.length ? `<article class="coach-block"><h4><span class="coach-num">3</span>이번 주 코칭</h4><div class="coach-week">${f.days7.map(d => `<span class="${d.done ? 'done' : d.rest ? 'rest' : ''}${d.today ? ' today' : ''}"><b>${d.wd}</b><i></i></span>`).join('')}</div><ul>${li(it.week)}</ul></article>` : ''}
 ${it.weight?.length ? `<article class="coach-block"><h4><span class="coach-num">4</span>체중 흐름 해석</h4><ul>${li(it.weight)}</ul></article>` : ''}
 <p class="hint coach-when">${esc(whenText(saved.at))} 분석 · 버튼을 누를 때만 새로 만들어요${left != null ? ` · 오늘 ${left}번 더` : ''}</p>`
 : `<p class="coach-line">식단·운동·수치 기록을 읽고 <b>오늘 남은 식단</b>, <b>다음 운동</b>, <b>이번 주 코칭</b>, <b>체중 흐름</b>을 내 몸에 맞춰 알려 드려요.</p><p class="hint">버튼을 눌렀을 때만 만들어요(하루 3번).</p>`;
 return `<section class="section ttl-sec" aria-labelledby="coach-title"><div class="section-title"><h3 id="coach-title">AI 인사이트</h3><span class="coach-badge plus-cap">✦ 플러스</span></div><div class="coach coach-live">${basis}${body}${msg ? `<p class="hint warn" role="alert">${esc(msg)}</p>` : ''}<div class="actions">${btn}</div><p class="hint">AI 답은 참고용이에요. 진단이나 처방이 아니에요.</p></div></section>`;
}
const esc = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0 = v => Math.round(Number(v)||0).toLocaleString('ko-KR');
const n1 = v => (Math.round((Number(v)||0)*10)/10).toLocaleString('ko-KR');
const shift = (date, k) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate()+k); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const WD = '일월화수목금토';

// 사용자의 기록에서 예시에 넣을 숫자를 뽑는다(없으면 예시 값).
export function coachFacts(db={}, today){
 const a = actualDB(db), s = goalsOn(db.settings, today);
 const from14 = shift(today, -13), from28 = shift(today, -27);
 const meals14 = new Set((a.meals||[]).filter(m => m.date>=from14 && m.date<=today).map(m => m.mealGroupId||`${m.date}|${m.slot}`)).size;
 const works14 = (a.workouts||[]).filter(w => w.date>=from14 && w.date<=today && !w.rest).length;
 const sc = scaleRecords(db), ib = inbodyRecords(db);
 const weigh14 = sc.filter(b => b.date>=from14).length, inbody = ib.length;
 const eaten = mealTotals((a.meals||[]).filter(m => m.date===today));
 const goal = {kcal:Number(s.calorieGoal)||2200, protein:Number(s.proteinGoal)||140, carbs:Number(s.carbsGoal)||250, fat:Number(s.fatGoal)||65};
 const left = {kcal:Math.max(0, goal.kcal-(eaten.calories||0)), protein:Math.max(0, goal.protein-(eaten.protein||0)), carbs:Math.max(0, goal.carbs-(eaten.carbs||0)), fat:Math.max(0, goal.fat-(eaten.fat||0))};
 const proteinPct = goal.protein ? Math.round((eaten.protein||0)/goal.protein*100) : 0;
 /* 5.13.5 대표님: 어제 하체를 했는데 하체를 추천 — 3일 세트 합 상위 3개만 보내서 하체가 빠졌음. 부위별 회복 시간으로 남은 부위를 모두, 최근 운동 순서·다음 차례도 함께 */
 const REC_PART = {quads: '하체', glutes: '하체', hamstrings: '하체', adductors: '하체', calves: '하체', chest: '가슴', back: '등', lats: '등', traps: '등', erectors: '등', shoulders: '어깨', biceps: '이두', triceps: '삼두'};
 const tired = [...new Set(Object.entries(recoveryLeft(db, today)).filter(([, v]) => v >= 0.25).sort((x, y) => y[1]-x[1]).map(([id]) => REC_PART[id] || MUSCLE_LABELS[id]).filter(Boolean))];
 const lastWorks = (a.workouts||[]).filter(w => w.date>=shift(today, -6) && w.date<=today).sort((x, y) => x.date.localeCompare(y.date)).map(w => `${w.date.slice(5).replace('-', '/')} ${w.rest ? '휴식' : w.title || '운동'}`);
 const nextPlan = rotOf(db) ? nextSlot(db, today)?.title || '' : '';
 // 자주 하는 근력 종목과 마지막 최고 무게 → 다음 목표
 const freq = new Map();
 for(const w of (a.workouts||[]).filter(w => w.date>=from28)) for(const e of w.exercises||[]){ if(e.kind==='cardio') continue; const best = Math.max(0, ...(e.sets||[]).filter(x => x.completed!==false).map(x => Number(x.weight)||0)); const f = freq.get(e.name) || {name:e.name, n:0, best:0, unit:(e.sets||[])[0]?.unit||'kg', date:''}; f.n++; if(w.date>=f.date){ f.best = best; f.date = w.date; } freq.set(e.name, f); }
 const top = [...freq.values()].sort((x, y) => y.n-x.n)[0] || null;
 const w7 = sc.filter(b => b.date>shift(today, -7)), w14 = sc.filter(b => b.date>shift(today, -14) && b.date<=shift(today, -7));
 const avg = list => list.length ? list.reduce((t, b) => t+Number(b.weight), 0)/list.length : null;
 const trend = avg(w7)!=null && avg(w14)!=null ? avg(w7)-avg(w14) : null;
const target = goalWeight(db) || Number(s.nutritionProfile?.targetWeight) || null, nowW = sc.at(-1)?.weight ?? null;
 const days7 = [6,5,4,3,2,1,0].map(k => { const d = shift(today, -k); const ws = (a.workouts||[]).filter(w => w.date===d); return {wd:WD[new Date(`${d}T12:00:00`).getDay()], done:ws.some(w => !w.rest), rest:ws.some(w => w.rest), today:k===0}; });
 return {meals14, works14, weigh14, inbody, eaten, goal, left, proteinPct, tired, lastWorks, nextPlan, top, trend, target, nowW, days7, muscleNow:ib.at(-1)?.skeletalMuscle ?? null, muscleOld:ib.filter(b => b.date<=shift(today, -21)).at(-1)?.skeletalMuscle ?? null};
}

export function coachHTML({enabled = COACH_ENABLED, premium = false, db = {}, today = '', name = '나'} = {}){
 const open = enabled && premium;
 if(open) return `<section class="section ttl-sec" aria-labelledby="coach-title"><div class="section-title"><h3 id="coach-title">AI 인사이트</h3><span class="coach-badge plus-cap">✦ 플러스</span></div><div class="coach"><div class="actions"><button type="button" class="button" data-coach="meal">오늘 남은 식단 제안</button><button type="button" class="button secondary" data-coach="workout">다음 운동 제안</button></div><div id="coach-result" aria-live="polite"></div></div></section>`;
 const date = today || new Date().toISOString().slice(0, 10), f = coachFacts(db, date);
 const who = name && name!=='내 계정' && name!=='나' ? `${name}님` : '내', whoSub = who==='내' ? '내' : who;
 const dLabel = `${Number(date.slice(5,7))}월 ${Number(date.slice(8,10))}일 ${WD[new Date(`${date}T12:00:00`).getDay()]}요일`;
 // 추천 메뉴: 남은 단백질에 맞춰 닭가슴살 양을 정한다(예시)
 const chicken = Math.min(200, Math.max(100, Math.round((f.left.protein-5)/0.31/10)*10));
 const pick = [{name:`닭가슴살 스테이크 ${chicken}g`, kcal:chicken*1.65, p:chicken*0.31, c:0, fat:chicken*0.036}, {name:'현미밥 ½공기', kcal:150, p:3, c:32, fat:1}, {name:'구운 채소 · 올리브유 1작은술', kcal:90, p:2, c:8, fat:5}];
 let short = f.left.protein - pick.reduce((t, x) => t+x.p, 0);
 if(short>12){ pick.push({name:'간식 · 프로틴 쉐이크 1잔', kcal:130, p:25, c:4, fat:2}); short -= 25; }
 if(short>10){ pick.push({name:'간식 · 그릭요거트 150g', kcal:110, p:15, c:6, fat:3}); }
 const sum = pick.reduce((t, x) => ({kcal:t.kcal+x.kcal, p:t.p+x.p, c:t.c+x.c, fat:t.fat+x.fat}), {kcal:0, p:0, c:0, fat:0});
 const after = [['칼로리', (f.eaten.calories||0)+sum.kcal, f.goal.kcal, 'kcal'], ['단백질', (f.eaten.protein||0)+sum.p, f.goal.protein, 'g'], ['탄수화물', (f.eaten.carbs||0)+sum.c, f.goal.carbs, 'g'], ['지방', (f.eaten.fat||0)+sum.fat, f.goal.fat, 'g']];
 const tiredTxt = f.tired.length ? f.tired.join('·') : '하체';
 const focus = f.tired.some(t => ['앞 허벅지','뒤 허벅지','둔근'].includes(t)) ? '등·이두' : f.tired.some(t => ['등'].includes(t)) ? '가슴·삼두' : '하체';
 const plan = focus==='등·이두' ? [['랫풀다운','4 × 10'],['시티드 케이블 로우','3 × 12'],['원암 덤벨 로우','3 × 10'],['바벨 컬','3 × 10']] : focus==='가슴·삼두' ? [['벤치프레스','4 × 8'],['인클라인 덤벨 프레스','3 × 10'],['펙덱 플라이','3 × 12'],['케이블 푸시다운','3 × 12']] : [['스쿼트','4 × 8'],['레그 프레스','3 × 12'],['루마니안 데드리프트','3 × 10'],['레그 컬','3 × 12']];
 const top = f.top ? `<li class="coach-pr"><b>${esc(f.top.name)}</b> 최근 ${n1(f.top.best)}${esc(f.top.unit)} · 반복을 다 채웠어요 → <em>다음엔 한 칸 올려 도전</em></li>` : '';
 const trendTxt = f.trend!=null ? `7일 평균 ${f.trend<0?'−':f.trend>0?'+':''}${n1(Math.abs(f.trend))}kg` : '7일 평균 −0.4kg';
 const eta = f.target && f.nowW && f.trend && f.trend<0 ? (() => { const weeks = (f.nowW-f.target)/(-f.trend); if(!(weeks>0 && weeks<104)) return ''; const d = shift(date, Math.round(weeks*7)); return `지금 속도면 <b>${Number(d.slice(5,7))}월 ${Number(d.slice(8,10))}일</b>쯤 목표 ${n1(f.target)}kg에 닿아요`; })() : '지금 속도면 <b>12월 말</b>쯤 목표 체중에 닿아요';
 const bar = ([l, v, g, u]) => { const pct = g ? Math.round(v/g*100) : 0; return `<div class="cbar"><span>${l}</span><i><b style="width:${Math.min(100, pct)}%"></b></i><em>${pct}%</em></div>`; };
 return `<section class="section ttl-sec" aria-labelledby="coach-title"><div class="section-title"><h3 id="coach-title">AI 인사이트</h3><span class="coach-badge plus-cap">✦ 플러스</span></div><div class="coach coach-teaser">
<div class="coach-paper" aria-hidden="true">
<div class="coach-report-head"><div><small>${esc(dLabel)} · 오늘의 맞춤 코칭</small><b>${esc(who)} 몸에 맞춘 리포트</b></div><span class="coach-example">예시 화면</span></div>
<div class="coach-basis"><span>분석 근거</span><i>식사 ${f.meals14}끼</i><i>운동 ${f.works14}회</i><i>체중 ${f.weigh14}회</i><i>인바디 ${f.inbody}회</i><small>최근 14일</small></div>
${/* 5.15.0 기록이 하나도 없으면 0뿐인 예시 리포트는 접고 안내만 */f.meals14+f.works14+f.weigh14+f.inbody?`<p class="coach-line">“단백질이 오늘 목표의 <b>${f.proteinPct}%</b>예요. 저녁 한 끼로 <b>${n0(f.left.protein)}g</b>을 채우면, 어제까지 쓴 <b>${esc(tiredTxt)}</b> 회복에도 도움이 돼요.”</p>
<article class="coach-block"><h4><span class="coach-num">1</span>오늘 남은 식단 · 저녁${pick.length>3?' + 간식':''}</h4><p class="coach-left">남은 목표 &nbsp;칼로리 ${n0(f.left.kcal)} · 단백질 ${n0(f.left.protein)}g · 탄수 ${n0(f.left.carbs)}g · 지방 ${n0(f.left.fat)}g</p><div class="coach-pick"><b>추천 구성</b><ul>${pick.map(x => `<li>${esc(x.name)}</li>`).join('')}</ul><small>약 ${n0(sum.kcal)} kcal · 단백질 ${n0(sum.p)}g</small></div><p class="coach-sub">추천대로 먹으면 오늘 하루</p><div class="cbars">${after.map(bar).join('')}</div><p class="coach-tip">대안: 연어 포케 볼(단백질 38g) · 편의점이면 닭가슴살 2팩 + 삶은 달걀</p></article>
<article class="coach-block"><h4><span class="coach-num">2</span>다음 운동 · 오늘 ${esc(focus)}</h4><p><b>${esc(tiredTxt)}</b> 부위는 아직 회복 중이라, 오늘은 <b>${esc(focus)}</b> 운동을 추천해요.</p><table class="coach-plan"><tbody>${plan.map(([x, y]) => `<tr><td>${esc(x)}</td><td>${esc(y)}</td></tr>`).join('')}</tbody></table><ul class="coach-notes">${top}<li>세트 사이 휴식 90초 · 마지막 세트는 2회 여유를 남기기</li></ul></article>
<article class="coach-block"><h4><span class="coach-num">3</span>이번 주 코칭</h4><div class="coach-week">${f.days7.map(d => `<span class="${d.done?'done':d.rest?'rest':''}${d.today?' today':''}"><b>${d.wd}</b><i></i></span>`).join('')}</div><ul><li>이번 주 ${f.days7.filter(d => d.done).length}회 운동 · 목표 주 4회까지 ${Math.max(0, 4-f.days7.filter(d => d.done).length)}회 남았어요</li><li>가슴 세트가 지난주보다 줄었어요. 금요일에 가슴·삼두를 넣어 볼까요?</li><li>잠이 짧았던 날은 무게를 10% 낮추는 걸 권해요</li></ul></article>
<article class="coach-block"><h4><span class="coach-num">4</span>체중 흐름 해석</h4><ul><li>${trendTxt} · 목표 속도(주 −0.5kg) 안에 있어요</li><li>${eta}</li><li>${f.muscleNow!=null&&f.muscleOld!=null?`인바디 골격근량 ${f.muscleNow-f.muscleOld<0?'−':'+'}${n1(Math.abs(f.muscleNow-f.muscleOld))}kg(3주 전 대비)`:'탄수화물이 많은 다음 날 체중이 오르는 패턴(수분)이 보여요'}</li></ul></article>`:''}
</div>
<div class="coach-veil"><span class="coach-spark big" aria-hidden="true">✦</span><b>마이로그 플러스</b><p>${esc(who==='내'?'내':who+'의')} 식단·운동·수치 기록을 매일 읽고, 오늘 남은 식단과 다음 운동을 ${esc(whoSub)} 몸에 맞춰 코칭해 드려요.</p><ul class="coach-perks"><li>남은 끼니 메뉴 · 탄단지 맞춤</li><li>회복 부위를 피한 운동 플랜</li><li>내 기록 기반 무게 진행</li><li>체중 목표 도달 예측</li></ul><span class="coach-soon">플러스에서 쓸 수 있어요</span></div>
</div></section>`;
}

// 5.13.5 대표님(목업 확정): 인사이트 = 내 기록으로 계산한 여섯 줄. 한 줄 결론 + 근거 숫자, 누르면 펼침. 맨 위가 지금 가장 중요한 것.
// 플러스가 아니면 첫 줄만 보이고 나머지는 잠금.
export function insightListHTML({db = {}, today = '', open = '', plus = false, lock = ''} = {}){
  const list = insights(db, today || new Date().toISOString().slice(0, 10));
  if(!list.length) return '';
  const row = (x, i) => { const on = open === x.k && x.detail?.length, t = x.html ? x.title : esc(x.title);
    return `<button type="button" class="ins-r${i === 0 ? ' top' : ''}" data-ins-open="${x.k}" aria-expanded="${!!on}"><span class="ins-k">${esc(x.label)}</span><span class="ins-t">${t}</span><span class="ins-a" aria-hidden="true">${x.detail?.length ? (on ? '⌃' : '⌄') : ''}</span>${x.sub ? `<span class="ins-s">${esc(x.sub)}</span>` : ''}${on ? `<span class="ins-d">${x.detail.map(([a, b]) => `<span>${esc(a)}</span><span>${esc(b)}</span>`).join('')}</span>` : ''}</button>`; };
  const shown = plus ? list : list.slice(0, 1);
  return `<section class="section ins" aria-labelledby="ins-title"><div class="ins-h"><h3 id="ins-title">인사이트</h3><span class="coach-badge plus-cap">✦ 플러스</span></div><div class="ins-l">${shown.map(row).join('')}</div>${plus ? '' : lock}</section>`;
}
// 운동 타일 '오늘 할 만한 운동'도 같은 계산(인사이트의 다음 운동)을 펼친 채로 — 두 곳에서 다른 말을 하지 않게
export function nextWorkoutHTML(db, today){
  const x = nextWorkout(actualDB(db), today); if(!x) return '';
  return `<section class="section ins"><div class="ins-l"><div class="ins-r top"><span class="ins-k">${esc(x.label)}</span><span class="ins-t">${esc(x.title)}</span><span class="ins-a"></span>${x.sub ? `<span class="ins-s">${esc(x.sub)}</span>` : ''}${x.detail?.length ? `<span class="ins-d">${x.detail.map(([a, b]) => `<span>${esc(a)}</span><span>${esc(b)}</span>`).join('')}</span>` : ''}</div></div></section>`;
}
