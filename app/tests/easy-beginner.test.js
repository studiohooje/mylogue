import test from 'node:test';import assert from 'node:assert/strict';
import {$s,$f} from '../app-state.js';
import {EXERCISE_CATALOG,resolveExercise} from '../catalog.js';
import {easyModal,easyClick,EZ_VOICE} from '../easy-input.js';
import {replyToMsg} from '../ai-chat.js';
import {goalless} from '../nutrition-goals.js';
import {noticeForMe} from '../error-log.js';
import {emptyDB} from '../domain.js';
const easyDB=()=>{const d=emptyDB();d.settings.preferences={inputMode:'easy'};return d};
const setup=()=>{$s.db=easyDB();$s.modal='quick-workout';$s.DEMO=true;Object.assign($f,{today:()=>'2026-12-30',render(){},toast(){},allExercises:()=>EXERCISE_CATALOG,recordHint(){},save:d=>d});return $s.quickWorkout={date:'2026-12-30',sets:[],gymName:''}};
const tap=d=>easyClick({dataset:d});
test('기록이 없으면 그림에서 고르고, 필라테스는 시간·느낌만 골라 저장한다',()=>{
 setup();let h=easyModal();assert.match(h,/data-ez-(cam|login)/);assert.match(h,/data-ez-quick="1"/);
 tap({ezQuick:'1'});h=easyModal();assert.match(h,/얼마나 했어요/);assert.match(h,/<b>필라테스<\/b>/);
 tap({ezPil:'exercise:필라테스 리포머'});tap({ezDur:'40'});tap({ezFeel:'0|9'});tap({ezSave:''});
 const e=$s.db.workouts[0].exercises[0];assert.equal(e.name,'필라테스 리포머');assert.equal(e.durationMin,40);assert.equal(e.effort,9);
});
test('그림 여덟 개는 모두 도감의 종목',()=>{for(const n of ['걷기','필라테스','요가','러닝머신','실내 자전거','수영','달리기','벤치프레스'])assert.ok(resolveExercise(n)?.id,n)});
test('운동 사진 답: 계기판은 시간·거리, 기구만 보이면 무게·횟수를 지어내지 않는다',()=>{
 const read=rec=>replyToMsg('네\n```json\n'+JSON.stringify({type:'mylogue.records',records:[rec]})+'\n```',$s.db).cards.flatMap(c=>c.parsedData.exercises);
 let s=setup();easyModal();EZ_VOICE.easy(s,read({type:'workout',date:'2026-12-30',exercises:[{name:'러닝머신',minutes:32,km:3.1}]}));assert.equal(s.ez.items[0].min,32);assert.equal(s.ez.items[0].km,3.1);
 s=setup();easyModal();EZ_VOICE.easy(s,read({type:'workout',date:'2026-12-30',exercises:[{name:'랫풀다운',sets:3}]}));const it=s.ez.items[0];assert.equal(it.sets,3);assert.equal(it.w,null);assert.equal(it.r,null);
});
test('목표를 정한 적 없는 간편 회원만 목표·탄단지를 숨긴다',()=>{
 const d=easyDB();assert.equal(goalless(d.settings),true);assert.equal(goalless({...d.settings,calorieGoal:1900}),false);assert.equal(goalless({...d.settings,nutritionProfile:{sex:'male'}}),false);assert.equal(goalless(emptyDB().settings),false);
});
test('약관 변경 안내는 그 전부터 쓰던 사람에게만',()=>{
 const n={id:'2026-12-29-terms'};assert.equal(noticeForMe(n,{db:emptyDB()}),null);assert.equal(noticeForMe(n,{signedIn:true,consentAt:'2026-12-30T01:00'}),null);
 assert.equal(noticeForMe(n,{signedIn:true,consentAt:'2026-12-10T01:00'}),n);assert.equal(noticeForMe(n,{signedIn:true}),n);assert.equal(noticeForMe(n,{db:{meals:[{date:'2026-12-01'}]}}),n);assert.equal(noticeForMe({id:'update-7'},{db:{}}).id,'update-7');
});
