// 6.0.2 아래 메뉴는 화면을 다시 그려도 지우지 않는다 / 같은 뜻의 단추는 한 모양
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('아래 메뉴는 화면 본문과 따로 그린다',()=>{const a=r('app.js');assert.match(a,/function paintNav\(/);assert.match(a,/paintNav\(navNow\)/);assert.doesNotMatch(a,/\$\{\$s\.nav\(\)\}/)});
test('카메라 버튼에 이모지를 쓰지 않는다',()=>assert.doesNotMatch(r('snap-camera.js'),/>(✕|⚡|🖼)</));
test('대화 입력 중 자판이 올라왔을 때만 입력칸을 자판에 붙인다',async()=>{const {chatKeyboard}=await import('../keyboard.js');const chat={closest:()=>({})},other={closest:()=>null};assert.equal(chatKeyboard(900,560,chat),true);assert.equal(chatKeyboard(900,840,chat),false);assert.equal(chatKeyboard(900,560,other),false);assert.equal(chatKeyboard(900,560,null),false)});
test('화면이 밀려 들어올 때 페이지 폭이 넓어지지 않는다(메뉴가 화면 밖으로 나가던 원인)',()=>assert.match(r('aurora-motion.css'),/html,body\{overflow-x:clip\}/));
