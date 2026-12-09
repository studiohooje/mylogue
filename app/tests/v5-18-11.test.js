import test from 'node:test';
import assert from 'node:assert/strict';

test('5.18.11 메이트 다가오는 일정: 약속 이름·술만, 약·생리는 안 보냄, 끄면 없음', async () => {
  const {mateEvents} = await import('../mate-share.js');
  const ev = [{kind: 'meal', date: '2026-12-11', slot: '점심', alcohol: true, time: '12:00'}, {kind: 'med', date: '2026-12-11', title: '주사'}, {kind: 'etc', date: '2026-12-04', title: 'PT 상담', repeat: 'week'}];
  const db = {settings: {schedule: {events: ev}}};
  assert.deepEqual(mateEvents(db, '2026-12-11'), [{t: '점심 약속', a: true}, {t: 'PT 상담'}]);
  assert.deepEqual(mateEvents({settings: {...db.settings, preferences: {mateEvents: false}}}, '2026-12-11'), []);
});

test('5.18.11 대시보드 카드: 1일 뒤·2일 뒤·3일 뒤 세 칸, 카드는 하루 3개까지(+n 없음)', async () => {
  const {mateDashHTML} = await import('../mate-dash.js');
  const next = [{date: '2026-12-10', t: '가슴·삼두', k: 'p'}, {date: '2026-12-11', t: '등·이두', k: 'p', ev: [{t: '점심 약속', a: true}]}, {date: '2026-12-12', t: '하체', k: 'p', ev: [{t: 'a'}, {t: 'b'}, {t: 'c'}]}, {date: '2026-12-13', t: '휴식', k: 'r'}];
  const m = [{uid: 'u', name: 'M', color: '#fff', share: {work: {next}}}];
  const h = mateDashHTML(m, {today: '2026-12-09'});
  assert.match(h, /1일 뒤.*2일 뒤.*3일 뒤/s);
  assert.match(h, /<span class="b">🍺<\/span>/);
  assert.ok(!/>c</.test(h) && !/\+\d/.test(h.match(/class="md-up"[\s\S]*?<\/span><\/span><\/span>/)?.[0] || ''));
  const o = mateDashHTML(m, {today: '2026-12-09', open: 'u'});
  assert.match(o, /다가오는 일정[\s\S]*1일 뒤 · 목[\s\S]*>c</);
});

test('5.18.11 오늘 뭐 먹지: 자주 먹던 것(2번 이상) 중 남은 양에 맞는 것, 약속 몫은 미리 빼 둠', async () => {
  const W = await import('../what-to-eat.js');
  const meals = [
    {date: '2026-12-01', name: '제육덮밥', calories: 750, protein: 30, servingQty: 1, servingUnit: '그릇'},
    {date: '2026-12-05', name: '제육덮밥', calories: 760, protein: 31, servingQty: 1, servingUnit: '그릇'},
    {date: '2026-12-06', name: '닭가슴살 샐러드', calories: 350, protein: 35, servingQty: 1, servingUnit: '개'},
    {date: '2026-12-07', name: '닭가슴살 샐러드', calories: 350, protein: 35, servingQty: 1, servingUnit: '개'},
    {date: '2026-12-07', name: '한 번만 먹은 피자', calories: 500, protein: 20}];
  const r = W.usualMeals(meals, {kcal: 500, protein: 40}, {mood: 'balance', today: '2026-12-09'});
  assert.deepEqual(r.map(x => x.name), ['닭가슴살 샐러드']);// 제육은 남은 양보다 커서 빠지고, 한 번 먹은 건 안 나옴
  assert.match(r[0].why, /최근 2번/);
  const db = {meals: [], settings: {schedule: {events: [{kind: 'meal', date: '2026-12-09', slot: '저녁', alcohol: true}, {kind: 'meal', date: '2026-12-09', slot: '점심'}]}}};
  assert.deepEqual(W.planReserve(db, '2026-12-09', 15), {kcal: 1200, labels: ['저녁 약속🍺']});
  assert.equal(W.planReserve(db, '2026-12-09', 10).kcal, 2000);
  assert.ok(W.PLACES[0][0] === 'mine');
});
