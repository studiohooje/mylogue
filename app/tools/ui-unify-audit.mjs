// 2026-12 화면 통일 전수검사 도구: 화면 목록(tools/ui-unify-screens.mjs)을 다섯 폭으로 열어
// 캡처와 '부품 조사'(창 뼈대·버튼·칩·입력칸의 높이·글자·여백, 카드 끝선, 형제 간격)를 JSON으로 남긴다.
// node tools/ui-unify-audit.mjs <출력 폴더> [폭들(쉼표)] [화면 이름 정규식] [--dump](누를 수 있는 것 목록만 출력) [--noshots]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {spawn} from 'node:child_process'; import {fileURLToPath} from 'node:url'; import os from 'node:os';
import {connect} from '../qa-cdp.mjs';
import {SCREENS} from './ui-unify-screens.mjs';
const ROOT = process.env.DIST ? path.resolve(process.env.DIST) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flags = new Set(args.filter(a => a.startsWith('--'))), pos = args.filter(a => !a.startsWith('--'));
const OUT = pos[0] || 'ui-audit-out', WIDTHS = (pos[1] || '360,412,560,860,1280').split(',').map(Number), ONLY = pos[2] ? new RegExp(pos[2]) : null;
fs.mkdirSync(path.join(OUT, 'shots'), {recursive: true});
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean).find(p => fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm'};
const server = http.createServer((req, res) => { let name = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (name === '/') name = '/index.html'; const file = path.resolve(ROOT, '.' + name); if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'}); fs.createReadStream(file).pipe(res); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port, debug = 9700 + Math.floor(Math.random() * 90), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mylogue-ui-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${debug}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});

// 브라우저 쪽: 지금 화면의 맨 위 층(창이 있으면 창, 없으면 본문)을 조사한다
const CENSUS = `(()=>{
 const W=innerWidth,H=innerHeight,px=v=>Math.round(parseFloat(v)*10)/10||0;
 const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<0.01)return false;return !e.closest('[hidden]')};
 const cls=e=>(typeof e.className==='string'?e.className.trim().split(/\\s+/).filter(x=>x&&!/^(on|active|open|sel|is-on|selected|done|today|cur|now)$/.test(x)).slice(0,3).join('.'):'');
 const sig=e=>e.tagName.toLowerCase()+(cls(e)?'.'+cls(e):'');
 const txt=e=>(e.getAttribute('aria-label')||e.innerText||e.value||e.placeholder||'').trim().replace(/\\s+/g,' ').slice(0,28);
 const layers=[...document.querySelectorAll('.modal-backdrop,.rest-screen,.q-pill-sheet,.mate-sheet,.sc-sheet,[role=dialog]')].filter(vis);
 const top=layers.length?layers[layers.length-1]:null;
 const root=top||document.querySelector('main')||document.body;
 const rr=root.getBoundingClientRect();
 const out={W,H,root:sig(root),layerCount:layers.length,rootRect:[Math.round(rr.left),Math.round(rr.top),Math.round(rr.width),Math.round(rr.height)]};
 // 창 뼈대
 if(top){const sheet=top.matches('.sheet,.q-pill-sheet,.mate-sheet,.sc-sheet')?top:(top.querySelector('.sheet,.quick-sheet,.install-sheet,.ib-all-sheet')||top.firstElementChild||top);const sr=sheet.getBoundingClientRect(),scs=getComputedStyle(sheet);
  const head=sheet.querySelector('.sheet-head,header,.quick-head,.c2-head');const title=sheet.querySelector('h1,h2,h3,.sheet-title');
  const close=[...sheet.querySelectorAll('button')].find(b=>/닫기|close/i.test(b.getAttribute('aria-label')||'')||/^[×✕x]$/i.test((b.innerText||'').trim()));
  const btns=[...sheet.querySelectorAll('button,a.button')].filter(vis);
  const foot=btns.filter(b=>{const c=cls(b);const r=b.getBoundingClientRect();if(/secondary|text-button|chip|quick-choice|q-live-card|hs-opt|set-tile|cl-row|cl-ghost/.test(c))return false;return /primary|save|submit|cs-go|c2-big|rt-fire|live-end/.test(c)||b.type==='submit'||(/(^|\.)button(\.|$)|cl-go/.test(c)&&r.width>sr.width*0.55)});
  out.sheet={sig:sig(sheet),rect:[Math.round(sr.left),Math.round(sr.top),Math.round(sr.width),Math.round(sr.height)],radius:scs.borderTopLeftRadius,padL:px(scs.paddingLeft),padR:px(scs.paddingRight),padT:px(scs.paddingTop),
   pos:Math.round(sr.bottom)>=H-2?'아래 붙음':(Math.abs((sr.left+sr.right)/2-W/2)<3&&sr.top>20?'가운데':'기타'),
   head:head?{sig:sig(head),h:Math.round(head.getBoundingClientRect().height)}:null,
   title:title?{sig:sig(title),t:txt(title),fs:px(getComputedStyle(title).fontSize),fw:getComputedStyle(title).fontWeight,left:Math.round(title.getBoundingClientRect().left-sr.left)}:null,
   close:close?{sig:sig(close),t:txt(close),w:Math.round(close.getBoundingClientRect().width),h:Math.round(close.getBoundingClientRect().height),right:Math.round(sr.right-close.getBoundingClientRect().right),top:Math.round(close.getBoundingClientRect().top-sr.top)}:null,
   primary:foot.map(b=>{const r=b.getBoundingClientRect();return {sig:sig(b),t:txt(b),h:Math.round(r.height),w:Math.round(r.width),fromBottom:Math.round(sr.bottom-r.bottom),fromLeft:Math.round(r.left-sr.left),fromRight:Math.round(sr.right-r.right),sticky:getComputedStyle(b.parentElement).position}})};}
 // 누르는 것·입력칸
 const ctr=[];
 for(const e of root.querySelectorAll('button,a.button,a.chip,.chip,input,select,textarea,[role=button],summary')){
  if(!vis(e)||e.closest('svg'))continue;if(e.tagName==='INPUT'&&/checkbox|radio|hidden|range|file/.test(e.type))continue;
  const r=e.getBoundingClientRect(),cs=getComputedStyle(e);if(r.bottom<0||r.top>H*6)continue;
  ctr.push({s:sig(e),t:txt(e),w:Math.round(r.width),h:Math.round(r.height),x:Math.round(r.left),y:Math.round(r.top+scrollY),fs:px(cs.fontSize),fw:cs.fontWeight,pl:px(cs.paddingLeft),pr:px(cs.paddingRight),rad:px(cs.borderTopLeftRadius),bw:px(cs.borderTopWidth),dis:e.disabled||e.getAttribute('aria-disabled')==='true'?1:0,
   // 글자 세로 가운데: 안쪽 글자 상자의 가운데와 버튼 가운데 차이
   vc:(()=>{if(/INPUT|SELECT|TEXTAREA/.test(e.tagName)||!e.innerText.trim())return 0;const rg=document.createRange();rg.selectNodeContents(e);const tr=rg.getBoundingClientRect();if(!tr.height)return 0;return Math.round(((tr.top+tr.bottom)/2-(r.top+r.bottom)/2)*10)/10})()});
 }
 out.controls=ctr;
 // 카드 끝선: 본문 폭의 60% 이상인 상자(배경이나 테두리가 있는 것)의 왼쪽·오른쪽
 const cards=[];
 for(const e of root.querySelectorAll('section,article,div,form,ul,details,button,a')){
  if(!vis(e)||e.closest('svg'))continue;const r=e.getBoundingClientRect();if(r.width<rr.width*0.6||r.height<28||r.top>H*6)continue;const cs=getComputedStyle(e);
  const boxed=(cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&cs.backgroundColor!=='transparent')||px(cs.borderTopWidth)>0||cs.boxShadow!=='none';if(!boxed)continue;
  if(e===root||e.contains(top&&top.querySelector('.sheet'))&&e!==root)continue;
  cards.push({s:sig(e),l:Math.round((r.left-rr.left)*10)/10,r:Math.round((rr.right-r.right)*10)/10,y:Math.round(r.top+scrollY),h:Math.round(r.height),pl:px(cs.paddingLeft),pr:px(cs.paddingRight),pt:px(cs.paddingTop),pb:px(cs.paddingBottom),rad:px(cs.borderTopLeftRadius),depth:(()=>{let d=0;for(let p=e.parentElement;p&&p!==root;p=p.parentElement)d++;return d})()});
 }
 out.cards=cards;
 // 형제 간격: 자식 2개 이상인 부모에서 이웃한 보이는 자식 사이 세로·가로 간격
 const gaps=[];
 for(const p of [root,...root.querySelectorAll('*')]){
  if(!vis(p)||p.closest('svg')||p.children.length<2||p.children.length>60)continue;
  const kids=[...p.children].filter(k=>vis(k)&&!['absolute','fixed'].includes(getComputedStyle(k).position));if(kids.length<2)continue;
  const v=[],h=[];for(let i=1;i<kids.length;i++){const a=kids[i-1].getBoundingClientRect(),b=kids[i].getBoundingClientRect();if(b.top>=a.bottom-0.5)v.push(Math.round((b.top-a.bottom)*10)/10);else if(b.left>=a.right-0.5&&Math.abs(a.top-b.top)<a.height)h.push(Math.round((b.left-a.right)*10)/10)}
  if(v.length||h.length)gaps.push({p:sig(p),k:sig(kids[0]),n:kids.length,v:[...new Set(v)],h:[...new Set(h)],
   // 같은 줄 형제 높이·윗선
   rowH:(()=>{const rows=new Map();for(const k of kids){const r=k.getBoundingClientRect();const key=Math.round((r.top+r.bottom)/2/6);(rows.get(key)||rows.set(key,[]).get(key)).push(Math.round(r.height))}return [...rows.values()].filter(a=>a.length>1&&new Set(a).size>1).map(a=>[...new Set(a)].join('/'))})()});
 }
 out.gaps=gaps;
 // 글자 크기·줄간격 쓰임
 const fonts={};
 const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode()){const s=n.textContent.trim();if(s.length<1)continue;const e=n.parentElement;if(!e||!vis(e)||e.closest('svg'))continue;const cs=getComputedStyle(e);const k=px(cs.fontSize)+'/'+(cs.lineHeight==='normal'?'normal':px(cs.lineHeight));(fonts[k]||(fonts[k]={n:0,ex:sig(e)+' "'+s.slice(0,14)+'"'})).n++}
 out.fonts=fonts;
 out.hscroll=document.documentElement.scrollWidth>W+1?document.documentElement.scrollWidth:0;
 return JSON.stringify(out);
})()`;
const DUMP = `(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};const layers=[...document.querySelectorAll('.modal-backdrop,.rest-screen,[role=dialog]')].filter(vis).filter(l=>l.querySelector('button'));const root=layers.length?layers[layers.length-1]:document.querySelector('main')||document.body;return [...root.querySelectorAll('button,a,[role=button],input,select,summary,[data-modal]')].filter(vis).map(e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):'')+' ['+[...e.attributes].filter(a=>a.name.startsWith('data-')||a.name==='type'||a.name==='name').map(a=>a.name+'='+a.value.slice(0,30)).join(' ')+'] "'+(e.getAttribute('aria-label')||e.innerText||e.placeholder||'').trim().replace(/\\s+/g,' ').slice(0,30)+'"').join('\\n')})()`;

const results = [];
try {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${debug}/json/version`); break; } catch { await wait(250); } }
  const c = await connect(debug); await c.send('Page.enable'); await c.send('Runtime.enable');
  let errs = []; c.ws.addEventListener('message', ev => { try { const m = JSON.parse(ev.data); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0]); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200)); } catch {} });
  const base = `http://127.0.0.1:${port}/`;
  const list = SCREENS.filter(s => !ONLY || ONLY.test(s.name));
  for (const width of WIDTHS) {
    let mode = null;
    for (const sc of list) {
      errs = [];
      const want = (sc.mode || 'demo') + '|' + (sc.persona || '') + '|' + (sc.scale || '');
      // 화면마다 새로 불러서 앞 화면의 흔적이 남지 않게 한다(sc.keep 이면 이어서)
      if (!sc.keep || mode !== want) {
        await c.send('Emulation.setDeviceMetricsOverride', {width, height: sc.h || 900, deviceScaleFactor: 1, mobile: width < 650});
        const url = base + (sc.mode === 'coach' ? '?coach=demo' : '');
        { if (mode === null) { await c.send('Page.navigate', {url: base}); await wait(800); } await c.run(`(()=>{localStorage.clear();sessionStorage.clear();${process.env.FONT ? `localStorage.setItem('mylogue.fontScale','${process.env.FONT}');` : ''}${sc.mode === 'landing' ? '' : `sessionStorage.setItem('mylogue.demo','1');`}${sc.persona ? `sessionStorage.setItem('mylogue.demo.persona','${sc.persona}');` : ''}return 1})()`); }
        await c.send('Page.navigate', {url}); await wait(sc.mode === 'coach' ? 3000 : 2200);
        if (sc.scale) { await c.run(`(()=>{document.documentElement.style.fontSize='';return 1})()`); }
        mode = want;
      }
      let failed = '';
      for (const st of sc.steps || []) {
        try {
          if (typeof st === 'number') { await wait(st); continue; }
          if (st.startsWith('js:')) { await c.run(`(async()=>{const m=await import('/app-state.js');const $s=m.$s,$f=m.$f;${st.slice(3)};return 1})()`); await wait(450); continue; }
          if (st.startsWith('type:')) { const [, sel, val] = st.match(/^type:(.+?)=>(.*)$/); const ok = await c.run(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 0;e.focus();e.value=${JSON.stringify(val)};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); if (!ok) failed += ` [입력칸 없음 ${sel}]`; await wait(600); continue; }
          if (st.startsWith('text:')) { const t = st.slice(5); const ok = await c.run(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};const layers=[...document.querySelectorAll('.modal-backdrop,.rest-screen,[role=dialog]')].filter(vis);const root=layers.length?layers[layers.length-1]:document.body;const e=[...root.querySelectorAll('button,a,[role=button],summary,label')].filter(vis).find(b=>(b.innerText||b.getAttribute('aria-label')||'').replace(/\\s+/g,' ').includes(${JSON.stringify(t)}));if(!e)return 0;e.click();return 1})()`); if (!ok) failed += ` [글자 없음 ${t}]`; await wait(550); continue; }
          const ok = await c.run(`(()=>{const all=[...document.querySelectorAll(${JSON.stringify(st)})].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});const e=all[all.length-1];if(!e)return 0;e.click();return 1})()`);
          if (!ok) failed += ` [없음 ${st}]`; await wait(550);
        } catch (e) { failed += ` [오류 ${String(e.message).slice(0, 80)}]`; }
      }
      if (process.env.HTML) { console.log(`\n### ${sc.name} @${width}${failed}\n` + await c.run(`[...document.querySelectorAll(${JSON.stringify(process.env.HTML)})].map(e=>e.outerHTML.replace(/<svg[\\s\\S]*?<\\/svg>/g,'<svg/>').replace(/ (src|style|aria-[a-z]+|title|alt)="[^"]*"/g,'')).join('\\n----\\n')`)); continue; }
      if (flags.has('--dump')) { console.log(`\n### ${sc.name} @${width}${failed}\n` + await c.run(DUMP)); continue; }
      let census = {};
      try { census = JSON.parse(await c.run(CENSUS)); } catch (e) { failed += ` [조사 오류 ${String(e.message).slice(0, 120)}]`; }
      results.push({name: sc.name, group: sc.group || '', width, failed, errs: errs.slice(0, 5), ...census});
      if (!flags.has('--noshots')) { const shot = await c.send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: !!sc.full && !census.layerCount}); fs.writeFileSync(path.join(OUT, 'shots', `${sc.name}-${width}.png`), Buffer.from(shot.data, 'base64')); }
      if (failed || errs.length) process.stdout.write(`  ! ${sc.name}@${width}${failed} ${errs.slice(0, 2).join(' | ')}\n`);
    }
    process.stdout.write(`${width}: ${results.length}\n`);
  }
} finally { chrome.kill(); server.close(); }
if (!flags.has('--dump')) fs.writeFileSync(path.join(OUT, `census${ONLY ? '-part' : ''}.json`), JSON.stringify(results));
