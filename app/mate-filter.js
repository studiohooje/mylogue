// 6.10.1 메잇로그 대화 필터: 누구(여러 명)·기록 종류(여러 개). null = 전체
export const MF_KINDS = [['talk', '대화'], ['meal', '식단'], ['body', '체중'], ['work', '운동'], ['etc', '기타']];
// 사진 종류는 'scale'(체중계)·'food'(그 밖)뿐이라, 식단 기록(rec)이 붙은 사진만 식단으로 보고 나머지 사진은 기타
export function postKind(p){
 if(p.kind === 'text') return /^w[12]:/.test(String(p.rec || '')) ? 'work' : 'talk';
 if(p.photoKind === 'scale') return 'body';
 return p.rec ? 'meal' : 'etc';
}
export const passFilter = (f, p) => !f || ((!f.who || f.who.includes(p.uid)) && (!f.kind || f.kind.includes(postKind(p))));
// 전체가 켜진 상태에서 하나를 누르면 그것만, 그 뒤로는 켜고 끄기. 다 켜지거나 다 꺼지면 전체로
export function toggleSel(cur, key, all){
 if(key === '*') return null;
 const next = !cur ? [key] : cur.includes(key) ? cur.filter(x => x !== key) : [...cur, key];
 return !next.length || all.every(k => next.includes(k)) ? null : next;
}
export const selLabel = (sel, nameOf) => !sel ? '전체' : sel.length <= 2 ? sel.map(nameOf).join('·') : `${nameOf(sel[0])} 외 ${sel.length - 1}`;
