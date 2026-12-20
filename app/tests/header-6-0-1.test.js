// 6.0.1 대표님: 설정은 로그인해도 머리줄에 늘, 음주·영양제·비우기는 홈 상자 말고 타임라인 줄에만
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {headerAddHTML} from '../extras.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('설정 버튼은 로그인 여부로 숨기지 않는다',()=>{const s=read('app.js');assert.match(s,/class="hd-set" data-page="settings"/);assert.doesNotMatch(s,/cloudState\.user\?'':`<button type="button" class="hd-set"/)});
test('켠 선택 기록만 타임라인 줄에 나온다',()=>{assert.equal(headerAddHTML({settings:{}}),'');const x=headerAddHTML({settings:{extraTracks:['meds']}});assert.match(x,/data-xs-open="supps"/);assert.doesNotMatch(x,/음주|비우기/);assert.doesNotMatch(read('timeline-view.js'),/home-extras/)});
