// 5.13.34 서버 알림 열쇠 만들기 — 대표님이 맥 터미널에서 한 번만 실행한다.
//   cd ~/Coding/Mylogue/ai-worker && node tools/push-keys.mjs
// 하는 일: ① 알림용 열쇠 한 쌍을 만든다 ② 비밀 열쇠는 화면에 보이지 않고 바로 Cloudflare 비밀값(VAPID_JWK)으로 넣는다
//          ③ 공개 열쇠는 앱 파일(app/push-config.js)에 적는다(숨길 필요 없음).
// 이미 열쇠가 있으면 다시 만들지 묻는다(다시 만들면 폰마다 알림 허용을 한 번 더 해야 함).
import {webcrypto as crypto} from 'node:crypto';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = path.resolve(HERE, '..', '..', 'app', 'push-config.js');
const b64u = buf => Buffer.from(buf).toString('base64url');

if (fs.existsSync(CONFIG) && /VAPID_PUBLIC = '[A-Za-z0-9_-]{80,}'/.test(fs.readFileSync(CONFIG, 'utf8'))) {
  const rl = readline.createInterface({input: process.stdin, output: process.stdout});
  const a = (await rl.question('이미 알림 열쇠가 있어요. 새로 만들까요? 새로 만들면 폰마다 알림 허용을 다시 해야 해요. (y/N) ')).trim().toLowerCase();
  rl.close();
  if (a !== 'y') { console.log('그대로 두었어요.'); process.exit(0); }
}

const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const secret = JSON.stringify({kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d});

console.log('비밀 열쇠를 Cloudflare에 넣는 중…(화면에는 보이지 않아요)');
const code = await new Promise(resolve => {
  const p = spawn('npx', ['wrangler', 'secret', 'put', 'VAPID_JWK'], {cwd: path.resolve(HERE, '..'), stdio: ['pipe', 'inherit', 'inherit']});
  p.stdin.end(secret); p.on('close', resolve);
});
if (code !== 0) { console.error('Cloudflare에 넣지 못했어요. 위 오류를 Claude에게 알려 주세요. 공개 열쇠 파일은 바꾸지 않았어요.'); process.exit(1); }

fs.writeFileSync(CONFIG, `// 5.13.34 서버 알림 공개 열쇠(숨길 필요 없음). tools/push-keys.mjs가 만든다 — 직접 고치지 말 것.\nexport const VAPID_PUBLIC = '${b64u(raw)}';\n`);
console.log('완료했어요. 비밀 열쇠는 Cloudflare에만 있고, 공개 열쇠는 app/push-config.js에 적었어요. Claude에게 "열쇠 넣었어"라고 알려 주세요.');
