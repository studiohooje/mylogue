import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreMirror,startMirror,mirrorTarget,_resetMirror} from '../store-mirror.js';

function fakeStorage(init={}){const m=new Map(Object.entries(init));class S{getItem(k){return m.has(k)?m.get(k):null}setItem(k,v){m.set(k,String(v))}removeItem(k){m.delete(k)}key(i){return [...m.keys()][i]}get length(){return m.size}}return {S,s:new S(),m}}
function fakeFs(files={}){const f=new Map(Object.entries(files));return {f,
  readdir:async()=>({files:[...f.keys()].map(p=>({name:p.split('/').pop()}))}),
  readFile:async({path})=>{if(!f.has(path))throw Error('없음');return {data:f.get(path)}},
  writeFile:async({path,data})=>{f.set(path,data)},deleteFile:async({path})=>{f.delete(path)}}}
const P=k=>`mylogue-mirror/${encodeURIComponent(k)}.json`;

test('7.0.0 준비 기록 사본: 웹에선 아무것도 안 한다',()=>{assert.equal(mirrorTarget(undefined),null);assert.equal(mirrorTarget({isNativePlatform:()=>false}),null)});

test('7.0.0 준비 기록 사본: 지워진 기록만 되살리고, 있는 기록은 덮지 않는다',async()=>{
  const {s}=fakeStorage({'mylogue.v1':'{"now":1}'});
  const fs=fakeFs({[P('mylogue.v1')]:'{"old":1}',[P('mylogue.v1.user.abc')]:'{"u":1}',[P('other.key')]:'{"x":1}',[P('mylogue.v1.user.bad')]:'깨짐'});
  const back=await restoreMirror({fs,storage:s});
  assert.deepEqual(back,['mylogue.v1.user.abc']);
  assert.equal(s.getItem('mylogue.v1'),'{"now":1}');assert.equal(s.getItem('mylogue.v1.user.abc'),'{"u":1}');
  assert.equal(s.getItem('other.key'),null);assert.equal(s.getItem('mylogue.v1.user.bad'),null);
});

test('7.0.0 준비 기록 사본: 쓰기·지우기가 파일을 따라가고, 다른 키·다른 탭 변경은 안 적는다',async()=>{
  _resetMirror();const {s}=fakeStorage({'mylogue.v1':'{"a":1}'}),fs=fakeFs();let fire;
  assert.equal(startMirror({fs,storage:s,subscribe:f=>{fire=f},delay:5}),true);
  fire('mylogue.v1.user.u1','{"b":2}',false);fire('mylogue.settings','x',false);fire('mylogue.v1.user.u2','{"c":3}',true);
  await new Promise(r=>setTimeout(r,30));
  assert.equal(fs.f.get(P('mylogue.v1')),'{"a":1}');assert.equal(fs.f.get(P('mylogue.v1.user.u1')),'{"b":2}');assert.equal(fs.f.size,2);
  fire('mylogue.v1.user.u1',null,false);await new Promise(r=>setTimeout(r,30));
  assert.equal(fs.f.has(P('mylogue.v1.user.u1')),false);
  assert.equal(startMirror({fs,storage:s,subscribe:()=>{}}),false);_resetMirror();
});
