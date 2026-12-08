// 2026-12 출시 판정 검사 도우미: 헤드리스 크롬으로 시나리오 파일을 돌린다(실제로 눌러 보기).
// node tools/release-probe.mjs <시나리오.mjs> [출력 폴더]   (DIST=dist 로 빌드본)
// 시나리오: export default async h => {...}  h.open({width,mode:'fresh'|'demo'|'coach'|'landing'}), h.click(선택자|'text:글자'), h.type(선택자,값),
//  h.js(코드, $s·$f 사용), h.text(선택자?), h.shot(이름), h.wait(ms), h.errs(콘솔 오류 목록), h.send(CDP), h.log(...)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {spawn} from 'node:child_process'; import {fileURLToPath, pathToFileURL} from 'node:url'; import os from 'node:os';
import {connect} from '../qa-cdp.mjs';
const ROOT = process.env.DIST ? path.resolve(process.env.DIST) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [scn, OUT = 'release-probe-out'] = process.argv.slice(2); fs.mkdirSync(OUT, {recursive: true});
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p => fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json'};
const server = http.createServer((req, res) => { let name = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (name === '/') name = '/index.html'; const file = path.resolve(ROOT, '.' + name); if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'}); fs.createReadStream(file).pipe(res); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port, debug = 9800 + Math.floor(Math.random() * 90), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mylogue-rp-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${debug}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});
let c; for (let i = 0; i < 40; i++) { try { c = await connect(debug); break; } catch { await wait(250); } }
const base = `http://127.0.0.1:${port}/`; let errs = [];
await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Log.enable'); await c.send('Network.enable');
c.ws.addEventListener('message', e => { const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') errs.push('예외: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200));
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) errs.push('log ' + m.params.entry.level + ': ' + m.params.entry.text.slice(0, 200));
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errs.push(m.params.response.status + ' ' + m.params.response.url);
  if (m.method === 'Page.javascriptDialogOpening') { h.dialogs.push(m.params.message); c.send('Page.handleJavaScriptDialog', {accept: h.acceptDialogs}); } });
const VIS = `const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};`;
const h = {dialogs: [], acceptDialogs: true, base, wait, send: (m, p) => c.send(m, p), log: (...a) => console.log(...a),
  errs: () => { const e = errs; errs = []; return e; },
  async open({width = 560, height = 900, mode = 'demo', keep = false} = {}) {
    await c.send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: width < 650});
    if (!keep) { await c.send('Page.navigate', {url: base}); await wait(700); await c.run(`(()=>{localStorage.clear();sessionStorage.clear();${mode === 'demo' || mode === 'coach' ? `sessionStorage.setItem('mylogue.demo','1');` : ''}return 1})()`); }
    await c.send('Page.navigate', {url: base + (mode === 'coach' ? '?coach=demo' : '')}); await wait(mode === 'coach' ? 3000 : 2200); },
  async reload() { await c.send('Page.reload'); await wait(2200); },
  async js(code) { return c.run(`(async()=>{const m=await import('/app-state.js');const $s=m.$s,$f=m.$f;${code}})()`); },
  async click(sel, {all = false} = {}) { const isText = sel.startsWith('text:'), q = JSON.stringify(isText ? sel.slice(5) : sel);
    const ok = await c.run(`(()=>{${VIS}const list=${isText ? `[...document.querySelectorAll('button,a,[role=button],summary,label')].filter(e=>vis(e)&&(e.innerText||'').replace(/\\s+/g,' ').includes(${q}))` : `[...document.querySelectorAll(${q})].filter(vis)`};const e=list[list.length-1];if(!e)return 0;e.scrollIntoView({block:'center'});e.click();return 1})()`);
    await wait(500); if (!ok) console.log('  ! 없음', sel); return !!ok; },
  async type(sel, val) { const ok = await c.run(`(()=>{${VIS}const e=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(vis).pop();if(!e)return 0;e.focus();const d=Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value');d.set.call(e,${JSON.stringify(String(val))});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`);
    await wait(350); if (!ok) console.log('  ! 입력칸 없음', sel); return !!ok; },
  async text(sel) { return c.run(`(()=>{${VIS}const L=[...document.querySelectorAll('.modal-backdrop,.rest-screen,[role=dialog],.q-pill-sheet')].filter(vis);const e=${sel ? `document.querySelector(${JSON.stringify(sel)})` : `(L[L.length-1]||document.body)`};return e?(e.innerText||'').replace(/\\n{2,}/g,'\\n').trim():'(없음)'})()`); },
  async toast() { return c.run(`[...document.querySelectorAll('.toast,[role=status],[role=alert],.snackbar')].map(e=>e.innerText.trim()).filter(Boolean).join(' | ')`); },
  async shot(name, full = false) { const r = await c.send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: full}); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); },
  async bad() { return c.run(`(()=>{const t=document.body.innerText;const m=t.match(/[^\\n]{0,24}(undefined|NaN|\\bnull\\b|\\[object|Infinity|TODO)[^\\n]{0,24}/g)||[];return m.slice(0,8)})()`); },
};
try { const mod = await import(pathToFileURL(path.resolve(scn)).href); await mod.default(h); } catch (e) { console.log('시나리오 오류:', e.stack || e); }
const left = h.errs(); if (left.length) console.log('남은 콘솔 오류:', left);
c.close(); chrome.kill(); server.close(); try { fs.rmSync(prof, {recursive: true, force: true}); } catch {}
