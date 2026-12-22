import {doc,setDoc} from 'firebase/firestore';
import {CONSENT_VERSION,REQUIRED_CONSENT} from '../legal.js';
// 7.0.0 준비: 기록 저장 규칙이 지금 판 동의를 요구한다 → 규칙 시험의 계정에 동의 기록을 미리 넣는다
export const seedConsent=(env,...uids)=>env.withSecurityRulesDisabled(async c=>{for(const u of uids)await setDoc(doc(c.firestore(),'users',u,'meta','consent'),{version:CONSENT_VERSION,items:Object.fromEntries(REQUIRED_CONSENT.map(k=>[k,true])),at:new Date()})});
