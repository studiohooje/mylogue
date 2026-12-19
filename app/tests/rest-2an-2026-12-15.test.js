// 2026-12-15 대표님(쉬는 화면 2안): 오늘 세트 칩을 누르면 그 세트 고치기, 설정은 구석 ⚙·'1분30초 ▾' 안
import test from 'node:test';
import assert from 'node:assert/strict';
import {restScreenHTML} from '../rest-screen.js';
import {lastSession} from '../quick-entry.js';
import {EXERCISE_CATALOG} from '../catalog.js';

const sq = EXERCISE_CATALOG.find(x => x.name === '스쿼트');
const db = {settings: {restMode: 'alarm'}, workouts: [], machines: []};
const sets = [{id: 'a', exerciseId: sq.id, weight: 60, reps: 10, unit: 'kg', type: '본세트'}, {id: 'b', exerciseId: sq.id, weight: 70, reps: 8, unit: 'kg', type: '본세트'}];
const st = {date: '2026-12-15', exerciseId: sq.id, machineId: '', sets, targets: [], queue: [], rest: {at: Date.now(), target: 90}, next: {exerciseId: sq.id, weight: 70, reps: 8, unit: 'kg', kind: 'main', side: 'both', changed: false}};
const opts = {selected: sq, machine: null, catalog: EXERCISE_CATALOG, recent: [], lastSession, exKeyOf: e => e.exerciseId || e.name};

test('오늘 세트는 칩으로, 설정 줄·단위 칸은 접혀 있음', () => {
  const h = restScreenHTML(db, st, opts);
  assert.equal((h.match(/class="rt-set[ "]/g) || []).length, 0); // 5.21.5 아래 비교표 '오늘' 줄과 겹쳐 평소엔 숨김
  assert.equal((restScreenHTML(db, {...st, restPanel: 'fix', fixIdx: 0}, opts).match(/class="rt-set[ "]/g) || []).length, 2);
  assert.match(h, /data-rest-cfg="set"[^>]*>.*kg/); assert.doesNotMatch(h, /data-rest-unit=/); assert.doesNotMatch(h, /data-rest-mode=/); assert.doesNotMatch(h, /data-rest-warm/);
  assert.match(restScreenHTML(db, {...st, restCfg: 'set'}, opts), /data-rest-unit="lb"/);
});
test('지난 세트(1세트)를 눌러 고치면 그 세트 값이 칸에 들어감', () => {
  const h = restScreenHTML(db, {...st, restPanel: 'fix', fixIdx: 0}, opts);
  assert.match(h, /1세트 고치기/); assert.match(h, /id="rest-w"[^>]*value="60"/); assert.match(h, /id="rest-r"[^>]*value="10"/);
  assert.match(h, /class="rt-set sel" data-rest-fix-n="0"/); assert.match(h, /id="rest-fix-del"/); assert.doesNotMatch(h, /id="rest-go"/);
});
