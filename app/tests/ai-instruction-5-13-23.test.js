// 5.13.23 대표님: '지시문으로 입력' — 바깥 AI(ChatGPT·Claude)가 지시문대로(또는 조금 흐트러지게) 답한 것을
// 마이로그가 내 음식·내 운동·내 헬스장 머신에 맞춰 읽는지. 답은 Claude가 바깥 AI 역할로 대표님 말투에 맞춰 직접 만든 것(API 안 씀).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePaste, aiContextText, AI_PROMPT} from '../ai-paste.js';

const GYM = '헬스플러스 안산1호점';
const db = {
  settings: {gyms: [GYM], calorieGoal: 2300},
  foods: [
    {id: 'f1', name: '긴자료코 데미그라스 돈가스', servingQty: 1, servingUnit: '인분', unitGrams: 530, calories: 1050, carbs: 122, protein: 41, fat: 45, sodium: 1300},
    {id: 'f2', name: '킹닭 허브맛 닭다리살', servingQty: 1, servingUnit: '팩', unitGrams: 100, calories: 175, carbs: 5, protein: 21, fat: 8},
    {id: 'f3', name: '두유 그릭요거트', servingQty: 1, servingUnit: 'g', calories: 52, carbs: 0.8, protein: 5.8, fat: 3},
    {id: 'f4', name: 'CCA 주스', servingQty: 1, servingUnit: '병', calories: 39.7, carbs: 9.7, protein: 0.2, fat: 0.2},
  ],
  meals: [
    {id: 'm1', date: '2026-11-28', name: '콩 현미밥', servingQty: 200, servingUnit: 'g', calories: 330, carbs: 68.6, protein: 9, fat: 2.2},
    {id: 'm2', date: '2026-11-29', name: '원데이뉴트리션 마이백 웨이 프로틴', servingQty: 1, servingUnit: '스쿱', calories: 118, carbs: 4.6, protein: 24, fat: 1.1},
  ],
  machines: [
    {id: 'mc1', name: '레그프레스(뉴텍)', aliases: ['45도 레그프레스'], manufacturer: '뉴텍', model: 'M-Torture 레그프레스', location: GYM, exerciseId: 'exercise:레그 프레스', unit: 'kg'},
    {id: 'mc2', name: '레그 익스텐션 머신', aliases: [], manufacturer: '뉴텍', model: '모름', location: GYM, exerciseId: 'exercise:레그 익스텐션', unit: 'level'},
    {id: 'mc3', name: '케이블 크로스오버', aliases: ['FT360'], manufacturer: 'Cybex', model: 'FT360 Functional Trainer', location: GYM, exerciseId: '', unit: 'kg'},
    {id: 'mc4', name: '다른 지점 레그프레스', aliases: ['45도 레그프레스'], manufacturer: '모름', model: '모름', location: '다른 헬스장', exerciseId: 'exercise:레그 프레스', unit: 'kg'},
  ],
  workouts: [
    {id: 'w1', date: '2026-11-26', gymName: GYM, title: '가슴', exercises: [{name: '와이드 체스트 프레스', exerciseId: 'exercise:와이드 체스트 프레스', part: '가슴', sets: [{weight: 30, reps: 12}]}, {name: '라잉 트라이셉스 익스텐션', exerciseId: 'exercise:스컬 크러셔', part: '삼두', sets: [{weight: 20, reps: 12}]}]},
    {id: 'w2', date: '2026-11-28', gymName: GYM, title: '하체', exercises: [{name: '레그 프레스', exerciseId: 'exercise:레그 프레스', part: '하체', machineId: 'mc1', sets: [{weight: 100, reps: 12}]}]},
  ],
  body: [],
};
const code = o => '```json\n' + JSON.stringify(o) + '\n```';
const P = (o, extra = '') => parsePaste(extra + code(o) + '\n위처럼 정리했어요.', {db});
const one = o => P({mylogue: 1, records: [o]})[0];

test('지시문: 새 규칙이 다 들어 있다', () => {
  for(const w of ['예정', '[내 음식]', '[내 운동]', '"단계"', '"warm":true', '"side":"single"', '[내 헬스장 머신]', '"gym"', '"type":"rest"', 'bodyFatMass', 'visceral', 'waist']) assert.ok(AI_PROMPT.includes(w), w);
});

test('내 기록 목록에 헬스장 머신이 붙는다(다른 헬스장 머신은 빼고)', () => {
  const t = aiContextText(db);
  assert.match(t, /\[내 헬스장 머신\] 헬스플러스 안산1호점/);
  assert.match(t, /- 레그프레스\(뉴텍\)/);
  assert.doesNotMatch(t, /다른 지점 레그프레스/);
  assert.match(t, /긴자료코 데미그라스 돈가스 · 1인분\(530g\) · 1050kcal/);
});

// ── 음식 ──
const foodCases = [
  // [설명, AI가 적은 음식, 기대 이름, 기대 kcal(null이면 AI 값 그대로)]
  ['내 음식 그대로', {name: '긴자료코 데미그라스 돈가스', qty: 1, unit: '인분', kcal: 900, carbs: 100, protein: 35, fat: 40}, '긴자료코 데미그라스 돈가스', 1050],
  ['띄어쓰기 다름', {name: '긴자료코 데미그라스돈가스', qty: 1, unit: '인분', kcal: 800}, '긴자료코 데미그라스 돈가스', 1050],
  ['반 인분', {name: '긴자료코 데미그라스 돈가스', qty: 0.5, unit: '인분', kcal: 500}, '긴자료코 데미그라스 돈가스', 525],
  ['팩 2개(지시문대로 1팩 g)', {name: '킹닭 허브맛 닭다리살', qty: 2, unit: '팩', grams: 100, kcal: 354}, '킹닭 허브맛 닭다리살', 350],
  ['브랜드 표기 붙여 옴', {name: '킹닭 허브맛 닭다리살 · 킹닭', qty: 1, unit: '팩', kcal: 160}, '킹닭 허브맛 닭다리살', 175],
  ['g 음식(100g당 값)', {name: '두유 그릭요거트', qty: 130, unit: 'g', kcal: 80}, '두유 그릭요거트', 67.6],
  ['최근 먹은 g 음식', {name: '콩현미밥', qty: 100, unit: 'g', kcal: 200}, '콩 현미밥', 165],
  ['스쿱', {name: '원데이뉴트리션 마이백 웨이 프로틴', qty: 2, unit: '스쿱', kcal: 240}, '원데이뉴트리션 마이백 웨이 프로틴', 236],
  ['병 음식, 대소문자 다름', {name: 'cca주스', qty: 1, unit: '병', kcal: 50}, 'CCA 주스', 39.7],
  ['단위가 다르면 값은 AI 것(이름만 맞춤)', {name: '긴자료코 데미그라스 돈가스', qty: 300, unit: 'g', kcal: 600}, '긴자료코 데미그라스 돈가스', 600],
  ['처음 보는 음식은 그대로', {name: '제육덮밥', qty: 1, unit: '그릇', kcal: 850, estimate: {kcal: [700, 1000], basis: '식당 1인분 추정'}}, '제육덮밥', 850],
  ['한글 키 이름', {이름: '공깃밥', 양: 1, 단위: '공기', 칼로리: 300}, '공깃밥', 300],
  ['양에 단위가 붙어 옴', {name: '킹닭 허브맛 닭다리살', qty: '2팩', kcal: 350}, '킹닭 허브맛 닭다리살', 350],
];
for(const [label, item, name, kcal] of foodCases){
  test(`음식: ${label}`, () => {
    const d = one({type: 'meal', date: '2026-11-30', time: '12:30', slot: '점심', items: [item]});
    const it = d.parsedData.items[0];
    assert.equal(it.name, name);
    assert.equal(Math.round(it.calories * 10) / 10, kcal);
  });
}

test('음식: 내 음식으로 맞춘 값은 추정 범위를 지운다', () => {
  const d = one({type: 'meal', date: '2026-11-30', time: '12:30', items: [{name: '긴자료코 데미그라스 돈가스', qty: 1, unit: '인분', kcal: 900, estimate: {kcal: [800, 1000], basis: '추정'}}]});
  assert.equal(d.parsedData.items[0].aiEstimate, undefined);
});

test('음식: 예정 식사(미래 날짜)는 그 날짜 그대로', () => {
  const d = one({type: 'meal', date: '2099-01-02', time: '18:00', slot: '저녁', items: [{name: '제육덮밥', qty: 1, unit: '그릇', kcal: 850}]});
  assert.equal(d.parsedData.items[0].date, '2099-01-02');
});

// ── 운동 ──
const exCases = [
  // [설명, AI 운동, 기대 이름, 기대 exerciseId]
  ['내가 적던 이름(공용 목록에선 다른 운동으로 묶이는)', {name: '와이드 체스트 프레스', sets: [{weight: 30, unit: 'kg', reps: 12}]}, '와이드 체스트 프레스', 'exercise:와이드 체스트 프레스'],
  ['다른 이름 → 기준 운동', {name: '스컬 크러셔', sets: [{weight: 20, unit: 'kg', reps: 10}]}, '라잉 트라이셉스 익스텐션', 'exercise:스컬 크러셔'],
  ['붙여 씀', {name: '레그프레스', sets: [{weight: 100, unit: 'kg', reps: 12}]}, '레그 프레스', 'exercise:레그 프레스'],
  ['페이스풀', {name: '페이스풀', sets: [{weight: 30, unit: 'kg', reps: 15}]}, '페이스 풀', 'exercise:페이스 풀'],
  ['트라이셉스 푸시다운', {name: '트라이셉스 푸시다운', sets: [{weight: 40, unit: 'kg', reps: 12}]}, '케이블 푸시다운', 'exercise:케이블 푸시다운'],
  ['천국의 계단(시간)', {name: '천국의 계단', minutes: 20}, '스텝밀', 'exercise:스텝밀'],
  ['트레드밀', {name: '트레드밀', minutes: 30, km: 4}, '러닝머신', 'exercise:러닝머신'],
];
for(const [label, ex, name, id] of exCases){
  test(`운동: ${label}`, () => {
    const d = one({type: 'workout', date: '2026-11-30', time: '19:00', title: '운동', exercises: [ex]});
    const e = d.parsedData.exercises[0];
    assert.equal(e.name, name); assert.equal(e.exerciseId, id);
  });
}

test('운동: 웜업·한쪽씩·번갈아·단계(핀 번호)·lb', () => {
  const d = one({type: 'workout', date: '2026-11-30', exercises: [
    {name: '레그 프레스', sets: [{weight: 60, unit: 'kg', reps: 15, warm: true}, {weight: 100, unit: 'kg', reps: 12}]},
    {name: '레그 익스텐션', sets: [{weight: 8, unit: '단계', reps: 12}, {pin: 9, reps: 10}, {weight: 10, unit: '핀', reps: 8}]},
    {name: '덤벨 런지', sets: [{weight: 10, unit: 'kg', reps: 10, side: 'single'}, {weight: 10, unit: 'kg', reps: 10, side: '번갈아'}]},
    {name: '벤치프레스', sets: [{lb: 135, reps: 8}]},
  ]});
  const [lp, le, dl, bp] = d.parsedData.exercises;
  assert.deepEqual(lp.sets.map(s => s.type), ['웜업', '본세트']);
  assert.deepEqual(le.sets.map(s => [s.unit, s.weight]), [['level', 8], ['level', 9], ['level', 10]]);
  assert.deepEqual(dl.sets.map(s => s.side), ['single', 'alt']);
  assert.equal(bp.sets[0].unit, 'lb'); assert.equal(bp.sets[0].weight, 135);
});

test('운동: "3세트 10회" 숫자로 와도 세트로 풀린다', () => {
  const d = one({type: 'workout', date: '2026-11-30', exercises: [{name: '랫풀다운', sets: 3, weight: 50, unit: 'kg', reps: 10}]});
  assert.equal(d.parsedData.exercises[0].sets.length, 3);
});

// ── 머신 ──
const machineCases = [
  ['내 헬스장 머신 이름 그대로', {name: '레그 프레스', machine: '레그프레스(뉴텍)'}, 'mc1'],
  ['내 머신의 다른 이름 — 이 헬스장 것이 먼저', {name: '레그 프레스', machine: '45도 레그프레스'}, 'mc1'],
  ['모델 이름으로', {name: '케이블 크로스오버', machine: 'FT360 Functional Trainer'}, 'mc3'],
  ['다른 이름(별칭)으로', {name: '케이블 크로스오버', machine: 'FT360'}, 'mc3'],
];
for(const [label, ex, id] of machineCases){
  test(`머신: ${label}`, () => {
    const d = one({type: 'workout', date: '2026-11-30', exercises: [{...ex, sets: [{weight: 20, unit: 'kg', reps: 10}]}]});
    assert.equal(d.parsedData.exercises[0].machineId, id);
  });
}

test('머신: 다른 헬스장에서 했다고 하면 그 헬스장 머신 먼저', () => {
  const d = one({type: 'workout', date: '2026-11-30', gym: '다른 헬스장', exercises: [{name: '레그 프레스', machine: '45도 레그프레스', sets: [{weight: 100, unit: 'kg', reps: 10}]}]});
  assert.equal(d.parsedData.exercises[0].machineId, 'mc4'); assert.equal(d.parsedData.gymName, '다른 헬스장');
});

test('운동: 헬스장을 말하지 않으면 기록에 헬스장을 지어 넣지 않는다', () => {
  const d = one({type: 'workout', date: '2026-11-30', exercises: [{name: '레그 프레스', sets: [{weight: 100, unit: 'kg', reps: 10}]}]});
  assert.equal(d.parsedData.gymName, '');
});

// ── 휴식·인바디 ──
test('의도적 휴식', () => {
  const d = one({type: 'rest', date: '2026-11-30', reason: '근육통'});
  assert.equal(d.type, 'workout'); assert.equal(d.parsedData.rest, true); assert.equal(d.parsedData.note, '근육통');
  assert.equal(one({type: '휴식', date: '2026-11-30'}).parsedData.rest, true);
});

test('인바디 세부 값', () => {
  const d = one({type: 'body', date: '2026-11-30', weight: 83.2, bodyFat: 17.5, muscle: 39.3, bodyFatMass: 14.7, waist: 84, visceral: 6, score: 82, bmi: 25.1});
  const b = d.parsedData;
  assert.deepEqual([b.weight, b.bodyFatPct, b.skeletalMuscle, b.bodyFatMass, b.waistCm, b.visceralFatLevel, b.score, b.bmi], [83.2, 17.5, 39.3, 14.7, 84, 6, 82, 25.1]);
});

// ── 흐트러진 답(다른 AI가 흔히 하는 실수) ──
test('흐트러진 답: 둥근 따옴표·끝 쉼표·설명 섞임·한 번에 여러 기록', () => {
  const txt = '네, 정리했어요!\n```json\n{“mylogue”:1,“records”:[{“type”:“meal”,“date”:“2026-11-30”,“time”:“08:57”,“items”:[{“name”:“두유 그릭요거트”,“qty”:130,“unit”:“g”,“kcal”:70,},],},{“type”:“rest”,“date”:“2026-11-30”,},],}\n```\n맛있게 드세요.';
  const ds = parsePaste(txt, {db});
  assert.equal(ds.length, 2); assert.equal(ds[0].parsedData.items[0].calories, 67.6); assert.equal(ds[1].parsedData.rest, true);
});

test('흐트러진 답: 코드 블록 없이 JSON만', () => {
  const ds = parsePaste('{"mylogue":1,"records":[{"type":"workout","date":"2026-11-30","exercises":[{"name":"페이스풀","sets":[{"weight":30,"unit":"kg","reps":15}]}]}]}', {db});
  assert.equal(ds[0].parsedData.exercises[0].name, '페이스 풀');
});

test('흐트러진 답: records 대신 기록 하나만', () => {
  const ds = parsePaste(code({type: 'body', date: '2026-11-30', weight: 83.4}), {db});
  assert.equal(ds[0].parsedData.weight, 83.4);
});

test('흐트러진 답: 숫자를 글자로("두 팩", "1/2")', () => {
  const d = one({type: 'meal', date: '2026-11-30', time: '12:00', items: [{name: '킹닭 허브맛 닭다리살', qty: '두 팩', kcal: 350}, {name: '긴자료코 데미그라스 돈가스', qty: '1/2', unit: '인분', kcal: 500}]});
  const [a, b] = d.parsedData.items;
  assert.equal(a.servingQty, 2); assert.equal(a.calories, 350); assert.equal(b.calories, 525);
});

test('흐트러진 답: 모르는 종류는 무엇이 틀렸는지 알려 준다', () => {
  assert.throws(() => parsePaste(code({mylogue: 1, records: [{type: 'sleep', date: '2026-11-30'}]}), {db}), /rest 중 하나/);
});

test('내 기록 없이(로그인 전)도 예전처럼 읽힌다', () => {
  const ds = parsePaste(code({mylogue: 1, records: [{type: 'meal', date: '2026-11-30', time: '12:00', items: [{name: '긴자료코 데미그라스 돈가스', qty: 1, unit: '인분', kcal: 900}]}]}));
  assert.equal(ds[0].parsedData.items[0].calories, 900);
});

test('흐트러진 답: 세트를 한글 키로', () => {
  const d = one({type: 'workout', date: '2026-11-30', exercises: [{name: '레그 익스텐션', 세트: [{무게: 7, 단위: '단계', 횟수: 12, 웜업: true}, {무게: 9, 단위: '단계', 횟수: 10}]}]});
  const e = d.parsedData.exercises[0];
  assert.deepEqual(e.sets.map(s => [s.weight, s.unit, s.reps, s.type]), [[7, 'level', 12, '웜업'], [9, 'level', 10, '본세트']]);
});
