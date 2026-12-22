// 6.0.2 아일로그를 식단·운동·수치로 나누기 + 기구 사진 무게 추천
import test from 'node:test';import assert from 'node:assert/strict';
import {assignTopics,cardTopic,trimChat,machineMsg} from '../dial-topic.js';
import {nextSetGoal} from '../insight-engine.js';
import {chatHTML,newChat,historyForServer} from '../ai-chat.js';
import {tabsHTML} from '../log-nav.js';
const esc=v=>String(v??'').replace(/</g,'&lt;');
test('예전 대화는 물음과 답이 같은 칸으로 나뉜다',()=>{const m=assignTopics([{role:'user',text:'오늘 체중 75'},{role:'ai',text:'네',cards:[{type:'body'}]},{role:'user',text:'하체 했어'},{role:'ai',text:'네',cards:[]},{role:'user',text:'비빔밥'},{role:'note',text:'오류'}]);assert.deepEqual(m.map(x=>x.topic),['body','body','gym','gym','meal','meal'])});
test('섞인 답은 묻던 칸에 둔다',()=>{assert.equal(cardTopic([{type:'meal'},{type:'workout'}]),null);assert.equal(cardTopic([{type:'workout'}]),'gym');assert.equal(cardTopic([]),null)});
test('주제마다 따로 최근 것만 남긴다',()=>{const a=[{topic:'gym',id:0},...Array.from({length:5},(_,i)=>({topic:'meal',id:i+1}))];assert.deepEqual(trimChat(a,2).map(x=>x.id),[0,4,5])});
test('고른 주제만 보이고, 카드 번호는 전체 대화 기준, AI에도 그 주제만 간다',()=>{const st={...newChat(),topic:'gym',msgs:[{role:'user',topic:'meal',text:'비빔밥'},{role:'ai',topic:'gym',text:'하체 기록',raw:'하체 기록',start:{key:'a',name:'스쿼트'}}]};const h=chatHTML(st,esc,{page:true,plus:true});assert.doesNotMatch(h,/비빔밥/);assert.match(h,/data-chat-start="1"/);assert.equal((h.match(/class="chip/g)||[]).length,3);assert.match(h,/data-chat-machine/);assert.equal(historyForServer(st).length,1);assert.match(tabsHTML({page:'dialog',dial:'gym'}),/data-dial-topic="gym" class="on"/)});
test('다음 목표: 다 채우면 한 단계, 아니면 한 번 더, 통증이면 그대로, 어시스트는 보조를 줄임',()=>{const s=(w,r,unit='kg')=>r.map(reps=>({weight:w,reps,unit}));
 assert.deepEqual([nextSetGoal(s(60,[12,12]),{step:2.5}).weight,nextSetGoal(s(60,[12,10])).weight,nextSetGoal(s(60,[10,9])).reps],[62.5,60,11]);
 assert.equal(nextSetGoal(s(60,[12,12]),{hold:true}).weight,60);assert.equal(nextSetGoal(s(30,[12,12]),{assisted:true,step:2.5}).weight,27.5);assert.equal(nextSetGoal(s(5,[12],'level')).weight,6);assert.equal(nextSetGoal(s(100,[12],'lb'),{step:5}).weight,105);
 /* 한 칸을 모르면 숫자를 만들지 않는다 */assert.equal(nextSetGoal(s(60,[12,12])).weight,null);assert.equal(nextSetGoal(s(60,[12,12])).up,true);assert.equal(nextSetGoal(s(35,[12,12]),{step:7}).weight,null)});
test('기구 사진 답은 내 기록으로 무게를 정하고, 기록이 없으면 지어내지 않는다',()=>{const db={workouts:[{id:'w',date:'2026-12-14',exercises:[{exerciseId:'x',name:'로우',sets:[{weight:20,reps:12,type:'웜업'},{weight:40,reps:12},{weight:40,reps:12}]}]}]},m={name:'로우 머신',confidence:'high',how:['가슴을 붙여요']};
 const a=machineMsg(db,'2026-12-20',m,{key:'x',name:'로우'});assert.match(a.text,/로우 머신이에요/);assert.match(a.text,/12\/14.*40kg로 12·12회/);assert.equal(a.start.weight,null);assert.match(a.text,/한 칸 올려서/);
 const b=machineMsg({workouts:[]},'2026-12-20',m,{key:'x',name:'로우'});assert.doesNotMatch(b.text,/kg/);assert.equal(b.start.weight,undefined);assert.equal(machineMsg(db,'2026-12-20',m,null).start,undefined)});
test('6.3.1 한 칸은 그 기구에서 써 본 무게로 배운다(웜업·다른 기구·큰 점프는 빼고)',async()=>{const {learnStep,stepFor}=await import('../insight-engine.js');
 assert.equal(learnStep([60,62.5,65,60]),2.5);assert.equal(learnStep([40]),null);assert.equal(learnStep([5,6],'level'),1);assert.equal(learnStep([100,105,115],'lb'),5);
 const w=(d,mid,sets)=>({id:d,date:d,exercises:[{exerciseId:'lp',name:'랫풀다운',machineId:mid,sets}]});
 const db={workouts:[w('2026-12-01','m1',[{weight:20,reps:12,type:'웜업'},{weight:45,reps:12},{weight:50,reps:10}]),w('2026-12-08','m2',[{weight:47.5,reps:12}])]};
 assert.equal(stepFor(db,{exerciseId:'lp',machineId:'m1'}),5);assert.equal(stepFor(db,{exerciseId:'lp',machineId:'m2'}),null);
 const m={name:'랫풀다운 머신',confidence:'high'},db2={workouts:[w('2026-12-01',null,[{weight:57.5,reps:10}]),w('2026-12-10',null,[{weight:60,reps:12},{weight:60,reps:12}])]};
 const a=machineMsg(db2,'2026-12-20',m,{key:'lp',name:'랫풀다운'});assert.equal(a.start.weight,62.5);assert.match(a.text,/한 칸 올려 62.5kg/)});
test('6.3.1 그립 찍기: 방식이 있는 종목에만, 그 그립의 지난 무게로 오늘 무게', async () => {
 const {gripOffer,gripMsg,gripOptions}=await import('../dial-topic.js');
 const row={key:'exercise:시티드 로우 머신',name:'시티드 로우 머신'};
 assert.equal(gripOffer(row).grip.label,'그립 찍기');assert.equal(gripOffer({key:'exercise:레그 프레스',name:'레그 프레스'}).grip.label,'발 위치 찍기');assert.deepEqual(gripOffer({key:'exercise:바벨 컬',name:'바벨 컬'}),{});
 assert.ok(gripOptions(row).some(o=>o[0]==='wide'));
 const w=(d,v,sets)=>({id:d,date:d,exercises:[{exerciseId:row.key,name:row.name,variant:v,sets}]});
 const db={workouts:[w('2026-12-01','',[{weight:50,reps:12},{weight:55,reps:12}]),w('2026-12-05','wide',[{weight:45,reps:12},{weight:45,reps:12}])]};
 const a=gripMsg(db,'2026-12-20',{ids:['wide'],confidence:'high',muscles:['등 위쪽'],cues:['가슴을 펴요']},row);
 assert.match(a.text,/넓게로 잡으셨어요/);assert.match(a.text,/12\/5에 45kg로 12·12회/);assert.equal(a.start.variant,'wide');assert.equal(a.start.weight,50);
 const b=gripMsg(db,'2026-12-20',{ids:['under'],confidence:'low'},row);assert.match(b.text,/기록은 아직 없어요/);assert.equal(b.start.weight,undefined);
});

// 6.3.1 다음 식사 코칭·운동 입력 마일로 한 줄
import {nextMealSlot, mealFacts} from '../dial-topic.js';
import {goalLine} from '../insight-engine.js';
test('다음 끼니·앱이 계산한 사실', () => {
 assert.equal(nextMealSlot(new Date('2026-12-22T09:00')).label, '점심');
 assert.deepEqual(nextMealSlot(new Date('2026-12-22T22:00')), {label: '내일 아침', date: '2026-12-23', time: '08:00'});
 const f = mealFacts({workouts: [{date: '2026-12-22', exercises: [{part: '하체', name: '스쿼트'}]}]}, '2026-12-22', {kcal: 812.4, protein: 61}, {label: '저녁', date: '2026-12-22', time: '18:30'});
 assert.match(f, /812kcal/); assert.match(f, /근력 하체/);
});
test('마일로 한 줄: 한 칸을 모르면 숫자를 지어내지 않는다', () => {
 const last = {sets: [{weight: 62.5, reps: 12, unit: 'kg'}, {weight: 62.5, reps: 12, unit: 'kg'}]};
 const s = {exerciseId: 'x', machineId: 'm', date: '2026-12-22', name: '랫풀다운'};
 const t = goalLine({workouts: []}, s, last);
 assert.match(t, /한 칸 올려/); assert.doesNotMatch(t, /65kg/);
 assert.equal(goalLine({workouts: []}, s, {sets: []}), '');
});
