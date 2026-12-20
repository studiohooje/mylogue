// 6.0.2 다이얼로그를 식단·운동·수치로 나누기 + 기구 사진 무게 추천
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
 assert.deepEqual([nextSetGoal(s(60,[12,12])).weight,nextSetGoal(s(60,[12,10])).weight,nextSetGoal(s(60,[10,9])).reps],[65,60,11]);
 assert.equal(nextSetGoal(s(60,[12,12]),{hold:true}).weight,60);assert.equal(nextSetGoal(s(30,[12,12]),{assisted:true}).weight,27.5);assert.equal(nextSetGoal(s(5,[12],'level')).weight,6);assert.equal(nextSetGoal(s(100,[12],'lb')).weight,110)});
test('기구 사진 답은 내 기록으로 무게를 정하고, 기록이 없으면 지어내지 않는다',()=>{const db={workouts:[{id:'w',date:'2026-12-14',exercises:[{exerciseId:'x',name:'로우',sets:[{weight:20,reps:12,type:'웜업'},{weight:40,reps:12},{weight:40,reps:12}]}]}]},m={name:'로우 머신',confidence:'high',how:['가슴을 붙여요']};
 const a=machineMsg(db,'2026-12-20',m,{key:'x',name:'로우'});assert.match(a.text,/로우 머신이에요/);assert.match(a.text,/12\/14.*40kg로 12·12회/);assert.equal(a.start.weight,45);
 const b=machineMsg({workouts:[]},'2026-12-20',m,{key:'x',name:'로우'});assert.doesNotMatch(b.text,/kg/);assert.equal(b.start.weight,undefined);assert.equal(machineMsg(db,'2026-12-20',m,null).start,undefined)});
