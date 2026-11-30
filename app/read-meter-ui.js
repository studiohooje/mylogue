// 5.13.27 관리자 화면: 서버 읽기 계수기(사용자·기기별 오늘 읽은 수). 이 파일은 app.js를 import하지 않는다.
import {TAG_LABEL, meterTotal} from './read-meter.js';
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const n = v => Number(v || 0).toLocaleString('ko-KR');
const parts = c => Object.entries(c || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${h(TAG_LABEL[k] || k)} ${n(v)}`).join(' · ');
export function readMeterHTML(st = null, mine = {c: {}}){
  const rows = st?.rows || [], sum = rows.reduce((a, r) => a + (r.total || 0), 0);
  const list = st?.loading ? '<p class="hint">불러오는 중…</p>' : st?.err ? `<p class="hint">${h(st.err)}</p>`
    : rows.length ? `<ul class="audit-list">${rows.map(r => `<li><b>${h(r.email)} · ${h(r.label)}</b> <span class="tnum">${n(r.total)}건</span><small>${parts(r.c)}</small></li>`).join('')}</ul><p class="hint">모두 합쳐 ${n(sum)}건 · 하루 무료 50,000건</p>`
    : st ? '<p class="hint">오늘 올라온 숫자가 아직 없어요.</p>' : '';
  return `<section class="section card read-meter"><h3>서버 읽기(오늘)</h3><p class="hint">이 기기 ${n(meterTotal(mine.c))}건${Object.keys(mine.c || {}).length ? ` · ${parts(mine.c)}` : ''}</p>${list}<button type="button" class="secondary" data-alog-meter>${st ? '다시 보기' : '모든 기기 보기'}</button></section>`;
}
