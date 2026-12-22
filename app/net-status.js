// 5.13.59 대표님(4차 전수검사 F-10·F-27)
// ① 열어 둔 앱(홈 화면 앱이 며칠 살아 있는 경우)은 새 버전을 스스로 받지 않았다 → 앱으로 돌아올 때 서버의 버전을 확인해
//    다르면 화면 아래에 '새 버전이 있어요 · 새로 열기' 한 줄. 누르면 새로 연다(서비스워커는 서버를 먼저 보므로 새 파일을 받음).
// ② 인터넷이 끊기면 '오프라인' 한 줄(기록은 이 기기에 저장되고 연결되면 보내요).
// 이 파일은 app.js를 import하지 않는다.
import {APP_VERSION} from './install.js';

const doc = globalThis.document;
const GAP = 10 * 60_000; // 10분에 한 번만 확인
let lastCheck = 0, bar = null;

export const newerVersion = (text, mine = APP_VERSION) => { const m = /APP_VERSION\s*=\s*'([\d.]+)'/.exec(String(text || '')); return m && m[1] !== mine ? m[1] : ''; };

function band(kind, html, onClick){
  if(!doc?.body || (!html && !bar)) return; // 6.2.14 띄울 게 없을 땐 빈 띠를 만들지 않음(빈 띠가 휴식 끝 알림을 화면 가득 늘였음)
  if(!bar){ bar = doc.createElement('div'); bar.className = 'net-band'; bar.setAttribute('role', 'status'); doc.body.appendChild(bar); }
  if(!html){ if(bar.dataset.kind === kind){ bar.hidden = true; bar.dataset.kind = ''; } return; }
  if(bar.dataset.kind === 'update' && kind === 'offline') return; // 새 버전 안내가 먼저
  bar.dataset.kind = kind; bar.hidden = false; bar.innerHTML = html;
  bar.querySelector('button')?.addEventListener('click', onClick, {once: true});
}

export async function checkVersion({force = false} = {}){
  if(!force && Date.now() - lastCheck < GAP) return '';
  if(globalThis.navigator?.onLine === false || !globalThis.location?.protocol?.startsWith('http')) return '';
  lastCheck = Date.now();
  try{
    const r = await fetch(`./install.js?check=${Date.now()}`, {cache: 'no-store'});
    if(!r.ok) return '';
    const v = newerVersion(await r.text()); if(!v) return '';
    try{ (await navigator.serviceWorker?.getRegistration?.())?.update?.(); }catch{}
    band('update', `<span>새 버전(${v})이 있어요</span><button type="button" class="button">새로 열기</button>`, () => location.reload());
    return v;
  }catch{ return ''; }
}

if(doc?.addEventListener && globalThis.window){
  const net = () => band('offline', navigator.onLine === false ? '<span>오프라인이에요 · 기록은 이 기기에 저장되고 연결되면 보내요</span>' : '');
  doc.addEventListener('visibilitychange', () => { if(doc.visibilityState === 'visible'){ checkVersion(); net(); } }); // 카메라 등으로 나가 있는 사이 'online'을 놓쳐도 돌아오면 다시 맞춤
  setTimeout(() => checkVersion({force: true}), 20_000); // 켠 뒤 한 번
  globalThis.addEventListener?.('offline', () => setTimeout(net, 3000)); globalThis.addEventListener?.('online', net); // 와이파이↔데이터 전환 같은 잠깐 끊김엔 안 띄움
  if(navigator.onLine === false) setTimeout(net, 1500);
}
