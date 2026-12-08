// 화면 통일 전수검사가 여는 화면 목록. steps: CSS 선택자(누름) · 'text:글자'(그 글자가 든 버튼) · 'js:코드'($s,$f 사용) · 'type:선택자=>값' · 숫자(ms 기다림)
const pg = p => `js:$s.modal=null;$s.page='${p}';$f.render();scrollTo(0,0)`;
const md = m => `js:$s.modal='${m}';$f.render()`;
const W = [pg('home'), '[data-modal=workout]'], M = [pg('home'), '[data-modal=batch]'], B = [pg('home'), '[data-modal=body]'];
const L = [...W, '[data-q-live="1"]'], A = [...W, '[data-q-live="0"]'], C = ['[data-coach-mode=on]', 600];
const LEX = [...L, '[data-q-ex="exercise:랫풀다운"]'], AEX = [...A, '[data-q-ex="exercise:랫풀다운"]'];
const MS = [...M, '[data-q-when=now]', '[data-q-src=self]'];
const set = k => ({name: 'set-' + k, group: '설정', steps: [pg('settings'), `[data-set-sec=${k}]`]});
const sec = (p, k) => ({name: `sec-${p}-${k}`, group: '더 보기', steps: [pg(p), `[data-pg-sec="${p}:${k}"]`]});
export const SCREENS = [
  // 본 화면
  ...['home', 'food', 'workout', 'body', 'analysis', 'calendar', 'settings', 'mate'].map(p => ({name: 'pg-' + p, group: '본 화면', steps: [pg(p)], full: true})),
  {name: 'pg-calendar-week', group: '일정', steps: [pg('calendar'), '[data-sched-view=w]'], full: true},
  {name: 'pg-food-mealopen', group: '식단', steps: [pg('food'), '[data-meal-open]'], full: true},
  {name: 'pg-workout-open', group: '운동', steps: [pg('workout'), '[data-wp-open]'], full: true},
  // 운동: 종목 고르기로 가는 길
  {name: 'w-0-how', group: '운동', steps: W},
  {name: 'w-pick-live', group: '운동', steps: L},
  {name: 'w-pick-after', group: '운동', steps: A},
  {name: 'w-pick-past', group: '운동', steps: [...L, '[data-q-wsrc=past]']},
  {name: 'w-pick-past-open', group: '운동', steps: [...L, '[data-q-wsrc=past]', '[data-q-wpast]']},
  {name: 'w-pick-help', group: '운동', steps: [...L, '[data-q-wsrc=help]']},
  {name: 'w-pick-search', group: '운동', steps: [...L, 'type:.modal-backdrop input[type=search]=>프레스']},
  {name: 'w-pick-cardio', group: '운동', steps: [...L, '[data-q-target="러닝·유산소"]']},
  {name: 'w-pick-pilates', group: '운동', steps: [...L, '[data-q-target="필라테스"]']},
  {name: 'w-planmore', group: '운동', steps: [...W, '[data-q-plan-more]']},
  // 운동: 세트 입력
  {name: 'w-set-live', group: '운동', steps: LEX},
  {name: 'w-set-after', group: '운동', steps: AEX},
  {name: 'w-set-live-fam', group: '운동', steps: [...LEX, '[data-q-famopen]']},
  {name: 'w-set-live-mach', group: '운동', steps: [...LEX, '[data-q-machopen]']},
  {name: 'w-set-live-ss', group: '운동', steps: [...LEX, '[data-ss-open]']},
  {name: 'w-set-live-lb', group: '운동', steps: [...LEX, '[data-q-unit=lb]']},
  {name: 'w-set-live-warm', group: '운동', steps: [...LEX, '[data-q-warm]']},
  {name: 'w-rest', group: '운동', steps: [...LEX, '.quick-primary', 900]},
  {name: 'w-rest-weight', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=weight]']},
  {name: 'w-rest-fix', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=fix]']},
  {name: 'w-set-live-2nd', group: '운동', steps: [...LEX, '.quick-primary', 900, '.rt-fire']},
  {name: 'w-set-live-nextpick', group: '운동', steps: [...LEX, '.quick-primary', 900, '.rt-fire', 'text:다른 종목 고르기']},
  {name: 'w-set-live-back', group: '운동', steps: [...LEX, '.quick-primary', 900, '.rt-fire', '.q-back']},
  {name: 'w-set-after-1done', group: '운동', steps: [...AEX, '.quick-primary', '.quick-primary']},
  {name: 'w-set-after-edit', group: '운동', steps: [...AEX, '.quick-primary', '[data-q-edit-set]']},
  {name: 'w-set-after-nextpick', group: '운동', steps: [...AEX, '.quick-primary', 'text:다른 종목 고르기']},
  {name: 'w-set-cardio', group: '운동', steps: [...A, '[data-q-cat="러닝·유산소"]', '.quick-choice[data-q-ex="exercise:달리기"]']},
  {name: 'w-set-pilates', group: '운동', steps: [...A, '[data-q-cat="필라테스"]', '.quick-choice[data-q-ex="exercise:필라테스 리포머"]']},
  {name: 'w-set-bodyweight', group: '운동', steps: [...A, 'type:.modal-backdrop input[type=search]=>푸시업', '.quick-choice[data-q-ex]']},
  {name: 'w-summary', group: '운동', steps: [...LEX, '.quick-primary', 900, '.rt-fire', 'text:운동 끝내기']},
  {name: 'w-summary-after', group: '운동', steps: [...AEX, '.quick-primary', '.live-end-bar']},
  {name: 'w-plan-list', group: '운동', steps: [...L, '[data-q-target="러닝·유산소"]', '[data-q-planlist]']},
  {name: 'w-plan-pick', group: '운동', steps: [...L, '[data-q-target="웨이트"]']},
  {name: 'w-plan-set', group: '운동', steps: [...L, '[data-q-target="웨이트"]', '[data-q-planlist]']},
  {name: 'w-plan-set-2nd', group: '운동', steps: [...L, '[data-q-target="웨이트"]', '[data-q-planlist]', '.quick-primary', 900, '.rt-fire']},
  {name: 'w-plan-rest', group: '운동', steps: [...L, '[data-q-target="웨이트"]', '[data-q-planlist]', '.quick-primary', 900]},
  {name: 'w-rest-other', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=weight]', '.rt-other']},
  {name: 'w-rest-mach', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=weight]', '[data-rest-mach-open]']},
  {name: 'w-plan-set-2nd-bottom', group: '운동', steps: [...L, '[data-q-target="웨이트"]', '[data-q-planlist]', '.quick-primary', 900, '.rt-fire', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-set-live-2nd-bottom', group: '운동', steps: [...LEX, '.quick-primary', 900, '.rt-fire', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-set-after-bottom', group: '운동', steps: [...AEX, '.quick-primary', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-rest-weight-bottom', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=weight]', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-rest-fix-bottom', group: '운동', steps: [...LEX, '.quick-primary', 900, '[data-rest-panel=fix]', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'm-edit-bottom', group: '식단', steps: [pg('home'), '[data-qm]', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-edit-bottom', group: '운동', steps: [pg('home'), '[data-wmenu]', '[data-qw]', 'js:for(const e of document.querySelectorAll(".modal-backdrop .sheet,.modal-backdrop"))e.scrollTop=1e6']},
  {name: 'w-edit', group: '운동', steps: [pg('home'), '[data-wmenu]', '[data-qw]']},
  {name: 'w-time', group: '운동', steps: [pg('home'), '[data-wmenu]', '[data-wtime]']},
  {name: 'w-detail', group: '운동', steps: [pg('home'), '[data-detail]']},
  {name: 'w-menu', group: '운동', steps: [pg('home'), '[data-wmenu]']},
  {name: 'w-weekgoal', group: '운동', steps: [pg('workout'), '[data-week-goal]']},
  {name: 'w-routine', group: '운동', steps: [pg('workout'), md('routine')]},
  {name: 'w-catalog-request', group: '운동', steps: [...L, '[data-modal=catalog-request]']},
  // 식단
  {name: 'm-0-how', group: '식단', steps: M},
  {name: 'm-now-past', group: '식단', steps: [...M, '[data-q-when=now]']},
  {name: 'm-past', group: '식단', steps: [...M, '[data-q-when=past]']},
  {name: 'm-plan', group: '식단', steps: [...M, '[data-q-when=plan]']},
  {name: 'm-self-recent', group: '식단', steps: MS},
  {name: 'm-self-saved', group: '식단', steps: [...MS, '[data-q-tab=saved]']},
  {name: 'm-self-recipes', group: '식단', steps: [...MS, '[data-q-tab=recipes]']},
  {name: 'm-self-search', group: '식단', steps: [...MS, 'type:.modal-backdrop input[type=search]=>닭가슴살', 900]},
  {name: 'm-help', group: '식단', steps: [...M, '[data-q-when=now]', '[data-q-src=help]']},
  {name: 'm-amount', group: '식단', steps: [...MS, '[data-q-food="바나나|개"]']},
  {name: 'm-amount-g', group: '식단', steps: [...MS, '[data-q-food="그릭요거트 (플레인)|g"]']},
  {name: 'm-cart', group: '식단', steps: [...MS, '[data-q-food="바나나|개"]', 'text:담기']},
  {name: 'm-again-edit', group: '식단', steps: [...M, '[data-q-when=now]', '[data-q-again-meal]']},
  {name: 'm-register', group: '식단', steps: [...MS, '[data-reg-open]']},
  {name: 'm-detail-batch', group: '식단', steps: [...MS, 'text:여러 음식을 한 번에']},
  {name: 'm-edit', group: '식단', steps: [pg('home'), '[data-qm]']},
  {name: 'm-edit-nutri', group: '식단', steps: [pg('home'), '[data-qm]', '[data-meal-edit]']},
  {name: 'm-macro-plan', group: '식단', steps: [pg('food'), '[data-modal=macro-plan]']},
  {name: 'm-sched-meal', group: '식단', steps: [pg('calendar'), '[data-sched-menu=meal]']},
  // 수치
  {name: 'b-0-kind', group: '수치', steps: B},
  {name: 'b-scale', group: '수치', steps: [...B, '[data-body-kind=scale]']},
  {name: 'b-inbody-pick', group: '수치', steps: [...B, '[data-body-kind=inbody-pick]']},
  {name: 'b-inbody', group: '수치', steps: [...B, '[data-body-kind=inbody-pick]', '[data-body-kind=inbody]']},
  {name: 'b-goalweight', group: '수치', steps: [pg('body'), '[data-goal-weight-open]']},
  {name: 'b-ib-all', group: '수치', steps: [pg('body'), '[data-ib-all]']},
  {name: 'b-records', group: '수치', steps: [pg('body'), '[data-pg-sec="body:records"]']},
  // 일정
  {name: 's-day', group: '일정', steps: [pg('calendar'), '[data-calendar="2026-12-10"]']},
  {name: 's-day-past', group: '일정', steps: [pg('calendar'), '[data-calendar="2026-12-03"]']},
  {name: 's-work', group: '일정', steps: [pg('calendar'), '[data-sched-menu=work]']},
  {name: 's-work-rot', group: '일정', steps: [pg('calendar'), '[data-sched-menu=work]', '[data-work-add="웨이트"]']},
  {name: 's-work-rot-open', group: '일정', steps: [pg('calendar'), '[data-sched-menu=work]', '[data-work-add="웨이트"]', '[data-rot-open]']},
  {name: 's-event', group: '일정', steps: [pg('calendar'), '[data-sched-menu=event]']},
  {name: 's-event-meal', group: '일정', steps: [pg('calendar'), '[data-sched-menu=event]', '[data-sched-kind=meal]']},
  {name: 's-event-etc', group: '일정', steps: [pg('calendar'), '[data-sched-menu=event]', '[data-sched-kind=etc]']},
  {name: 's-datepick', group: '일정', steps: [pg('home'), '[data-db-open]']},
  // 그 밖의 창
  {name: 'o-phase', group: '그 밖', steps: [pg('home'), '[data-modal=phase]']},
  {name: 'o-ai-chat', group: '그 밖', steps: [pg('home'), '[data-modal=ai-chat]']},
  {name: 'o-tl-filter', group: '그 밖', steps: [pg('home'), '[data-xs-open=filter]']},
  {name: 'o-checkin', group: '그 밖', steps: [pg('home'), md('checkin')]},
  {name: 'o-profile-edit', group: '그 밖', steps: [pg('home'), md('profile-edit')]},
  {name: 'o-goal-wizard', group: '그 밖', steps: [pg('home'), md('goal-wizard')]},
  {name: 'o-onboarding', group: '그 밖', steps: [pg('home'), md('onboarding')]},
  {name: 'o-help', group: '그 밖', steps: [pg('home'), md('help')]},
  {name: 'o-install', group: '그 밖', steps: [pg('home'), md('install')]},
  {name: 'o-persona', group: '그 밖', steps: [pg('home'), md('persona')]},
  {name: 'o-restore', group: '그 밖', steps: [pg('home'), md('restore')]},
  {name: 'o-recap', group: '그 밖', steps: [pg('analysis'), '[data-recap-open]']},
  {name: 'o-plus-tools', group: '그 밖', steps: [pg('analysis'), '[data-plus-tools]'], full: true},
  {name: 'o-landing', group: '그 밖', mode: 'landing', steps: [], full: true},
  ...['account', 'record', 'screen', 'bell', 'gym', 'gymbrowse', 'ai', 'health', 'import', 'backup', 'trash', 'book', 'help'].map(set),
  sec('food', 'wte'), sec('food', 'better'), sec('food', 'sit'), sec('food', 'micro'), sec('food', 'remind'), sec('food', 'state'), sec('food', 'method'),
  sec('workout', 'log'), sec('workout', 'cal'), sec('workout', 'rec'), sec('workout', 'recovery'), sec('workout', 'growth'), sec('workout', 'plan'), sec('workout', 'routine'), sec('workout', 'pr'), sec('workout', 'gym'), sec('workout', 'method'),
  sec('analysis', 'detail'),
  // 코치로그
  {name: 'c-dash', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-dash')], full: true},
  {name: 'c-clients', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients')], full: true},
  {name: 'c-schedule', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-schedule')], full: true},
  {name: 'c-schedule-month', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-schedule'), '[data-c2-view=month]'], full: true},
  {name: 'c-settings', group: '코치로그', mode: 'coach', steps: [...C, pg('settings')], full: true},
  {name: 'c-client', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]'], full: true},
  {name: 'c-newclient', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-newclient]']},
  {name: 'c-book', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-schedule'), '[data-c2-book]']},
  {name: 'c-slot', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-schedule'), '[data-c2-slot]']},
  {name: 'c-start', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-dash'), '[data-c2-start]']},
  {name: 'c-finish', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-dash'), '[data-c2-finish]']},
  {name: 'c-plan', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-dash'), '[data-coach-plan]']},
  {name: 'c-client-pass', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-c2-tab=pass]'], full: true},
  {name: 'c-client-info', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-c2-tab=info]'], full: true},
  {name: 'c-client-more', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-c2-more]']},
  {name: 'c-routine-new', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-coach-routine-new]']},
  {name: 'c-meal-new', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-coach-meal-new]']},
  {name: 'c-report', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-c2-report]']},
  {name: 'c-newpass', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-clients'), '[data-c2-open=c1]', '[data-c2-tab=pass]', '[data-c2-newpass]']},
  {name: 'c-record', group: '코치로그', mode: 'coach', steps: [...C, pg('coach-dash'), '[data-c2-finish]', '[data-c2-record]']},
  {name: 'c-set-coach', group: '코치로그', mode: 'coach', steps: [pg('settings'), '[data-set-sec=coach]']},
  {name: 'c-mycoach', group: '코치로그', mode: 'coach', steps: [pg('my-coach')], full: true},
];

// ── 목업(2단계): 실제 화면을 띄운 뒤 바뀔 부분만 손봐서 찍는다. 앱 코드는 건드리지 않는다. ──
const js = code => 'js:' + code.replace(/\n\s*/g, '');
const RW = [...LEX, '.quick-primary', 900, '[data-rest-panel=weight]'];
const toH = `document.querySelector('.rt-toggles')?.scrollIntoView({block:'center'});`, toM = `document.querySelector('.rt-mach')?.scrollIntoView({block:'center'});`;
const M1 = js(`const b=document.querySelector('.rt-bottom'),ls=[...b.querySelectorAll('.rt-lbl2')],st=[...b.querySelectorAll('.rt-stepper')],chips=[...b.querySelectorAll('.chip-row.qs-reps')];
  const wrap=document.createElement('div');wrap.className='qs-steppers';
  [0,1].forEach(i=>{const f=document.createElement('div');f.className='qs-field';const l=document.createElement('span');l.className='qs-label';l.append(...ls[i].childNodes);const r=document.createElement('div');r.className='qs-row';r.append(...st[i].childNodes);r.querySelectorAll('button').forEach(x=>x.className='qs-btn');f.append(l,r);wrap.append(f)});
  const card=document.createElement('div');card.className='quick-overlay q-cur';ls[0].before(card);card.append(wrap,chips[1]);ls.forEach(x=>x.remove());st.forEach(x=>x.remove());chips[0].remove();`);
const M2a = js(`document.querySelector('.rt-mach').innerHTML='<div class="q-pills"><button type="button" class="q-pill off">머신 <b>미지정</b> ▾</button></div>';`);
const M2b = js(`const s=document.querySelector('.q-pill-sheet');s.querySelector('label.field').outerHTML='<div class="rest-screen" style="position:static;padding:0;background:none"><div class="rt-exlist"><button type="button" class="rt-exopt on"><b>미지정 / 프리웨이트</b><span>✓</span></button><button type="button" class="rt-exopt"><b>일반&nbsp;· 랫풀다운</b><span>›</span></button><button type="button" class="rt-exopt"><b>일반&nbsp;· 아이소래터럴 풀다운 (원판식)</b><span>›</span></button></div></div>';`);
const M3 = js(`const p=document.querySelector('.q-date-bar');const b=document.createElement('button');b.type='button';b.className='q-back';b.innerHTML='<span>‹</span> 쉬는 화면으로';b.style.margin='8px 16px 0';p.replaceWith(b);`);
const M4 = js(`document.querySelectorAll('li.qe-row').forEach(li=>{const nm=li.querySelector('.qe-name b').textContent,kc=li.querySelector('.qe-name small').textContent,v=li.querySelector('input').value,u=li.querySelector('.qe-unit-fixed').textContent;li.innerHTML='<div class="quick-picked-row" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;width:100%;box-sizing:border-box;grid-column:1/-1"><div style="display:grid;gap:2px"><strong>'+nm+'</strong><small>'+kc+'</small></div><div class="quick-picked-actions"><span class="qp-qty"><button type="button" class="qp-step">−</button><button type="button" class="qp-val">'+v+u+'</button><button type="button" class="qp-step">+</button></span><button type="button">×</button></div></div>';li.style.cssText='padding:0;display:block';});document.querySelector('li.qe-row').closest('ul,ol').classList.add('quick-picked');`);
const M5 = js(`const r=document.querySelector('.qe-time-row'),t=r.querySelector('input');r.innerHTML='';r.className='chip-row';r.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';for(const [x,on] of [['지금 '+t.value,1],['정각 '+t.value.slice(0,2)+':00',0],['−10분',0],['−30분',0],['−1시간',0]]){const b=document.createElement('button');b.type='button';b.className='chip'+(on?' active':'');b.textContent=x;b.style.flex='0 0 auto';r.append(b)}t.style.cssText='flex:0 0 156px;width:156px';r.append(t);`);
const M6 = js(`const b=[...document.querySelectorAll('.modal-backdrop .quick-primary')].find(x=>x.textContent.includes('이 식사 저장'));b.style.display='none';`);
const M9 = js(`const s=document.createElement('style');s.textContent='.chip,.when-chip{min-height:44px!important}';document.head.append(s);`);
SCREENS.push(
  {name: 'mock-1-now', group: '목업', steps: [...RW, 'js:' + toH]},
  {name: 'mock-1-after', group: '목업', steps: [...RW, M1, 'js:' + toH]},
  {name: 'mock-1-ref', group: '목업', steps: [...LEX, '.quick-primary', 900, '.rt-fire', `js:document.querySelector('.quick-overlay.q-cur')?.scrollIntoView({block:'center'})`]},
  {name: 'mock-2-now-rest', group: '목업', steps: [...RW, 'js:' + toM]},
  {name: 'mock-2-after-rest', group: '목업', steps: [...RW, M2a, 'js:' + toM]},
  {name: 'mock-2-now-sheet', group: '목업', steps: [...LEX, '[data-q-machopen]']},
  {name: 'mock-2-after-sheet', group: '목업', steps: [...LEX, '[data-q-machopen]', M2b]},
  {name: 'mock-3-now-rest', group: '목업', steps: [...RW, '.rt-other']},
  {name: 'mock-3-now-set', group: '목업', steps: [...LEX, '.quick-primary', 900, '.rt-fire', 'text:다른 종목 고르기']},
  {name: 'mock-3-after', group: '목업', steps: [...LEX, '.quick-primary', 900, '.rt-fire', 'text:다른 종목 고르기', M3]},
  {name: 'mock-4-now', group: '목업', steps: [pg('home'), '[data-qm]', `js:document.querySelector('li.qe-row')?.scrollIntoView({block:'start'})`]},
  {name: 'mock-4-after', group: '목업', steps: [pg('home'), '[data-qm]', M4, `js:document.querySelector('li.qe-row')?.scrollIntoView({block:'start'})`]},
  {name: 'mock-4-ref', group: '목업', steps: [...MS, '[data-q-food="바나나|개"]', 'text:담기']},
  {name: 'mock-5-now', group: '목업', steps: [pg('home'), '[data-qm]']},
  {name: 'mock-5-after', group: '목업', steps: [pg('home'), '[data-qm]', M5]},
  {name: 'mock-5-ref', group: '목업', steps: [...M, '[data-q-when=now]']},
  {name: 'mock-6-now', group: '목업', steps: [...MS, '[data-q-food="바나나|개"]']},
  {name: 'mock-6-after', group: '목업', steps: [...MS, '[data-q-food="바나나|개"]', M6]},
  {name: 'mock-9-now', group: '목업', steps: L},
  {name: 'mock-9-after', group: '목업', steps: [...L, M9]},
);
