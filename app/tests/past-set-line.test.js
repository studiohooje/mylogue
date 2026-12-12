// 2026-12-12 세트 입력·쉬는 화면 '이 세트 지난 기록' 한 줄 + 비교표 최근 1번
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage ??= {getItem(){return null},setItem(){},removeItem(){}};
const {pastSetLineHTML} = await import('../rest-screen.js');
const {setCompareHTML} = await import('../quick-entry.js');
const rows = [{date:'2026-12-02', sets:[{weight:40,reps:15,unit:'kg'}]}, {date:'2026-11-28', sets:[{weight:35,reps:15,unit:'kg'},{weight:57.5,reps:12,unit:'kg'}]}];

test('지난 기록 줄: 그 세트 번호 값만, 없으면 –, 아무도 없으면 안 그림', () => {
  const h = pastSetLineHTML(rows, 2, 'data-q-past');
  assert.match(h, /data-q-past="57.5\|12\|kg"/);
  assert.match(h, /57\.5kg × 12회/); assert.doesNotMatch(h, /≈/);
  assert.match(h, /q-past-e"><i>12\/2<\/i>/);
  assert.match(pastSetLineHTML([{date:'2026-12-02', sets:[{weight:70,reps:10,unit:'lb'}]}], 1, 'x'), /70lb × 10회<\/b><\/span>/);
  assert.equal(pastSetLineHTML(rows, 3, 'data-q-past'), '');
});
test('비교표: 처음엔 최근 1번 + 모두 보기, 펼치면 전부', () => {
  const h = setCompareHTML(rows, [], {});
  assert.match(h, /최근 1번/); assert.match(h, /data-q-cmp-all/); assert.doesNotMatch(h, /11\/28/);
  assert.match(setCompareHTML(rows, [], {cmpAll:true}), /11\/28/);
  assert.match(h, /40kg×15/); // 2026-12-12 대표님: kg도 단위 표기
});
