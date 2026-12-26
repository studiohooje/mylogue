// 7.0.0 준비: 설치 앱(안드로이드·아이폰)은 저장 공간이 모자라면 OS가 웹뷰 저장소(localStorage)를 지울 수 있다.
// 그래서 기록(mylogue.v1, 계정별 포함)을 앱 전용 파일에도 한 벌 더 적어 두고, 앱이 켜질 때 localStorage에서
// 사라진 것만 되살린다. 웹은 브라우저에 '지우지 말아 달라'(persist)만 요청한다.
// (기록 저장소 rec-store를 거친) 지우기도 파일에 그대로 따라가서, 일부러 지운 기록이 되살아나지 않는다.
import {recStore, onRecChange, REC_KEY as KEY} from './rec-store.js';
const DIR = 'mylogue-mirror';
const fileOf = key => `${DIR}/${encodeURIComponent(key)}.json`;
const keyOf = name => decodeURIComponent(String(name).replace(/\.json$/, ''));

export function mirrorTarget(C = globalThis.Capacitor) {
  if (!C?.isNativePlatform?.() || !C.isPluginAvailable?.('Filesystem')) return null;
  return C.registerPlugin('Filesystem');
}

// 설치 앱: 앱이 켜질 때 한 번. 파일에는 있는데 localStorage에 없는 기록만 되살린다(있는 건 절대 덮지 않음).
export async function restoreMirror({fs = mirrorTarget(), storage = recStore, timeoutMs = 2000} = {}) {
  if (!fs || !storage) return [];
  let late = false; // 6.10.5 덱스 5차 06: 시간이 지나 포기한 뒤 늦게 온 사본이 그새 쓴 새 기록을 덮지 않게
  const work = (async () => {
    let files = [];
    try { files = (await fs.readdir({path: DIR, directory: 'DATA'})).files || []; } catch { return []; }
    const back = [];
    for (const f of files) {
      const key = keyOf(f.name || f);
      if (!KEY.test(key) || storage.getItem(key) != null) continue;
      try {
        const {data} = await fs.readFile({path: fileOf(key), directory: 'DATA', encoding: 'utf8'});
        if (typeof data === 'string' && data.startsWith('{') && !late && storage.getItem(key) == null) { JSON.parse(data); storage.setItem(key, data); back.push(key); }
      } catch (e) { console.warn('기록 사본을 되살리지 못했어요', key, e); }
    }
    return back;
  })();
  return Promise.race([work, new Promise(r => setTimeout(() => { late = true; r([]); }, timeoutMs))]);
}

// 설치 앱: 기록을 쓰거나 지울 때마다(이 탭에서) 파일도 따라가게 한다(잠깐 모아서 마지막 것만 씀).
let started = false;
export function startMirror({fs = mirrorTarget(), storage = recStore, subscribe = onRecChange, delay = 800} = {}) {
  if (!fs || !storage || started) return false;
  started = true;
  const pending = new Map(); let timer = 0;
  const flush = async () => {
    timer = 0; const jobs = [...pending]; pending.clear();
    for (const [key, val] of jobs) {
      try {
        if (val == null) await fs.deleteFile({path: fileOf(key), directory: 'DATA'}).catch(() => {});
        else await fs.writeFile({path: fileOf(key), data: val, directory: 'DATA', encoding: 'utf8', recursive: true});
      } catch (e) { console.warn('기록 사본을 적지 못했어요', key, e); }
    }
  };
  const queue = (key, val) => { pending.set(key, val); if (!timer) timer = setTimeout(flush, delay); };
  // 6.10.5 덱스 5차 05: 지우기는 모으지 않고 바로 — 로그아웃 직후 새로고침해도 지운 기록이 사본에서 되살아나지 않게
  subscribe((k, raw, remote) => { if (remote || !KEY.test(k)) return; if (raw == null) { pending.delete(k); fs.deleteFile({path: fileOf(k), directory: 'DATA'}).catch(() => {}); } else queue(k, raw); });
  globalThis.addEventListener?.('visibilitychange', () => { if (globalThis.document?.visibilityState === 'hidden' && timer) { clearTimeout(timer); flush(); } });
  // 처음 켤 때 지금 있는 기록도 한 벌 적어 둔다
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (KEY.test(k)) queue(k, storage.getItem(k)); }
  return true;
}
export function _resetMirror() { started = false; }

// 웹: 브라우저에 이 사이트 저장소를 지우지 말아 달라고 요청(조용히, 거절돼도 그만)
export function askPersist(nav = globalThis.navigator) { try { nav?.storage?.persist?.().catch?.(() => {}); } catch {} }
