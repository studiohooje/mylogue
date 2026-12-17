// 5.19.7 다른 지역 헬스장: 운동 기록 창·지도·둘러보기에서 이름으로 찾아 주소·위치까지 등록
import test from 'node:test';
import assert from 'node:assert/strict';
import {gymAddHTML} from '../quick-entry.js';
import {gymMapHTML} from '../places.js';
import {gymBrowseHTML} from '../gym-browse.js';

test('운동 기록 창 새 헬스장: 검색 폼 → 찾은 곳 고르기, 이름만 추가는 아래 글자 버튼', () => {
 const blank = gymAddHTML({});
 assert.match(blank, /<form class="q-gym-add" id="q-gym-find"/);
 const done = gymAddHTML({gymFind: {status: 'done', results: [{name: '짐리치 광명점', address: '경기 광명시 철산로 1', category: '헬스클럽'}]}});
 assert.match(done, /data-q-gym-pick="0"/);
 assert.match(done, /짐리치 광명점/);
 assert.match(done, /id="q-gym-save"/);
 assert.match(gymAddHTML({gymFind: {status: 'done', results: []}}), /찾은 곳이 없어요/);
});

test('지도 창 맨 위 검색 칸, 둘러보기에서 없으면 찾아 추가 버튼', () => {
 assert.match(gymMapHTML({q: '짐리치'}), /id="gym-map-find"[\s\S]*value="짐리치"/);
 const shared = {gymMachines: [{gymKey: 'name:헬스플러스', gymName: '헬스플러스', modelId: 'm1'}]};
 assert.match(gymBrowseHTML({q: '짐 리치'}, shared), /data-gb-find="짐 리치"/);
 assert.doesNotMatch(gymBrowseHTML({q: ''}, shared), /data-gb-find/);
});
