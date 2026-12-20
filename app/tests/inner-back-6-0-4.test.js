// 6.0.4 안쪽 화면(메이트 방·회원 상세)에서 뒤로 가면 한 단계만
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),src=a.slice(a.indexOf('const INNER_CLOSE='),a.indexOf('function syncHistory('));
function run(view,state,extra={}){const log=[],h={state,pushState:s=>{h.state=s;log.push(['push',s.in])},go:n=>log.push(['go',n])},ctx={$s:{page:'mate',mate:{view},...extra},document:{querySelectorAll:()=>[]},history:h,setTimeout};vm.runInNewContext(src+';syncInner()',ctx);return log}
test('방에 들어가면 한 단계, 방 설정은 두 단계를 쌓는다',()=>{assert.deepEqual(run('room',{p:'mate'}),[['push',1]]);assert.deepEqual(run('settings',{p:'mate',in:1}),[['push',2]]);assert.deepEqual(run('settings',{p:'mate'}),[['push',1],['push',2]])});
test('화면의 뒤로 버튼으로 나오면 쌓은 단계도 치운다',()=>{assert.deepEqual(run('rooms',{p:'mate',in:1}),[['go',-1]]);assert.deepEqual(run('rooms',{p:'mate'}),[])});
test('창이 떠 있거나 다른 화면의 기록이면 건드리지 않는다',()=>{assert.deepEqual(run('room',{p:'mate',m:1}),[]);assert.deepEqual(run('room',{p:'home'}),[]);assert.deepEqual(run('room',{p:'mate'},{modal:'x'}),[])});
