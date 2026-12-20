// 6.0.2 운동 시작 글: 이름 아래 작은 말풍선, 시각은 옆에 한 번만
import test from 'node:test';import assert from 'node:assert/strict';import {postHTML} from '../mate-ui.js';
const at=new Date(2026,11,20,13,7).getTime(),r={memberNames:{b:'민규'},scope:{}},p=(text,x={})=>({id:'1',uid:'b',kind:'text',rec:'w1:',text,takenAt:at,...x});
test('운동 시작은 말풍선으로, 시각은 한 번만',()=>{const h=postHTML(p('운동 시작 · 13:07 · 엔짐'),r);assert.match(h,/mate-begin/);assert.doesNotMatch(h,/mate-sys/);assert.equal(h.split('13:07').length,2);assert.match(h,/<small>엔짐<\/small>/)});
test('늦게 올라온 시작은 실제 시작 시각을 남기고, 헬스장이 없어도 된다',()=>{assert.match(postHTML(p('운동 시작 · 12:30'),r),/<small>12:30<\/small>/);assert.doesNotMatch(postHTML(p('운동 시작 · 13:07'),r),/<small>/)});
// 새 글 알림: 폰 알림의 '확인'은 닫기만, '바로가기'는 그 방으로
import fs from 'node:fs';import vm from 'node:vm';
test('폰 알림 확인은 닫기만, 바로가기는 방으로',async()=>{const on={},opened=[];vm.runInNewContext(fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8'),{self:{addEventListener:(k,f)=>on[k]=f,registration:{scope:'https://x/'},skipWaiting(){},clients:{}},clients:{matchAll:async()=>[],openWindow:u=>opened.push(u)},caches:{},URL,encodeURIComponent,console});
const go=async action=>{let closed=0,w;on.notificationclick({action,notification:{tag:'mylogue-mate-r1',data:{},close:()=>closed++},waitUntil:p=>w=p});await w;return closed};assert.equal(await go('ok'),1);assert.equal(opened.length,0);await go('go');assert.match(opened[0],/#mate-room-r1$/)});
