// 6.0.2 대표님(시안): 다이얼로그를 식단·운동·수치 대화로 나눈다. 대화는 한 줄로 저장하고 줄마다 topic을 붙여 골라 보여 준다.
// 이 파일은 app.js를 import하지 않는다.
import {lastSessions} from './quick-entry.js';
import {isAssisted} from './domain.js';
import {nextSetGoal} from './insight-engine.js';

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
 if (!sets.length) return {text: `${head}\n${ex.name} 기록이 아직 없어요. 12번을 편하게 할 수 있는 가벼운 무게로 시작해 보세요.${tail}`, start: {key: ex.key, name: ex.name}};
 const pain = !!db.checkins?.[today]?.pain, g = nextSetGoal(sets, {assisted: isAssisted({name: ex.name, exerciseId: ex.key}), hold: pain}), u = unitOf(g.unit);
 const did = `${last.date === today ? '오늘 앞서' : `지난번 ${md(last.date)}에`} ${ex.name} ${n1(g.lastWeight)}${u}로 ${g.lastReps.join('·')}회 했어요.`;
 const now = pain ? `오늘 통증을 적어 두셔서 무게는 올리지 않을게요. ${n1(g.weight)}${u} 이하로, 아프면 멈추세요.` : g.up ? `모두 12회를 채웠으니 이번엔 ${n1(g.weight)}${u}로 10~12회 해 봐요.` : `이번엔 같은 ${n1(g.weight)}${u}로 ${g.reps}회를 노려 봐요.`;
 return {text: `${head}\n${did}\n${now}${tail}`, start: {key: ex.key, name: ex.name, weight: g.weight, reps: g.reps, unit: g.unit}};
}
