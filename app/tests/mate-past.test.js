import test from 'node:test';
import assert from 'node:assert/strict';
import {pastText, pastOf, pastAt, pastLabel, pastLine, pastRowsHTML, pastLeft, usePast, PAST_PER_DAY, shotText, captionOf, plainText, exifTaken, pinPast} from '../mate-past.js';
import {foodPrompt} from '../mate-ui.js';
import {nearPost} from '../mate-meal.js';

const NOW = new Date('2026-12-28T14:00:00').getTime(), at = s => new Date(s).getTime();
const post = text => ({kind: 'photo', photoKey: 'k', photoKind: 'food', takenAt: NOW, text});

test('앨범 사진 표시는 저장했다 읽어도 같고, 찍은 사진·글은 앨범 사진이 아니다', () => {
  for(const w of [{date: '', slot: ''}, {date: '2026-12-21', slot: '저녁'}, {date: '', slot: '아침'}]) assert.deepEqual(pastOf(post(pastText(w))), w);
  assert.equal(pastOf(post('')), null);
  assert.equal(pastOf({kind: 'text', text: 'at1:|'}), null, '대화 글에 같은 글자를 적어도 사진이 아님');
  assert.deepEqual(pastOf(post('at1:<b>|<i>')), {date: '', slot: ''}, '남이 보낸 이상한 값은 버림');
});
test('먹은 때: 안 고름 · 날짜만 · 끼니만(아직 안 온 때면 어제) · 앞으로의 시각은 지금', () => {
  assert.equal(pastAt({}, NOW), null);
  assert.equal(pastAt({date: '2026-12-21', slot: '저녁'}, NOW), at('2026-12-21T18:30:00'));
  assert.equal(pastAt({date: '2026-12-21'}, NOW), at('2026-12-21T12:30:00'));
  assert.equal(pastAt({slot: '아침'}, NOW), at('2026-12-28T08:00:00'));
  assert.equal(pastAt({slot: '저녁'}, NOW), at('2026-12-27T18:30:00'));
  assert.equal(pastAt({date: '2026-12-28', slot: '저녁'}, NOW), NOW);
  assert.equal(pastLabel({date: '2026-12-21', slot: '저녁'}), '12.21 월 저녁');
  assert.equal(pastLabel({}), '지난 사진');
});
test('마일로에게 가는 말: 고른 때로, 안 골랐으면 올린 시각을 먹은 시각이라고 하지 않는다', () => {
  assert.match(foodPrompt({past: {date: '2026-12-21', slot: '저녁'}, at: NOW}), /^\[메이트 가져오기\] 2026-12-21 18:30에 먹은 거예요\(지난 사진\)\./);
  const none = foodPrompt({past: {date: '', slot: ''}, at: NOW}); assert.match(none, /언제 먹었는지는 몰라요/); assert.doesNotMatch(none, /2026-12-28/);
  assert.match(foodPrompt({at: NOW}), /2026-12-28 14:00에 먹은 거예요\(사진 찍은 시각\)/);
});
test('식사와 사진 자동 잇기는 앨범 사진을 건너뛴다', () => {
  assert.equal(nearPost([post('at1:|')], NOW), null);
  assert.ok(nearPost([post('')], NOW));
});
test('줄: 체중 사진은 잰 날만', () => {
  assert.match(pastRowsHTML({slot: '저녁'}, 'food', NOW), /class="active"[^>]*data-mate-ateslot="저녁"/);
  const s = pastRowsHTML({}, 'scale', NOW); assert.match(s, /잰 날/); assert.doesNotMatch(s, /언제쯤/);
});
test('하루 10장', () => {
  const m = new Map(); globalThis.localStorage = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k)};
  assert.equal(pastLeft(), PAST_PER_DAY); usePast(); assert.equal(pastLeft(), 9); usePast(true); assert.equal(pastLeft(), 0);
});
test('한마디: 앨범·찍은 사진 모두 저장했다 읽으면 같고, 먹은 때와 섞이지 않는다', () => {
  const p = post(pastText({date: '2026-12-21', slot: '저녁'}, ' 반만\n먹음 ')); assert.equal(captionOf(p), '반만 먹음'); assert.deepEqual(pastOf(p), {date: '2026-12-21', slot: '저녁'});
  assert.equal(captionOf(post(shotText('at1:2026-12-21|저녁'))), 'at1:2026-12-21|저녁'); assert.equal(pastOf(post(shotText('at1:2026-12-21|저녁'))), null, '한마디로 앨범 표시를 흉내 낼 수 없음');
  assert.equal(shotText('  '), ''); assert.equal(captionOf(post('')), ''); assert.equal(captionOf({kind: 'text', text: 'cp1:a'}), '');
  assert.equal(plainText('at1:2026-12-21|저녁\n반만'), '반만'); assert.equal(plainText('at1:|'), ''); assert.equal(plainText('그냥 글'), '그냥 글');
  assert.ok(pastText({date: '2026-12-21', slot: '저녁'}, '가'.repeat(400)).length < 500);
});
function jpeg(date, le){
  const b = new DataView(new ArrayBuffer(100)), t = 12, s = (o, x) => [...x].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  b.setUint16(0, 0xffd8); b.setUint16(2, 0xffe1); b.setUint16(4, 90); s(6, 'Exif'); s(t, le ? 'II' : 'MM'); b.setUint16(t + 2, 42, le); b.setUint32(t + 4, 8, le);
  const e = (o, tag, v) => { b.setUint16(o, 1, le); b.setUint16(o + 2, tag, le); b.setUint16(o + 4, 4, le); b.setUint32(o + 6, 1, le); b.setUint32(o + 10, v, le); };
  e(t + 8, 0x8769, 26); e(t + 26, 0x9003, 44); s(t + 44, date); return b.buffer;
}
test('사진에 남은 찍은 때: 두 바이트 순서 모두 읽고, 없거나 틀린 날짜·깨진 파일은 null', () => {
  for(const le of [true, false]) assert.deepEqual(exifTaken(jpeg('2026:12:21 19:10:00', le), NOW), {date: '2026-12-21', slot: '저녁'});
  assert.equal(exifTaken(jpeg('2026:12:21 08:10:00', true), NOW).slot, '아침');
  for(const d of ['2027:01:01 10:00:00', '0000:00:00 00:00:00', '2026:02:31 10:00:00', '1999:01:01 10:00:00']) assert.equal(exifTaken(jpeg(d, true), NOW), null, d);
  assert.equal(exifTaken(new ArrayBuffer(0), NOW), null); assert.equal(exifTaken(jpeg('2026:12:21 19:10:00', true).slice(0, 40), NOW), null); assert.equal(exifTaken(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer, NOW), null);
});
test('끼니만 골라 올리면 올린 날로 날짜를 정해 둔다(며칠 뒤 가져와도 그날)', () => {
  assert.deepEqual(pinPast({slot: '점심'}, NOW), {slot: '점심', date: '2026-12-28'}); assert.equal(pinPast({slot: '저녁'}, NOW).date, '2026-12-27');
  assert.deepEqual(pinPast({}, NOW), {}); assert.equal(pinPast({date: '2026-12-01', slot: '점심'}, NOW).date, '2026-12-01');
});
