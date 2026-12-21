import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {saveError, recentErrors} from '../src/errlog.js';
// D1 흉내(run·first·all)
function d1(){
 const db = new DatabaseSync(':memory:');
 return {prepare:sql => ({bind:(...a) => ({first:async () => db.prepare(sql.replace(/\?\d/g, '?')).get(...expand(sql, a)), all:async () => ({results:db.prepare(sql.replace(/\?\d/g, '?')).all(...expand(sql, a))}), run:async () => ({meta:{changes:Number(db.prepare(sql.replace(/\?\d/g, '?')).run(...expand(sql, a)).changes)}})}), run:async () => db.exec(sql)})};
}
const expand = (sql, a) => [...sql.matchAll(/\?(\d)/g)].map(m => a[Number(m[1]) - 1]);
test('6.2.8 오류 수집: 같은 오류는 횟수만, 이메일·긴 숫자는 가림, 운영자 목록', async () => {
 const db = d1(), now = Date.parse('2026-12-21T03:00:00Z');
 assert.equal(await saveError(db, {msg: 'x is undefined a@b.com 0101234567', v: '6.2.8', page: 'home', stack: 'app.js:1'}, now), true);
 await saveError(db, {msg: 'x is undefined a@b.com 0101234567', v: '6.2.8', page: 'home'}, now + 1);
 await saveError(db, {msg: '다른 오류', v: '6.2.8', page: 'mate'}, now + 2);
 assert.equal(await saveError(db, {msg: ''}, now), false);
 const r = await recentErrors(db, now + 3);
 assert.equal(r.newToday, 2);
 assert.deepEqual(r.rows.map(x => [x.msg, x.n]), [['x is undefined (이메일) (숫자)', 2], ['다른 오류', 1]]);
});
