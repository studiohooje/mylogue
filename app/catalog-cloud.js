import {firebaseConfig} from './firebase-config.js';
import {cloudState} from './cloud-sync.js';

export const CATALOG_KINDS=Object.freeze(['foods','exercises','machineModels','gymLocations','gymMachines']);
import {isAdminUser} from './admin.js';
import {meterSnap,meterDoc} from './read-meter.js';
const REQUEST_STATUSES=Object.freeze(['pending','in_review','approved','rejected','needs_info']);
const REQUEST_TYPES=Object.freeze(['food','exercise','machine']);
const cleanText=(value,max=160)=>String(value??'').trim().slice(0,max);
const stableId=id=>typeof id==='string'&&/^[\p{L}\p{N}._: -]{1,120}$/u.test(id);
const hasObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
const finiteNonnegative=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0;

export function mergeCatalogItems(base=[],overrides=[]){
 const merged=new Map();
 for(const item of base)if(stableId(item?.id))merged.set(item.id,{...item});
 for(const item of overrides)if(stableId(item?.id)){
  if(item.hidden===true){merged.delete(item.id);continue}
  merged.set(item.id,{...(merged.get(item.id)||{}),...item});
 }
 return [...merged.values()];
}

export function validateCatalogItem(kind,item){
 if(!CATALOG_KINDS.includes(kind)||!hasObject(item)||!stableId(item.id))throw Error('공용 도감 종류와 ID를 확인해 주세요.');
 const name=cleanText(item.name||item.model);
 if(!name)throw Error('공용 도감 이름을 입력해 주세요.');
 if(kind==='foods'){
  if(!finiteNonnegative(item.servingQty)||Number(item.servingQty)===0||!['g','개','회'].includes(item.servingUnit))throw Error('음식의 기준량과 단위를 확인해 주세요.');
  for(const key of ['calories','carbs','protein','fat'])if(!finiteNonnegative(item[key]))throw Error(`${key} 영양값을 확인해 주세요.`);
 }
 if(kind==='machineModels'&&!cleanText(item.manufacturer))throw Error('제조사를 입력해 주세요.');
 // 4.27.0 전수검사 S-01: 헬스장 머신 방식(spec)은 허용 목록 값만
 if(kind==='gymMachines'&&item.spec!=null){const sp=item.spec,ok=(v,l)=>v===undefined||v===''||l.includes(v),num=v=>v===undefined||(typeof v==='number'&&Number.isFinite(v));if(typeof sp!=='object'||Object.keys(sp).some(k=>!['load','sided','unit','levelFirst','levelStep'].includes(k))||!ok(sp.load,['plate','stack','cable','smith','body'])||!ok(sp.sided,['both','iso','single'])||!ok(sp.unit,['kg','lb','level'])||!num(sp.levelFirst)||!num(sp.levelStep))throw Error('헬스장 머신 방식 값을 확인해 주세요.')}
 return {...item,name,published:true};
}

export function validateCatalogRequest(input){
 if(!hasObject(input)||!REQUEST_TYPES.includes(input.type)||!['photo','manual'].includes(input.mode))throw Error('등록 요청 방식을 확인해 주세요.');
 const name=cleanText(input.name),manufacturer=cleanText(input.manufacturer),model=cleanText(input.model);
 if(input.mode==='manual'&&!name&&!manufacturer&&!model)throw Error('종목 이름 또는 머신 정보를 입력해 주세요.');
 const targetIds=Array.isArray(input.targetIds)?[...new Set(input.targetIds.filter(x=>typeof x==='string'&&/^[a-z]{2,24}$/.test(x)))].slice(0,24):[];
 const numeric={};
 for(const key of ['servingQty','calories','carbs','protein','fat']){
  const value=input[key];
  if(value==null||value===''){numeric[key]=null;continue}
  if(!finiteNonnegative(value)||(key==='servingQty'&&Number(value)===0))throw Error(`${key} 값을 확인해 주세요.`);
  numeric[key]=Number(value);
 }
 const servingUnit=cleanText(input.servingUnit,3);
 if(servingUnit&&!['g','개','회'].includes(servingUnit))throw Error('음식 기준 단위를 확인해 주세요.');
 return {type:input.type,mode:input.mode,name,manufacturer,model,gymName:cleanText(input.gymName),targetIds,note:cleanText(input.note,1000),servingUnit,...numeric};
}

let sdkPromise;
async function sdk(){
 if(!firebaseConfig)throw Error('서버 연결 설정이 없어요.');
 if(!sdkPromise)sdkPromise=Promise.all([
  import('./vendor/firebase/firebase-app.js'),
  import('./vendor/firebase/firebase-auth.js'),
  import('./vendor/firebase/firebase-firestore.js')
 ]).then(([app,auth,db])=>({app,auth,db})).catch(error=>{sdkPromise=null;throw error});
 return sdkPromise;
}
async function context(){
 const modules=await sdk();
 let app;
 try{app=modules.app.getApp()}catch{throw Error('계정 연결이 아직 준비되지 않았어요.')}
 const auth=modules.auth.getAuth(app),user=auth.currentUser;
 if(!user)throw Error('공용 도감을 사용하려면 먼저 로그인해 주세요.');
 if(cloudState.approval!=='approved')throw Error('계정 이용 승인 후 공용 도감과 등록 요청을 사용할 수 있어요.');
 return {...modules,app,user,firestore:modules.db.getFirestore(app)};
}

export function isCatalogAdmin(user){return isAdminUser(user)}

export async function loadSharedCatalog(){
 const result=Object.fromEntries(CATALOG_KINDS.map(kind=>[kind,[]]));
 if(!firebaseConfig)return {...result,error:'서버 연결 설정이 없어요.'};
 let ctx;
 try{ctx=await context()}catch(error){return {...result,error:error.message}}
 try{
  await Promise.all(CATALOG_KINDS.map(async kind=>{
   const ref=ctx.db.collection(ctx.firestore,'catalog',kind,'items');
   const query=ctx.db.query(ref,ctx.db.where('published','==',true));
   const snapshot=meterSnap(await ctx.db.getDocsFromServer(query),'catalog');
   result[kind]=snapshot.docs.map(doc=>({id:doc.id,...doc.data()}));
  }));
  return {...result,error:''};
 }catch(error){return {...result,error:`공용 도감을 불러오지 못했어요: ${error.message||'연결 오류'}`}}
}

export async function saveSharedCatalogItem(kind,input){
 const item=validateCatalogItem(kind,input),ctx=await context();
 if(!isCatalogAdmin(ctx.user))throw Error('관리자 계정만 공용 도감을 수정할 수 있어요.');
 const ref=ctx.db.doc(ctx.firestore,'catalog',kind,'items',item.id);
 await ctx.db.runTransaction(ctx.firestore,async tx=>{
  const before=await tx.get(ref);
  tx.set(ref,{...item,revision:(before.exists()?before.data().revision:0)+1,updatedAt:ctx.db.serverTimestamp()});
 });
 await markCatalogChanged(ctx).catch(()=>{});
 return item.id;
}
/* 5.13.38 대표님(사용량 바로잡기): 공용 도감은 6시간마다 통째로(수백 건) 다시 받았다 → '도감이 바뀐 시각' 문서 1건만 보고, 바뀌었을 때만 다시 받는다 */
const metaRef=ctx=>ctx.db.doc(ctx.firestore,'catalogMeta','v');
async function markCatalogChanged(ctx){await ctx.db.setDoc(metaRef(ctx),{at:ctx.db.serverTimestamp()})}
// 도감 판 번호(바뀐 서버 시각, ms). 모르면 0. 관리자인데 표시 문서가 없으면 만들어 둔다
export async function catalogVersion(){
 try{const ctx=await context(),snap=meterDoc(await ctx.db.getDocFromServer(metaRef(ctx)),'catalog');
  if(!snap.exists()){if(isCatalogAdmin(ctx.user))await markCatalogChanged(ctx).catch(()=>{});return 0}
  return snap.data().at?.toMillis?.()||0}catch{return 0}
}

export async function compressRequestPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size===0||file.size>10*1024*1024)throw Error('10MB 이하 JPEG·PNG·WebP 사진을 선택해 주세요.');
 if(typeof createImageBitmap!=='function'||typeof document==='undefined')throw Error('이 브라우저에서 사진 압축을 지원하지 않아요. 다른 브라우저에서 다시 시도해 주세요.');
 const bitmap=await createImageBitmap(file);
 try{
  for(const size of [640,560,480,400,320]){
   const ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const quality of [.7,.55,.4]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=180000)return data}
  }
 }finally{bitmap.close()}
 throw Error('사진을 충분히 줄일 수 없어요. 다른 사진을 선택해 주세요.');
}

export async function submitCatalogRequest(input,photos={},{id:fixedId=''}={}){
 const request=validateCatalogRequest(input),ctx=await context();
 if(request.mode==='photo'&&request.type!=='machine')throw Error('사진 등록 요청은 머신에만 사용할 수 있어요.');
 if(request.mode==='photo'&&(!photos?.whole||!photos?.nameplate))throw Error('머신 전체 사진과 명판 사진 두 장을 선택해 주세요.');
 const wholePhotoDataUrl=request.mode==='photo'?await compressRequestPhoto(photos.whole):'';
 const nameplatePhotoDataUrl=request.mode==='photo'?await compressRequestPhoto(photos.nameplate):'';
 // 4.7.0 헬스장 머신 요청은 '헬스장+머신'으로 ID를 고정 → 같은 요청은 한 건만(이미 있으면 규칙상 덮어쓰기 불가)
 const id=fixedId||globalThis.crypto?.randomUUID?.()||`request-${Date.now()}`;
 const ref=ctx.db.doc(ctx.firestore,'catalogRequests',id);
 // 4.17.0 보안 2차: 요청 문서와 하루 개수 기록을 한 번에(규칙이 짝을 확인하고 하루 20건에서 막음)
 const qref=ctx.db.doc(ctx.firestore,'users',ctx.user.uid,'meta','requestQuota'),day=Math.floor(Date.now()/86400000);
 let prev=null;try{const snap=meterDoc(await ctx.db.getDoc(qref),'catalog');prev=snap.exists()?snap.data():null}catch{}
 const n=prev&&prev.day===day?Number(prev.n||0)+1:1;
 if(n>20)throw Error('오늘은 요청을 20건까지 보낼 수 있어요. 내일 다시 보내 주세요.');
 const batch=ctx.db.writeBatch(ctx.firestore);
 batch.set(ref,{...request,requesterUid:ctx.user.uid,photoPath:'',wholePhotoDataUrl,nameplatePhotoDataUrl,status:'pending',adminNote:'',createdAt:ctx.db.serverTimestamp(),updatedAt:ctx.db.serverTimestamp()});
 batch.set(qref,{day,n,lastId:id,updatedAt:ctx.db.serverTimestamp()});
 await batch.commit();
 return id;
}

/* 5.13.40 대표님(사용량 획기적으로): pendingOnly면 처리할 요청만(보통 0~몇 건) — 앱을 열 때마다 전체 요청(수백 건)을 받던 것을 막음 */
export async function listCatalogRequests({admin=false,pendingOnly=false}={}){
 const ctx=await context();
 if(admin&&!isCatalogAdmin(ctx.user))throw Error('관리자 계정만 전체 요청을 볼 수 있어요.');
 const ref=ctx.db.collection(ctx.firestore,'catalogRequests');
 const query=admin?(pendingOnly?ctx.db.query(ref,ctx.db.where('status','in',['pending','in_review'])):ref):ctx.db.query(ref,ctx.db.where('requesterUid','==',ctx.user.uid));
 const snapshot=meterSnap(await ctx.db.getDocsFromServer(query),'catalog');
 return snapshot.docs.map(doc=>({id:doc.id,...doc.data()}));
}

export async function reviewCatalogRequest(id,{status,note=''}){
 const ctx=await context();
 if(!isCatalogAdmin(ctx.user))throw Error('관리자 계정만 요청을 검토할 수 있어요.');
 if(!stableId(id)||!REQUEST_STATUSES.includes(status)||status==='pending')throw Error('요청 상태를 확인해 주세요.');
 await ctx.db.updateDoc(ctx.db.doc(ctx.firestore,'catalogRequests',id),{status,adminNote:cleanText(note,1000),reviewerUid:ctx.user.uid,updatedAt:ctx.db.serverTimestamp()});
}

export async function catalogRequestPhoto(path){
 const ctx=await context();
 if(!stableId(path))throw Error('사진 요청 ID를 확인해 주세요.');
 const snapshot=meterDoc(await ctx.db.getDocFromServer(ctx.db.doc(ctx.firestore,'catalogRequests',path)),'catalog');
 if(!snapshot.exists())throw Error('사진 요청을 찾지 못했어요.');
 const item=snapshot.data();
 if(!isCatalogAdmin(ctx.user)&&item.requesterUid!==ctx.user.uid)throw Error('내 사진 요청만 볼 수 있어요.');
 return {whole:item.wholePhotoDataUrl||'',nameplate:item.nameplatePhotoDataUrl||''};
}

// 3.14.0 익명 인기 집계: 어떤 음식·운동·머신이 몇 번 선택됐는지 '횟수'만 모은다(사용자·기록 내용은 담지 않음).
const POP_KINDS=['foods','exercises','machines'];
export const popId=t=>String(t||'').toLocaleLowerCase('ko').replace(/[\s·()\-_.,]/g,'').replace(/\//g,'_').slice(0,120)||'_';
export async function loadPopularity(){
 const out={foods:{},exercises:{},machines:{}};const ctx=await context();
 await Promise.all(POP_KINDS.map(async kind=>{const ref=ctx.db.collection(ctx.firestore,'popularity',kind,'items');const snap=meterSnap(await ctx.db.getDocsFromServer(ctx.db.query(ref,ctx.db.orderBy('count','desc'),ctx.db.limit(60)/* 6.2.8 100명 대비: 종류별 위 60개만(400개×3을 매일 받으면 인기 문서가 330개만 돼도 하루 무료 읽기를 넘음) */)),'popularity');for(const d of snap.docs)out[kind][d.id]=Number(d.data().count)||0}));
 return out;
}
export async function bumpPopularity(entries=[]){
 const ctx=await context();let n=0;
 for(const {kind,id,name} of entries.slice(0,60)){
  if(!POP_KINDS.includes(kind)||!id)continue;
  const ref=ctx.db.doc(ctx.firestore,'popularity',kind,'items',id);
  try{await ctx.db.runTransaction(ctx.firestore,async tx=>{const before=await tx.get(ref);if(before.exists())tx.update(ref,{count:ctx.db.increment(1),updatedAt:ctx.db.serverTimestamp()});else tx.set(ref,{name:String(name||id).slice(0,120),count:1,updatedAt:ctx.db.serverTimestamp()})});n++}catch(error){console.warn('인기 집계 실패',error?.message)}
 }
 return n;
}
