// 4.29.x AI 비용 알림 — 슈퍼관리자용(대표님 2026-11-25: 정해 둔 금액을 넘으면 알림).
// AI 서버의 '서비스 전체 사용 금액' 장부(실제 사용량으로 보정)를 'me'로 받아, 이번 달 알림 기준의 70%·90%·100%와
// 오늘 상한 도달을 오른쪽 위 종 알림에 띄운다. 실제 청구서와 조금 다를 수 있다(정확한 금액은 각 회사 콘솔의 이메일 알림이 기준).
// 서버를 부르는 건 한 시간에 한 번까지(기기에 저장), 화면을 그리는 중에는 절대 부르지 않는다(반복 호출 방지).
// 이 파일은 app.js를 import하지 않는다.
import {scopedKey} from './storage-scope.js';

const INFO = 'mylogue.costInfo', SEEN = 'mylogue.costSeen', TTL = 60 * 60_000;
const get = k => { try { return JSON.parse(globalThis.localStorage?.getItem(scopedKey(k)) || 'null'); } catch { return null; } };
const put = (k, v) => { try { globalThis.localStorage?.setItem(scopedKey(k), JSON.stringify(v)); } catch {} };
const won = v => `${Math.round(Number(v) || 0).toLocaleString('ko-KR')}원`;

export const costInfo = () => get(INFO)?.global || null;
// fetchMe: () => Promise<me 응답>. 한 시간 안에 받은 게 있으면 부르지 않는다(force면 다시).
export async function refreshCostInfo(fetchMe, {now = Date.now(), force = false} = {}) {
  const c = get(INFO);
  if (!force && c && now - Number(c.at || 0) < TTL) return c.global || null;
  const me = await fetchMe();
  if (!me?.global) return null;
  put(INFO, {at: now, global: me.global});
  return me.global;
}
// 장부 → 알림 항목(종 알림 모양). 확인한 단계는 다시 띄우지 않는다.
export function costItems(g = costInfo(), {seen = new Set(get(SEEN) || [])} = {}) {
  if (!g) return [];
  const out = [], month = String(g.month || ''), day = String(g.day || '');
  const alert = Number(g.alertWon) || Number(g.monthlyCap) || 0, used = Number(g.monthWon) || 0;
  if (alert > 0) {
    const pct = used / alert, level = pct >= 1 ? 100 : pct >= 0.9 ? 90 : pct >= 0.7 ? 70 : 0;
    if (level) out.push({key: `cost:${month}:${level}`, kind: 'cost', id: `${month}:${level}`, title: level === 100 ? `이번 달 AI 비용이 알림 기준(${won(alert)})을 넘었어요` : `이번 달 AI 비용이 알림 기준의 ${level}%예요`, sub: `마이로그 장부 ${won(used)} / ${won(alert)} · 실제 청구는 각 회사 콘솔에서 확인`, at: Date.now()});
  }
  const dCap = Number(g.dailyCap) || 0, dUsed = Number(g.dayWon) || 0;
  if (dCap > 0 && dUsed >= dCap * 0.999) out.push({key: `cost:${day}:day`, kind: 'cost', id: `${day}:day`, title: '오늘 AI 사용 상한에 닿아 AI가 멈췄어요', sub: `오늘 ${won(dUsed)} / 상한 ${won(dCap)} · 내일 다시 열려요`, at: Date.now()});
  /* 6.2.8 오류 자동 수집: 오늘 새로 생긴 오류가 있으면 종 알림 한 줄(내용은 설정의 AI 사용 줄 아래) */
  const e = g.errors; if (e?.newToday > 0) out.push({key: `err:${e.day}:${e.newToday}`, kind: 'cost', label: '오류', id: `${e.day}:err`, title: `오늘 사용자 화면에서 새 오류 ${e.newToday}가지가 났어요`, sub: String(e.rows?.find(r => r.day === e.day)?.msg || '').slice(0, 60), at: Date.now()});
  /* 6.12.0 메잇로그 사진 저장 공간: 다 차면 모두가 사진을 못 올린다 */
  const st = g.store, full = st?.cap > 0 ? st.used / st.cap : 0, sl = full >= 1 ? 100 : full >= 0.9 ? 90 : full >= 0.7 ? 70 : 0;
  if (sl) out.push({key: `store:${sl}`, kind: 'cost', label: '저장 공간', id: `store:${sl}`, title: sl === 100 ? '사진 저장 공간이 꽉 차서 메잇로그에 사진을 못 올려요' : `메잇로그 사진 저장 공간이 ${sl}% 찼어요`, sub: `${(st.used / 1e9).toFixed(1)}GB / ${(st.cap / 1e9).toFixed(1)}GB`, at: Date.now()});
  /* 플러스 숨은 하루 한도를 넘은 사람: '풀어 주기'(그날 그 기능 횟수 0으로) */
  const OVER = {photo: '사진 기록', parse: '말로 기록', recipe: '레시피 영양 계산'};
  for (const o of (Array.isArray(g.overs) ? g.overs : [])) out.push({key: `over:${o.uid}:${o.day}:${o.feature}`, kind: 'over', id: `${o.uid}:${o.day}:${o.feature}`, uid: o.uid, day: o.day, feature: o.feature, target: o.uid, title: `${o.email || '이름 없는 계정'}님이 ${o.day.slice(5).replace('-', '/')} ${OVER[o.feature] || 'AI'} ${o.n}번`, sub: '평소보다 아주 많이 써서 멈췄어요 · 확인 후 풀어 주세요', at: Number(o.at) || Date.now()});
  return out.filter(x => !seen.has(x.key));
}
export function markCostSeen(key) { const s = get(SEEN) || []; if (!s.includes(key)) put(SEEN, [...s, key].slice(-24)); }
// 설정 화면 한 줄
export function costLineHTML(g = costInfo(), esc = s => s) {
  if (!g) return '<p class="hint">AI 사용 금액: 아직 받은 정보가 없어요(AI 서버 연결 뒤 한 시간마다 확인).</p>';
  const alert = Number(g.alertWon) || Number(g.monthlyCap) || 0;
  return `<p class="hint cost-line">이번 달 AI 사용(마이로그 장부) <b>${esc(won(g.monthWon))}</b>${alert ? ` / 알림 기준 ${esc(won(alert))}(${Math.round((Number(g.monthWon) || 0) / alert * 100)}%)` : ''} · 오늘 ${esc(won(g.dayWon))}${g.dailyCap ? ` / 상한 ${esc(won(g.dailyCap))}` : ''}. 실제 청구는 각 회사 콘솔 기준이에요.</p>${errListHTML(g.errors, esc)}`;
}

// 6.2.8 최근 7일 오류(많이 난 순) — 운영자 설정 화면
function errListHTML(e, esc){
  if (!e) return '';
  if (!e.rows?.length) return '<p class="hint">최근 7일 사용자 화면 오류: 없음</p>';
  return `<details class="hint"><summary>최근 7일 사용자 화면 오류 ${e.rows.length}가지</summary><ul>${e.rows.map(r => `<li>${esc(String(r.v || ''))} · ${esc(String(r.page || '-'))} · ${esc(String(r.msg || ''))} <b>${Number(r.n) || 1}번</b>${r.stack ? `<br><small>${esc(String(r.stack))}</small>` : ''}</li>`).join('')}</ul></details>`;
}
