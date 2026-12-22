// 7.0.0 밝은 테마: 어두운 테마 CSS 네 개에서 밝은 테마 덮어쓰기(light-theme.css)를 만든다. CSS를 고치면 다시 실행(npm run light).
// 시험(tests/light-theme.test.js)이 파일이 최신인지 확인한다.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lightCss} from '../light-color.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCES = ['app.css', 'quick-entry.css', 'aurora-theme.css', 'aurora-motion.css'];
export function makeLight() {
  return '/* 자동 생성(tools/make-light.mjs) — 직접 고치지 마세요 */\n' + SOURCES.map(f => `/* ${f} */\n` + lightCss(fs.readFileSync(path.join(root, f), 'utf8'))).join('');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const css = makeLight(); fs.writeFileSync(path.join(root, 'light-theme.css'), css);
  console.log(`light-theme.css ${css.length}자, 규칙 ${css.split('\n').length}줄`);
}
