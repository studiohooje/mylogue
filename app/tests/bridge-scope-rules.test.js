import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,updateDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';

// 7.0.0 준비: 이 PC의 AI 도구 로그인(bridge 표시)은 기록 읽기·공용 도감 읽기·검토함 초안 만들기만. 기록 쓰기·초안 확정·다른 곳 쓰기는 막힘.
const me='bridge-me',other='bridge-other',pend='bridge-pending';
const host=process.env.FIRESTORE_EMULATOR_HOST;
test('AI 도구 로그인은 초안만 쓴다', {skip:!host}, async()=>{
  const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');
  const [h,p]=host.split(':');
  const env=await initializeTestEnvironment({projectId:'mylogue-bridge-rules-test',firestore:{host:h,port:Number(p),rules}});
  try{
    await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
      await setDoc(doc(db,'users',me),{status:'approved'});await setDoc(doc(db,'users',other),{status:'approved'});await setDoc(doc(db,'users',pend),{status:'pending'});
      await setDoc(doc(db,'users',me,'records','meals~1'),{revision:1,payload:'{}',cv:2,updatedAt:new Date()});
      await setDoc(doc(db,'catalog','foods','items','f1'),{published:true,name:'밥'});
    });
    const ai=env.authenticatedContext(me,{bridge:true}).firestore();
    const aiOther=env.authenticatedContext(other,{bridge:true}).firestore();
    const aiPend=env.authenticatedContext(pend,{bridge:true}).firestore();
    const mine=env.authenticatedContext(me).firestore();
    const id='draft-bridge-1';
    const d={id,requestId:id,type:'meal',status:'pending',schemaVersion:1,sourceModel:'test',originalUtterance:'점심',parsedData:{items:[]},uncertainty:{},evidence:{},createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
    // 되는 것
    await assertSucceeds(getDoc(doc(ai,'users',me,'records','meals~1')));
    await assertSucceeds(getDocs(collection(ai,'users',me,'records')));
    await assertSucceeds(getDoc(doc(ai,'catalog','foods','items','f1')));
    await assertSucceeds(setDoc(doc(ai,'users',me,'aiDrafts',id),d));
    await assertSucceeds(getDoc(doc(ai,'users',me,'aiDrafts',id)));
    await assertSucceeds(getDocs(collection(ai,'users',me,'aiDrafts')));
    // 막히는 것
    await assertFails(setDoc(doc(ai,'users',me,'records','meals~2'),{revision:1,payload:'{}',cv:2,updatedAt:serverTimestamp()}));
    await assertFails(deleteDoc(doc(ai,'users',me,'records','meals~1')));
    await assertFails(updateDoc(doc(ai,'users',me,'aiDrafts',id),{status:'confirmed',reviewedData:{items:[]},finalRecordIds:['m'],reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()}));
    await assertFails(deleteDoc(doc(ai,'users',me,'aiDrafts',id)));
    await assertFails(getDoc(doc(ai,'users',me)));
    await assertFails(updateDoc(doc(ai,'users',me),{status:'approved'}));
    await assertFails(setDoc(doc(ai,'users',me,'meta','consent'),{version:'x',items:{},at:serverTimestamp()}));
    await assertFails(getDoc(doc(aiOther,'users',me,'records','meals~1')));
    await assertFails(setDoc(doc(aiPend,'users',pend,'aiDrafts','draft-bridge-2'),{...d,id:'draft-bridge-2',requestId:'draft-bridge-2'}));
    // 앱 본인 로그인은 그대로
    await assertSucceeds(getDoc(doc(mine,'users',me,'records','meals~1')));
    await assertSucceeds(updateDoc(doc(mine,'users',me,'aiDrafts',id),{status:'confirmed',reviewedData:{items:[]},finalRecordIds:['m'],reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  }finally{await env.cleanup()}
});
