import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {LOGS} from '../log-nav.js';
// 폰 맨 위 줄(theme-color)과 앱 머리(--t-top)가 늘 같은 색이어야 끊겨 보이지 않는다
test('네 로그의 폰 상태 줄과 머리 색이 같다',()=>{const css=fs.readFileSync(new URL('../aurora-theme.css',import.meta.url),'utf8');
 for(const [k,sel] of [['my','html'],['coach','html.coach-theme'],['mate','html.t-mate'],['dial','html.t-dial']])assert.ok(css.includes(`${sel}{--t-top:${LOGS[k].bar};`),k)});
