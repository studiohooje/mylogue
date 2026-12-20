// 6.0.3 찍은 사진은 메이트로그가 기본, 식단·체중은 추가
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {capLabel} from '../mate-ui.js';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('방을 모두 꺼도 식단·체중만 남길 수 있고, 아무것도 없으면 막는다',()=>{assert.equal(capLabel(1,[]),'1개 방에 올리기');assert.equal(capLabel(0,['body']),'내 기록에만 남기기');assert.equal(capLabel(0,[]),'남길 곳을 골라 주세요')});
test('사진 종류 고르기는 없고, 카메라에서 메이트가 미리 켜진다',()=>{assert.doesNotMatch(r('mate-ui.js'),/data-mate-(cap)?mode|운동·기타/);assert.match(r('photo-use.js'),/k === 'mate' && !why\]/);assert.match(r('snap-camera.js'),/aria-pressed="\$\{!!on\}"/)});
