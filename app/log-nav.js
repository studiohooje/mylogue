// 5.22.3 대표님(목업 nav5-2026-12-20 확정): 하단 메뉴 5칸 — 마이로그 · 코치로그 · 카메라 · 메잇로그 · 아일로그.
// 로그마다 안쪽 메뉴(탭)·색·로고가 따로 있다. 화면 상태는 모르고 그림만 그린다.
// 이 파일은 app.js를 import하지 않는다.
import {brandIcon} from './brand-icons.js';

const svg = d => `<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const CAM = '<svg class="mlg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
const ICON = {
  my: on => brandIcon('home', '', on),
  coach: () => svg('<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9.5 3.5h5v3h-5zM9 13.5l2.2 2.2 4-4.4"/>'),
  mate: on => brandIcon('mate', '', on),
  /* 6.2.3 마일로 얼굴(곱슬머리) */
  dial: () => svg('<path d="M5.6 11.2a2.6 2.6 0 0 1 1-4.6 2.9 2.9 0 0 1 5.4-1.6 2.9 2.9 0 0 1 5.4 1.6 2.6 2.6 0 0 1 1 4.6"/><path d="M5.6 11.2a7 7 0 1 0 12.8 0"/><path d="M9.4 16.4c1.4 1.4 3.8 1.4 5.2 0"/><circle cx="9.4" cy="13.2" r=".8" fill="currentColor"/><circle cx="14.6" cy="13.2" r=".8" fill="currentColor"/>'),
};
export const LOGS = {
  my: {name: '마이로그', en: 'mylogue', bar: '#8ce4e0'},
  coach: {name: '코치로그', en: 'coachlogue', bar: '#ff9466'},
  mate: {name: '메잇로그', en: 'matelogue', bar: '#b8aaf2'},
  dial: {name: '아일로그', en: 'ailogue', bar: '#ffd84d'},
};
export const logOf = (page, coachOn = false) => coachOn || page === 'my-coach' ? 'coach' : page === 'mate' ? 'mate' : page === 'dialog' ? 'dial' : 'my';

// slots: {로그: 버튼 속성}. 누르면 어디로 갈지는 부르는 쪽(app.js)이 정한다.
export function navHTML({cur = 'my', slots = {}, mates = 0, liveHTML = ''} = {}) {
  const slot = k => `<button type="button" ${slots[k] || ''} data-log="${k}" class="nv6-b lg-${k} ${cur === k ? 'active' : ''}" ${cur === k ? 'aria-current="page"' : ''}><b>${ICON[k](cur === k)}${k === 'mate' && mates ? `<i class="nv-badge" aria-label="안 읽은 방 ${mates}개">${mates}</i>` : ''}</b>${LOGS[k].name}</button>`;
  return `<nav class="nav nav6 nav7 nav5" aria-label="하단 메뉴">${liveHTML}<div class="nav-inner">${slot('my')}${slot('coach')}<button type="button" class="nv6-b nv-cam" data-cam-open aria-label="사진 찍기"><b>${CAM}</b>카메라</button>${slot('mate')}${slot('dial')}</div></nav>`;
}

const MY = [['home', '메인'], ['food', '식단', 'meal'], ['workout', '운동', 'workout'], ['body', '수치', 'body'], ['calendar', '일정'], ['analysis', '분석']];
const MEMBER = [['cls', '메인'], ['rt', '받은 운동'], ['meal', '받은 식단'], ['led', '출결']];
// 고른 메뉴에만 붙는 그림
const ONE = svg('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>');
const TICKET = svg('<path d="M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3z"/><path d="M14 7v10" stroke-dasharray="2 2.4"/>');
const TAB_ICON = {메인: brandIcon('home'), 식단: brandIcon('food'), 운동: brandIcon('workout'), 수치: brandIcon('body'), 일정: brandIcon('calendar'), 분석: brandIcon('graph'), 회원: brandIcon('mate'), '메이트 방': brandIcon('mate'), '받은 운동': brandIcon('workout'), '받은 식단': brandIcon('food'), 출결: TICKET, 보관함: TICKET, 회원이라면: ONE, 코치라면: ICON.coach()};
// 로그 안 메뉴. 그 로그의 본 화면이 아니면(설정·검토함 등) 그리지 않는다.
export function tabsHTML({page, tracks = [], coachTabs = null, member = null, intro = '', dial = '', mate = ''} = {}) {
  let rows = [];
  if (dial) rows = [['meal', '식단'], ['gym', '운동'], ['body', '수치']].map(([k, l]) => [`data-dial-topic="${k}"`, l, dial === k]);
  else if (mate) rows = [['data-mate-go="rooms"', '메이트 방', true], ...(mate === 'rooms' ? [['data-mate-plus aria-haspopup="menu"', '방 추가', false]] : [])];
  else if (intro) rows = [['member', '회원이라면'], ['coach', '코치라면']].map(([k, l]) => [`data-coach-intro="${k}"`, l, intro === k]);
  else if (member) rows = [...MEMBER, ...(member.archive ? [['arc', '보관함']] : [])].map(([k, l]) => [`data-mc-tab="${k}"`, l, member.tab === k, member.news?.[k]]);
  else if (coachTabs) rows = coachTabs.map(([p, l]) => [`data-page="${p}"`, l, page === p]);
  else rows = MY.filter(([, , t]) => !t || tracks.includes(t)).map(([p, l]) => [`data-page="${p}"`, l, page === p]);
  if (!dial && !rows.some(r => r[2])) return ''; // 아일로그 첫 화면은 고른 탭 없이 보여 준다
  const roomy = rows.length < 4; // 칸이 좁은데 이름이 길면(받은 운동) 그림은 뺀다
  return `<nav class="log-tabs" aria-label="안쪽 메뉴">${rows.map(([a, l, on, n]) => `<button type="button" ${a} class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${on && (roomy || l.length < 3) ? TAB_ICON[l] || '' : ''}${l}${n ? `<i class="lt-n" aria-label="새로 온 것 ${n}개">${n}</i>` : ''}</button>`).join('')}</nav>`;
}

// 로고: 바깥 고리 + 안쪽 심볼(마이로그는 오늘 기록 고리가 움직이는 예전 로고 그대로)
const ART = {
  coach: {g: ['#ffc46b', '#ff7a59', '#f0508a'], b: ['#42231f', '#1a1118']},
  mate: {g: ['#f3c6ef', '#b8aaf2', '#8c7bf5'], b: ['#34285a', '#171327']},
  dial: {g: ['#fff3b8', '#ffd84d', '#ffb13d'], b: ['#2f2f40', '#14141c']},
};
export function markHTML(k) {
  const l = ART[k]; if (!l) return '';
  return `<span class="lgm" aria-hidden="true"><svg viewBox="0 0 48 48"><defs><linearGradient id="lg-${k}" x1="0" x2="1">${l.g.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient></defs><circle cx="24" cy="24" r="21" fill="none" stroke="url(#lg-${k})" stroke-width="3"/></svg><svg viewBox="0 0 512 512"><defs><radialGradient id="lb-${k}" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="${l.b[0]}"/><stop offset="1" stop-color="${l.b[1]}"/></radialGradient><linearGradient id="lm-${k}" gradientUnits="userSpaceOnUse" x1="16" x2="84" y1="0" y2="0">${l.g.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#lb-${k})"/><g transform="translate(69 61.5) scale(3.74)"><path d="M18 60V37A16 16 0 0 1 50 37V60V37A16 16 0 0 1 82 37V60" fill="none" stroke="url(#lm-${k})" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/>${l.g.map((c, i) => `<circle cx="${29 + 21 * i}" cy="82" r="6.8" fill="${c}"/>`).join('')}</g></svg></span>`;
}
