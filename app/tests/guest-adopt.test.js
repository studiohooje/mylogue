// 6.2.8 첫 사용 점검 A2: 가입 전에 맞춘 설정이 맞추기 전 계정으로 옮겨진다(동의 등 계정 값은 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import {adoptGuestSettings} from '../guest-merge.js';
test('게스트 설정 옮기기', () => {
 const mem = () => { const m = new Map(); return {getItem:k => m.get(k) ?? null, setItem:(k, v) => m.set(k, v)}; };
 const guest = {settings:{preferences:{onboarded:true, inputMode:'easy', glp1:true}, calorieGoal:1700, goalWeight:60, gyms:['동네 헬스장'], consent:{version:'g'}}};
 const acct = {meals:[], settings:{calorieGoal:2200, gyms:[], consent:{version:'a'}}};
 const st = mem(); const out = adoptGuestSettings(acct, guest, st);
 assert.equal(out.settings.preferences.inputMode, 'easy');
 assert.equal(out.settings.calorieGoal, 1700); assert.equal(out.settings.goalWeight, undefined, '목표 체중은 안 옮김'); assert.equal(out.settings.preferences.glp1, undefined, '건강 정보는 안 옮김'); assert.deepEqual(out.settings.gyms, ['동네 헬스장']);
 assert.equal(out.settings.consent.version, 'a');
 assert.equal(adoptGuestSettings(acct, guest, st), null, '이 기기에서 한 번만');
 assert.equal(adoptGuestSettings({settings:{preferences:{onboarded:true}}}, guest, mem()), null, '이미 맞춘 계정은 그대로');
 assert.equal(adoptGuestSettings(acct, {settings:{preferences:{}}}, mem()), null, '게스트가 맞추기 전이면 그대로');
 assert.equal(adoptGuestSettings(acct, null), null);
});
