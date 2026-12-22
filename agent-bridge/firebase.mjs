import {draftId,firestoreValue,fromDocument,normalizeText,validateDraft} from './contract.mjs';

const API_KEY='AIzaSyDauKo9Xcf5h_zieerJCsBb7zuQYkZTQ_8';
const PROJECT='mylogue-1eedb';
const base=`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const documentName=(uid,path)=>`projects/${PROJECT}/databases/(default)/documents/users/${encodeURIComponent(uid)}/${path}`;

async function responseJSON(response){
 const body=await response.json().catch(()=>({}));
 if(!response.ok){const message=body?.error?.message||`HTTP ${response.status}`;const error=Error(`마이로그 서버 요청 실패: ${message}`);error.status=response.status;throw error}
 return body;
}
export async function verifyUserToken(token,uid,{fetcher=fetch}={}){
 if(typeof token!=='string'||token.length<100||typeof uid!=='string'||!uid)throw Error('계정 연결 정보가 올바르지 않습니다.');
 const url=`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`;
 const data=await responseJSON(await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})}));
 if(data.users?.[0]?.localId!==uid)throw Error('마이로그 로그인 계정이 일치하지 않습니다.');
 const segment=token.split('.')[1];
 let claims;try{claims=JSON.parse(Buffer.from(segment,'base64url').toString('utf8'))}catch{throw Error('로그인 토큰 형식이 올바르지 않습니다.')}
 if(claims.aud!==PROJECT||Number(claims.exp)*1000<Date.now()+30000)throw Error('마이로그 로그인 시간이 만료됐습니다. 다시 연결해 주세요.');
 return {uid,email:String(data.users[0].email||''),expiresAt:new Date(Number(claims.exp)*1000).toISOString()};
}

export async function exchangeRefreshToken(refreshToken,{fetcher=fetch}={}){
 if(typeof refreshToken!=='string'||refreshToken.length<20)throw Error('저장된 연결 정보가 올바르지 않습니다. 앱에서 다시 연결해 주세요.');
 const response=await fetcher(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:refreshToken}).toString()});
 const body=await responseJSON(response);
 return {uid:body.user_id,idToken:body.id_token,refreshToken:body.refresh_token||refreshToken,expiresAt:new Date(Date.now()+Number(body.expires_in||3600)*1000).toISOString()};
}
// 7.0.0 준비: 앱이 워커에서 받아 온 '초안 전용(bridge)' 표로 로그인. 내 진짜 로그인 열쇠는 이 PC에 오지 않는다.
export async function exchangeCustomToken(customToken,uid,{fetcher=fetch}={}){
 if(typeof customToken!=='string'||customToken.split('.').length!==3)throw Error('앱을 새로 고친 뒤 다시 연결해 주세요.');
 const body=await responseJSON(await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:customToken,returnSecureToken:true})}));
 let claims;try{claims=JSON.parse(Buffer.from(String(body.idToken).split('.')[1],'base64url').toString('utf8'))}catch{throw Error('로그인 토큰 형식이 올바르지 않습니다.')}
 if(claims.user_id!==uid||claims.bridge!==true)throw Error('마이로그 로그인 계정이 일치하지 않습니다.');
 return {uid,idToken:body.idToken,refreshToken:body.refreshToken,expiresAt:new Date(Date.now()+Number(body.expiresIn||3600)*1000).toISOString()};
}
export class FirestoreBridge{
 constructor({fetcher=fetch,onRefresh=null}={}){this.fetcher=fetcher;this.session=null;this.onRefresh=onRefresh}
 setSession(session){this.session=session}
 clearSession(){this.session=null}
 // 갱신 토큰이 있으면(이 PC에 저장된 연결) 만료와 상관없이 세션을 유지하고, 요청 직전에 새 토큰을 받는다.
 requireSession(){if(!this.session)throw Error('마이로그 앱 설정에서 ‘이 PC의 AI 도구와 연결’을 먼저 눌러 주세요.');if(!this.session.refreshToken&&Date.parse(this.session.expiresAt)<Date.now()+10000){this.clearSession();throw Error('AI 연결 시간이 만료됐습니다. 앱에서 다시 연결해 주세요.')}return this.session}
 async fresh(force=false){const s=this.requireSession();if(!s.refreshToken)return s;if(!force&&s.idToken&&Date.parse(s.expiresAt)>Date.now()+5*60000)return s;const next=await exchangeRefreshToken(s.refreshToken,{fetcher:this.fetcher});if(next.uid!==s.uid)throw Error('저장된 연결의 계정이 일치하지 않습니다. 앱에서 다시 연결해 주세요.');this.session={...s,...next};if(next.refreshToken!==s.refreshToken)this.onRefresh?.(this.session);return this.session}
 async request(url,options={}){let session=await this.fresh();const go=()=>this.fetcher(url,{...options,headers:{Authorization:`Bearer ${session.idToken}`,...options.headers}});let response=await go();if(response.status===401&&session.refreshToken){session=await this.fresh(true);response=await go()}if(response.status===401){this.clearSession();throw Error('AI 연결 시간이 만료됐습니다. 앱에서 다시 연결해 주세요.')}return responseJSON(response)}
 async listCollection(path,{pageSize=300,max=1500}={}){
  const out=[];let token='';
  do{
   const url=new URL(`${base}/${path}`);url.searchParams.set('pageSize',String(Math.min(pageSize,max-out.length)));if(token)url.searchParams.set('pageToken',token);
   const result=await this.request(url.toString());out.push(...(result.documents||[]).map(doc=>({documentId:doc.name.split('/').at(-1),...fromDocument(doc)})));token=result.nextPageToken||'';
  }while(token&&out.length<max);
  return out;
 }
 async listPublishedCatalog(kind){
  const body={structuredQuery:{from:[{collectionId:'items'}],where:{fieldFilter:{field:{fieldPath:'published'},op:'EQUAL',value:{booleanValue:true}}},limit:500}};
  const result=await this.request(`${base}/catalog/${encodeURIComponent(kind)}:runQuery`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return (Array.isArray(result)?result:[]).filter(row=>row.document).map(row=>({id:row.document.name.split('/').at(-1),...fromDocument(row.document)}));
 }
 async searchRecords({query='',kind='all',limit=20}={}){
  const {uid}=this.requireSession();const term=normalizeText(query);
  if(term.length<2)throw Error('검색어는 두 글자 이상 입력해 주세요.');
  const kinds=['foods','machines','customExercises','meals','workouts'];if(kind!=='all'&&!kinds.includes(kind))throw Error('검색 종류를 확인해 주세요.');
  const [records,sharedFoods,sharedExercises,sharedMachines]=await Promise.all([
   this.listCollection(`users/${encodeURIComponent(uid)}/records`),
   kind==='all'||kind==='foods'?this.listPublishedCatalog('foods'):[],
   kind==='all'||kind==='customExercises'?this.listPublishedCatalog('exercises'):[],
   kind==='all'||kind==='machines'?this.listPublishedCatalog('machineModels'):[]
  ]);
  const result=[];
  for(const row of records){const split=row.documentId.indexOf('~');if(split<0)continue;const category=row.documentId.slice(0,split);if(!kinds.includes(category)||kind!=='all'&&kind!==category||typeof row.payload!=='string')continue;let entry;try{entry=JSON.parse(row.payload)}catch{continue}const exercises=Array.isArray(entry.exercises)?entry.exercises:[];const values=[entry.name,entry.title,entry.model,entry.manufacturer,entry.gymName,entry.location,...(Array.isArray(entry.aliases)?entry.aliases:[]),...exercises.map(x=>x.name)].map(normalizeText);if(values.some(value=>value.includes(term)))result.push({kind:category,scope:'mine',id:entry.id,name:entry.name||entry.title||entry.model,manufacturer:entry.manufacturer||'',model:entry.model||'',location:entry.location||'',gymName:entry.gymName||'',aliases:Array.isArray(entry.aliases)?entry.aliases:[],exerciseId:entry.exerciseId||'',machineId:entry.machineId||'',unit:entry.unit||'',servingQty:entry.servingQty,servingUnit:entry.servingUnit,calories:entry.calories,carbs:entry.carbs,protein:entry.protein,fat:entry.fat,primaryMuscleIds:entry.primaryMuscleIds||[],secondaryMuscleIds:entry.secondaryMuscleIds||[],exerciseNames:exercises.map(x=>x.name)});}
  for(const [category,entries] of [['foods',sharedFoods],['customExercises',sharedExercises],['machines',sharedMachines]])for(const entry of entries){const aliases=Array.isArray(entry.aliases)?entry.aliases:[];const values=[entry.name,entry.model,entry.manufacturer,...aliases].map(normalizeText);if(values.some(value=>value.includes(term)))result.push({kind:category,scope:'shared',id:entry.id,name:entry.name,manufacturer:entry.manufacturer||'',model:entry.model||'',aliases,unit:entry.unit||'',servingQty:entry.servingQty,servingUnit:entry.servingUnit,calories:entry.calories,carbs:entry.carbs,protein:entry.protein,fat:entry.fat,primaryMuscleIds:entry.primaryMuscleIds||[],secondaryMuscleIds:entry.secondaryMuscleIds||[]});}
  return {results:result.slice(0,Math.min(50,Math.max(1,Number(limit)||20))),truncated:result.length>limit,incomplete:records.length>=1500||[sharedFoods,sharedExercises,sharedMachines].some(list=>list.length>=500),checked:records.length};
 }
 async createDraft(input){
  const {uid}=this.requireSession();const draft=validateDraft(input),id=draftId(uid,input.requestId);
  const fields={id,requestId:id,type:draft.type,status:'pending',schemaVersion:1,sourceModel:draft.sourceModel,originalUtterance:draft.originalUtterance,parsedData:draft.parsedData,uncertainty:draft.uncertainty,evidence:draft.evidence};
  const name=documentName(uid,`aiDrafts/${id}`);
  const body={writes:[{update:{name,fields:Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,firestoreValue(value)]))},currentDocument:{exists:false},updateTransforms:[{fieldPath:'createdAt',setToServerValue:'REQUEST_TIME'},{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]}]};
  try{await this.request(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:commit`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
  catch(error){if(error.status!==409&&error.status!==400)throw error;const existing=await this.request(`${base}/users/${encodeURIComponent(uid)}/aiDrafts/${id}`).catch(()=>null);if(!existing)throw error;const data=fromDocument(existing);if(data.requestId!==id)throw error;return {id,status:data.status,duplicate:true}}
  return {id,status:'pending',duplicate:false};
 }
 async listDrafts({limit=20}={}){const {uid}=this.requireSession();const rows=await this.listCollection(`users/${encodeURIComponent(uid)}/aiDrafts`,{max:300});return rows.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,Math.min(50,Math.max(1,Number(limit)||20))).map(row=>({id:row.id,type:row.type,status:row.status,createdAt:row.createdAt,originalUtterance:row.originalUtterance}));}
}
