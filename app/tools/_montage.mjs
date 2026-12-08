// node montage.mjs <shots dir> <out> <width> <names...>  : 4칸씩 이어 붙인 비교판
import sharp from 'sharp'; import fs from 'node:fs';
const [dir, out, w, ...names] = process.argv.slice(2); const cw = 400, ch = Math.round(900 * cw / +w > 700 ? 643 : 900 * cw / +w), per = 4;
const tiles = []; for (const n of names) { const f = `${dir}/${n}-${w}.png`; if (!fs.existsSync(f)) { console.log('없음', n); continue; } const img = await sharp(f).resize({width: cw}).extract({left: 0, top: 0, width: cw, height: Math.min(ch, Math.round(900 * cw / +w))}).png().toBuffer().catch(async () => sharp(f).resize({width: cw, height: ch, fit: 'cover', position: 'top'}).png().toBuffer()); const label = Buffer.from(`<svg width="${cw}" height="22"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="16" font-size="14" font-family="sans-serif">${n}</text></svg>`); tiles.push({img, label}); }
const rowsN = Math.ceil(tiles.length / per), H = ch + 22; const comp = [];
tiles.forEach((t, i) => { const x = (i % per) * (cw + 6), y = Math.floor(i / per) * (H + 6); comp.push({input: t.label, left: x, top: y}, {input: t.img, left: x, top: y + 22}); });
await sharp({create: {width: per * (cw + 6), height: rowsN * (H + 6), channels: 3, background: '#888'}}).composite(comp).jpeg({quality: 82}).toFile(out); console.log(out);
