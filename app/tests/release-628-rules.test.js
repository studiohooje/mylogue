// 6.2.8 출시 전 검사로 고친 규칙: 반려 재가입 막기, 탈퇴 때 코치 연동·회신 지우기, 반려 계정의 자기 프로필 읽기
import test from 'node:test';import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,updateDoc,deleteDoc,serverTimestamp,writeBatch,query,collection,where} from 'firebase/firestore';
const host=process.env.FIRESTORE_EMULATOR_HOST;
test('6.2.8 반려·탈퇴 규칙',{skip:!host},async()=>{
 const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');const [h,p]=host.split(':');
 const env=await initializeTestEnvironment({projectId:'mylogue-628-test',firestore:{host:h,port:Number(p),rules}});
 try{
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();
   await setDoc(doc(f,'users','R1'),{uid:'R1',email:'bad@x.com',status:'rejected'});
   await setDoc(doc(f,'bans','R1'),{uid:'R1'});await setDoc(doc(f,'bans','bad@x.com'),{uid:'R1'});
   await setDoc(doc(f,'users','M1'),{uid:'M1',email:'m1@x.com',status:'approved'});
   await setDoc(doc(f,'users','T1'),{uid:'T1',email:'t1@x.com',status:'approved'});
   await setDoc(doc(f,'links','T1_M1'),{trainerUid:'T1',memberUid:'M1',status:'ended'});
   await setDoc(doc(f,'links','T1_M2'),{trainerUid:'T1',memberUid:'M2',status:'active'});
   await setDoc(doc(f,'sessionAcks','T1_s1_M1'),{trainerUid:'T1',memberUid:'M1'});
   await setDoc(doc(f,'profiles','R1'),{tag:'bad',updatedAt:new Date()});
  });
  const r1=env.authenticatedContext('R1',{email:'bad@x.com',firebase:{sign_in_provider:'google.com'}}).firestore();
  const make=(db,uid,email)=>setDoc(doc(db,'users',uid),{uid,email,status:'approved',consentAt:serverTimestamp(),createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  // 반려된 사람: 계정 문서를 지우고 다시 만들어도 막힘
  await assertSucceeds(deleteDoc(doc(r1,'users','R1')));
  await assertFails(make(r1,'R1','bad@x.com'));
  // 탈퇴 뒤 같은 메일로 새 계정(새 uid)도 막힘(대소문자 달라도)
  const r2=env.authenticatedContext('R2',{email:'Bad@X.com',firebase:{sign_in_provider:'google.com'}}).firestore();
  await assertFails(make(r2,'R2','Bad@X.com'));
  // 다른 사람은 정상 가입
  const n1=env.authenticatedContext('N1',{email:'new@x.com',firebase:{sign_in_provider:'google.com'}}).firestore();
  await assertSucceeds(make(n1,'N1','new@x.com'));
  // 반려 기록은 관리자만
  await assertFails(getDoc(doc(n1,'bans','R1')));
  await assertFails(deleteDoc(doc(r1,'bans','R1')));
  // 반려된 사람도 자기 프로필은 읽어서 탈퇴 정리 가능, 남의 것은 못 읽음
  await assertSucceeds(getDoc(doc(r1,'profiles','R1')));
  await assertFails(getDoc(doc(r2,'profiles','R1')));
  // 끊긴 연동: 회원만 지움, 코치·진행 중 연동은 못 지움
  const m1=env.authenticatedContext('M1',{email:'m1@x.com'}).firestore(),t1=env.authenticatedContext('T1',{email:'t1@x.com'}).firestore();
  await assertFails(deleteDoc(doc(t1,'links','T1_M1')));
  await assertFails(deleteDoc(doc(t1,'links','T1_M2')));
  await assertSucceeds(deleteDoc(doc(m1,'links','T1_M1')));
  // 수업 회신: 보낸 회원만 지움
  await assertFails(deleteDoc(doc(t1,'sessionAcks','T1_s1_M1')));
  await assertSucceeds(deleteDoc(doc(m1,'sessionAcks','T1_s1_M1')));
  // 오늘 요청 횟수: 혼자 지우면 거절, 계정 문서와 같은 묶음이면 허용(없는 문서여도)
  const day=Math.floor(Date.now()/86400000);
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'users','M1','meta','requestQuota'),{day,n:20,lastId:'x',updatedAt:new Date()})});
  await assertFails(deleteDoc(doc(m1,'users','M1','meta','requestQuota')));
  // 계정 문서와 같은 묶음이어도 오늘 것은 못 지움(지웠다 다시 가입해 초기화하는 길 막기)
  {const b=writeBatch(m1);b.delete(doc(m1,'users','M1','meta','requestQuota'));b.delete(doc(m1,'users','M1'));await assertFails(b.commit())}
  // 끊긴 연동을 지운 뒤 예전에 쓴 초대 코드로 다시 만들기 → 거절
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();await setDoc(doc(f,'invites','OLDCODE2'),{code:'OLDCODE2',trainerUid:'T1',trainerName:'T',clientId:'c',expiresAt:new Date(Date.now()+864e5),usedBy:'M1',createdAt:new Date()})});
  await assertFails(setDoc(doc(m1,'links','T1_M1'),{trainerUid:'T1',memberUid:'M1',trainerName:'T',memberName:'M',clientId:'c',inviteCode:'OLDCODE2',status:'active',scope:{sessions:true,workouts:true,diet:false,body:false},shared:{},pt:{},schedule:[],consentAt:serverTimestamp(),warnedMemberAt:serverTimestamp(),warnedTrainerAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  // 같은 모양으로 새 코드(이 묶음에서 처음 사용)는 됨 — 위 거절이 모양 탓이 아님을 확인
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();await setDoc(doc(f,'invites','NEWCODE2'),{code:'NEWCODE2',trainerUid:'T1',trainerName:'T',clientId:'c',expiresAt:new Date(Date.now()+864e5),usedBy:'',createdAt:new Date()})});
  {const b=writeBatch(m1);b.update(doc(m1,'invites','NEWCODE2'),{usedBy:'M1'});b.set(doc(m1,'links','T1_M1'),{trainerUid:'T1',memberUid:'M1',trainerName:'T',memberName:'M',clientId:'c',inviteCode:'NEWCODE2',status:'active',scope:{sessions:true,workouts:true,diet:false,body:false},shared:{},pt:{},schedule:[],consentAt:serverTimestamp(),warnedMemberAt:serverTimestamp(),warnedTrainerAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});await assertSucceeds(b.commit())}
  // 반려된 사람도 방 나가기·방장 넘기기는 됨(탈퇴용)
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();await setDoc(doc(f,'rooms','roomRRRRRRRRRR'),{name:'r',type:'friends',ownerUid:'R1',memberIds:['R1','M1'],memberNames:{R1:'r',M1:'m'},scope:{body:false,meal:false,work:false},joinCode:'',appliedProposal:'',createdAt:new Date(),updatedAt:new Date()})});
  await assertSucceeds(updateDoc(doc(r1,'rooms','roomRRRRRRRRRR'),{ownerUid:'M1',updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(doc(r1,'rooms','roomRRRRRRRRRR'),{memberIds:['M1'],memberNames:{M1:'m'},updatedAt:serverTimestamp()}));
  // 끊긴 코치방: 코치는 남의 글은 못 읽지만 자기 글은 찾아 지움
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();
   await setDoc(doc(f,'links','T1_M3'),{trainerUid:'T1',memberUid:'M3',status:'ended'});
   await setDoc(doc(f,'rooms','roomCCCCCCCCCC'),{name:'c',type:'coach',linkId:'T1_M3',ownerUid:'T1',memberIds:['T1','M3'],memberNames:{},scope:{body:false,meal:false,work:false},createdAt:new Date(),updatedAt:new Date()});
   await setDoc(doc(f,'rooms','roomCCCCCCCCCC','posts','pT'),{uid:'T1',text:'t'});await setDoc(doc(f,'rooms','roomCCCCCCCCCC','posts','pM'),{uid:'M3',text:'m'});});
  const t1b=env.authenticatedContext('T1',{email:'t1@x.com'}).firestore();
  await assertFails(getDoc(doc(t1b,'rooms','roomCCCCCCCCCC','posts','pM')));
  await assertSucceeds(getDocs(query(collection(t1b,'rooms','roomCCCCCCCCCC','posts'),where('uid','==','T1'))));
  await assertSucceeds(deleteDoc(doc(t1b,'rooms','roomCCCCCCCCCC','posts','pT')));
 }finally{await env.cleanup()}});
