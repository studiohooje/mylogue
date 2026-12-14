import test from 'node:test';
import assert from 'node:assert/strict';
import {MUSCLES, sharesOf, variantGroups, cleanVariant, setDose, muscleState, recoveryLeft, personFactor, muscleWords, targetsOf} from '../muscle-load.js';
import {MUSCLE_SHARES} from '../muscle-shares-data.js';
import {EXERCISE_CATALOG} from '../catalog.js';

const set = (weight, reps, o = {}) => ({weight, reps, unit: 'kg', type: '본세트', completed: true, ...o});
const ex = (name, sets, o = {}) => ({name, exerciseId: `exercise:${name}`, kind: 'strength', sets, ...o});
const wk = (date, exercises) => ({id: date, date, exercises, loggedAt: ''});

test('비율표: 근력 종목 전부, 근육 16개 안, 최댓값 1', () => {
  for (const c of EXERCISE_CATALOG.filter(x => x.kind === 'strength')) {
    const s = MUSCLE_SHARES[c.id];
    assert.ok(s, `${c.id} 비율 없음`);
    assert.equal(Math.max(...Object.values(s)), 1, c.id);
    for (const [m, v] of Object.entries(s)) { assert.ok(MUSCLES.includes(m) || m === 'shoulders', `${c.id} ${m}`);/* 5.18.9 자료의 '어깨'는 계산 때 앞·옆·뒤로 나눈다 */ assert.ok(v >= .15 && v <= 1); }
  }
});
test('등은 광배·상부 등으로 나뉜다', () => {
  assert.equal(sharesOf(ex('랫풀다운', [])).lats, 1);
  assert.equal(sharesOf(ex('시티드 케이블 로우', [])).upperBack, 1);
  // 도감에 없는 옛 기록(back)도 나뉜다
  const old = sharesOf({name: '내 로우', primaryMuscleIds: ['back'], secondaryMuscleIds: ['biceps']});
  assert.ok(old.lats && old.upperBack && old.biceps < old.upperBack);
});
test('방식: 머신·케이블만, 고르면 비율이 바뀐다. 이미 방식 묶음에 있는 그립은 다시 묻지 않는다', () => {
  assert.deepEqual(variantGroups(ex('벤치프레스', [])).map(g => g.dim), ['기구']); // 2026-12-14 바벨은 '스미스로'만
  assert.equal(variantGroups(ex('랫풀다운', [])).some(g => /그립|잡는/.test(g.dim)), false, '랫풀다운은 와이드·클로즈·언더가 이미 따로 된 종목');
  const row = ex('시티드 로우 머신', []);
  assert.ok(variantGroups(row).length >= 2);
  assert.ok(sharesOf(row, 'under').biceps > sharesOf(row).biceps);
  assert.ok(sharesOf(row, 'wide').biceps < sharesOf(row).biceps);
  assert.equal(cleanVariant('wide+narrow+under+이상한값', row), 'narrow+under');
  assert.equal(cleanVariant('wide', ex('벤치프레스', [])), '');
  const lp = ex('레그 프레스', []);
  assert.ok(sharesOf(lp, 'feetHigh').glutes > sharesOf(lp).glutes);
});
test('세트 강도: 웜업은 작게, 최고 기록에 가까울수록 크게', () => {
  assert.equal(setDose(set(20, 10, {type: '웜업'}), 100), .15);
  assert.ok(setDose(set(60, 10), 80) > setDose(set(40, 10), 80));
  assert.equal(setDose(set(60, 10, {completed: false}), 80), 0);
});
test('상태: 한 날은 주황, 다음 날은 파랑, 며칠 지나면 준비됨', () => {
  const db = {workouts: [wk('2026-12-01', [ex('랫풀다운', [set(50, 10), set(50, 10), set(50, 10), set(50, 10), set(50, 10)])])], settings: {}};
  const d0 = muscleState(db, '2026-12-01');
  assert.equal(d0.state.lats, 'use1');
  assert.equal(d0.state.biceps, 'use2', '조금 개입한 근육은 연하게');
  const d1 = muscleState(db, '2026-12-02', '2026-12-02T12:00:00');
  assert.ok(['rec1', 'rec2'].includes(d1.state.lats));
  const d7 = muscleState(db, '2026-12-08', '2026-12-08T12:00:00');
  assert.equal(d7.state.lats, 'ready');
  assert.ok(d7.ready.includes('biceps'), '준비된 부위는 전부');
  assert.equal(d7.state.quads, undefined, '한 적 없는 부위는 표시 없음');
  assert.equal(d7.info.lats.items[0].name, '랫풀다운');
  assert.ok(recoveryLeft(db, '2026-12-02', '2026-12-02T12:00:00').back > 0);
});
test('가볍게 조금만 쓴 근육은 빨리 준비된다', () => {
  const db = {workouts: [wk('2026-12-01', [ex('랫풀다운', [set(50, 10), set(50, 10), set(50, 10), set(50, 10), set(50, 10)])])], settings: {}};
  const s = muscleState(db, '2026-12-03', '2026-12-03T08:00:00');
  assert.ok((s.fatigue.forearms || 0) < (s.fatigue.lats || 0));
});
test('필라테스(가): 한 날 연한 주황, 다음 날만 연한 파랑', () => {
  const db = {workouts: [wk('2026-12-05', [{name: '필라테스', kind: 'cardio', part: '필라테스', durationMin: 50, sets: []}])], settings: {}};
  assert.equal(muscleState(db, '2026-12-05').state.abs, 'use2');
  assert.equal(muscleState(db, '2026-12-06', '2026-12-06T12:00:00').state.abs, 'rec2');
  assert.equal(muscleState(db, '2026-12-07', '2026-12-07T12:00:00').state.abs, 'ready');
});
test('필라테스 동작은 띄어쓰기·다른 이름으로 적어도 초점을 찾는다', () => {
  const day = moves => muscleState({workouts: [wk('2026-12-05', [{name: '필라테스', kind: 'cardio', part: '필라테스', sets: [], moves}])], settings: {}}, '2026-12-05').used.map(u => u.id || u).sort().join();
  assert.equal(day([{name: '롱스트레치'}]), day([{name: '롱 스트레치'}]));
  assert.notEqual(day([{name: '롱스트레치'}]), day([]), '못 찾으면 기본 코어 묶음으로 떨어진다');
});
test('사람 보정: 나이는 길게, 여성은 조금 짧게, 없으면 1', () => {
  assert.equal(personFactor({}), 1);
  assert.ok(personFactor({age: 56}) > personFactor({age: 26}));
  assert.ok(personFactor({ageBand: '50'}) > personFactor({ageBand: '20'}), '가입 때 고른 나이대');
  assert.ok(personFactor({sex: 'female'}) < 1);
});
test('글로 묶기와 그림용 타깃', () => {
  // 5.18.9 대표님: 기본은 큰 근육으로 묶고 작은 근육은 숨김, 설정으로 나눠서·일부만
  assert.deepEqual(muscleWords(['lats', 'upperBack', 'biceps']), ['등', '팔']);
  assert.deepEqual(muscleWords(['quads', 'glutes', 'hamstrings', 'forearms']), ['하체']);
  assert.deepEqual(muscleWords(['lats', 'upperBack', 'biceps'], {mode: {등: 'split'}}), ['광배', '상부 등', '팔']);
  assert.deepEqual(muscleWords(['quads', 'glutes', 'abs'], {mode: {하체: 'some'}, some: {하체: ['앞허벅지']}, small: ['복근']}), ['앞허벅지', '하체', '복근'], '일부만: 고른 것만 따로, 나머지는 하체');
  assert.ok(targetsOf(ex('벤치프레스', [])).primary.includes('chest'));
});

test('방식 칸: 기록에 남고, 이 종목에 없는 값은 버리고, 방식마다 무게를 따로 기억한다', async () => {
  const {cleanWorkout} = await import('../domain.js');
  const {lastSession, quickWorkoutRecord} = await import('../quick-entry.js');
  const {prefillFor, variantNow} = await import('../set-prefill.js');
  const mk = (date, variant, weight) => cleanWorkout({date, exercises: [{name: '시티드 로우 머신', exerciseId: 'exercise:시티드 로우 머신', variant, sets: [{weight, reps: 10}]}]});
  const a = mk('2026-12-01', 'wide', 40), b = mk('2026-12-02', 'under+이상한값', 55), c = mk('2026-12-03', '', 50);
  assert.equal(a.exercises[0].variant, 'wide');
  assert.equal(b.exercises[0].variant, 'under');
  assert.equal(c.exercises[0].variant, undefined, '안 고르면 칸 자체가 없다(옛 기록과 같은 모양)');
  assert.equal(cleanWorkout({date: '2026-12-01', exercises: [{name: '벤치프레스', variant: 'wide', sets: [{weight: 60, reps: 5}]}]}).exercises[0].variant, undefined, '프리웨이트는 방식 칸 없음');
  const db = {workouts: [a, b, c], machines: [], settings: {}};
  const s = {date: '2026-12-08', exerciseId: 'exercise:시티드 로우 머신', machineId: '', sets: [], workoutId: null};
  assert.equal(variantNow(s, db), '', '마지막에 한 방식(기본)');
  assert.equal(lastSession(db, s).sets[0].weight, 50);
  const wide = {...s, variants: {'exercise:시티드 로우 머신|': 'wide'}};
  assert.equal(lastSession(db, wide).sets[0].weight, 40);
  assert.equal(prefillFor(wide, db, {lastSession}).weight, 40);
  assert.equal(lastSession(db, {...s, variants: {'exercise:시티드 로우 머신|': 'narrow'}}), null, '처음 하는 방식은 지난 기록 없음');
  // 한 번의 운동에서 방식을 바꾸면 종목이 둘로 나뉘어 저장된다
  const item = {exerciseId: 'exercise:시티드 로우 머신', machineId: '', exercise: {name: '시티드 로우 머신', kind: 'strength'}, unit: 'kg', reps: 10, completedAt: '2026-12-08T10:00'};
  const rec = quickWorkoutRecord({...s, gymName: '', title: '', sets: [{...item, id: '1', weight: 40, variant: 'wide'}, {...item, id: '2', weight: 55, variant: 'under'}]}, db);
  assert.deepEqual(rec.exercises.map(e => e.variant), ['wide', 'under']);
});

test('가입 문답: 성별·나이대는 선택 — 안 골라도 끝나고, 고르면 저장된다', async () => {
  const P = await import('../prefs.js');
  const {emptyDB} = await import('../domain.js');
  for (const k of ['sex', 'ageBand']) { const q = P.QUESTIONS.find(x => x.key === k); assert.ok(q.optional && /선택 입력/.test(q.s)); }
  const st = P.newOnboarding(emptyDB());
  assert.equal(st.answers.sex, null);
  const none = P.finishOnboarding(emptyDB(), st.answers);
  assert.equal(P.prefsOf(none).onboarded, true);assert.equal(none.settings.nutritionProfile.sex, undefined);
  const some = P.finishOnboarding(emptyDB(), {...st.answers, sex: 'female', ageBand: '40'});
  assert.equal(some.settings.nutritionProfile.sex, 'female');assert.equal(P.prefsOf(some).ageBand, '40');
});
test('홈 근육 줄: 기본은 큰 근육(등), 작은 근육은 빼고, 설정하면 광배·상부 등으로 따로', async () => {
  const {muscleRowHTML} = await import('../timeline-view.js');
  const three = [set(60, 8), set(60, 8), set(60, 8)];
  const db = {workouts: [wk('2026-12-05', [ex('데드리프트', three), ex('랫풀다운', three), ex('시티드 케이블 로우', three)])], settings: {}};
  assert.ok(muscleState(db, '2026-12-05').state.erectors, '계산에는 그대로 있다(운동 탭 큰 그림)');
  const html = muscleRowHTML(db, '2026-12-05');
  assert.ok(!/척추기립근|승모근|옆구리/.test(html.replace(/<svg[\s\S]*?<\/svg>/g, '')), '글에 없다');
  assert.ok(/오늘 쓴 근육 [^"]*등/.test(html) && !/상부 등/.test(html.replace(/<svg[\s\S]*?<\/svg>/g, '')));
  assert.ok(!/aria-label="(척추기립근|옆구리) (오늘|회복|준비)/.test(html), '숨긴 근육은 그림에도 칠하지 않는다');
  assert.ok(/aria-label="광배 오늘/.test(html));
  const split = muscleRowHTML({...db, settings: {preferences: {muscleView: {mode: {등: 'split'}}}}}, '2026-12-05');
  assert.ok(/광배/.test(split.replace(/<svg[\s\S]*?<\/svg>/g, '')) && /상부 등/.test(split.replace(/<svg[\s\S]*?<\/svg>/g, '')));
});

test('5.18.9 어깨 앞·옆·뒤: 종목 이름으로 나누고, 회복 계산에는 어깨 하나로도 남긴다', () => {
  const sh = n => sharesOf(ex(n, []));
  assert.ok(sh('벤치프레스').frontDelt > 0 && !sh('벤치프레스').rearDelt && !('shoulders' in sh('벤치프레스')));
  assert.equal(sh('사이드 레터럴 레이즈').sideDelt, 1);
  assert.equal(sh('페이스 풀').rearDelt > sh('페이스 풀').frontDelt || !sh('페이스 풀').frontDelt, true);
  assert.ok(sh('바벨 로우').rearDelt > 0 && !sh('바벨 로우').frontDelt);
  assert.ok(sh('오버헤드 프레스').frontDelt >= sh('오버헤드 프레스').sideDelt);
  const three = [set(40, 10), set(40, 10), set(40, 10)];
  const db = {workouts: [wk('2026-12-05', [ex('사이드 레터럴 레이즈', three)])], settings: {}};
  assert.ok(recoveryLeft(db, '2026-12-06').shoulders > 0, '코치·인사이트가 쓰는 예전 이름');
});

test('5.18.9 회복 %·다 회복 시각, 근육 보기 설정 정리', async () => {
  const {recoveryEta, etaWords, cleanMuscleView, viewLists} = await import('../muscle-load.js');
  const t0 = new Date('2026-12-09T12:00:00').getTime();
  const st = {contrib: {lats: [[1, 24, 60]]}, t0};
  const e = recoveryEta(st, ['lats']);
  assert.ok(e && e.pct >= 10 && e.pct <= 90 && e.pct % 10 === 0 && e.at > t0);
  assert.equal(recoveryEta({contrib: {}, t0}, ['lats']), null);
  assert.match(etaWords(new Date('2026-12-10T14:10:00').getTime(), t0), /내일 오후 2시쯤/);
  assert.deepEqual(cleanMuscleView({mode: {가슴: 'split', 등: 'x', 팔: 'some'}, some: {팔: ['이두', '없는']}, small: ['복근', '없음']}), {mode: {팔: 'some'}, some: {팔: ['이두']}, small: ['복근']});
  const V = viewLists({state: {quads: 'use1', glutes: 'rec1', lats: 'rec2', chest: 'ready'}, fatigue: {glutes: .6, lats: .2}}, null);
  assert.deepEqual([V.used.map(u => u.name), V.recovering.map(u => u.name), V.ready.map(u => u.name)], [['하체'], ['등'], ['가슴']], '한 칸은 한 곳에만');
});
