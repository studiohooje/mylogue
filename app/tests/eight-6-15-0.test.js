// 6.15.0 새 기능 여덟 가지의 계산 부분
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {$f} from '../app-state.js';
import {findRecords} from '../rec-find.js';
import {exportSheets, xlsxBlob, rangeOf} from '../rec-export.js';
import {lastWeekDraft, draftMeals, weekCells} from '../week-meals.js';
import {cleanEvent, remindTimes, remindList} from '../schedule-plan.js';
import {ivAt} from '../interval-timer.js';
import {weekParts, partGoal, stepPartGoal} from '../workout-page.js';
import {cleanWorkout, cleanMeal} from '../domain.js';
import {quickWorkoutRecord, lastSessions} from '../quick-entry.js';

$f.today = () => '2026-12-29';
const meal = (date, name, at, x = {}) => cleanMeal({date, name, calories: 300, carbs: 30, protein: 20, fat: 10, servingQty: 1, servingUnit: '인분', slot: '식사', mealGroupId: `${date}-${at}`, loggedAt: new Date(`${date}T${at}:00`).toISOString(), ...x});
const wk = (date, sets, x = {}) => cleanWorkout({date, title: '하체', exercises: [{exerciseId: 'exercise:스쿼트', name: '스쿼트', part: '하체', sets}], ...x});
const set = (x = {}) => ({weight: 60, reps: 10, unit: 'kg', type: '본세트', completed: true, ...x});

test('기록 찾기: 끼니로 묶고, 예정은 빼고, 세트 메모·일정도 찾는다', () => {
  const db = {settings: {schedule: {events: [cleanEvent({kind: 'meal', date: '2026-12-06', title: '회식', note: '김치 찌개집'})]}}, body: [], meals: [meal('2026-12-21', '김치찌개', '19:00'), meal('2026-12-21', '현미밥', '19:00'), meal('2026-12-30', '김치찌개', '19:00', {planned: true})], workouts: [wk('2026-12-20', [set({note: '왼쪽 무릎 당김'})])]};
  const r = findRecords(db, '김치찌개');
  assert.equal(r.meal.length, 1); assert.equal(r.meal[0].title, '김치찌개 · 현미밥'); assert.equal(r.meal[0].val, '600kcal'); assert.equal(r.sched.length, 1);
  assert.equal(findRecords(db, '무릎').work[0].sub, '왼쪽 무릎 당김');
  assert.equal(findRecords(db, ' ').meal.length, 0);
});

test('일정 알림: 시각이 있을 때만, 매주는 앞으로의 시각들, 맞은 날은 뺀다', () => {
  assert.equal(cleanEvent({kind: 'med', date: '2026-12-29', remind: 0}).remind, undefined);
  const e = cleanEvent({id: 'a', kind: 'med', title: '주사', date: '2026-12-29', time: '09:00', repeat: 'week', remind: 60}), now = new Date('2026-12-29T07:00:00').getTime();
  const ts = remindTimes({settings: {}}, e, now);
  assert.equal(ts.length, 8); assert.equal(ts[0], new Date('2026-12-29T08:00:00').getTime()); assert.equal(ts[1], new Date('2027-01-05T08:00:00').getTime());
  assert.equal(remindTimes({settings: {schedule: {shots: [{date: '2026-12-29', ev: 'a'}]}}}, e, now)[0], ts[1]);
  assert.equal(remindList({settings: {schedule: {events: [e, cleanEvent({kind: 'etc', date: '2026-12-01', time: '09:00', remind: 0})]}}}, now).length, 1, '지난 일정은 맡기지 않음');
});

test('한 주 식단: 지난주를 빈칸에만, 지난 날은 빼고, 예정으로 넣는다', () => {
  const db = {settings: {}, meals: [meal('2026-12-22', '오트밀', '08:00'), meal('2026-12-23', '연어덮밥', '18:30'), meal('2026-12-21', '지난 월요일', '12:00'), meal('2026-12-30', '이미 있음', '18:30', {planned: true})]};
  const d = lastWeekDraft(db, '2026-12-28', '2026-12-29');
  assert.deepEqual(Object.keys(d), ['2026-12-29|아침']);
  const m = draftMeals(d); assert.equal(m.length, 1); assert.equal(m[0].planned, true); assert.equal(m[0].name, '오트밀'); assert.equal(m[0].calories, 300); assert.notEqual(m[0].id, db.meals[0].id);
  assert.ok(weekCells({meals: m}, '2026-12-28')['2026-12-29|아침']);
});

test('세트 메모: 저장·지난번 표까지 따라가고 60자까지', () => {
  const w = quickWorkoutRecord({date: '2026-12-28', title: '', sets: [{id: 'x', exerciseId: 'exercise:스쿼트', machineId: '', exercise: {name: '스쿼트', part: '하체'}, weight: 60, reps: 10, unit: 'kg', note: '가'.repeat(80), completedAt: '2026-12-28T10:00'}]}, {settings: {}, workouts: []});
  assert.equal(w.exercises[0].sets[0].note.length, 60);
  assert.equal(lastSessions({settings: {}, workouts: [w]}, {exerciseId: 'exercise:스쿼트', machineId: '', date: '2026-12-29', sets: []})[0].sets[0].note.length, 60);
  assert.equal('note' in wk('2026-12-20', [set()]).exercises[0].sets[0], false);
});

test('부위별 주간 세트: 월~일, 웜업 빼고, 목표는 1~40', () => {
  const db = {settings: {}, workouts: [wk('2026-12-28', [set(), set({type: '웜업'})]), wk('2026-12-27', [set()]), wk('2027-01-03', [set()], {planned: true})]};
  assert.deepEqual(weekParts(db, new Date('2026-12-29T12:00:00')), {'하체': 1});
  assert.equal(partGoal(stepPartGoal(db, '하체', 1), '하체'), 13); assert.equal(partGoal(stepPartGoal(db, '하체', -99), '하체'), 1);
});

test('인터벌: 운동→쉬기→다음, 마지막 쉬기 없이 끝', () => {
  const c = {w: 40, r: 20, n: 2};
  assert.deepEqual([ivAt(c, 0).on, ivAt(c, 0).left], [true, 40]);
  assert.deepEqual([ivAt(c, 40000).on, ivAt(c, 40000).left], [false, 20]);
  assert.deepEqual([ivAt(c, 60000).i, ivAt(c, 60000).on], [1, true]);
  assert.equal(ivAt(c, 99999).done, undefined); assert.equal(ivAt(c, 100000).done, true);
});

test('내보내기: 엑셀 파일이 멀쩡한 압축이고 글자·숫자가 그대로', async () => {
  const db = {settings: {}, body: [{date: '2026-12-29', weight: 72.4}], meals: [meal('2026-12-29', '김치 <찌개> & 밥', '12:00'), meal('2025-01-01', '예전', '12:00')], workouts: [wk('2026-12-28', [set({note: '메모'})])]};
  const [a, b] = rangeOf({range: 'q'}, '2026-12-29'), sh = exportSheets(db, a, b, ['body', 'meal', 'work', 'med', 'sched']);
  assert.deepEqual(sh.map(s => [s.name, s.rows.length]), [['체중·체성분', 1], ['식사', 1], ['운동', 1], ['약·영양제', 0], ['일정', 0]]);
  const f = join(mkdtempSync(join(tmpdir(), 'mx-')), 'a.xlsx'); writeFileSync(f, Buffer.from(await xlsxBlob(sh).arrayBuffer()));
  const out = execFileSync('python3', ['-c', `import zipfile,sys,xml.dom.minidom as m\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nfor n in z.namelist(): m.parseString(z.read(n))\nprint(z.read('xl/worksheets/sheet2.xml').decode())`, f]).toString();
  assert.match(out, /김치 &lt;찌개&gt; &amp; 밥/); assert.match(out, /<v>300<\/v>/);
});
