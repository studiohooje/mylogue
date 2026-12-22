// 6.0.2 대표님(시안): 아일로그를 식단·운동·수치 대화로 나눈다. 대화는 한 줄로 저장하고 줄마다 topic을 붙여 골라 보여 준다.
// 이 파일은 app.js를 import하지 않는다.
import {lastSessions} from './quick-entry.js';
import {isAssisted} from './domain.js';
import {nextSetGoal, stepFor} from './insight-engine.js';
import {variantGroups, cleanVariant, variantLabel} from './muscle-load.js';

export const TOPICS = [['meal', '식단'], ['gym', '운동'], ['body', '수치']];
const OF_CARD = {meal: 'meal', workout: 'gym', body: 'body'};
export const topicOf = m => m?.topic || 'meal';
// 답에 담긴 기록이 모두 한 주제면 그 주제, 섞였거나 없으면 null(묻던 칸에 둔다)
export function cardTopic(cards = []) { const t = [...new Set(cards.map(c => OF_CARD[c.type]).filter(Boolean))]; return t.length === 1 ? t[0] : null; }
const guess = t => /체중|몸무게|인바디|체지방|골격근/.test(t) ? 'body' : /운동|세트|벤치|스쿼트|데드|프레스|풀업|하체|머신|유산소|러닝/.test(t) ? 'gym' : 'meal';
// 나누기 전에 쌓인 대화: 답의 기록을 보고, 없으면 물은 말로 정한다. 물음과 답은 늘 같은 칸
export function assignTopics(msgs = []) {
 let turn = [];
 const close = () => { if (!turn.length) return; const t = turn.find(m => m.topic)?.topic || cardTopic(turn.flatMap(m => m.cards || [])) || guess(turn.filter(m => m.role === 'user').map(m => m.text || '').join(' ')); for (const m of turn) m.topic ||= t; turn = []; };
 for (const m of msgs) { if (m.role === 'user') close(); turn.push(m); }
 close(); return msgs;
}
// 주제마다 최근 max개씩(한 주제를 많이 써도 다른 주제 대화가 밀려나지 않게)
export function trimChat(msgs, max) { const n = {}; return msgs.reduceRight((out, m) => { const t = topicOf(m); n[t] = (n[t] || 0) + 1; if (n[t] <= max) out.unshift(m); return out; }, []); }

const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const n1 = v => String(Math.round(Number(v) * 10) / 10);
const unitOf = u => u === 'level' ? '단계' : u === 'lb' ? 'lb' : 'kg';
// 기구 사진 답: 이름은 AI가, 무게는 앱이 내 기록으로 계산한다
export function machineMsg(db, today, machine, ex) {
 const sure = machine.confidence === 'high', name = machine.name, how = (machine.how || []).slice(0, 2);
 const head = sure ? `${name}예요.`.replace(/([가-힣])예요/, (_, c) => (c.charCodeAt(0) - 0xac00) % 28 ? `${c}이에요` : `${c}예요`) : `${name} 같아요. 다르면 다시 찍어 주세요.`;
 const tail = how.length ? `\n\n${how.join('\n')}` : '';
 if (!ex) return {text: `${head} 앱에 있는 종목과 이어지지 않아서 무게는 추천하지 못했어요.${tail}`};
 const last = lastSessions(db, {exerciseId: ex.key, machineId: '', date: today}, 1)[0], sets = (last?.sets || []).filter(s => s.type !== '웜업' && Number(s.weight) > 0);
 if (!sets.length) return {text: `${head}\n${ex.name} 기록이 아직 없어요. 12번을 편하게 할 수 있는 가벼운 무게로 시작해 보세요.${tail}`, start: {key: ex.key, name: ex.name}, ...gripOffer(ex)};
 const pain = !!db.checkins?.[today]?.pain, g = nextSetGoal(sets, {assisted: isAssisted({name: ex.name, exerciseId: ex.key}), hold: pain, step: stepFor(db, {exerciseId: ex.key, name: ex.name, unit: sets[0].unit || 'kg'})}), u = unitOf(g.unit);
 const did = `${last.date === today ? '오늘 앞서' : `지난번 ${md(last.date)}에`} ${ex.name} ${n1(g.lastWeight)}${u}로 ${g.lastReps.join('·')}회 했어요.`;
 const now = pain ? `오늘 통증을 적어 두셔서 무게는 올리지 않을게요. ${n1(g.weight)}${u} 이하로, 아프면 멈추세요.` : g.up ? (g.weight == null ? `모두 12회를 채웠으니 이번엔 이 기구에서 한 칸 올려서 10~12회 해 봐요.` : `모두 12회를 채웠으니 이번엔 한 칸 올려 ${n1(g.weight)}${u}로 10~12회 해 봐요.`) : `이번엔 같은 ${n1(g.weight)}${u}로 ${g.reps}회를 노려 봐요.`;
 return {text: `${head}\n${did}\n${now}${tail}`, start: {key: ex.key, name: ex.name, weight: g.weight, reps: g.reps, unit: g.unit}, ...gripOffer(ex)};
}

// 6.3.1 기구 다음 단계 '그립 찍기': 이 종목에 고를 방식(그립·잡는 법·발 위치)이 있을 때만
export function gripOptions(ex){ return variantGroups({exerciseId: ex.key}).filter(g => g.dim !== '기구').flatMap(g => g.options.map(o => [o.id, o.label, g.dim])); }
export function gripOffer(ex){ const o = gripOptions(ex); if (!o.length) return {}; return {grip: {key: ex.key, name: ex.name, label: o.every(x => /발/.test(x[2])) ? '발 위치 찍기' : '그립 찍기'}}; }
// 그립 사진 답: 그립 이름·근육·자세는 AI가, 그 그립의 지난 무게와 오늘 무게는 앱이 내 기록으로
export function gripMsg(db, today, grip, ex){
 const v = cleanVariant((grip.ids || []).join('+'), {exerciseId: ex.key}), label = variantLabel(v, {exerciseId: ex.key}) || grip.label;
 const head = `${label}${grip.confidence === 'high' ? '로 잡으셨어요.' : '로 보여요. 다르면 다시 찍어 주세요.'}${grip.muscles?.length ? ` ${grip.muscles.join('·')}에 더 들어가요.` : ''}`;
 const cues = (grip.cues || []).slice(0, 2), tail = cues.length ? `\n\n${cues.join('\n')}` : '';
 let last = null;
 for (const w of [...(db.workouts || [])].filter(w => !w.planned && !w.rest && w.date <= today).sort((a, b) => b.date.localeCompare(a.date))) {
  const sets = (w.exercises || []).filter(e => e.exerciseId === ex.key && (e.variant || '') === v).flatMap(e => (e.sets || []).filter(s => s.type !== '웜업' && s.completed !== false && Number(s.weight) > 0));
  if (sets.length) { last = {date: w.date, sets}; break; }
 }
 if (!last) return {text: `${head}\n이 그립으로 한 ${ex.name} 기록은 아직 없어요. 평소보다 한두 칸 가볍게 시작해 보세요.${tail}`, start: {key: ex.key, name: ex.name, variant: v}};
 const pain = !!db.checkins?.[today]?.pain, g = nextSetGoal(last.sets, {hold: pain, step: stepFor(db, {exerciseId: ex.key, name: ex.name, unit: last.sets[0].unit || 'kg'})}), u = unitOf(g.unit);
 const did = `이 그립으로는 ${md(last.date)}에 ${n1(g.lastWeight)}${u}로 ${g.lastReps.join('·')}회 했어요.`;
 const now = pain ? `오늘 통증을 적어 두셔서 무게는 올리지 않을게요.` : g.up ? (g.weight == null ? '이번엔 한 칸 올려서 10~12회 해 봐요.' : `이번엔 한 칸 올려 ${n1(g.weight)}${u}로 10~12회 해 봐요.`) : `이번엔 같은 ${n1(g.weight)}${u}로 ${g.reps}회를 노려 봐요.`;
 return {text: `${head}\n${did}\n${now}${tail}`, start: {key: ex.key, name: ex.name, variant: v, weight: g.weight, reps: g.reps, unit: g.unit}};
}

// 6.3.1 다음 식사 코칭(대화): 다음 끼니 시각과, 앱이 계산한 숫자(남은 양·오늘 운동)만 AI에 사실로 준다
const p2 = n => String(n).padStart(2, '0'), dstr = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export function nextMealSlot(now = new Date()) {
 const h = now.getHours() + now.getMinutes() / 60, at = (label, hh, mm, plus = 0) => { const d = new Date(now); d.setDate(d.getDate() + plus); return {label, date: dstr(d), time: `${p2(hh)}:${p2(mm)}`}; };
 return h < 10.5 ? at('점심', 12, 30) : h < 16.5 ? at('저녁', 18, 30) : h < 20.5 ? at('간식', 21, 0) : at('내일 아침', 8, 0, 1);
}
export const PLACES = [['home', '집밥'], ['store', '편의점'], ['out', '외식'], ['delivery', '배달']];
export function mealFacts(db, today, remain, slot) {
 const r0 = v => Math.round(Number(v) || 0), lines = [`다음 끼니: ${slot.label} (${slot.date} ${slot.time})`];
 lines.push(remain && remain.kcal != null ? `오늘 남은 양(예정 식사·약속 몫 뺌): 약 ${r0(remain.kcal)}kcal, 단백질 ${r0(remain.protein)}g` : '오늘 목표가 없어요(양은 보통 한 끼로)');
 const ws = (db.workouts || []).filter(w => w.date === today && !w.planned && !w.rest && w.status !== 'planned');
 const ex = ws.flatMap(w => w.exercises || []), parts = [...new Set(ex.filter(e => e.kind !== 'cardio').map(e => e.part).filter(p => p && p !== '기타'))], cardio = ex.filter(e => e.kind === 'cardio').map(e => e.name);
 lines.push(ex.length ? `오늘 운동: ${[parts.length ? `근력 ${parts.join('·')}` : '', cardio.length ? `유산소 ${cardio.slice(0, 2).join('·')}` : ''].filter(Boolean).join(' / ')}` : '오늘 운동: 없음');
 return lines.join('\n');
}
