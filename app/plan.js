// 4.17.0 플러스(마이로그 플러스) 구조 — 무료/플러스 판단을 이 한 곳에서 한다.
// - 실제 사용자: 서버 계정 문서의 plan('plus') 또는 베타 전체 플러스(BETA_ALL_PLUS). 비용 드는 AI 기능은 서버(AI 서버)가 다시 확인한다.
// - 슈퍼관리자: '보기 기준' 토글로 일반/플러스 화면·기능을 오가며 확인(이 기기에만 저장, 서버 권한은 바뀌지 않음).
// - 가짜 AI 모드(관리자): AI 서버 없이 정해진 답으로 흐름을 시험.
// 원칙: 손 기록·전체 그래프·DB 검색·백 온 트랙·안전 안내는 언제나 무료.
// 4.27.0 재검사 B-27: '무료 약속'은 위 목록에만 한다. 플러스 기능은 베타 동안만 모두에게 열려 있다고 앱·랜딩에 적는다.
import {cloudState} from './cloud-sync.js';
import {isAdminUser} from './admin.js';
import {scopedKey,storageAccount} from './storage-scope.js';
import {costLineHTML} from './cost-alert.js';

export const BETA_ALL_PLUS = false; // 5.0.2 대표님: 신청 없이 누구나 가입 → 플러스는 관리자가 지정한 계정만(서버 PLUS_ALL도 0) // 베타 동안 승인된 모든 계정을 플러스로(AI 서버의 PLUS_ALL과 함께 바꾼다)
export const PRICE = {monthly: 4900, yearly: 39000};
// 플러스 기능 목록: free = 무료에서 쓸 수 있는 정도(0이면 잠금, 숫자면 개수·횟수), ai = AI 서버가 필요한지
export const FEATURES = [
  {id: 'insight', name: '인사이트', free: 0, plus: Infinity, ai: false, note: '무료는 다음 운동 한 줄'},
  {id: 'better-choice', name: '더 나은 선택', free: 1, plus: Infinity, ai: false, note: '무료는 한 끼에 대안 1개'},
  {id: 'what-to-eat', name: '오늘 뭐 먹지', free: 0, plus: Infinity, ai: false},
  {id: 'discovery', name: '기록이 알려 준 나', free: 2, plus: Infinity, ai: false, note: '무료는 발견 2개'},
  {id: 'experiment', name: '나만의 2주 실험', free: 1, plus: 3, ai: false, note: '동시에 진행할 수 있는 실험 수'},
  {id: 'situation', name: '상황 대비 플랜', free: 0, plus: Infinity, ai: false, note: '무료도 다음 날 안심 안내는 봄'},
  {id: 'simulator', name: '목표 시뮬레이터', free: 0, plus: Infinity, ai: false},
  {id: 'micro-report', name: '영양 심화 리포트', free: 0, plus: Infinity, ai: false, note: '무료도 하루 나트륨·당류 한 줄은 봄'},
  {id: 'program-auto', name: '프로그램 자동 설계', free: 0, plus: Infinity, ai: false},
  {id: 'plus-analysis', name: '체중 반응·지난 달 비교', free: 0, plus: Infinity, ai: false}, /* 5.13.44 분석 화면 잠금 칸을 빼고 안내는 여기 한 곳 */
  {id: 'ai-input', name: 'AI 입력(말·글)', free: 3, plus: 50, shown: '무제한', ai: true, note: '하루 횟수'}, /* 5.13.38 대표님(플러스 점검 D): 무료 30 → 3 */
  {id: 'ai-photo', name: '음식 사진 기록', free: 3, plus: 30, shown: '무제한', ai: true, note: '하루 횟수, 인식 실패는 빼지 않음'},
  {id: 'ai-review', name: 'AI 주간 리뷰', free: 0, plus: 1, shown: '매주 자동', ai: true, note: '하루 횟수'},
  {id: 'ai-chat', name: 'AI에게 묻기', free: 0, plus: 10, ai: true, note: '하루 횟수'},
  {id: 'ai-recipe', name: '레시피 글 자동 분해', free: 0, plus: 30, shown: '무제한', ai: true, note: '하루 횟수'},
];
const store = k => { try { return globalThis.localStorage?.getItem(scopedKey(k)) || ''; } catch { return ''; } };
const put = (k, v) => { try { v ? globalThis.localStorage?.setItem(scopedKey(k), v) : globalThis.localStorage?.removeItem(scopedKey(k)); } catch {} };
export const isSuperAdmin = () => isAdminUser(cloudState.user);
export const adminView = () => { if (!isSuperAdmin()) return null; const v = store('mylogue.viewPlan'); return v === 'free' || v === 'plus' ? v : null; };
export const setAdminView = v => { if (isSuperAdmin()) put('mylogue.viewPlan', v === 'free' || v === 'plus' ? v : ''); };
export const isDemo = () => storageAccount() === 'demo-tour'; // 둘러보기(예시 기록): 대표님 지시로 분석·플러스를 모두 보여 준다
export function planOf() {
  const v = adminView(); if (v) return v;
  if (isDemo()) return 'plus';
  if (isSuperAdmin()) return 'plus';
  if (cloudState.approval !== 'approved') return 'free';
  return BETA_ALL_PLUS || cloudState.plan === 'plus' ? 'plus' : 'free';
}
export const isPlus = () => planOf() === 'plus';
export const feature = id => FEATURES.find(f => f.id === id) || null;
export const allowance = id => { const f = feature(id); return f ? (isPlus() ? f.plus : f.free) : Infinity; };
export const can = id => allowance(id) > 0;
export const fakeAI = () => isSuperAdmin() && store('mylogue.fakeAI') === '1';
export const setFakeAI = on => { if (isSuperAdmin()) put('mylogue.fakeAI', on ? '1' : ''); };
// 잠금 안내(재촉 없이 한 줄)
export const topic = w => { const c = String(w).trim().slice(-1).charCodeAt(0); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '은' : '는'); };
/* 5.13.39 잠긴 도구: 무엇을 하는지·어떻게 켜는지 한 줄씩 */
const WHAT = {'insight': '내 기록에서 이번 주 눈여겨볼 것을 골라 줘요.', 'better-choice': '자주 먹는 음식과 비슷하지만 더 가벼운 음식을 골라 줘요.', 'what-to-eat': '오늘 남은 칼로리·단백질에 맞는 메뉴를 골라 줘요.', 'discovery': '잠·요일·식사 시각과 체중 사이에 함께 나타난 차이를 찾아 줘요.', 'experiment': '2주 동안 한 가지를 바꿔 보고 전후를 비교해요.', 'situation': '회식·여행 같은 날 전후를 어떻게 맞출지 알려 줘요.', 'simulator': '칼로리를 바꾸면 목표에 언제 닿는지 미리 그려 봐요.', 'micro-report': '나트륨·당류·식이섬유를 참고선과 비교해요.', 'program-auto': '목표·주 횟수·장소로 운동 순서와 세트를 짜 줘요.', 'ai-review': 'AI가 한 주 기록을 읽고 짧게 정리해요.', 'ai-chat': '내 기록을 바탕으로 AI에게 물어봐요.', 'ai-recipe': '레시피 글을 붙이면 재료별 영양을 나눠 줘요.'};
export const lockHTML = (id, esc = s => s) => { const f = feature(id); return `<p class="plus-lock"><b>플러스</b> ${esc(topic(f?.name || '이 기능'))} 마이로그 플러스에서 쓸 수 있어요.${f?.note && f.free > 0 ? ` <small>${esc(f.note)}</small>` : ''}${WHAT[id] ? `<small class="pl-what">${esc(WHAT[id])}</small>` : ''}<small class="pl-how">결제는 곧 열려요</small></p>`; };
// 관리자 설정 카드
export function adminPlanCardHTML(esc, {serverInfo = null, aiConnected = false} = {}) {
  if (!isSuperAdmin()) return '';
  const v = adminView() || 'plus', fake = fakeAI();
  return `<section class="section card plus-admin" id="plus-admin"><h3>플러스 모드 <span class="status-badge info">슈퍼관리자</span></h3>
  <p class="hint">이 관리자 계정을 플러스 모드 또는 일반 사용자 모드로 써 봐요. 이 기기에만 적용되고, 실제 계정 권한은 바뀌지 않아요.</p>
  <div class="seg" role="group" aria-label="보기 기준">${[['plus', '플러스 모드로 하기'], ['free', '일반 사용자 모드로 하기']].map(([k, l]) => `<button type="button" class="${v === k ? 'active' : ''}" data-plan-view="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
  <div class="actions"><button type="button" class="button ${fake ? '' : 'secondary'}" id="plan-fake-ai" aria-pressed="${fake}">가짜 AI 모드 ${fake ? '켜짐' : '꺼짐'}</button>${aiConnected ? '<button type="button" class="button secondary" id="plan-ai-check">AI 서버 상태 확인</button>' : ''}</div>
  <p class="hint">가짜 AI 모드: AI 서버 없이 정해진 답으로 흐름만 시험해요(비용 없음).</p>
  ${aiConnected ? costLineHTML(serverInfo?.global || undefined, esc) : ''}
  <p class="hint">AI 서버:${aiConnected ? (serverInfo ? `연결됨 · ${serverInfo.fake ? '서버도 가짜 AI' : '실제 AI'} · 플러스 ${serverInfo.plus ? '켜짐' : '꺼짐'}` : '연결됨(상태 확인 전)') : '아직 연결 전(키 연결 후 주소를 넣으면 바로 동작)'}</p>
  <details><summary>플러스 기능 ${FEATURES.length}가지</summary><ul class="plus-list">${FEATURES.map(f => `<li><b>${esc(f.name)}</b> <small>무료 ${f.free === 0 ? '잠금' : f.free === Infinity ? '전부' : f.free} · 플러스 ${f.plus === Infinity ? '전부' : f.plus}${f.ai ? ' · AI' : ''}</small></li>`).join('')}</ul></details></section>`;
}
