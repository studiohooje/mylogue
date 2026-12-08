// ui-unify-audit.mjs 가 만든 census.json 을 읽어 통일감·간격 문제를 표로 뽑는다.
// node tools/ui-unify-report.mjs <census.json> [출력.md]  → 숫자 요약은 화면에, 자세한 표는 md 로
import fs from 'node:fs';
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), OUT = process.argv[3];
const TOK = new Set([12, 13, 14, 16, 18, 21, 26, 32]);
const md = [], P = s => md.push(s);
const widths = [...new Set(rows.map(r => r.width))].sort((a, b) => a - b);
const by = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); } return m; };
const uniq = a => [...new Set(a)];
const stat = {};

// 1. 창 뼈대
P('## 1. 창 뼈대 (560 기준, 없으면 첫 폭)\n\n| 화면 | 자리 | 모서리 | 좌우 안여백 | 제목(글자·왼쪽) | 닫기(크기·오른쪽·위) | 주 버튼(이름·높이·아래에서) |\n|---|---|---|---|---|---|---|');
const ref = widths.includes(560) ? 560 : widths[0];
const sheets = rows.filter(r => r.width === ref && r.sheet);
for (const r of sheets) { const s = r.sheet; P(`| ${r.name} | ${s.pos} | ${s.radius} | ${s.padL}/${s.padR} | ${s.title ? `${s.title.t} · ${s.title.fs}px/${s.title.fw} · ${s.title.left}` : '없음'} | ${s.close ? `${s.close.w}×${s.close.h} · ${s.close.right} · ${s.close.top}` : '없음'} | ${s.primary.map(p => `${p.t} · ${p.h} · ${p.fromBottom}${p.sticky === 'sticky' || p.sticky === 'fixed' ? '(붙음)' : ''}`).join(' / ') || '없음'} |`); }
stat['창 수'] = sheets.length;
stat['창 제목 글자 크기 종류'] = uniq(sheets.filter(r => r.sheet.title).map(r => r.sheet.title.fs)).sort().join('/');
stat['창 닫기 크기 종류'] = uniq(sheets.filter(r => r.sheet.close).map(r => `${r.sheet.close.w}×${r.sheet.close.h}`)).join(' ');
stat['닫기 없는 창'] = sheets.filter(r => !r.sheet.close).length;
stat['창 좌우 안여백 종류'] = uniq(sheets.map(r => `${r.sheet.padL}/${r.sheet.padR}`)).join(' ');
stat['주 버튼 높이 종류'] = uniq(sheets.flatMap(r => r.sheet.primary.map(p => p.h))).sort((a, b) => a - b).join('/');
stat['주 버튼 이름'] = Object.entries(sheets.flatMap(r => r.sheet.primary.map(p => p.t)).reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t}(${n})`).join(', ');

// 2. 같은 부품인데 화면마다 다른 크기
P('\n## 2. 같은 부품(같은 클래스)의 높이·글자·모서리가 여러 가지인 것\n\n| 부품 | 폭 | 높이 종류 | 글자 종류 | 모서리 종류 | 화면 예 |\n|---|---|---|---|---|---|');
let mixed = 0;
for (const w of widths) { const ctr = rows.filter(r => r.width === w).flatMap(r => (r.controls || []).map(c => ({...c, scr: r.name})));
  for (const [sig, list] of by(ctr, c => c.s)) { if (list.length < 3) continue; const hs = uniq(list.map(c => c.h)), fs_ = uniq(list.map(c => c.fs)), rs = uniq(list.map(c => c.rad));
    if ((hs.length > 1 && Math.max(...hs) - Math.min(...hs) >= 2 && !/quick-choice|meal-line|cl-row|set-tile|hs-opt|q-live-card|home-stat|ins-r|wd-line|mv-|c\.|ds-d|text-button|^a$|^button$|summary|textarea/.test(sig)) || fs_.length > 1 || rs.length > 1) { mixed++; if (w === ref) P(`| \`${sig}\` | ${w} | ${hs.sort((a, b) => a - b).slice(0, 8).join('/')} | ${fs_.join('/')} | ${rs.join('/')} | ${uniq(list.map(c => c.scr)).slice(0, 4).join(', ')} |`); } } }
stat['같은 부품인데 크기가 여러 가지(폭 합계)'] = mixed;

// 3. 토큰 밖 글자 크기
P('\n## 3. 정해진 크기(12/13/14/16/18/21/26/32) 밖의 글자\n\n| 글자 크기 | 쓰인 글자 수 | 화면 수 | 예 |\n|---|---|---|---|');
const offTok = new Map();
for (const r of rows.filter(r => r.width === ref)) for (const [k, v] of Object.entries(r.fonts || {})) { const fsz = +k.split('/')[0]; if (TOK.has(fsz)) continue; const o = offTok.get(fsz) || {n: 0, scr: new Set(), ex: v.ex}; o.n += v.n; o.scr.add(r.name); offTok.set(fsz, o); }
for (const [fsz, o] of [...offTok].sort((a, b) => b[1].n - a[1].n)) P(`| ${fsz}px | ${o.n} | ${o.scr.size} | ${o.ex.replace(/\|/g, '/')} |`);
stat['토큰 밖 글자 크기 종류'] = offTok.size; stat['토큰 밖 글자(글자 조각 수)'] = [...offTok.values()].reduce((a, o) => a + o.n, 0);
stat['12px 미만 글자 조각'] = [...offTok].filter(([f]) => f < 12).reduce((a, [, o]) => a + o.n, 0);

// 4. 입력칸 16 미만 · 누르는 것 44 미만
const small = [], inp = [];
for (const r of rows) for (const c of r.controls || []) { const isInput = /^(input|select|textarea)/.test(c.s); if (isInput && c.fs < 16) inp.push({...c, scr: r.name, width: r.width}); if (!isInput && !c.dis && c.h < 44 && !/text-button|^a\b|^a$/.test(c.s)) small.push({...c, scr: r.name, width: r.width}); }
P('\n## 4. 누르는 것 높이 44 미만 (부품별, 전체 폭)\n\n| 부품 | 높이 | 나온 횟수 | 화면 예 | 글자 예 |\n|---|---|---|---|---|');
for (const [k, list] of [...by(small, c => c.s + '|' + c.h)].sort((a, b) => b[1].length - a[1].length).slice(0, 80)) { const [s, h] = k.split('|'); P(`| \`${s}\` | ${h} | ${list.length} | ${uniq(list.map(c => c.scr)).slice(0, 3).join(', ')} | ${list[0].t} |`); }
P('\n## 5. 입력칸 글자 16 미만\n\n| 부품 | 글자 | 화면 |\n|---|---|---|');
for (const [k, list] of by(inp, c => c.s + '|' + c.fs)) P(`| \`${k.split('|')[0]}\` | ${k.split('|')[1]} | ${uniq(list.map(c => c.scr)).slice(0, 5).join(', ')} |`);
stat['44 미만 누르는 것(부품 종류)'] = by(small.filter(c => c.width === ref), c => c.s).size; stat['44 미만 누르는 것(560폭 개수)'] = small.filter(c => c.width === ref).length; stat['입력칸 16 미만(전체 폭 개수)'] = inp.length;

// 6. 끝선: 한 화면에서 가장 바깥 카드들의 왼쪽·오른쪽 값이 여러 가지
P('\n## 6. 좌우 끝선이 여러 개인 화면 (가장 바깥 상자 기준)\n\n| 화면 | 폭 | 왼쪽 값들 | 오른쪽 값들 | 어긋난 상자 예 |\n|---|---|---|---|---|');
let edgeBad = 0, edgeScreens = 0;
for (const r of rows) { const cs = (r.cards || []); if (cs.length < 2) continue; const minD = Math.min(...cs.map(c => c.depth)); const outer = cs.filter(c => c.depth <= minD + 1 && c.h < 2000);
  const mode = a => [...by(a, x => x)].sort((x, y) => y[1].length - x[1].length)[0][0]; const L = mode(outer.map(c => c.l)), R = mode(outer.map(c => c.r));
  const off = outer.filter(c => Math.abs(c.l - L) > 0.5 || Math.abs(c.r - R) > 0.5); if (!off.length) continue; edgeScreens++; edgeBad += off.length;
  if (r.width === ref) P(`| ${r.name} | ${r.width} | ${uniq(outer.map(c => c.l)).join(' / ')} | ${uniq(outer.map(c => c.r)).join(' / ')} | ${off.slice(0, 3).map(c => `\`${c.s}\` ${c.l}·${c.r}`).join(', ')} |`); }
stat['끝선 어긋난 상자(전체 폭 합계)'] = edgeBad; stat['끝선 어긋난 화면×폭'] = edgeScreens;

// 7. 간격: 4의 배수가 아닌 형제 간격
const gapOff = new Map(); let gapKinds = new Set();
for (const r of rows.filter(r => r.width === ref)) for (const g of r.gaps || []) for (const v of [...g.v, ...g.h]) { if (v <= 0.5 || v > 64) continue; gapKinds.add(Math.round(v)); if (Math.abs(v / 4 - Math.round(v / 4)) > 0.13) { const k = `${g.p} > ${g.k}|${v}`; const o = gapOff.get(k) || {n: 0, scr: new Set()}; o.n++; o.scr.add(r.name); gapOff.set(k, o); } }
P('\n## 7. 4의 배수가 아닌 간격 (560, 화면 2개 이상에서 나온 것)\n\n| 부모 > 자식 | 간격 | 화면 수 | 화면 예 |\n|---|---|---|---|');
for (const [k, o] of [...gapOff].sort((a, b) => b[1].scr.size - a[1].scr.size).filter(([, o]) => o.scr.size >= 2).slice(0, 90)) P(`| \`${k.split('|')[0]}\` | ${k.split('|')[1]} | ${o.scr.size} | ${[...o.scr].slice(0, 3).join(', ')} |`);
stat['간격 값 종류(560, 1~64px)'] = gapKinds.size; stat['4의 배수 아닌 간격 자리(560)'] = gapOff.size;

// 8. 같은 줄인데 높이가 다른 형제
const rowBad = new Map();
for (const r of rows.filter(r => r.width === ref)) for (const g of r.gaps || []) for (const h of g.rowH || []) { const k = `${g.p} > ${g.k}|${h}`; const o = rowBad.get(k) || {scr: new Set()}; o.scr.add(r.name); rowBad.set(k, o); }
P('\n## 8. 같은 줄에 놓였는데 높이가 다른 것 (560)\n\n| 부모 > 자식 | 높이들 | 화면 예 |\n|---|---|---|');
for (const [k, o] of [...rowBad].sort((a, b) => b[1].scr.size - a[1].scr.size).slice(0, 80)) P(`| \`${k.split('|')[0]}\` | ${k.split('|')[1]} | ${[...o.scr].slice(0, 3).join(', ')} |`);
stat['같은 줄 높이 다름(560, 자리 수)'] = rowBad.size;

// 9. 글자가 위아래 가운데서 벗어난 버튼
const vcBad = new Map();
for (const r of rows.filter(r => r.width === ref)) for (const c of r.controls || []) if (Math.abs(c.vc) >= 2 && c.h <= 64) { const k = c.s; const o = vcBad.get(k) || {n: 0, v: c.vc, scr: new Set(), t: c.t}; o.n++; o.scr.add(r.name); vcBad.set(k, o); }
P('\n## 9. 글자가 위아래 가운데서 2px 이상 벗어난 버튼 (560)\n\n| 부품 | 벗어남 | 횟수 | 화면 예 | 글자 |\n|---|---|---|---|---|');
for (const [k, o] of [...vcBad].sort((a, b) => b[1].n - a[1].n).slice(0, 60)) P(`| \`${k}\` | ${o.v} | ${o.n} | ${[...o.scr].slice(0, 3).join(', ')} | ${o.t} |`);
stat['세로 가운데 벗어난 버튼 종류(560)'] = vcBad.size;

// 10. 가로 넘침·안 열린 화면·콘솔 오류
const hs = rows.filter(r => r.hscroll), fail = rows.filter(r => r.failed), er = rows.filter(r => r.errs?.length);
P('\n## 10. 가로 넘침 / 안 열린 단계 / 콘솔 오류\n'); for (const r of hs) P(`- 가로 넘침: ${r.name}@${r.width} (${r.hscroll}px)`); for (const r of fail) P(`- 단계 실패: ${r.name}@${r.width}${r.failed}`); for (const r of er) P(`- 콘솔 오류: ${r.name}@${r.width} ${r.errs[0]}`);
stat['가로 넘침(화면×폭)'] = hs.length; stat['콘솔 오류(화면×폭)'] = er.length; stat['단계 실패(화면×폭)'] = fail.length;

console.log(Object.entries(stat).map(([k, v]) => `${k}: ${v}`).join('\n'));
if (OUT) fs.writeFileSync(OUT, `# 측정 결과 (${rows.length}개 화면×폭, 폭 ${widths.join('·')})\n\n` + Object.entries(stat).map(([k, v]) => `- ${k}: ${v}`).join('\n') + '\n\n' + md.join('\n') + '\n');
