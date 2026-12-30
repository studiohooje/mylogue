import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc, setDoc, deleteDoc, getDocs, collection, serverTimestamp} from 'firebase/firestore';
import {sharedFace, faceHTML} from '../profile.js';
const pic = 'data:image/jpeg;base64,AAAA';
test('메이트에게는 직접 고른 그림·올린 사진만, 테두리는 플러스만 보낸다', () => {
  assert.deepEqual(sharedFace({settings: {nutritionProfile: {sex: 'female'}}}, false), {av: '', photo: '', ring: ''});
  assert.deepEqual(sharedFace({settings: {profile: {avatar: {id: 'f3'}, photo: pic, ring: 'bloom'}}}, true), {av: 'f3', photo: pic, ring: 'bloom'});
  assert.equal(sharedFace({settings: {profile: {ring: 'bloom'}}}, false).ring, '');
});
test('받은 얼굴의 이상한 값은 쓰지 않고 이름 첫 글자로', () => {
  assert.equal(faceHTML({av: '../x', ring: 'x"', photo: 'https://evil/a.jpg'}, '<지훈'), '&lt;'); assert.equal(faceHTML(undefined, '지훈'), '지'); assert.match(faceHTML({photo: pic, av: 'm1'}), /base64,AAAA/);
});
const host = process.env.FIRESTORE_EMULATOR_HOST;
test('프로필 사진 규칙: 방 사람만 읽고 자기 것만 쓴다', {skip: !host}, async () => {
  const [h, p] = host.split(':'), env = await initializeTestEnvironment({projectId: 'mylogue-face-rules-test', firestore: {host: h, port: Number(p), rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8')}});
  try{
    await env.withSecurityRulesDisabled(async x => { const d = x.firestore(); for(const u of ['a', 'b', 'c']) await setDoc(doc(d, 'users', u), {status: 'approved'}); await setDoc(doc(d, 'rooms', 'R'), {type: 'friends', ownerUid: 'a', memberIds: ['a', 'b'], scope: {body: false, meal: false, work: false}}); });
    const db = u => env.authenticatedContext(u, {email: `${u}@x.test`, email_verified: true}).firestore(), put = (u, id, more = {}) => setDoc(doc(db(u), 'rooms', 'R', 'faces', id), {uid: id, av: 'm1', ring: '', photo: pic, updatedAt: serverTimestamp(), ...more});
    await assertSucceeds(put('b', 'b')); await assertSucceeds(put('b', 'b', {photo: `data:image/jpeg;base64,${'A'.repeat(20000)}`})); await assertFails(put('a', 'b')); await assertFails(put('c', 'c'));
    for(const bad of [{photo: 'https://evil/a.jpg'}, {photo: 'data:image/svg+xml;base64,AAAA'}, {photo: `data:image/jpeg;base64,${'A'.repeat(40000)}`}, {av: 'x9'}, {ring: 'crown'}, {more: 1}]) await assertFails(put('b', 'b', bad));
    await assertSucceeds(getDocs(collection(db('a'), 'rooms', 'R', 'faces'))); await assertFails(getDocs(collection(db('c'), 'rooms', 'R', 'faces')));
    await assertFails(deleteDoc(doc(db('a'), 'rooms', 'R', 'faces', 'b'))); await assertSucceeds(deleteDoc(doc(db('b'), 'rooms', 'R', 'faces', 'b')));
  }finally{ await env.cleanup(); }
});
