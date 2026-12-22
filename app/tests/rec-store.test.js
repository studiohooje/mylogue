import test from 'node:test';
import assert from 'node:assert/strict';
import {recStore,recMode,bootRecStore,onRecChange,REC_KEY,_resetRecStore} from '../rec-store.js';

test('7.0.0 준비 기록 저장소: IndexedDB가 없으면 예전처럼 localStorage에 그대로',async()=>{
  const m=new Map(),orig=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}};
  try{
    _resetRecStore();assert.equal(await bootRecStore(),'ls');assert.equal(recMode(),'ls');
    const seen=[];onRecChange((k,v,r)=>seen.push([k,v,r]));
    recStore.setItem('mylogue.v1','{"a":1}');recStore.setItem('mylogue.other','x');
    assert.equal(m.get('mylogue.v1'),'{"a":1}');assert.equal(recStore.getItem('mylogue.other'),'x');
    assert.deepEqual(recStore.keys().sort(),['mylogue.other','mylogue.v1']);
    recStore.removeItem('mylogue.v1');assert.equal(m.has('mylogue.v1'),false);
    assert.deepEqual(seen,[['mylogue.v1','{"a":1}',false],['mylogue.v1',null,false]]);
  }finally{globalThis.localStorage=orig;_resetRecStore()}
});
test('7.0.0 준비 기록 저장소: 기록 키만 가로챈다',()=>{
  for(const k of ['mylogue.v1','mylogue.v1.user.abc','mylogue.v1.user.demo-tour'])assert.ok(REC_KEY.test(k),k);
  for(const k of ['mylogue.v1x','mylogue.trash','mylogue.restore.pending','mylogue.v1.user.'])assert.ok(!REC_KEY.test(k),k);
});
