import test from 'node:test';
import assert from 'node:assert/strict';
import {newGymPicker, gymListHTML, gymPickerHTML} from '../gym-machines.js';
import {quickMealHTML} from '../quick-edit.js';

test('머신 등록 창: 검색창이 있고, 제조사 이름으로 찾으면 모든 부위에서 그 제조사 모델만 펼쳐진다', () => {
  const st = newGymPicker({}, {}, '테스트짐');
  assert.match(gymPickerHTML(st, {}), /id="gm-search"/);
  st.q = 'DRAX';
  const html = gymListHTML(st, {});
  assert.match(html, /DRAX|드랙스/i);
  const brands = [...html.matchAll(/class="m-maker"[^>]*>([^<]+)</g)].map(m => m[1]);
  assert.ok(brands.length > 0 && brands.every(b => /DRAX|드랙스/i.test(b)), brands.join(','));
  st.q = '뉴텍 로우';
  const two = gymListHTML(st, {});
  assert.match(two, /뉴텍/);
  assert.doesNotMatch(two, /레그 프레스/);
  st.q = '없는머신이름zz';
  assert.match(gymListHTML(st, {}), /찾는 머신이 없어요/);
});

test('식사 고치기 시각 칩: 앞으로 +10분·+30분·+1시간도 있다', () => {
  const html = quickMealHTML({rows:[], date:'2026-12-11', newDate:'2026-12-11', time:'13:00'});
  for(const m of ['10','30','60']) assert.match(html, new RegExp(`data-qm-shift="${m}"`));
});

test('위치 확인: 전에 등록한 다른 장소 바로 옆이면 그 장소가 맞는지 묻고, 멀기만 하면 예전처럼 묻는다', async () => {
  const {locCheck, locWarnHTML} = await import('../places.js');
  const places = {'A짐': {lat: 37.3200, lng: 126.8300}, 'B짐': {lat: 37.5000, lng: 127.0000}};
  const atB = {lat: 37.5005, lng: 127.0003};
  const w = locCheck(atB, 'A짐', places);
  assert.deepEqual(w, {type: 'switch', gym: 'B짐', from: 'A짐'});
  assert.match(locWarnHTML(w), /B짐 맞나요\?/);
  assert.match(locWarnHTML(w), /data-loc-switch="B짐"/);
  assert.equal(locCheck(atB, '홈트레이닝', places).type, 'switch');   // 고른 곳에 좌표가 없어도
  assert.equal(locCheck(atB, 'B짐', places), null);                  // 맞게 골랐으면 조용히
  assert.equal(locCheck({lat: 35.1, lng: 129.0}, 'A짐', places).type, 'far'); // 아는 곳 근처가 아니면 예전 경고
});

test('홈트 위치 기억: 대략 위치(소수 셋째 자리)로 내 운동 장소에 들어가고, 다음엔 홈트레이닝 맞나요?를 묻는다', async () => {
  const {homePlace, addGymPlace, locCheck, locWarnHTML} = await import('../places.js');
  assert.match(locWarnHTML({type: 'home', here: {lat: 1, lng: 2}}), /여기를 집으로 기억할까요\?/);
  const p = homePlace({lat: 37.512345, lng: 127.098765});
  assert.deepEqual([p.lat, p.lng], [37.512, 127.099]);
  const db = addGymPlace({settings: {gyms: ['A짐'], gymPlaces: {'A짐': {name: 'A짐', lat: 37.32, lng: 126.83}}}}, p);
  assert.ok(db.settings.gyms.includes('홈트레이닝'));
  const w = locCheck({lat: 37.5121, lng: 127.0989}, 'A짐', db.settings.gymPlaces);
  assert.equal(w.gym, '홈트레이닝');
  assert.match(locWarnHTML(w), /홈트레이닝 맞나요\?/);
});
