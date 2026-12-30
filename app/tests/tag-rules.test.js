import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, getDocs, collection, query, where} from 'firebase/firestore';

// 마이태그(대표님 2026-12-30): 영어 소문자·숫자 3~16자. 중복 불가, 바꾸면 이전 태그는 풀려 다른 사람이 가져갈 수 있다. 태그로 방 초대.
const host = process.env.FIRESTORE_EMULATOR_HOST;
test('5.0.1 마이태그·태그 초대 규칙', {skip: !host}, async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const [h, p] = host.split(':');
  const env = await initializeTestEnvironment({projectId: 'mylogue-tag-rules-test', firestore: {host: h, port: Number(p), rules}});
  try {
    await env.withSecurityRulesDisabled(async ctx => { for (const u of ['ta', 'tb', 'tc']) await setDoc(doc(ctx.firestore(), 'users', u), {status: 'approved'}); });
    const db = u => env.authenticatedContext(u, {email: `${u}@x.test`, email_verified: true}).firestore();
    const a = db('ta'), b = db('tb'), c = db('tc');
    const claim = async (ctx, uid, tag, old = '') => { const bt = writeBatch(ctx); bt.set(doc(ctx, 'tags', tag), {uid, tag, updatedAt: serverTimestamp()}); bt.set(doc(ctx, 'profiles', uid), {tag, updatedAt: serverTimestamp()}); if (old && old !== tag) bt.delete(doc(ctx, 'tags', old)); return bt.commit(); };
    // 예전에 정한 대문자 태그는 바꾸기 전까지 남아 있다
    await env.withSecurityRulesDisabled(async ctx => { const d = ctx.firestore(); await setDoc(doc(d, 'tags', 'Moon'), {uid: 'ta', tag: 'Moon'}); await setDoc(doc(d, 'profiles', 'ta'), {tag: 'Moon'}); });
    await assertSucceeds(claim(b, 'tb', 'star24'));
    await assertFails(claim(c, 'tc', 'star24'), '같은 태그는 한 사람만');
    for (const bad of ['Star', 'STAR', '문대', 'st_ar', 'ab', 'mo on', 'root', 'mylogueofficial', 'a'.repeat(17)]) await assertFails(claim(c, 'tc', bad), bad);
    await assertSucceeds(claim(c, 'tc', '777'));
    // 남의 태그를 지우거나 덮어쓸 수 없다
    await assertFails(deleteDoc(doc(b, 'tags', 'Moon')));
    await assertFails(setDoc(doc(b, 'tags', '777'), {uid: 'tb', tag: '777', updatedAt: serverTimestamp()}));
    // 이전 태그를 놓지 않고 바꿀 수 없다(하나만 가진다)
    { const bt = writeBatch(a); bt.set(doc(a, 'tags', 'sun'), {uid: 'ta', tag: 'sun', updatedAt: serverTimestamp()}); bt.set(doc(a, 'profiles', 'ta'), {tag: 'sun', updatedAt: serverTimestamp()}); await assertFails(bt.commit()); }
    // 바꾸면 이전 태그가 풀리고 다른 사람이 가져간다
    await assertSucceeds(claim(a, 'ta', 'sun', 'Moon'));
    await assertSucceeds(claim(a, 'ta', 'sun1', 'sun'));
    await assertSucceeds(claim(c, 'tc', 'sun', '777'));
    await assertSucceeds(getDoc(doc(b, 'profiles', 'tc')));
    // 태그로 방 초대: 방 멤버 + 유효한 초대 코드
    const R = 'roomTAGTAGTAG01';
    await env.withSecurityRulesDisabled(async ctx => { const d = ctx.firestore(); await setDoc(doc(d, 'rooms', R), {name: '방', type: 'friends', ownerUid: 'ta', memberIds: ['ta'], memberNames: {ta: 'Sun'}, scope: {body: true, meal: true, work: true}, joinCode: '', appliedProposal: ''}); await setDoc(doc(d, 'mateInvites', 'CODE2345'), {code: 'CODE2345', roomId: R, expiresAt: Timestamp.fromDate(new Date(Date.now() + 864e5))}); });
    const direct = (ctx, from, to, extra = {}) => setDoc(doc(ctx, 'mateDirect', `${to}_${R}`), {toUid: to, fromUid: from, fromTag: 'sun1', roomId: R, roomName: '방', code: 'CODE2345', createdAt: serverTimestamp(), ...extra});
    await assertFails(direct(b, 'tb', 'tc'), '방 멤버가 아니면 못 보냄');
    await assertFails(direct(a, 'ta', 'tc', {fromTag: 'moon'}), '5.0.6 남의 태그로 사칭해 보낼 수 없음');
    await assertSucceeds(direct(a, 'ta', 'tc'));
    await assertSucceeds(getDocs(query(collection(c, 'mateDirect'), where('toUid', '==', 'tc'))));
    await assertFails(getDoc(doc(b, 'mateDirect', `tc_${R}`)), '남의 초대는 못 봄');
    await assertSucceeds(deleteDoc(doc(c, 'mateDirect', `tc_${R}`)));
  } finally { await env.cleanup(); }
});

test('마이태그·이름 검사: 대문자는 소문자로, 불건전한 말은 막는다', async () => {
  const {tagProblem, newTag, nameProblem} = await import('../mytag.js'), {strict: assert} = await import('node:assert');
  assert.equal(newTag('@Moon24'), 'moon24'); for (const ok of ['moon', 'Moon', '777', '@a1b']) assert.equal(tagProblem(ok), '', ok);
  for (const bad of ['', '문대', 'mo_on', 'mo on', 'ab', 'a'.repeat(17), 'admin1', 'fuck1']) assert.notEqual(tagProblem(bad), '', bad);
  for (const ok of ['Moon', '김민규', '혼자 걷기', '문 대표']) assert.equal(nameProblem(ok), '', ok);
  for (const bad of ['시 발', '마이로그 운영자', 'F.u.c.k']) assert.notEqual(nameProblem(bad), '', bad);
});
