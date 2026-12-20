import test from 'node:test';
import assert from 'node:assert/strict';
import {logOf, navHTML, tabsHTML} from '../log-nav.js';
import {coachIntroHTML, dialIntroHTML} from '../log-intro.js';
import {HELD_MAX, addHeld, planUses} from '../photo-use.js';

test('5.22.3 화면마다 어느 로그인지', () => {
  for (const [p, on, want] of [['home', false, 'my'], ['settings', false, 'my'], ['settings', true, 'coach'], ['my-coach', false, 'coach'], ['mate', false, 'mate'], ['dialog', false, 'dial']]) assert.equal(logOf(p, on), want, p);
});
test('5.22.3 하단은 언제나 5칸, 가운데가 카메라', () => {
  const b = [...navHTML({cur: 'mate', mates: 2}).matchAll(/<button[^>]*?(data-log="(\w+)"|data-cam-open)/g)].map(m => m[2] || 'cam');
  assert.deepEqual(b, ['my', 'coach', 'cam', 'mate', 'dial']);
  assert.match(navHTML({mates: 2}), /안 읽은 방 2개/);
});
test('5.22.3 안쪽 메뉴: 안 쓰는 기록은 빼고, 설정에서는 그리지 않고, 코치로그 소개는 회원이 먼저', () => {
  const t = tabsHTML({page: 'home', tracks: ['meal']});
  assert.match(t, /식단/); assert.doesNotMatch(t, /운동|수치/);
  assert.equal(tabsHTML({page: 'settings', tracks: ['meal']}), '');
  const i = tabsHTML({page: 'my-coach', intro: 'member'});
  assert.ok(i.indexOf('회원이라면') < i.indexOf('코치라면'));
  assert.match(tabsHTML({page: 'my-coach', member: {tab: 'arc', archive: true}}), /보관함/);
});
test('5.22.3 소개 화면: 안 열린 결제·권한은 회색 + 이유, 무료로 써 보기는 열려 있음', () => {
  assert.match(coachIntroHTML(), /코치와 연결하기/);
  assert.match(coachIntroHTML({tab: 'coach'}), /disabled>코치로 시작하기/);
  const d = dialIntroHTML({meals: 3});
  assert.match(d, /data-dial-try/); assert.match(d, /disabled>플러스 구독하기<small>결제는 곧 열려요/); assert.match(d, /식사 3끼/);
  assert.doesNotMatch(dialIntroHTML({login: true}), /data-dial-try|li-mine/);
  // 아일로그 첫 화면: 무료·플러스 모두 식단·운동·수치로 갈 수 있고, 플러스에게는 가격·구독이 없다
  const p = dialIntroHTML({plus: true});
  for (const h of [d, p]) for (const k of ['meal', 'gym', 'body']) assert.match(h, new RegExp(`data-dial-topic="${k}"`));
  assert.doesNotMatch(p, /원꼴|구독|data-dial-try|무료/);
  const tabs = tabsHTML({page: 'dialog', dial: 'intro'});
  assert.match(tabs, /식단.*운동.*수치/); assert.doesNotMatch(tabs, /class="on"/);
});
test('5.22.3 안 고른 사진은 5장까지, 식사와 마일로는 한 대화로', () => {
  let l = []; for (let i = 0; i < HELD_MAX; i++) l = addHeld(l, {id: i});
  assert.equal(l.length, 5); assert.equal(addHeld(l, {id: 9}), null);
  assert.deepEqual(planUses(['dial', 'meal', 'mate', 'body']), ['mate', 'body', 'meal']);
  assert.deepEqual(planUses(['dial']), ['dial']);
});

test('6.2.0 메이트 첫 화면 탭: 로그인 전엔 방 추가가 없다', () => {
  assert.match(tabsHTML({page: 'mate', mate: 'rooms'}), /메이트 방[\s\S]*data-mate-plus/);
  assert.doesNotMatch(tabsHTML({page: 'mate', mate: 'guest'}), /data-mate-plus/);
  assert.equal(tabsHTML({page: 'mate'}), '');
});
