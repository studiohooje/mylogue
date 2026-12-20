// 6.0.4 메인: 요일을 누르면 그 날로, 한눈에 보기 칸마다 ＋
import test from 'node:test';import assert from 'node:assert/strict';
import {bloomHeroHTML} from '../halo-bloom.js';import {dateBarClick} from '../date-bar.js';import {renderHomeTimeline} from '../timeline-view.js';
const db={body:[],meals:[],workouts:[],settings:{}},T=['body','meal','workout'];
const days=d=>[...bloomHeroHTML({db,date:d,tracks:T}).matchAll(/data-db-pick="([\d-]+)" class="(td)?"/g)].map(m=>m[1]+(m[2]?'*':''));
test('고른 날이 든 주의 월~일이 나오고, 다른 요일을 눌러도 줄은 그대로',()=>{assert.deepEqual(days('2026-12-20'),['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20*']);assert.equal(days('2026-12-16')[2],'2026-12-16*');assert.equal(days('2026-12-16')[0],'2026-12-14');assert.equal(days('2027-01-01')[0],'2026-12-28')});
test('요일 버튼은 날짜 바와 같은 길로 날짜를 바꾼다',()=>assert.equal(dateBarClick({dataset:{dbPick:'2026-12-16'}},{date:'2026-12-20',today:'2026-12-20'}).date,'2026-12-16'));
test('기록 버튼은 칸마다 하나씩, 예전 버튼 줄은 심플 홈에만',()=>{const h=renderHomeTimeline(db,'2026-12-20',{today:'2026-12-20'});assert.deepEqual([...h.matchAll(/hs-add hs-\w+" data-modal="(\w+)"/g)].map(m=>m[1]),['body','batch','workout']);assert.doesNotMatch(h,/home-rec/);assert.match(renderHomeTimeline({...db,settings:{homeMode:'simple'}},'2026-12-20',{today:'2026-12-20'}),/home-rec/)});
test('날짜 고리는 켜 둔 종류 수만큼 나뉘고, 하나만 켜도 그려진다',()=>{const ring=t=>(bloomHeroHTML({db,date:'2026-12-20',tracks:t}).split('hb-garden')[1].match(/<path d="M[^"]*A15 15/g)||[]).length;assert.equal(ring(T),21);assert.equal(ring(['meal']),7)});
