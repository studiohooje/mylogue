// 5.22.3 대표님: 코치로그·아일로그를 아직 못 쓰는 사람에게 보여 주는 소개 화면.
// 코치로그는 늘 '회원이라면'이 먼저, 위 메뉴로 '코치라면'. 아일로그는 플러스가 아닌 사람에게.
// 지금 실제로 되는 기능만 적는다(준비 중인 것은 준비 중이라고). 미리보기 숫자는 모두 예시.
import {PRICE, FEATURES} from './plan.js';

const won = PRICE.monthly.toLocaleString('ko-KR'), year = PRICE.yearly.toLocaleString('ko-KR');
const card = (title, rows, act = '') => `<div class="li-eg" aria-hidden="true"><small>예시</small>${title ? `<b>${title}</b>` : ''}${rows.map(([a, b]) => `<p><span>${a}</span><strong>${b}</strong></p>`).join('')}${act ? `<em>${act}</em>` : ''}</div>`;
const talk = (me, ai) => `<div class="li-eg li-talk" aria-hidden="true"><small>예시</small><p class="me">${me}</p><p class="ai">${ai}</p></div>`;
const point = ([h, d, eg = '', pic = '']) => `<section class="li-pt">${pic ? `<div class="li-h"><div><h3>${h}</h3><p>${d}</p></div><img src="art/milo-${pic}.webp" alt="" width="96" height="96" loading="lazy"></div>` : `<h3>${h}</h3><p>${d}</p>`}${eg}</section>`;

const MEMBER = [
  ['코치가 보낸 운동, 바로 시작', '종목·무게·횟수·세트가 채워진 채로 열려요. 하면서 체크만 하면 내 운동 기록이 돼요.', card('하체 루틴', [['레그프레스', '80kg × 12회 × 4세트'], ['힙 쓰러스트', '50kg × 10회 × 4세트']], '이대로 시작')],
  ['알려 준 식단, 한 번에 기록', '음식을 하나씩 찾지 않아도 칼로리와 단백질까지 내 식단에 들어가요.', card('점심', [['현미밥', '1공기'], ['닭가슴살', '150g'], ['구운 채소', '1접시']], '통째로 기록')],
  ['수업에서 한 운동도 내 기록으로', '수업이 끝나면 코치가 한 운동을 보내요. 확인을 누르면 혼자 한 운동과 이어서 보여요.'],
  ['남은 수업은 물어보지 않아도', '몇 회 남았는지, 언제 썼는지 바로 보여요.', card('PT 30회 · 14회 남음', [['12/18', '출석 −1'], ['12/15', '출석 −1']])],
  ['무엇을 보여 줄지는 내가 정해요', '체중·식단·운동 중에서 코치에게 보일 것만 골라요. 연결을 끊어도 받은 운동과 식단은 남아요.'],
];
const COACH = [
  ['회원마다 흩어진 기록을 한곳에', '수업 내용·수강권·식단·메모를 회원 한 명 화면에서 봐요.', card('내 회원', [['이서연', '14회 남음'], ['김도윤', '2회 남음'], ['박지우', '8회 남음']])],
  ['회차는 저절로 계산', '수업을 끝내면 수강권에서 1회가 빠져요. 회원도 같은 숫자를 봐서 서로 세어 볼 일이 없어요.'],
  ['수업 계획은 한 번 만들어 여러 번', '템플릿으로 저장해 두고 회원에 맞게 무게만 바꿔 보내요. 회원은 받은 그대로 시작해요.', card('가슴·어깨 템플릿', [['벤치프레스', '4세트'], ['숄더프레스', '3세트']], '회원에게 보내기')],
  ['수업이 없는 날도 보여요', '회원이 보여 주기로 한 식단·운동·체중을 보고 다음 수업을 준비해요.'],
  ['식단 제안도 누르면 기록되게', '끼니별로 짜서 보내면 회원이 한 번에 기록해요. 사진을 주고받으며 옮겨 적지 않아도 돼요.'],
];
export function coachIntroHTML({tab = 'member', login = false} = {}) {
  const m = tab !== 'coach';
  const act = m ? `<button type="button" class="button li-go" ${login ? 'id="cloud-login"' : 'data-set-sec="coach"'}>${login ? '로그인하고 코치와 연결하기' : '코치와 연결하기'}</button>`
    : '<button type="button" class="button secondary li-go" disabled>코치로 시작하기</button><p class="li-why">코치 권한을 받은 계정만 쓸 수 있어요.</p>';
  /* 6.10.7 대표님(코치로그 소개 목업 '다 적용'): 맨 위에 트레이너·회원이 폰을 같이 보는 연출 사진 */
  return `<div class="li"><section class="li-hero"><figure class="li-photo"><img src="art/coach-hero.webp" alt="" width="800" height="600" decoding="async"></figure><h2>${m ? '코치가 짜 준 운동과 식단,<br>누르면 내 기록이 돼요' : '회원 관리,<br>이제 한 화면에서 끝나요'}</h2>${act}</section>${(m ? MEMBER : COACH).map(point).join('')}<section class="li-end">${act}</section></div>`;
}

const f = id => FEATURES.find(x => x.id === id), per = id => [f(id).free ? `하루 ${f(id).free}번` : '—', f(id).shown || `하루 ${f(id).plus}번`];
// 아일로그 첫 화면. 무료·플러스가 같은 페이지를 본다: 무료에게만 가격·구독·비교표, 플러스에게는 기능 설명만.
// meals·workouts: 지금까지 남긴 기록 수(내 기록이 많을수록 마일로가 쓸모 있다는 걸 숫자로)
// 맨 위 요약: 할 수 있는 일을 한 화면에 모으고, 누르면 바로 그 대화로(예시와 설명은 아래에)
const SUM = [['data-dial-topic="meal"', 'food', '식단', '사진·말로 기록, 다음 식사 추천'], ['data-dial-topic="gym"', 'lift', '운동', '말로 기록, 기구 찍고 무게 추천'], ['data-dial-topic="body"', 'look', '수치', '체중계 찍어 기록, 체중 흐름'], ['data-page="analysis"', 'tell', '분석', '한 주 정리와 다음 주에 바꿀 것']];
const sumHTML = () => `<nav class="li-sum" aria-label="마일로 코치가 하는 일">${SUM.map(([a, p, t, d]) => `<button type="button" ${a}><img src="art/milo-${p}.webp" alt="" width="52" height="52"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true">›</i></button>`).join('')}</nav>`;
export function dialIntroHTML({meals = 0, workouts = 0, login = false, plus = false} = {}) {
  const has = [meals && `식사 ${meals.toLocaleString('ko-KR')}끼`, workouts && `운동 ${workouts.toLocaleString('ko-KR')}번`].filter(Boolean).join(' · ');
  const go = plus ? '' : `<button type="button" class="button li-go" ${login ? 'id="cloud-login"' : 'data-dial-try'}>${login ? '로그인하고 무료로 써 보기' : '무료로 먼저 써 보기'}</button>`;
  const price = `<p class="li-price"><b>월 ${won}원</b><span>연 ${year}원</span></p>`;
  const rows = [['사진으로 식사 기록', ...per('ai-photo')], ['말로 기록', ...per('ai-input')], ['내 기록에 묻기', '—', '됨'], ['AI 주간 리뷰', ...per('ai-review')], ['레시피 영양 계산', ...per('ai-recipe')], ['운동 프로그램 자동 설계', '—', '됨'], ['목표 시뮬레이터', '—', '됨'], ['영양 심화 리포트', '—', '됨']];
  const pts = [
    ['마일로 코치는 내 점심을 알아요', '똑같이 물어도 답이 달라요. 내 기록을 보고 말하니까요.', `<div class="li-eg li-talk" aria-hidden="true"><small>예시</small><p class="me">저녁 뭐 먹지?</p><b>다른 AI</b><p class="ai dim">닭가슴살이나 샐러드처럼 단백질이 많은 음식을 추천해요.</p><b class="on">마일로 코치</b><p class="ai hit">점심까지 1,240kcal 드셨고 단백질이 52g 남았어요. 연어 덮밥이나 닭가슴살 쌈밥이면 딱 맞아요.</p></div>`, 'food'],
    ['찍으면 끝나는 식사 기록', '음식 이름을 찾고 양을 고르는 대신 사진 한 장이면 돼요. 여럿이 나눠 먹은 것도 내 몫만 계산해요.', card('제육볶음 정식', [['칼로리', '약 780kcal'], ['탄 · 단 · 지', '92 · 38 · 27g']], '확인하고 저장'), 'photo'],
    ['말하면 운동 일지가 돼요', '세트마다 칸을 채우지 않아도 돼요.', talk('스쿼트 60에 10개씩 4세트 했어', '스쿼트 60kg × 10회 × 4세트로 적어 둘게요. 맞으면 저장을 눌러 주세요.'), 'lift'],
    ['처음 보는 기구도 찍어 보세요', '어디를 잡고 몇 kg으로 시작할지 알려 줘요.', '', 'look'],
    ['체중계도 찍으면 돼요', '화면 속 숫자를 읽어 수치에 옮겨요. 그동안 어떻게 변했는지도 물어보세요.', '', 'think'],
    ['한 주를 대신 읽어 줘요', '그래프를 들여다보지 않아도, 잘한 것과 다음 주에 바꿔 볼 한 가지를 정리해 줘요.', '', 'tell'],
  ];
  return `<div class="li li-dial"><section class="li-top"><div class="li-hi"><img src="art/milo-hi.webp" alt="마일로 코치" width="96" height="96"><div><h2>내가 먹고 운동한 걸<br>다 아는 마일로 코치</h2>${has ? `<p class="li-mine">${has}</p>` : ''}</div></div>${sumHTML()}${plus ? '' : price + go}</section>
${pts.map(point).join('')}
<section class="li-pt"><h3>${plus ? '플러스로 쓰는 기능' : '무료와 플러스'}</h3><table class="li-cmp"><thead${plus ? ' class="sr-only"' : ''}><tr><th scope="col"><span class="sr-only">기능</span></th>${plus ? '' : '<th scope="col">무료</th>'}<th scope="col">플러스</th></tr></thead><tbody>${rows.map(([n, a, b]) => `<tr><th scope="row">${n}</th>${plus ? '' : `<td>${a}</td>`}<td>${b}</td></tr>`).join('')}</tbody></table><p class="hint li-fair">식단·운동 기록에 쓰시기에 충분한 양을 매일 넣어 드려요. 기록이 아닌 개인적인 용도나 악용으로 보이면 이용이 제한될 수 있어요.</p></section>
${plus ? '<section class="li-pt"><h3>저장은 언제나 내가</h3><p>마일로 코치가 적은 것도 내가 확인해야 저장돼요.</p></section>' : `<section class="li-pt"><h3>손으로 남기는 기록은 계속 무료</h3><p>기록·그래프·검색은 구독하지 않아도 그대로예요. 마일로 코치가 적은 것도 내가 확인해야 저장돼요.</p></section>
<section class="li-end"><img src="art/milo-yay.webp" alt="" width="120" height="120" loading="lazy"><h2>기록은 이미 하고 있잖아요.<br>이제 답을 받아 보세요</h2>${price}${go}<button type="button" class="button secondary li-go" disabled>플러스 구독하기<small>결제는 곧 열려요</small></button><button type="button" class="text-button" data-modal="ai-chat">쓰던 다른 AI로 기록하기</button></section>`}</div>`;
}
