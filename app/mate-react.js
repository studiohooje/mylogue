// 5.13.37 대표님(목업 확정): 메이트 반응(6.10.11부터 24가지) — 카카오톡 공감처럼 말풍선 오른쪽 아래 끝. 한 사람당 하나(같은 걸 다시 누르면 취소)
// 저장은 예전 박수 칸(posts.claps.{uid})을 그대로 쓴다: true(예전 박수) = 'clap', 문자열 = 반응, false = 없음
export const REACTS = [['clap', '👏', '박수'], ['up', '👍', '따봉'], ['fire', '🔥', '불탄다'], ['yum', '😋', '맛있겠다'], ['down', '👎', '별로'], ['eye', '🙄', '야유'],
  // 6.10.11 대표님 "많이 추가": 새 반응을 넣으면 firestore.rules의 claps 목록에도 같은 키를 넣고 규칙부터 배포한다
  ['heart', '❤️', '좋아요'], ['lol', '😂', '웃겨요'], ['wow', '😮', '놀라워요'], ['love', '😍', '반했어요'], ['cool', '😎', '멋져요'], ['cry', '😭', '울어요'],
  ['muscle', '💪', '힘내요'], ['party', '🎉', '축하해요'], ['hundred', '💯', '완벽해요'], ['crown', '👑', '최고예요'], ['cheer', '🙌', '만세'], ['pray', '🙏', '고마워요'],
  ['run', '🏃', '달려요'], ['lift', '🏋️', '득근'], ['salad', '🥗', '건강해요'], ['meat', '🍗', '단백질'], ['bite', '🤤', '한 입만'], ['sleep', '😴', '쉬어요']];
export const reactKey = v => v === true ? 'clap' : (typeof v === 'string' && REACTS.some(r => r[0] === v) ? v : null);
export const emojiOf = k => REACTS.find(r => r[0] === k)?.[1] || '';
// 반응별 수(많은 순, 같으면 목록 순)
export function reactCounts(claps = {}){
  const n = {}; for(const v of Object.values(claps || {})){ const k = reactKey(v); if(k) n[k] = (n[k] || 0) + 1; }
  return REACTS.filter(r => n[r[0]]).map(r => ({key: r[0], emoji: r[1], n: n[r[0]]})).sort((a, b) => b.n - a.n);
}
// 누르면 저장할 값: 같은 반응이면 취소(false)
export const nextReact = (claps = {}, uid, key) => reactKey((claps || {})[uid]) === key ? false : key;
