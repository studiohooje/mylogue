import {scopedKey,onStorageScopeChange} from './storage-scope.js';
import {recStore} from './rec-store.js';/* 7.0.0 준비: 기록 본체는 IndexedDB(앱이 켤 때 옮김), 나머지는 localStorage */
import {emptyDB,normalizeDB} from './domain.js';
import {lockPastScores} from './score-lock.js';
export let STORAGE_KEY=scopedKey('mylogue.v1');
export let RESTORE_PENDING_KEY=scopedKey('mylogue.restore.pending');
onStorageScopeChange(()=>{STORAGE_KEY=scopedKey('mylogue.v1');RESTORE_PENDING_KEY=scopedKey('mylogue.restore.pending');status={blocked:false,reason:''};loadedRaw=undefined;});
let status={blocked:false,reason:''};
let loadedRaw;
export function getLoadedRaw(){return loadedRaw}
/* 5.1.0 여러 창(탭) 보호: 다른 탭이 저장한 뒤로 이 탭이 다시 읽지 않았으면 '오래된 탭'. 오래된 기억으로 덮어쓰면 다른 탭에서 넣은 기록이 사라진다(대표님 2026-11-26 운동 22세트 → 1세트로 덮인 사고) */
export function isStale(){try{const raw=recStore.getItem(STORAGE_KEY);return loadedRaw!==undefined&&raw!=null&&raw!==loadedRaw}catch{return false}}
export function getStorageStatus(){return {...status}}
export function getRecoveryRaw(){return recStore.getItem(STORAGE_KEY)}
export function load(){
 try{
  if(recStore.getItem(RESTORE_PENDING_KEY))throw Error('중단된 복원을 먼저 복구해 주세요.');
  const raw=recStore.getItem(STORAGE_KEY),parsed=raw?JSON.parse(raw):null,db=parsed?normalizeDB(parsed,{lenient:true}):emptyDB();/* 4.27.0 DAT-01: 틀린 기록만 따로 보관하고 연다 */
  loadedRaw=raw;
  // 4.27.0 추가 점검 A-4: 이번에 새로 가려낸 보관분은 바로 적어 둔다(백업·내려받기에 곧바로 담기게). 못 적어도 여는 데는 지장 없음
  if(parsed&&(db.quarantine?.length||0)>(Array.isArray(parsed.quarantine)?parsed.quarantine.length:0)){try{const enc=JSON.stringify(db);recStore.setItem(STORAGE_KEY,enc);loadedRaw=enc}catch{}}
  status={blocked:false,reason:''};return db;
 }catch(error){status={blocked:true,reason:error.message||'저장소를 읽을 수 없어요.'};return emptyDB()}
}
export const saveHooks=[];
export function save(db){ /* db를 바꿔 쓰므로 let처럼 다룸 */
 if(status.blocked||recStore.getItem(RESTORE_PENDING_KEY))throw Error('기존 기록 보호를 위해 저장을 잠갔어요. 원본을 내려받고 백업을 복원해 주세요.');
 const raw=recStore.getItem(STORAGE_KEY);
 let old=null;if(raw){try{old=normalizeDB(JSON.parse(raw),{lenient:true})}catch(error){status={blocked:true,reason:error.message};throw Error('기존 기록을 읽을 수 없어 저장하지 않았어요. 원본 복구가 필요해요.')}}
 if(loadedRaw!==undefined&&raw!=null&&raw!==loadedRaw){const e=Error('다른 창(탭)에서 기록이 바뀌어 최신 기록으로 다시 불러왔어요. 방금 한 것을 한 번 더 해 주세요.');e.staleTab=true;throw e}
 // 따로 보관한 기록은 다른 화면이 db를 새로 만들어도 잃지 않게 이어 붙인다
 if(old?.quarantine?.length&&!db.quarantine?.length)db={...db,quarantine:old.quarantine};
 db=lockPastScores(db,old||db);/* 5.11.0 지난 날 식단 점수는 바뀌기 전 목표·방식으로 굳힌다 */
 const encoded=JSON.stringify(db);try{recStore.setItem(STORAGE_KEY,encoded)}catch(error){/* 4.27.0 전수검사 DAT-03: 용량 초과가 영어 오류로만 보였다 */if(/quota|exceed/i.test(String(error?.name||'')+String(error?.message||'')))throw Error('이 기기의 저장 공간이 가득 찼어요. 지금 기록은 그대로 있어요. 설정에서 백업 파일을 저장한 뒤 다시 시도해 주세요.');throw error}loadedRaw=encoded;/* 6.10.7 저장 뒤 알림(칭찬 스티커) — 실패해도 저장에는 영향 없음 */for(const f of saveHooks)try{f(old,db)}catch{}return db;
}
export function recoverValidatedDB(db){
 const valid=normalizeDB(db),encoded=JSON.stringify(valid);recStore.setItem(STORAGE_KEY,encoded);loadedRaw=encoded;
 status={blocked:false,reason:''};return valid;
}
export function add(db,kind,item){const next={...db,[kind]:[...(db[kind]||[]),item]};return save(next)}
export function remove(db,kind,id){const next={...db,[kind]:db[kind].filter(x=>x.id!==id)};return save(next)}
export function replace(db,kind,item){const next={...db,[kind]:db[kind].map(x=>x.id===item.id?item:x)};return save(next)}
