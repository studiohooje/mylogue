import {cloudState} from './cloud-sync.js';
import {scopedKey,storageAccount} from './storage-scope.js';
import {nativeAuthAvailable} from './native-auth.js';
import {isAdminUser} from './admin.js';
import {statusBadge} from './admin-panel.js';
import {verifyNoticeHTML} from './auth-ui.js';
import {kg1} from './domain.js';
import {genericMachine} from './machines-catalog.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* 5.13.32 대표님: 'meals~f7e8…' 같은 번호와 접힌 고르기 칸으로는 뭘 하라는지 몰랐다 → 쉬운 말로 무엇이 다른지 보여 주고 버튼 하나로 끝 */
const KIND={meals:'식사',workouts:'운동',body:'수치',foods:'내 음식',recipes:'레시피',machines:'내 머신',customExercises:'내 운동',settings:'설정',dayStates:'하루 상태',checkins:'체크인'};
const md=d=>d&&/^\d{4}-\d{2}-\d{2}/.test(d)?`${Number(d.slice(5,7))}/${Number(d.slice(8,10))} `:'';
function conflictSummary(c){const kind=c.key.split('~')[0],x=(()=>{try{return JSON.parse(c.local||c.remote||'null')||{}}catch{return {}}})();const what=x.name||x.title||(kind==='body'&&x.weight?`체중 ${kg1(x.weight)}kg`:'')||'';const amt=x.servingQty&&x.servingUnit?` ${x.servingQty}${x.servingUnit}`:kind==='workouts'&&Array.isArray(x.exercises)?` · ${x.exercises.length}종목`:'';const st=v=>v===null?'지움':'있음';const both=c.local!==null&&c.remote!==null;return {title:`${md(x.date)}${KIND[kind]||'기록'}${what?` · ${what}`:''}${amt}`,state:both?'':`다른 기기(서버): ${st(c.remote)} · 이 기기: ${st(c.local)}`}}
/* 5.13.39 충돌: 원본 JSON 대신 다른 칸만 나란히 */
const LABEL={servingQty:'양',servingUnit:'단위',calories:'칼로리',carbs:'탄수',protein:'단백질',fat:'지방',time:'시각',date:'날짜',name:'이름',slot:'끼니',weight:'체중',bodyFat:'체지방률',muscle:'골격근',title:'이름',note:'메모',planned:'예정',gymName:'장소'};
const showV=(k,v)=>v==null||v===''?'없음':typeof v==='boolean'?(v?'예':'아니요'):typeof v==='number'?`${Math.round(v*10)/10}${k==='calories'?'kcal':['carbs','protein','fat'].includes(k)?'g':['weight','muscle'].includes(k)?'kg':k==='bodyFat'?'%':''}`:String(v).slice(0,40);
const setsOf=x=>(x.exercises||[]).reduce((a,e)=>a+(e.sets||[]).length,0);
/* 5.13.54 대표님: '무게·횟수가 달라요'만으론 고를 수 없었다 → 종목마다 실제로 다른 것(종목 이름·기구·방식·세트)을 한 줄씩 */
const machName=id=>{if(!id)return '머신 미지정';const m=genericMachine(id);if(!m)return String(id).split(':').pop();return String(id).startsWith('gm:')?`일반 · ${m.name}`:`${m.makerKo||String(m.manufacturer||'').replace(/\(.*\)/,'')} · ${String(m.modelLabel||m.model||m.name||'').replace(/\(.*\)/,'')}`.trim()};
const setsTxt=e=>(e.sets||[]).map(s=>`${Math.round(Number(s.weight)*10)/10}${s.unit==='level'?'단계':s.unit||'kg'}×${s.reps}`).join(' ');
const sideTxt=e=>{const n=(e.sets||[]).filter(s=>s.side==='single'||s.side==='alt').length;return n?`${n}세트 한쪽씩`:'양쪽 함께'};
export function exDiffRows(A=[],B=[]){const out=[],used=new Set();A.forEach((x,i)=>{let j=B.length===A.length?i:B.findIndex((y,k)=>!used.has(k)&&(y.exerciseId===x.exerciseId||y.name===x.name));if(j<0||used.has(j)){out.push([x.name,'있음','없음']);return}used.add(j);const y=B[j],nm=y.name||x.name;
 if((x.name||'')!==(y.name||''))out.push([x.name,`종목 '${x.name}'`,`종목 '${y.name}'`]);
 if((x.machineId||'')!==(y.machineId||''))out.push([nm,machName(x.machineId),machName(y.machineId)]);
 if(sideTxt(x)!==sideTxt(y))out.push([nm,sideTxt(x),sideTxt(y)]);
 if(setsTxt(x)!==setsTxt(y))out.push([nm,setsTxt(x)||'세트 없음',setsTxt(y)||'세트 없음'])});
 B.forEach((y,k)=>{if(!used.has(k)&&!(B.length===A.length))out.push([y.name,'없음','있음'])});return out}
function diffRowsHTML(c){const P=v=>{try{return JSON.parse(v||'null')}catch{return null}},a=P(c.local),b=P(c.remote);if(!a||!b)return '';const rows=[];for(const k of Object.keys(LABEL))if(JSON.stringify(a[k]??null)!==JSON.stringify(b[k]??null))rows.push([LABEL[k],showV(k,a[k]),showV(k,b[k])]);if(Array.isArray(a.exercises)||Array.isArray(b.exercises)){const ea=(a.exercises||[]).length,eb=(b.exercises||[]).length,sa=setsOf(a),sb=setsOf(b);if(ea!==eb||sa!==sb)rows.push(['운동',`${ea}종목 ${sa}세트`,`${eb}종목 ${sb}세트`]);rows.push(...exDiffRows(a.exercises||[],b.exercises||[]))}if(!rows.length)rows.push(['내용','조금 달라요','조금 달라요']);return `<table class="sync-diff"><tr><th></th><th>이 기기</th><th>다른 기기</th></tr>${rows.slice(0,12).map(([l,x,y])=>`<tr><th>${esc(l)}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`).join('')}</table>`}
export function conflictBoxHTML(list=[]){return `<div class="alert sync-conflicts"><h4>다른 기기와 다른 기록 ${list.length}건</h4><p class="hint">이 ${list.length}건만 잠시 멈춰 두고 나머지 기록은 계속 맞추고 있어요. 어느 쪽을 남길지 하나씩 눌러 주세요.</p>${list.map((c,i)=>{const m=conflictSummary(c);return `<div class="sync-conflict"><b>${esc(m.title)}</b>${m.state?`<small>${esc(m.state)}</small>`:''}<div class="actions"><button type="button" class="button" id="cloud-pick" data-cloud-pick="${i}" data-side="remote">다른 기기(서버) 것으로</button><button type="button" class="button secondary" id="cloud-pick" data-cloud-pick="${i}" data-side="local">이 기기 것으로</button></div>${diffRowsHTML(c)}</div>`}).join('')}<button id="cloud-conflicts-export" class="text-button">양쪽 원본 파일로 저장</button></div>`}
const preview=v=>v===null?'지운 기록':v.length>900?v.slice(0,900)+'… (전체 원본은 아래에서 저장)':v;
export function cloudSettingsHTML() {
  const s=cloudState, last=localStorage.getItem(scopedKey('mylogue.cloud.last-sync'));
  const heading=`<section class="section card"><h3>내 계정과 기록 동기화</h3>`;
  if(s.native&&!nativeAuthAvailable())return heading+'<p>로그인 모듈이 포함된 최신 앱으로 업데이트해 주세요. 현재 버전에서는 로컬 기록과 백업을 사용할 수 있어요.</p></section>';
  if(!s.configured)return heading+'<p>서버 연결 준비 중이에요. 현재 기록은 이 기기에 안전하게 보관돼요.</p></section>';
  if(s.error)return heading+`<p>${esc(s.error)}</p><button class="button secondary" id="cloud-retry">연결 다시 시도</button></section>`;
  if(!s.user)return heading+`<p>로그인(카카오·Google·이메일)하고 동의하면 기록이 계정에 보관되고 다른 기기와 이어져요. 가입 전 기록은 이 기기에 남고, 로그인 뒤 계정에 합칠 수 있어요.</p><button class="button" id="cloud-login">로그인 · 가입</button><p class="hint">로그아웃할 때까지 이 기기에서 로그인이 유지돼요.</p></section>`;
  if(s.approval!=='approved'){
    const message={not_applied:'아직 계정에 저장 전',pending:'확인 중',rejected:'이용이 제한된 계정',unknown:'상태 확인 실패'}[s.approval]||'상태 확인 중';
    const consent=s.approval==='not_applied'?`<div class="alert"><p><strong>계정에 기록 저장하기</strong></p><p>목적: 계정별 체중·체성분·식단·운동 기록 저장과 기기 간 동기화.</p><p>항목: 계정 UID·이메일, 입력한 건강 기록과 설정. 사진과 운동 초안은 서버로 보내지 않아요.</p><p>추천 순서: 기록한 음식·운동·머신의 이름별 선택 횟수를 누가 기록했는지 없이 합산해 검색어 추천 순서에 써요.</p><p>보유: 이용 중 보관하며 설정 › 계정에서 언제든 계정과 기록을 지울 수 있어요. 동의 전에는 건강 기록을 서버로 보내지 않아요.</p><label class="field"><input type="checkbox" id="approval-consent"> 위 서버 저장 안내를 확인하고 건강 기록 처리에 동의해요.</label><button class="button" id="cloud-apply">동의하고 시작하기</button></div>`:'';
    return heading+`<p><strong>${esc(s.user.email||s.user.displayName||'현재 계정')}</strong> · ${message}</p>${verifyNoticeHTML()}${consent}<p class="hint">그동안에도 이 기기 안의 기록과 백업은 쓸 수 있어요. ${s.approvalError?`상태 확인 오류: ${esc(s.approvalError)}`:''}</p><div class="actions"><button class="button secondary" id="cloud-approval-refresh">상태 새로 확인</button><button class="button secondary" id="cloud-logout">로그아웃</button></div></section>`;
  }
  return heading+`<p><strong>${esc(s.user.email||s.user.displayName||'내 계정')}</strong></p><p class="hint">수치·식단·운동·설정은 이 계정에 저장돼 다른 기기와 이어져요. 사진과 작성 중인 운동은 이 기기에만 있어요. 마지막 동기화: ${last?esc(new Date(last).toLocaleString('ko-KR')):'없음'}</p><div class="actions"><button class="button" id="cloud-sync">지금 동기화</button><button class="button secondary" id="cloud-import-guest">로그인 전 기록 가져오기</button><button class="button secondary" id="cloud-logout">로그아웃</button></div><p class="hint">운영자 기록 열람 동의는 <a href="#operator-consent">설정 맨 아래</a>에서 바꿀 수 있어요.</p><details class="acct-more"><summary>문제가 생겼을 때</summary><p class="hint">함께 쓰는 기기라면 로그아웃할 때 이 기기에 남은 이 계정 기록도 지울 수 있어요(계정의 기록은 그대로).</p><button class="text-button" id="cloud-logout-wipe">로그아웃하고 이 기기 기록 지우기</button><p class="hint">오류가 이어지면 아래 번호와 함께 알려 주세요.<br>계정 번호: ${esc(storageAccount())}</p></details>${s.conflicts.length?conflictBoxHTML(s.conflicts):''}<button class="text-button" id="cloud-archive-export">마지막 동기화 직전 원본 저장</button></section>`;
}
// 4.11.0 계정 삭제(로그인한 사람만, 관리자 제외)
export function deleteAccountHTML(){
  const s=cloudState;if(!s.user||isAdminUser(s.user))return '';
  return `<section class="section card danger-zone"><details><summary>계정 삭제</summary><p class="hint">이 계정과 서버에 저장된 수치·식단·운동·설정 기록, AI 검토함 초안을 모두 지워요. 이 기기에 있는 이 계정의 기록과 사진도 지워요. <b>되돌릴 수 없어요.</b>${s.plan==='plus'?' 스토어에서 구독 중이면 스토어 구독 설정에서 따로 해지해 주세요.':''} 로그인 없이 쓰던 게스트 기록은 남아요. 앱 없이 요청하려면 <a href="delete-account.html" target="_blank" rel="noopener">삭제 요청 안내</a>를 봐 주세요.</p><p class="hint">지우기 전에 ‘백업 파일 받기’로 기록을 받아 둘 수 있어요. 머신 사진 요청처럼 관리자에게 보낸 요청은 관리자 확인 뒤 따로 지워져요.</p>${s.user.providerData?.some(p=>p.providerId==='password')?'<label class="field">비밀번호(본인 확인)<input id="del-pw" type="password" autocomplete="current-password"></label>':''}<label class="field">계속하려면 ‘삭제’라고 적어 주세요<input id="del-typed" autocomplete="off" placeholder="삭제"></label><div class="actions del-actions"><button type="button" class="button danger" id="cloud-delete-account" data-backup="1">백업 받고 지우기</button><button type="button" class="button danger secondary" id="cloud-delete-account-nb">그냥 지우기</button><button type="button" class="button secondary" id="cloud-delete-cancel">그만두기</button></div></details></section>`;
}
export function accountAdminHTML(just={}){
  if(!isAdminUser(cloudState.user))return '';
  const order={pending:0,rejected:1,approved:2};
  const list=[...cloudState.applicants].sort((a,b)=>(order[a.status]??3)-(order[b.status]??3));
  const waiting=list.filter(a=>a.status==='pending').length;
  const btn=(a,st,label,primary=false)=>`<button type="button" class="button ${primary?'':'secondary'}" id="cloud-review-${st}-${esc(a.uid)}">${label}</button>`;
  const rows=list.map(a=>{const isJust=just.uid===a.uid;const actions=a.status==='pending'?btn(a,'approved','승인',true)+btn(a,'rejected','반려'):a.status==='approved'?btn(a,'pending','승인 취소')+btn(a,'rejected','반려')+`<button type="button" class="button ${a.plan==='plus'?'secondary':''}" id="cloud-plan-${a.plan==='plus'?'free':'plus'}-${esc(a.uid)}">${a.plan==='plus'?'플러스 끄기':'플러스 켜기'}</button><button type="button" class="button ${a.coach?'secondary':''}" id="cloud-coach-${a.coach?'off':'on'}-${esc(a.uid)}">${a.coach?'코치 끄기':'코치 켜기'}</button><button type="button" class="button ${a.tester?'secondary':''}" id="cloud-tester-${a.tester?'off':'on'}-${esc(a.uid)}">${a.tester?'테스터 끄기':'테스터 켜기'}</button>`:btn(a,'approved','승인',true)+btn(a,'pending','대기로 되돌리기');
   const msg=isJust?`<small class="just-msg">${a.status==='approved'?'방금 승인했어요. 이제 이 계정은 기록 동기화와 공용 도감을 쓸 수 있어요.':a.status==='rejected'?'방금 반려했어요. 이 계정은 서버 기록을 쓸 수 없어요.':'승인 대기로 되돌렸어요.'}</small>`:'';
   return `<div class="record applicant-row st-${esc(a.status||'none')}${isJust?' just-done':''}" data-applicant="${esc(String(a.email||'').toLowerCase())} ${esc(a.uid)} ${esc(String(a.tag||'').toLowerCase())} ${esc(String(a.name||'').toLowerCase())}"><div><strong>${a.tag?`@${esc(a.tag)}`:'<span class="hint">마이태그 없음</span>'}</strong>${a.name?` <span>${esc(a.name)}</span>`:''} <small>${esc(a.email||(String(a.uid).startsWith('kakao:')?'카카오 로그인':''))}</small> ${statusBadge(a.status)}${a.plan==='plus'?' <span class="status-badge info plus-cap">✦ 플러스</span>':''}${msg}<small>UID ${esc(a.uid)} · 신청 ${a.createdAt?.toDate?esc(a.createdAt.toDate().toLocaleString('ko-KR')):'시간 확인 중'}</small></div><div class="actions">${actions}</div></div>`}).join('');
  return `<section class="section card" id="account-admin"><h3>기록 이용 신청 관리 ${waiting?`<span class="status-badge wait">대기 ${waiting}건</span>`:''}</h3><p class="hint">승인된 계정만 서버 기록과 공용 도감에 접근해요. 승인 대기 계정이 맨 위에 보여요.</p><div class="applicant-tools"><button class="button secondary" id="cloud-applicants-refresh">신청 목록 새로고침</button>${waiting>1?`<button class="button" id="cloud-review-all-approved">대기 ${waiting}건 모두 승인</button>`:''}${list.length>5?'<input type="search" id="applicant-search" placeholder="마이태그·이름·이메일로 찾기" aria-label="신청 계정 찾기">':''}</div>${rows||'<p class="hint">신청 목록이 없어요.</p>'}</section>`;
}

