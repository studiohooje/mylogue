// 6.0.4 대표님(목업 확정 mockups/home-mark): 홈 헤일로 가운데 = 로고 m이 기록한 종류만큼 차오른다. 다 남기면 로고와 똑같은 모양.
// 점은 켜 둔 종류 수만큼(말줄임표). 먹은 양·세트 수·기록 개수는 보지 않는다. 로고 원본은 icon.svg(100×100 좌표).
const DOT = {3: [29, 50, 71], 2: [39.5, 60.5], 1: [50]};
const LINE = [70, 48.5, 32, 10]; // 0·⅓·⅔·가득일 때 물 높이
const f2 = v => v.toFixed(2);
export const dotX = n => DOT[n] || [];
const lineAt = share => { const a = Math.min(1, Math.max(0, share)) * 3, i = Math.min(2, Math.floor(a)); return LINE[i] + (LINE[i + 1] - LINE[i]) * (a - i); };

// x0·y0·s: 로고 좌표를 놓을 자리와 배율. from: 차오르기 전 비율(움직임용), ago: 차오르기 시작한 지 몇 ms
export function markSVG({id, kinds, has, colors, x0 = 0, y0 = 0, s = 1, from = null, ago = 0}){
 const X = v => f2(x0 + v * s), Y = v => f2(y0 + v * s), r = f2(16 * s), n = kinds.length, share = n ? kinds.filter(has).length / n : 0, y = lineAt(share);
 const m = `M${X(18)} ${Y(60)}V${Y(37)}A${r} ${r} 0 0 1 ${X(50)} ${Y(37)}V${Y(60)}V${Y(37)}A${r} ${r} 0 0 1 ${X(82)} ${Y(37)}V${Y(60)}`;
 const line = `fill="none" stroke-width="${f2(11.5 * s)}" stroke-linecap="round" stroke-linejoin="round"`;
 let wave = `M${X(0)} ${Y(y)}`;
 for(let x = 4; x <= 100; x += 4) wave += `L${X(x)} ${Y(y + 2.2 * Math.sin(x / 25 * Math.PI + .6))}`;
 const rise = from != null && from < share ? ` class="hm-rise" style="--up:${f2((lineAt(from) - y) * s)}px;animation-delay:-${Math.round(ago)}ms"` : '';
 return `<defs><linearGradient id="${id}mg" gradientUnits="userSpaceOnUse" x1="${X(16)}" x2="${X(84)}" y1="0" y2="0"><stop stop-color="#8ce4e0"/><stop offset="1" stop-color="#b8aaf2"/></linearGradient><mask id="${id}mm" maskUnits="userSpaceOnUse" x="${X(0)}" y="${Y(0)}" width="${f2(100 * s)}" height="${f2(100 * s)}"><path d="${m}" ${line} stroke="#fff"/></mask></defs>`
  + `<path d="${m}" ${line} stroke="#c9d6e6" stroke-opacity=".22"/>`
  + (share ? `<g mask="url(#${id}mm)"><path${rise} d="${wave}V${Y(140)}H${X(0)}Z" fill="url(#${id}mg)"/></g>` : '')
  + kinds.map((k, i) => `<circle cx="${X(dotX(n)[i])}" cy="${Y(82)}" r="${f2(6.8 * s)}" fill="${has(k) ? colors[k] : '#c9d6e6'}" opacity="${has(k) ? 1 : .25}"/>`).join('');
}
