import test from 'node:test';
import assert from 'node:assert/strict';
import {quickMealState, applyQuickMeal, mealDiff, rowTotals, stepFor, quickMealHTML, quickWorkoutState, applyQuickWorkout, quickWorkoutHTML} from '../quick-edit.js';
import {profileOf, avatarHTML, setProfile, profileEditHTML, coachTagText} from '../profile.js';
import {newCrop, moveCrop, cropBox} from '../profile-ui.js';
import {cleanMeal, cleanWorkout} from '../domain.js';

const d = '2026-11-20';
const m1 = cleanMeal({id:'m1', date:d, slot:'점심', mealGroupId:'g1', loggedAt:`${d}T12:30:00`, name:'현미밥', servingQty:210, servingUnit:'g', calories:330, carbs:72, protein:6, fat:2});
const m2 = cleanMeal({id:'m2', date:d, slot:'점심', mealGroupId:'g1', loggedAt:`${d}T12:30:00`, name:'닭가슴살', servingQty:1, servingUnit:'개', calories:120, carbs:0, protein:24, fat:2});
const db = {meals:[m1, m2], workouts:[cleanWorkout({id:'w1', date:d, title:'하체', exercises:[{id:'e1', name:'스쿼트', sets:[{id:'s1', weight:60, reps:8}, {id:'s2', weight:60, reps:8}]}, {id:'e2', name:'레그 컬', sets:[{id:'s3', weight:30, reps:12}]}]})], settings:{}};

test('식사 빠른 수정: 한 끼 전체, 양을 바꾸면 영양값도 같은 비율로', () => {
 const st = quickMealState(db, d, 'g1');
 assert.equal(st.rows.length, 2); assert.equal(st.slot, '점심');
 assert.equal(stepFor('g'), 10); assert.equal(stepFor('개'), 0.5);
 st.rows[0].qty = 105;
 assert.deepEqual(rowTotals(st.rows[0]), {calories:165, carbs:36, protein:3, fat:1});
 st.rows[1].removed = true; st.time = '13:10'; st.slot = '저녁';
 const out = applyQuickMeal(db, st);
 assert.equal(out.meals.length, 1);
 assert.equal(out.meals[0].servingQty, 105); assert.equal(out.meals[0].calories, 165); assert.equal(out.meals[0].slot, '점심', '4.4.3: 끼니 칸이 없어져 원래 끼니 값은 그대로');assert.doesNotMatch(quickMealHTML(st),/qm-slot/);
 assert.equal(new Date(out.meals[0].loggedAt).getHours(), 13);
 assert.match(quickMealHTML(st), /data-qm-step="0"/);
 assert.match(quickMealHTML(st), /되돌리기/);
});

test('식사 빠른 수정: AI 추정 범위도 양을 따라간다', () => {
 const m = cleanMeal({...m1, aiEstimate:{estimated:true, caloriesMin:300, caloriesMax:360, proteinMin:5, proteinMax:7}}), db2 = {...db, meals:[m, m2]}, st = quickMealState(db2, d, 'g1');
 assert.equal(applyQuickMeal(db2, st).meals.find(x => x.id === 'm1').aiEstimate.caloriesMin, 300);
 st.rows[0].qty = 420;
 const e = applyQuickMeal(db2, st).meals.find(x => x.id === 'm1').aiEstimate;
 assert.deepEqual([e.caloriesMin, e.caloriesMax, e.proteinMin, e.proteinMax], [600, 720, 10, 14]);
});

test('운동 빠른 수정: 세트 무게·횟수·삭제, 빈 종목은 막음', () => {
 const st = quickWorkoutState(db.workouts[0]);
 st.ex[0].sets[1].weight = 62.5; st.ex[0].sets[1].reps = 6; st.ex[1].removed = true;
 const out = applyQuickWorkout(db, st);
 const w = out.workouts[0];
 assert.equal(w.exercises.length, 1);
 assert.equal(w.exercises[0].sets[1].weight, 62.5); assert.equal(w.exercises[0].sets[1].originalWeight, 62.5); assert.equal(w.exercises[0].sets[1].reps, 6);
 st.ex[0].sets.forEach(s => s.removed = true);
 assert.throws(() => applyQuickWorkout(db, st), /종목 빼기/);
 assert.match(quickWorkoutHTML(quickWorkoutState(db.workouts[0])), /data-qw-setadd="0"/);
 assert.match(quickWorkoutHTML(quickWorkoutState(db.workouts[0])), /자세히 고치기/);
});

test('프로필: 기본 그림 10개나 내 사진, 테두리는 플러스만, 다른 값은 지우지 않는다', () => {
 const user = {displayName:'Moon', email:'m@x.com', photoURL:'https://p/x.jpg'}, pic = 'data:image/jpeg;base64,AAAA';
 assert.equal(profileOf({settings:{}}, user).name, 'Moon'); assert.equal(profileOf({settings:{}}, user).id, 'm1');
 assert.equal(profileOf({settings:{nutritionProfile:{sex:'female'}}}, user).id, 'f1');
 let db = setProfile({settings:{profile:{coachTag:{title:'코치'}}}}, {nickname:'문', avatar:{id:'f3'}});
 assert.equal(profileOf(db, user).name, '문'); assert.equal(coachTagText(db, '문'), '문 코치', '칭호는 그대로');
 assert.equal(coachTagText({settings:{profile:{coachTag:{name:'이준호', title:'코치'}}}}, '문'), '이준호 코치', '전에 따로 적은 이름 유지');
 assert.match(avatarHTML(profileOf(db)), /art\/avatar\/f3\.webp/); assert.doesNotMatch(avatarHTML(profileOf(db)), /ring-|p\/x\.jpg/);
 assert.match(avatarHTML(profileOf(db), 'x', {plus:true}), /ring-aurora/);
 db = setProfile(db, {photo:pic, ring:'star'}); assert.match(avatarHTML(profileOf(db), 'x', {plus:true}), /base64,AAAA.*ring-star/);
 for(const bad of ['https://x/a.jpg', 'data:image/svg+xml;base64,AAAA', pic+'"onerror=1', pic+'A'.repeat(40000)]) assert.equal(profileOf(setProfile(db, {photo:bad})).photo, '');
 assert.equal(profileOf(setProfile(db, {avatar:{id:'evil'}, ring:'evil'})).id, 'm1'); assert.equal(profileOf(setProfile(db, {ring:'evil'})).ring, '');
 const free = profileEditHTML({view:'main'}, db, {user}), plus = profileEditHTML({view:'main'}, db, {user, plus:true, coach:true, tagReady:true, tag:'moon'});
 assert.equal((free.match(/data-pf-avatar=/g) || []).length, 10); assert.equal((free.match(/aria-disabled/g) || []).length, 3); assert.doesNotMatch(free, /@moon|회원에게는/);
 assert.doesNotMatch(plus, /aria-disabled/); assert.match(plus, /@moon/); assert.match(plus, /회원에게는 문 코치/);
});
test('사진 자르기: 사진 밖으로 나가지 않고, 키우면 잘리는 칸이 작아진다', () => {
 const c = newCrop('u', 800, 400); assert.deepEqual(cropBox(c), {x:200, y:0, side:400});
 moveCrop(c, 9999, 9999); let b = cropBox(c); assert.ok(Math.abs(b.x) < 1e-6 && Math.abs(b.y) < 1e-6);
 moveCrop(c, -9999, 0, 2); b = cropBox(c); assert.ok(Math.abs(b.side-200) < 1e-6 && Math.abs(b.x-600) < 1e-6 && b.y >= 0);
 moveCrop(c, 0, 0, 99); assert.equal(c.z, 4);
});

test('4.11.0 R-6 단위와 양을 함께 바꾸면 원래 저장 음식은 지키고 새 단위 음식만 추가',async()=>{const {quickMealState,applyQuickMeal}=await import('../quick-edit.js');const db={meals:[{id:'m1',date:'2026-11-22',mealGroupId:'G',slot:'식사',name:'현미밥',servingQty:210,servingUnit:'g',calories:300,loggedAt:'2026-11-22T10:00:00'}],foods:[{id:'f1',name:'현미밥',servingQty:100,servingUnit:'g',calories:143}]};const st=quickMealState(db,'2026-11-22','G');st.rows[0].unit='공기';st.rows[0].qty=2;const out=applyQuickMeal(db,st);const g=out.foods.find(f=>f.servingUnit==='g'),b=out.foods.find(f=>f.servingUnit==='공기');assert.equal(g.calories,143);assert.ok(b);assert.equal(out.foods.length,2)});

test('4.11.0 R-8 날짜·시각만 바꿔도 바뀐 것으로 본다',()=>{const db={meals:[{id:'m1',date:'2026-11-22',mealGroupId:'G',slot:'식사',name:'김밥',servingQty:1,servingUnit:'줄',calories:400,loggedAt:'2026-11-22T12:00:00'}]};const st=quickMealState(db,'2026-11-22','G');assert.equal(mealDiff(st),'바뀐 것 없음');st.time='13:00';assert.match(mealDiff(st),/날짜·시각/)});

test('4.11.0 R-11 단위 목록 하나로, mg·oz는 g으로',async()=>{const d=await import('../domain.js');const b=await import('../meal-batch.js');const q=await import('../quick-edit.js');assert.equal(b.UNIT_OPTIONS,d.MEAL_UNITS);assert.equal(q.UNITS,d.MEAL_UNITS);assert.deepEqual(d.normalizeUnit(500,'mg'),{qty:0.5,unit:'g'});assert.deepEqual(d.normalizeUnit(2,'oz'),{qty:56.7,unit:'g'})});

test('4.11.0 도감 검수: 한쪽씩 종목은 per-side, 이름에 덤벨 없는 덤벨 종목은 한 손 기준',async()=>{const {EXERCISE_CATALOG}=await import('../catalog.js');const f=n=>EXERCISE_CATALOG.find(x=>x.name===n);for(const n of ['런지','덤벨 스텝업','원암 덤벨 로우','토르소 로테이션 머신'])assert.equal(f(n)?.repBasis,'per-side',n);for(const n of ['해머 컬','사이드 레터럴 레이즈'])assert.equal(f(n)?.weightBasis,'per-hand',n);assert.equal(f('오버헤드 프레스')?.equipment,'바벨')});

// 6.2.8 첫 사용 점검 B2: 간편으로 남긴 종목에 세트를 더해도 저장되고, 새 세트도 간편 세트로 남는다
test('간편 종목 세트 추가', () => {
 const w = {id:'w9', date:'2026-12-20', title:'가슴', exercises:[{id:'e1', name:'벤치프레스', sets:[{id:'s1', weight:null, reps:null, easy:true, completed:true}, {id:'s2', weight:null, reps:null, easy:true, completed:true}]}]};
 const d = {...db, workouts:[w]};
 const st = quickWorkoutState(w);
 st.ex[0].sets.push({id:'s3', weight:null, reps:null, unit:'kg', completed:true});
 const out = applyQuickWorkout(d, st).workouts[0];
 assert.equal(out.exercises[0].sets.length, 3);
 assert.equal(out.exercises[0].sets[2].easy, true);
 // 자세히 종목(빈 값 아님)은 여전히 무게·횟수를 요구
 const st2 = quickWorkoutState(db.workouts[0]); st2.ex[0].sets.push({id:'sx', weight:null, reps:null, unit:'kg', completed:true});
 assert.throws(() => applyQuickWorkout(db, st2), /무게와 횟수/);
});
