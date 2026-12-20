import test from 'node:test';import assert from 'node:assert/strict';
import {$s,$f} from '../app-state.js';
import {withPrefs,prefsOf,newOnboarding,onboardingPick,onboardingMove,finishOnboarding,QUESTIONS} from '../prefs.js';
import {cleanWorkout} from '../domain.js';
import {easyOn,easyModal,withEasySwitch,easyClick,easySheetKind,recentSets} from '../easy-input.js';
const db0={settings:{},workouts:[],meals:[],body:[]};
test('자세히 계정이면 간편 코드는 아무것도 하지 않는다',()=>{
 $s.db=db0;$s.modal='quick-workout';$s.quickWorkout={date:'2026-12-20',sets:[]};
 assert.equal(easyOn(),false);assert.equal(easyModal(),null);assert.equal(withEasySwitch('<h2>a</h2><button class="close">'),'<h2>a</h2><button class="close">');
 assert.equal(easySheetKind('workout'),null);assert.equal(easyClick({dataset:{ezMode:'1'}}),false);assert.equal($s.quickWorkout.ez,undefined);
});
test('가입: 자세히면 아무것도 더 저장하지 않고, 간편이면 세부 질문 둘을 건너뛴다',()=>{
 assert.equal('inputMode' in finishOnboarding(db0,newOnboarding(db0).answers).settings.preferences,false);
 const s=newOnboarding(db0);onboardingPick(s,'easy');const seen=[];while(s.step<QUESTIONS.length){seen.push(QUESTIONS[s.step].key);onboardingMove(s,1)}
 assert.ok(!seen.includes('workoutMode')&&!seen.includes('mealMode'));
 assert.equal(prefsOf(finishOnboarding(db0,s.answers)).inputMode,'easy');
});
test('지난번처럼: 최근 웨이트 구성 셋, 웜업·예정은 빼고',()=>{
 const w=(id,date,part,x={})=>({id,date,exercises:[{exerciseId:id,name:id,part,sets:[{weight:10,reps:5,type:'웜업'},{weight:null,reps:null,easy:true,rpe:7},{weight:10,reps:5}]}],...x});
 const r=recentSets({workouts:[w('a','2026-12-14','하체'),w('b','2026-12-15','등'),w('c','2026-12-17','가슴'),w('d','2026-12-18','등'),w('e','2026-12-19','어깨',{planned:true})]},'2026-12-20');
 assert.deepEqual(r.map(x=>x.label),['하체 · 월','가슴 · 목','등 · 금']);assert.equal(r[0].ex[0].n,2);
});
test('안 적은 무게·횟수는 간편 세트만 빈 값으로 남고 0이 되지 않는다',()=>{
 const w=cleanWorkout({id:'w',date:'2026-12-20',title:'하체',exercises:[{exerciseId:'x',name:'스쿼트',sets:[{id:'1',easy:true,weight:null,reps:null,rpe:9,completed:true}]}]});
 const s=w.exercises[0].sets[0];assert.equal(s.weight,null);assert.equal(s.reps,null);assert.equal(s.rpe,9);assert.equal(s.easy,true);
});
