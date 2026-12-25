import test from 'node:test';
import assert from 'node:assert/strict';
import {tagsHTML, foodTags, foodCat, exerciseTags} from '../tags.js';

test('6.9.4 음식 태그: 분류 + 믿을 정도 + 내 음식·자주', () => {
 assert.equal(foodCat({dbTag: 'f'}), '브랜드');
 assert.equal(foodCat({dbTag: 'm'}), '마트');
 assert.equal(foodCat({dbTag: 'r'}), '재료');
 assert.equal(foodCat({dbTag: 'x', brand: '굽네'}), '브랜드');
 assert.deepEqual(foodTags({dbTag: 'p'}).filter(Boolean), ['마트', '공식']);
 assert.deepEqual(foodTags({dbTag: 'f', macroEst: '탄'}).filter(Boolean), ['브랜드', '추정']);
 assert.deepEqual(foodTags({dbTag: 'd', dbDoubt: true}).filter(Boolean), ['요리', '확인 필요']);
 assert.deepEqual(foodTags({name: '내 샐러드'}, {mine: true, often: true}).filter(Boolean), ['내 음식', '자주']);
 assert.equal(tagsHTML([]), '');
 assert.match(tagsHTML(['요리', {k: '부위', l: '하체'}]), /data-k="요리">요리<\/em><em class="tg" data-k="부위">하체/);
});

test('6.9.4 운동 태그: 머신은 제조사 알약(같은 tg 모양), 아니면 기구 + 부위', () => {
 const lat = {name: '랫풀다운', equipment: '머신', part: '등'};
 const t = exerciseTags(lat, {machine: {manufacturer: 'Hammer Strength', model: 'Select'}, often: true});
 assert.match(t[0].html, /class="tg m-tag has-more"/);
 assert.match(t[0].html, /해머|Hammer/);
 assert.deepEqual(t.slice(1).filter(Boolean), [{k: '부위', l: '등'}, '자주']);
 assert.deepEqual(exerciseTags({equipment: '바벨', part: '하체'}).filter(Boolean), ['바벨', {k: '부위', l: '하체'}]);
 assert.deepEqual(exerciseTags({equipment: '유산소', part: '유산소'}).filter(Boolean), ['유산소']);
 assert.deepEqual(exerciseTags(lat).filter(Boolean), ['머신', {k: '부위', l: '등'}]);
});
