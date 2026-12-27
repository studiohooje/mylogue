// 2026-12-27 대표님 "정리 시작": 외식(f) 값 정리. 근거가 원본에 있는 것만 고치고, 모르는 값은 지어내지 않는다.
// ① 원본엔 '660ml 한 잔 372kcal'이 있는데 100ml 값만 싣던 줄 → 한 잔·한 개 값으로 ② 공식 페이지에 있는 무게 채우기
// ③ '확인 필요'(1) 다시 가르기: 원래 싱거운 음료·샐러드는 풀고, 공개값끼리 안 맞는 줄·피자 한 판 열량이 말이 안 되는 줄은 새로 붙인다
import fs from 'node:fs';
import {fixUnit} from './fix-units.mjs';
const SRC = new URL('../../research_notes/마이로그 음식 데이터베이스/products_merged/products.json', import.meta.url);
// 공식 메뉴 페이지의 1회 제공량(g), 2026-12-27 확인
const GRAMS = {빽다방: {'고메버터소금빵':65,'끼리 스틱 치즈케익':50,'끼리 쿠키앤크림 스틱 치즈케익':50,'떠먹는 티라미수':80,'레드핫 빽그램 핫도그':220,'레드핫 소세지빵':202.5,'마카롱 (딸기크런치)':30,'마카롱 (순우유)':30,'마카롱 (초코크런치)':30,'모카번':90,'빽그램 핫도그':210,'사라다빵':186.9,'소세지빵':192.6,'쫀득 감자빵':100,'쫀득 고구마빵':100,'청키 초코칩 쿠키':60,'초코홀릭 바움쿠헨':45,'치즈홀릭 바움쿠헨':45,'커스터드홀릭 바움쿠헨':45,'콘앙금쫀득볼':70,'콘치즈쫀득볼':70,'크랜베리 쿠키':60,'크리미단팥빵':120,'크리미슈':90,'프로틴클러스터 (다크초코&넛츠)':50,'햄치즈 샌드위치':120}, 뚜레쥬르: {'코코넛 로쉐(낱개)':23,'한 입 햄치즈 패스트리(4개입)':89}};
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
const SOFT = new Set(['kcalDensityLow','mfdsCandidate','sameNameDiffValues','sizeVariant','fatPartsGtFat']);
const LIGHT = /샐러드|요거트|토마토|추가|국$|탕$|우동/;
// 공개된 값만으로 이미 열량을 훌쩍 넘으면 원본이 틀린 줄(당류·포화지방은 탄수·지방의 최솟값)
export const clash = r => { const m = r[11] || [], est = r[12] || '', c = est.includes('c') || /저당|제로|스테비아|알룰로스/.test(r[0]) /* 대체당은 탄수여도 열량이 거의 없다 */ ? 0 : r[5] || 0, p = est.includes('p') ? 0 : r[6] || 0, f = est.includes('f') ? 0 : r[7] || 0; return 4 * Math.max(c, m[0] || 0) + 4 * p + 9 * Math.max(f, m[2] || 0) > r[4] * 1.2 + 25; };
const oddPizza = r => r[2] === '판' && r[3] > 0 && /피자/.test(r[0] + r[1]) && (r[4] / r[3] < 1.3 || r[4] / r[3] > 4.3);
export function fixValues(rows, products){
 const n = {serving: 0, dup: 0, grams: 0, cleared: 0, flagged: 0}, src = new Map(); for(const p of products) { const k = `${p.brandDisplay || p.brand}|${p.displayName}`; if(!src.has(k)) src.set(k, p); }
 const have = new Set(rows.filter(r => r[8] === 'f' && !['g', 'ml', ''].includes(r[2])).map(r => `${r[1]}|${r[0]}`)), out = [];
 for(const r of rows){
  if(r[8] !== 'f'){ out.push(r); continue; }
  const k = `${r[1]}|${r[0]}`, p = src.get(k), lb = p?.label;
  if(r[0].includes('<br>')) r[0] = r[0].replace(/<br>/g, ' ');
  const size = lb && (lb.servingG || lb.servingMl);
  if(['g', 'ml', ''].includes(r[2]) && lb?.kcal != null && size > 1 && size !== 100){
   if(have.has(k)){ n.dup++; continue; }
   r[2] = /병/.test(lb.servingLabel) ? '병' : lb.servingMl ? '잔' : fixUnit([r[0], r[1], '회', size, 0, 0, 0, 0, 'f']) || '인분'; r[3] = size;
   r[4] = Math.round(lb.kcal); [['carbs', 5, 'c'], ['protein', 6, 'p'], ['fat', 7, 'f']].forEach(([q, i, e]) => { r[i] = lb[q] != null ? r1(lb[q]) : r[i] == null || (r[12] || '').includes(e) ? null : r1(r[i] * size / 100); }); /* 라벨에 없어도 다른 공개 자료로 채운 값은 살린다 */ r[10] ||= 0; r[11] = [r1(lb.sugar), r1(lb.fiber), r1(lb.satFat), lb.sodium == null ? null : Math.round(lb.sodium)]; r.length = 12; n.serving++;
  }
  if(!r[3] && GRAMS[r[1]]?.[r[0]]){ r[3] = GRAMS[r[1]][r[0]]; n.grams++; }
  const codes = (p?.flags || []).map(f => typeof f === 'string' ? f : f?.code), bad = clash(r) || oddPizza(r);
  if(bad){ if(r[10] !== 1){ while(r.length < 10) r.push(''); r[10] = 1; n.flagged++; } }
  else if(r[10] === 1){
   const plain = r[4] <= 15 && r[2] === '잔' && /아메리카노|콜드 ?브루|더치|에스프레소|티/.test(r[0]) && (r[6] || 0) < 5 && (r[5] || 0) < 5;
   const soft = codes.length > 0 && codes.every(c => SOFT.has(c)) && (r[2] === '잔' || LIGHT.test(r[0]) || !codes.includes('kcalDensityLow'));
   if(plain || soft && !/피자/.test(r[0] + r[1])){ r[10] = codes.includes('mfdsCandidate') ? 2 : 0; n.cleared++; }
  }
  out.push(r);
 }
 rows.splice(0, rows.length, ...out); return n;
}
export function loadProducts(){ const j = JSON.parse(fs.readFileSync(SRC, 'utf8')); return Array.isArray(j) ? j : j.products; }
