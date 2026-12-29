// 5.16.1 끊은 코치방: 새 글 금지·지난 글은 회원만 읽기 / 끊은 뒤 '새' 초대 코드로 다시 연결
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc, getDoc, getDocs, collection, setDoc, updateDoc, writeBatch, serverTimestamp, Timestamp} from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const T = 'trainer-uid', M = 'member-uid', X = 'stranger-uid', RID = 'coachroom000001', FID = 'friendroom00001';

test('5.16.1 끊은 코치방·다시 연결 규칙', {skip: !host}, async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const [h, p] = host.split(':');
  const env = await initializeTestEnvironment({projectId: 'mylogue-coach-ended-test', firestore: {host: h, port: Number(p), rules}});
  try {
    const linkId = `${T}_${M}`, soon = Timestamp.fromMillis(Date.now() + 3 * 864e5);
    await env.withSecurityRulesDisabled(async ctx => {
      const d = ctx.firestore();
      for (const u of [T, M, X]) await setDoc(doc(d, 'users', u), {status: 'approved', coach: true});
      await setDoc(doc(d, 'links', linkId), {trainerUid: T, memberUid: M, trainerName: '코치', memberName: '회원', clientId: 'c1', inviteCode: 'ABCD2345', status: 'active', scope: {sessions: true, workouts: false, diet: true, body: false}, shared: {}, pt: {total: 20, used: 3}, schedule: [], mealPlans: [{id: 'p1'}], routines: [{id: 'r1'}]});
      await setDoc(doc(d, 'invites', 'ABCD2345'), {code: 'ABCD2345', trainerUid: T, trainerName: '코치', clientId: 'c1', expiresAt: soon, usedBy: M});
      await setDoc(doc(d, 'invites', 'NEWC2345'), {code: 'NEWC2345', trainerUid: T, trainerName: '코치', clientId: 'c1', expiresAt: soon, usedBy: ''});
      await setDoc(doc(d, 'invites', 'OTHR2345'), {code: 'OTHR2345', trainerUid: X, trainerName: '남', clientId: 'c9', expiresAt: soon, usedBy: ''});
      await setDoc(doc(d, 'rooms', RID), {name: '코치방', type: 'coach', ownerUid: M, memberIds: [T, M], memberNames: {[T]: '코치', [M]: '회원'}, scope: {body: false, meal: false, work: false}, joinCode: '', appliedProposal: '', linkId});
      await setDoc(doc(d, 'rooms', FID), {name: '친구방', type: 'friends', ownerUid: M, memberIds: [T, M], memberNames: {[T]: '가', [M]: '나'}, scope: {body: false, meal: true, work: true}, joinCode: '', appliedProposal: ''});
    });
    const t = env.authenticatedContext(T, {email: 't@example.test', email_verified: true}).firestore();
    const m = env.authenticatedContext(M, {email: 'm@example.test', email_verified: true}).firestore();
    const post = uid => ({uid, name: '이름', kind: 'text', text: '안녕하세요', photoKey: '', photoKind: '', takenAt: Timestamp.fromMillis(Date.now() - 1000), rec: '', createdAt: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + 90 * 864e5)});
    // 연동 중: 둘 다 쓰고 읽는다
    await assertSucceeds(setDoc(doc(t, 'rooms', RID, 'posts', 'post-t-1'), post(T)));
    await assertSucceeds(setDoc(doc(m, 'rooms', RID, 'posts', 'post-m-1'), post(M)));
    await assertSucceeds(getDocs(collection(t, 'rooms', RID, 'posts')));
    // 회원이 끊는다
    await assertSucceeds(updateDoc(doc(m, 'links', linkId), {status: 'ended', endedAt: serverTimestamp(), endedBy: M, shared: {}, updatedAt: serverTimestamp()}));
    // 끊은 뒤: 새 글은 아무도 못 쓰고, 코치는 지난 글을 못 읽고, 회원은 읽는다
    await assertFails(setDoc(doc(t, 'rooms', RID, 'posts', 'post-t-2'), post(T)));
    await assertFails(setDoc(doc(m, 'rooms', RID, 'posts', 'post-m-2'), post(M)));
    await assertFails(getDocs(collection(t, 'rooms', RID, 'posts')));
    await assertFails(getDoc(doc(t, 'rooms', RID, 'posts', 'post-m-1')));
    await assertSucceeds(getDocs(collection(m, 'rooms', RID, 'posts')));
    // 친구 방은 그대로
    await assertSucceeds(setDoc(doc(t, 'rooms', FID, 'posts', 'post-f-1'), post(T)));
    await assertSucceeds(getDocs(collection(m, 'rooms', FID, 'posts')));
    // 다시 연결: 만들 때와 같은 모양으로, 새 초대 코드로만
    const link = (code, extra = {}) => ({trainerUid: T, memberUid: M, trainerName: '코치', memberName: '회원', clientId: 'c1', inviteCode: code, status: 'active', scope: {sessions: true, workouts: true, diet: false, body: false, notes: true}, shared: {}, pt: {}, schedule: [], consentAt: serverTimestamp(), warnedMemberAt: serverTimestamp(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra});
    const join = (db, code, data) => { const b = writeBatch(db); if (code) b.update(doc(db, 'invites', code), {usedBy: M}); b.set(doc(db, 'links', linkId), data); return b.commit(); };
    await assertFails(join(m, '', link('ABCD2345')));                          // 예전에 쓴 코드로는 안 됨
    await assertFails(setDoc(doc(m, 'links', linkId), link('NEWC2345')));      // 초대를 쓰지 않고는 안 됨
    await assertFails(join(m, 'OTHR2345', link('OTHR2345')));                  // 다른 코치의 초대로는 안 됨
    await assertFails(join(m, 'NEWC2345', link('NEWC2345', {pt: {total: 99, used: 0}}))); // 회차를 제멋대로 채워 되살릴 수 없음
    await assertFails(updateDoc(doc(t, 'links', linkId), {status: 'active', updatedAt: serverTimestamp()})); // 코치가 혼자 되살릴 수 없음
    await assertSucceeds(join(m, 'NEWC2345', link('NEWC2345')));
    // 다시 연결되면 코치방도 다시 쓴다
    await assertSucceeds(setDoc(doc(t, 'rooms', RID, 'posts', 'post-t-3'), post(T)));
    await assertSucceeds(getDocs(collection(t, 'rooms', RID, 'posts')));
  } finally { await env.cleanup(); }
});
