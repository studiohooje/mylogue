// 6.10.16 100g 값이 요리와 안 맞던 추정(x) 줄 고치기: 밥이 딸린 찌개 한상에 찌개 값만, 짜장면에 짜장 소스만의 진한 값, 쉐이크쉑 콘크리트(아이스크림)에 음료 값이 들어 있었다.
// [가게, 이름 정규식, 100g당 kcal, 탄, 단, 지] — 모두 추정. 공식(f) 줄은 건드리지 않는다.
export const FIX = [
  ['본도시락', /찌개.*한상|\(정식\).*찌개/, 125, 17.5, 5.8, 3.5],
  ['원할머니보쌈', /찌개 ?반상/, 125, 17.5, 5.8, 3.5],
  ['홍콩반점0410', /짜장/, 130, 20.5, 4.2, 3.5],
  ['쉐이크쉑', /(Single|Double)$/, 225, 26, 4.4, 11.5, /버거/],
  ['쉐이크쉑', /쉐이크$/, 165, 18.5, 3.8, 8.4],
];
export function fixDensity(rows) { let n = 0; for (const r of rows) { const x = r[8] === 'x' && r[2] === 'g' && FIX.find(f => f[0] === r[1] && f[1].test(r[0]) && !f[6]?.test(r[0])); if (x && r[4] !== x[2]) { r.splice(4, 4, ...x.slice(2, 6)); n++; } } return n; }
if (import.meta.url === `file://${process.argv[1]}`) { const fs = await import('node:fs'); const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); console.log('fixed', fixDensity(d.rows)); fs.writeFileSync(process.argv[2], JSON.stringify(d)); }
