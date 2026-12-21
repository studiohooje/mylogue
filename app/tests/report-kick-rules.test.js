// 6.2.8 신고·내보내기 규칙: 신고는 누구나 내 이름으로 남기고 운영자만 읽는다. 방장은 한 명을 내보내고, 내보낸 사람은 다시 못 들어온다.
import test from 'node:test';import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,deleteDoc,serverTimestamp,arrayUnion} from 'firebase/firestore';
const host=process.env.FIRESTORE_EMULATOR_HOST;
test('6.2.8 신고·내보내기',{skip:!host},async()=>{
 const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');const [h,p]=host.split(':');
 const env=await initializeTestEnvironment({projectId:'mylogue-628-rk',firestore:{host:h,port:Number(p),rules}});
 try{
  const future=new Date(Date.now()+864e5);
  await env.withSecurityRulesDisabled(async ctx=>{const f=ctx.firestore();
   for(const u of ['O','J','S'])await setDoc(doc(f,'users',u),{uid:u,email:`${u}@x.com`,status:'approved'});
   await setDoc(doc(f,'rooms','roomAAAAAAAAAA'),{name:'방',type:'friends',ownerUid:'O',memberIds:['O','J','S'],memberNames:{O:'오',J:'지',S:'서'},scope:{body:false,meal:true,work:true},joinCode:'',appliedProposal:'',createdAt:new Date(),updatedAt:new Date()});
   await setDoc(doc(f,'rooms','roomAAAAAAAAAA','posts','p1'),{uid:'J',text:'광고'});
   await setDoc(doc(f,'rooms','roomAAAAAAAAAA','posts','p2'),{uid:'S',text:'안녕'});
   await setDoc(doc(f,'rooms','roomAAAAAAAAAA','shares','J_meal'),{uid:'J',kind:'meal',name:'지',data:{},updatedAt:new Date()});
   await setDoc(doc(f,'mateInvites','INVITE1'),{roomId:'roomAAAAAAAAAA',expiresAt:future});
  });
  const db=u=>env.authenticatedContext(u,{email:`${u}@x.com`}).firestore();
  const O=db('O'),J=db('J'),S=db('S');
  const rep=(uid,extra={})=>({kind:'post',reason:'spam',reporterUid:uid,roomId:'roomAAAAAAAAAA',postId:'p1',targetUid:'J',text:'광고',photoKey:'',createdAt:serverTimestamp(),...extra});
  // 신고: 내 이름으로만, 정해진 이유만, 읽기는 못 함
  await assertSucceeds(setDoc(doc(S,'reports','rep_aaaaaaaa'),rep('S')));
  await assertFails(setDoc(doc(S,'reports','rep_bbbbbbbb'),rep('J')));
  await assertFails(setDoc(doc(S,'reports','rep_cccccccc'),rep('S',{reason:'hack'})));
  // 덱스 교차 검사: 대상·내용 바꿔치기, 내가 없는 방, AI 신고에 대상 넣기 → 막힘
  await assertFails(setDoc(doc(S,'reports','rep_eeeeeeee'),rep('S',{targetUid:'O'})));
  await assertFails(setDoc(doc(S,'reports','rep_ffffffff'),rep('S',{text:'욕설 가득'})));
  await assertFails(setDoc(doc(db('X'),'reports','rep_gggggggg'),rep('X')));
  await assertFails(setDoc(doc(S,'reports','rep_hhhhhhhh'),{...rep('S'),kind:'ai',reason:'danger'}));
  await assertFails(getDoc(doc(S,'reports','rep_aaaaaaaa')));
  await assertFails(deleteDoc(doc(S,'reports','rep_aaaaaaaa')));
  await assertSucceeds(setDoc(doc(S,'reports','rep_dddddddd'),{...rep('S'),kind:'ai',reason:'danger',roomId:'',postId:'',targetUid:''}));
  const roomRef=d=>doc(d,'rooms','roomAAAAAAAAAA');
  const kick={memberIds:['O','S'],memberNames:{O:'오',S:'서'},banned:['J'],updatedAt:serverTimestamp()};
  // 방장 아닌 사람은 못 내보냄, 둘을 한 번에·방장 자신은 못 뺌
  await assertFails(updateDoc(roomRef(S),kick));
  await assertFails(updateDoc(roomRef(O),{memberIds:['O'],memberNames:{O:'오'},banned:['J','S'],updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(roomRef(O),{memberIds:['J','S'],memberNames:{J:'지',S:'서'},banned:['O'],updatedAt:serverTimestamp()}));
  // 중복 uid로 여러 명 한 번에 빼기 → 막힘
  await assertFails(updateDoc(roomRef(O),{memberIds:['O','O'],memberNames:{O:'오'},banned:['J','S'],updatedAt:serverTimestamp()}));
  // 내보내지 않은 사람 글은 방장도 못 지움
  await assertFails(deleteDoc(doc(O,'rooms','roomAAAAAAAAAA','posts','p1')));
  await assertSucceeds(updateDoc(roomRef(O),kick));
  // 내보낸 뒤: 방장이 그 사람 글·요약을 지움, 다른 사람 글은 여전히 못 지움
  await assertSucceeds(deleteDoc(doc(O,'rooms','roomAAAAAAAAAA','posts','p1')));
  await assertSucceeds(deleteDoc(doc(O,'rooms','roomAAAAAAAAAA','shares','J_meal')));
  await assertFails(deleteDoc(doc(O,'rooms','roomAAAAAAAAAA','posts','p2')));
  // 내보낸 사람은 초대 코드로 다시 못 들어옴
  await assertFails(updateDoc(roomRef(J),{memberIds:['O','S','J'],memberNames:{O:'오',S:'서',J:'지'},joinCode:'INVITE1',updatedAt:serverTimestamp()}));
  // 자기 이름을 지운 메이트도 내보낼 수 있음
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'rooms','roomBBBBBBBBBB'),{name:'방2',type:'friends',ownerUid:'O',memberIds:['O','S'],memberNames:{O:'오'},scope:{body:false,meal:true,work:true},joinCode:'',appliedProposal:'',createdAt:new Date(),updatedAt:new Date()})});
  await assertSucceeds(updateDoc(doc(O,'rooms','roomBBBBBBBBBB'),{memberIds:['O'],memberNames:{O:'오'},banned:['S'],updatedAt:serverTimestamp()}));
 }finally{await env.cleanup()}
});
