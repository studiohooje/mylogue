import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, updateDoc, serverTimestamp} from 'firebase/firestore';

// 5.18.25 같이 먹은 식사 보내기: 같은 방 사람만 식사 초안을 넣고, 보낸 사람은 자기 것만 보고, 처리는 받는 사람만.
const host = process.env.FIRESTORE_EMULATOR_HOST;
const A = 'meal-a', B = 'meal-b', X = 'meal-x';
test('5.18.25 같이 먹은 식사 보내기 규칙', {skip: !host}, async () => {
 const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
 const [h, p] = host.split(':');
 const env = await initializeTestEnvironment({projectId: 'mylogue-mate-meal-rules', firestore: {host: h, port: Number(p), rules}});
 try {
  const R = 'roomMEALMEALMEAL';
  await env.withSecurityRulesDisabled(async ctx => { const d = ctx.firestore(); for (const u of [A, B, X]) await setDoc(doc(d, 'users', u), {status: 'approved'}); await setDoc(doc(d, 'rooms', R), {memberIds: [A, B], memberNames: {[A]: 'a', [B]: 'b'}, type: 'friends'}); });
  const db = u => env.authenticatedContext(u, {email: `${u}@example.test`, email_verified: true}).firestore();
  const a = db(A), b = db(B), x = db(X);
  const draft = (id, extra = {}, ev = {}) => ({id, requestId: id, type: 'meal', status: 'pending', schemaVersion: 1, sourceModel: 'mate', originalUtterance: 'a님이 보낸 식사', parsedData: {items: [{name: '감자탕', servingQty: 0.25, servingUnit: '그릇', calories: 520}]}, uncertainty: {}, evidence: {fromUid: A, fromName: 'a', roomId: R, ...ev}, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra});
  const ref = (ctx, to, id) => doc(ctx, 'users', to, 'aiDrafts', id);
  // 같은 방 사람에게 식사 초안: 됨
  await assertSucceeds(setDoc(ref(a, B, 'm-1'), draft('m-1')));
  // 보낸 사람은 자기가 보낸 것을 확인할 수 있고, 아직 없는 문서도 확인 가능(보낸 적 있는지)
  await assertSucceeds(getDoc(ref(a, B, 'm-1')));
  await assertSucceeds(getDoc(ref(a, B, 'm-none')));
  // 방 밖 사람은 못 보내고 못 봄
  await assertFails(setDoc(ref(x, B, 'm-2'), draft('m-2', {}, {fromUid: X})));
  await assertFails(getDoc(ref(x, B, 'm-1')));
  // 남의 이름으로, 운동 초안으로, 다른 출처로, 확정된 채로는 못 보냄
  await assertFails(setDoc(ref(a, B, 'm-3'), draft('m-3', {}, {fromUid: B})));
  await assertFails(setDoc(ref(a, B, 'm-4'), draft('m-4', {type: 'workout'})));
  await assertFails(setDoc(ref(a, B, 'm-5'), draft('m-5', {sourceModel: 'trainer'})));
  await assertFails(setDoc(ref(a, B, 'm-6'), draft('m-6', {status: 'confirmed'})));
  // 방 밖 사람에게는 못 보냄
  await assertFails(setDoc(ref(a, X, 'm-7'), draft('m-7')));
  // 이미 보낸 것을 덮어쓰거나 처리할 수 없다(처리는 받는 사람만)
  await assertFails(setDoc(ref(a, B, 'm-1'), draft('m-1')));
  await assertFails(updateDoc(ref(a, B, 'm-1'), {status: 'confirmed', updatedAt: serverTimestamp()}));
  await assertSucceeds(updateDoc(ref(b, B, 'm-1'), {status: 'confirmed', finalRecordIds: ['ai-m-1-0'], reviewedAt: serverTimestamp(), reviewedData: {items: []}, updatedAt: serverTimestamp()}));
  // 수락 뒤 보낸 사람이 상태를 확인
  assert.equal((await getDoc(ref(a, B, 'm-1'))).data().status, 'confirmed');
 } finally { await env.cleanup(); }
});
