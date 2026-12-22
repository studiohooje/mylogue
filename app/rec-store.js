// 7.0.0 준비(전체 검사 🟠 '1~2년 쓰면 저장이 막힘'): 기록 본체(mylogue.v1, 계정별 포함)를 localStorage(약 5MB)에서
// IndexedDB(용량이 훨씬 큼)로 옮긴다. 앱 코드는 지금처럼 동기(getItem/setItem)로 쓰고, 이 층이 메모리 사본 + IndexedDB에 적는다.
// - IndexedDB를 못 쓰거나 bootRecStore()를 부르기 전(시험 등)이면 모든 일을 localStorage에 그대로 넘긴다(예전과 똑같음).
// - 여러 탭: 쓴 탭이 BroadcastChannel로 새 내용을 알리고, 받은 탭은 메모리 사본만 바꾼다(그러면 store.js isStale이 알아챈다).
// - 옮길 때 localStorage 쪽은 IndexedDB에 적힌 걸 다시 읽어 확인한 뒤에만 지운다.
// 이 파일은 app.js를 import하지 않는다.
import {kvSet, kvGet, kvEntries} from './kv-store.js';

export const REC_KEY = /^mylogue\.v1(\.user\..+)?$/;
const P = 'rec:';
const ls = () => globalThis.localStorage;
let on = false;                       // IndexedDB 모드
const cache = new Map();              // key → {raw, t}
const subs = new Set();               // (key, raw|null, remote) => void
let chan = null, seq = 0;
const stamp = () => Date.now() * 1000 + (seq = (seq + 1) % 1000);
const emit = (k, raw, remote) => { for (const f of subs) { try { f(k, raw, remote); } catch (e) { console.warn(e); } } };

export const recMode = () => (on ? 'idb' : 'ls');
export function onRecChange(fn) { subs.add(fn); return () => subs.delete(fn); }

function put(k, raw, t) {
  const cur = cache.get(k);
  if (cur && cur.t > t) return false;      // 더 새 것이 이미 있으면 무시
  if (raw == null) cache.set(k, {raw: null, t}); else cache.set(k, {raw, t});
  return true;
}
const write = (k, raw, t) => Promise.resolve(kvSet(P + k, {raw, t})).then(ok => { if (ok == null) console.warn('기록을 IndexedDB에 적지 못했어요', k); return ok; });

// 앱이 켜질 때 한 번(첫 load() 전에). 되돌려 주는 값: 'idb' | 'ls'
// merge(지금 raw, 옛 raw) → {raw, added}: 옛 버전 탭이 옮긴 뒤에 쓴 기록을 합칠 때(app.js가 넘김)
export let mergedOnBoot = 0;
export async function bootRecStore({timeoutMs = 4000, merge} = {}) {
  if (on) return 'idb';
  let merged = 0;
  const work = (async () => {
    const rows = await kvEntries(P);
    if (!rows) return 'ls';
    for (const [key, v] of rows) if (v && typeof v === 'object') put(key.slice(P.length), v.raw ?? null, Number(v.t) || 0);
    // localStorage에 남은 기록을 옮긴다
    const keys = []; try { for (let i = 0; i < ls().length; i++) { const k = ls().key(i); if (k && REC_KEY.test(k)) keys.push(k); } } catch {}
    for (const k of keys) {
      const raw = ls().getItem(k); if (raw == null) continue;
      const have = cache.get(k);
      if (have && have.raw != null) {
        // 옮긴 뒤에 옛 버전 탭이 localStorage에 또 쓴 경우: 지우지 않고 따로 보관(되살릴 수 있게)
        if (raw !== have.raw) {
          if (!(await kvSet(`rec-orphan:${k}:${Date.now()}`, raw))) continue;
          // 6.3.1: 보관만 하면 아무도 모른다 → 지금 기록에 없는 것만 더한다(지우거나 덮지 않음). 보관본은 그대로 둔다.
          try {
            const r = merge?.(have.raw, raw);
            if (r && r.added > 0 && typeof r.raw === 'string') { const t = stamp(); if (await kvSet(P + k, {raw: r.raw, t})) { put(k, r.raw, t); merged += r.added; } }
          } catch (e) { console.warn('옛 화면 기록 합치기 실패', e); }
        }
        ls().removeItem(k); continue;
      }
      const t = stamp();
      if (!(await kvSet(P + k, {raw, t}))) return 'ls';
      const back = await kvGet(P + k);
      if (!back || back.raw !== raw) return 'ls';
      put(k, raw, t); ls().removeItem(k);
    }
    return 'idb';
  })();
  const mode = await Promise.race([work, new Promise(r => setTimeout(() => r('ls'), timeoutMs))]).catch(() => 'ls');
  if (mode !== 'idb') { cache.clear(); return 'ls'; }   // 반쯤 옮긴 건 그대로 localStorage에 남아 있다
  on = true; mergedOnBoot = merged;
  try {
    chan = new globalThis.BroadcastChannel('mylogue-rec');
    chan.onmessage = e => { const {k, raw, t} = e.data || {}; if (REC_KEY.test(String(k)) && put(k, raw ?? null, t)) emit(k, raw ?? null, true); };
  } catch {}
  return 'idb';
}

// localStorage와 같은 모양. 기록 키만 가로채고 나머지는 localStorage로.
export const recStore = {
  getItem(k) { k = String(k); if (on && REC_KEY.test(k)) return cache.get(k)?.raw ?? null; return ls().getItem(k); },
  setItem(k, v) {
    k = String(k); v = String(v);
    if (!(on && REC_KEY.test(k))) { ls().setItem(k, v); if (REC_KEY.test(k)) emit(k, v, false); return; }
    const t = stamp(); put(k, v, t); write(k, v, t); try { chan?.postMessage({k, raw: v, t}); } catch {} emit(k, v, false);
  },
  removeItem(k) {
    k = String(k);
    if (!(on && REC_KEY.test(k))) { ls().removeItem(k); if (REC_KEY.test(k)) emit(k, null, false); return; }
    const t = stamp(); put(k, null, t); write(k, null, t); try { chan?.postMessage({k, raw: null, t}); } catch {} emit(k, null, false);
  },
  get length() { return this.keys().length; },
  key(i) { return this.keys()[i] ?? null; },
  keys() {
    const out = []; try { for (let i = 0; i < ls().length; i++) out.push(ls().key(i)); } catch {}
    if (on) for (const [k, v] of cache) if (v.raw != null && !out.includes(k)) out.push(k);
    return out;
  },
};

// 시험용: 처음 상태로
export function _resetRecStore() { on = false; cache.clear(); subs.clear(); try { chan?.close(); } catch {} chan = null; }
