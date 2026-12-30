// 내 프로필: 오른쪽 위 계정 칩을 누르면 이름·마이태그·사진·테두리를 바꾼다(누르는 처리는 profile-ui.js).
// 저장 위치: db.settings.profile (계정별 기록과 함께 동기화). 사진은 192px JPEG로 줄여 저장한다.
const h = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 프로필 사진(대표님 2026-12-30): 기본 그림 10개 또는 내가 올린 사진. Google/카카오 사진은 쓰지 않음
export const AVATARS = ['m1','m2','m3','m4','m5','f1','f2','f3','f4','f5'];
export const avatarSrc = id => `art/avatar/${AVATARS.includes(id) ? id : 'm1'}.webp`;
export const defaultAvatar = db => db?.settings?.nutritionProfile?.sex === 'female' ? 'f1' : 'm1';
// 테두리(대표님 2026-12-30): 플러스만 세 가지 중에서 고른다. 고른 적 없으면 오로라
export const RINGS = [['aurora','오로라'],['star','별빛'],['bloom','꽃']];
const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/, PHOTO_MAX = 40000; // 서버 규칙 faces와 같은 크기
const photoOk = v => typeof v === 'string' && v.length <= PHOTO_MAX && PHOTO_RE.test(v) ? v : '';
const ringOk = v => RINGS.some(([k]) => k === v) ? v : '';
export const cleanFace = f => ({av:AVATARS.includes(f?.av) ? f.av : '', ring:ringOk(f?.ring), photo:photoOk(f?.photo)});
// 얼굴 한 칸: 내 사진 → 고른 그림 → 이름 첫 글자, 그 위에 테두리
export const faceHTML = (f, name='') => { const {av, ring, photo} = cleanFace(f); return `${photo || av ? `<img class="fc" src="${photo || avatarSrc(av)}" alt="" decoding="async">` : h(String(name || '메').slice(0, 1))}${ring ? `<img class="rg" src="art/ring-${ring}.webp" alt="" decoding="async">` : ''}`; };

export function profileOf(db, user){
 const p = db?.settings?.profile || {};
 const name = String(p.nickname||'').trim() || user?.displayName || (user?.email||'').split('@')[0] || '내 계정';
 const id = AVATARS.includes(p.avatar?.id) ? p.avatar.id : defaultAvatar(db);
 return {name, id, photo:photoOk(p.photo), ring:p.ring === undefined ? 'aurora' : ringOk(p.ring)};
}
export const myFace = (db, plus) => { const p = profileOf(db); return {av:p.id, photo:p.photo, ring:plus ? p.ring : ''}; };
// 메이트에게 보내는 것: 기본 그림은 성별을 따라가므로 직접 고른 그림만
export const sharedFace = (db, plus) => ({...myFace(db, plus), av:cleanFace({av:db?.settings?.profile?.avatar?.id}).av});

export function avatarHTML(pr, cls='account-avatar', {plus=false}={}){
 return `<span class="${cls} mlg-avatar" aria-hidden="true">${faceHTML({av:pr.id, photo:pr.photo, ring:plus ? pr.ring : ''})}</span>`;
}

/* 5.4.2 대표님: 회원들에게만 보이는 이름 = 이름 + 칭호. 2026-12-30: 이름은 프로필 이름을 쓰고 칭호만 고른다(전에 따로 적어 둔 이름은 다시 저장할 때까지 유지) */
export const COACH_TITLES = ['코치', '트레이너', '강사', '선생님', '쌤', '프로', '원장'];
export const coachTagText = (db, name='') => { const c = db?.settings?.profile?.coachTag || {}, title = String(c.title||'').trim(); return [String(c.name||'').trim() || (title ? name : ''), title].filter(Boolean).join(' '); };
export const setProfile = (db, patch) => ({...db, settings:{...db.settings, profile:{...db.settings?.profile, ...patch}}});

const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
export const PROFILE_TITLE = {main:'내 프로필', name:'이름', tag:'마이태그', title:'회원에게 보이는 이름', crop:'사진 맞추기'};
export const TAG_HINT = '영어 소문자와 숫자 3~16자';
export const CROP = 260;
export const cropStyle = c => `width:${c.w*c.s}px;height:${c.h*c.s}px;transform:translate(-50%,-50%) translate(${c.x}px,${c.y}px)`;
// st: {view, value, msg, ok, title, custom, crop}
export function profileEditHTML(st, db, {user=null, plus=false, coach=false, tagReady=false, tag=''}={}){
 const pr = profileOf(db, user), face = r => `<span class="pfx-face" aria-hidden="true">${faceHTML({av:pr.id, photo:pr.photo, ring:r})}</span>`;
 const save = (off=false) => `<button type="button" class="button" id="pf-save" ${off?'disabled':''}>저장</button>`;
 if(st.view==='name') return `<div class="pfx-ed"><input id="pf-in" maxlength="20" value="${h(st.value)}" placeholder="${h(pr.name)}" autocomplete="name" aria-label="이름"><p>메이트와 코치에게 보여요</p>${save()}</div>`;
 if(st.view==='tag') return `<div class="pfx-ed"><input id="pf-in" maxlength="17" value="${h(st.value)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="마이태그" aria-describedby="pf-msg"><p id="pf-msg" role="status" class="${st.msg?(st.ok?'ok':'bad'):''}">${h(st.msg||TAG_HINT)}</p>${save(!st.ok)}</div>`;
 if(st.view==='title'){
  const chip = (v, l) => `<button type="button" class="chip ${st.title===v?'active':''}" data-pf-title="${h(v)}" aria-pressed="${st.title===v}">${h(l)}</button>`;
  return `<div class="pfx-ed"><b class="pfx-pv">${h([pr.name, st.title==='@custom' ? st.custom : st.title].filter(Boolean).join(' '))}</b><div class="chip-row">${COACH_TITLES.map(t => chip(t, t)).join('')}${chip('@custom','직접 입력')}${chip('','없음')}</div>${st.title==='@custom'?`<input id="pf-in" maxlength="10" value="${h(st.custom)}" placeholder="예: 디렉터" autocomplete="off" aria-label="칭호">`:''}${save()}</div>`;
 }
 if(st.view==='crop') return `<div class="pfx-ed"><div class="pfx-crop" id="pf-crop"><img id="pf-crop-img" src="${h(st.crop.url)}" alt="올릴 사진" draggable="false" style="${cropStyle(st.crop)}"></div><input type="range" id="pf-zoom" min="1" max="4" step="0.01" value="${st.crop.z}" aria-label="크기">${save().replace('저장','이 사진으로')}</div>`;
 const line = (cls, view, text, label) => `<button type="button" class="pfx-nm ${cls}" data-pf-view="${view}" aria-label="${label} 바꾸기">${h(text)}${PEN}</button>`;
 return `<div class="pfx"><div class="pfx-big">${face(plus ? pr.ring : '')}<div class="pfx-id">${line('','name',pr.name,'이름')}${tagReady?line('t','tag',tag?`@${tag}`:'마이태그 정하기','마이태그'):''}</div>${coach?line('c','title',`회원에게는 ${coachTagText(db, pr.name) || pr.name}`,'회원에게 보이는 이름'):''}</div>
<div><h3>프로필 사진</h3><div class="pfx-add"><button type="button" id="pf-cam">${CAMERA}사진 찍기</button><label>앨범에서<input type="file" accept="image/*" id="pf-photo"></label></div>
<div class="pfx-avs" role="radiogroup" aria-label="기본 그림">${AVATARS.map((id, i) => { const on = !pr.photo && pr.id===id; return `<button type="button" class="${on?'on':''}" data-pf-avatar="${id}" role="radio" aria-checked="${on}" aria-label="그림 ${i+1}"><img src="${avatarSrc(id)}" alt="" loading="lazy"></button>`; }).join('')}</div></div>
<div><h3>테두리${plus?'':'<small>플러스에서 고를 수 있어요</small>'}</h3><div class="pfx-rings" role="radiogroup" aria-label="테두리">${[['','기본'], ...RINGS].map(([k, l]) => { const on = (plus ? pr.ring : '')===k; return `<button type="button" class="${on?'on':''}${plus||!k?'':' off'}" data-pf-ring="${k}" role="radio" aria-checked="${on}" ${plus||!k?'':'aria-disabled="true"'}>${face(k)}${l}</button>`; }).join('')}</div></div></div>`;
}
