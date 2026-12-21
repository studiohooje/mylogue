// 5.13.59 F-05 대표님(4차 전수검사): 가입 없이 쓰다 가입하면 그동안 기록이 계정에 안 보였다.
// 로그인 뒤 이 기기에 게스트 기록이 있으면 홈에서 한 번 묻고, 계정에 기록이 있어도 '없는 것만 더해' 합친다(지우거나 덮지 않음).
// 이 파일은 app.js를 import하지 않는다.
import {normalizeDB} from './domain.js';
import {cloudRecords, recordsToDB} from './cloud-model.js';

const GUEST_KEY = 'mylogue.v1';
const askedKey = uid => `mylogue.guestAsked.${uid}`;
let memo = {raw: null, db: null};
function guestDB(store = globalThis.localStorage){
  let raw = null; try{ raw = store?.getItem(GUEST_KEY) || null; }catch{}
  if(!raw) return null;
  if(memo.raw === raw) return memo.db;
  let db = null; try{ db = normalizeDB(JSON.parse(raw), {lenient: true}); }catch{}
  memo = {raw, db}; return db;
}
// 계정에 없는 게스트 기록 키(설정은 계정 것을 그대로 둔다)
export function guestExtra(accountDB, guest){
  if(!guest) return {};
  let a = {}, g = {};
  try{ a = cloudRecords(accountDB); g = cloudRecords(guest); }catch{ return {}; }
  const out = {}; for(const [k, v] of Object.entries(g)) if(!k.startsWith('settings~') && !(k in a)) out[k] = v;
  return out;
}
export function mergeGuestInto(accountDB, guest){
  const extra = guestExtra(accountDB, guest), n = Object.keys(extra).length;
  if(!n) return {db: accountDB, added: 0};
  return {db: recordsToDB({...cloudRecords(accountDB), ...extra}, accountDB), added: n};
}
// 홈에 물어볼지: 로그인한 계정 + 이 기기 게스트 기록 중 계정에 없는 것이 있고 + 아직 답하지 않음
export function guestPending(uid, accountDB, store = globalThis.localStorage){
  if(!uid) return 0;
  try{ if(store?.getItem(askedKey(uid))) return 0; }catch{ return 0; }
  const g = guestDB(store); if(!g) return 0;
  if(pend.db === accountDB && pend.g === g) return pend.n; // 홈을 그릴 때마다 다시 세지 않게
  pend = {db: accountDB, g, n: Object.keys(guestExtra(accountDB, g)).length}; return pend.n;
}
let pend = {db: null, g: null, n: 0};
export function guestDone(uid, store = globalThis.localStorage){ try{ store?.setItem(askedKey(uid), String(Date.now())); }catch{} }
export const loadGuestDB = guestDB;
// 6.2.8 첫 사용 점검 A2: 가입 없이 쓰며 '나에게 맞추기'를 끝낸 사람이 가입하면, 계정이 아직 맞추기 전일 때만
// 기록 방식 설정(입력 방식·끼니·칼로리 목표·헬스장)을 계정으로 옮긴다. 이 기기에서 한 번만.
// 덱스 교차 검사: 함께 쓰는 기기에서 남의 계정으로 건강 정보가 넘어가지 않게 목표 체중·성별·GLP-1·나이대는 옮기지 않는다. 동의 등 계정 값도 그대로.
const ADOPT = ['preferences', 'calorieGoal', 'carbsGoal', 'proteinGoal', 'fatGoal', 'gyms', 'barbellWeightKg', 'workoutTitles'];
const USED = 'mylogue.guestSettingsUsed';
export function adoptGuestSettings(accountDB, guest, store = globalThis.localStorage){
  if(!guest || accountDB?.settings?.preferences?.onboarded || !guest.settings?.preferences?.onboarded) return null;
  try{ if(store?.getItem(USED)) return null; store?.setItem(USED, String(Date.now())); }catch{ return null; }
  const pick = Object.fromEntries(ADOPT.filter(k => guest.settings[k] !== undefined).map(k => [k, guest.settings[k]]));
  if(pick.preferences){ const {glp1, ageBand, ...rest} = pick.preferences; pick.preferences = rest; }
  return {...accountDB, settings: {...accountDB.settings, ...pick}};
}
