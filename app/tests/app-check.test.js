import test from 'node:test';
import assert from 'node:assert/strict';
import {startAppCheck} from '../app-check.js';

test('7.0.0 준비 앱 인증: 키를 채우기 전엔 꺼져 있고 SDK도 안 부른다',async()=>{
  let loaded=0;const load=async()=>{loaded++;return {}};
  assert.equal(await startAppCheck({}, {cfg:{webSiteKey:'',native:false},C:undefined,load}),'off');
  assert.equal(await startAppCheck({}, {cfg:{webSiteKey:'k',native:false},C:{isNativePlatform:()=>true},load}),'off');
  assert.equal(loaded,0);
});
test('7.0.0 준비 앱 인증: 웹은 reCAPTCHA Enterprise, 앱은 네이티브 표',async()=>{
  const got=[];const sdk={ReCaptchaEnterpriseProvider:class{constructor(k){this.k=k}},CustomProvider:class{constructor(o){this.o=o}},initializeAppCheck:(app,o)=>got.push(o.provider)};
  assert.equal(await startAppCheck({}, {cfg:{webSiteKey:'site',native:false},C:undefined,load:async()=>sdk}),'on');
  assert.equal(got[0].k,'site');
  const plug={initialize:async()=>{},getToken:async()=>({token:'t1',expireTimeMillis:5})};
  const C={isNativePlatform:()=>true,isPluginAvailable:n=>n==='FirebaseAppCheck',registerPlugin:()=>plug};
  assert.equal(await startAppCheck({}, {cfg:{webSiteKey:'',native:true},C,load:async()=>sdk}),'on');
  assert.deepEqual(await got[1].o.getToken(),{token:'t1',expireTimeMillis:5});
});
