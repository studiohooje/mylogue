import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import {packageApk} from './package-apk.mjs';import {dedupeBrandRows} from './food-dedupe.js';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'dist');await fs.rm(out,{recursive:true,force:true});await fs.mkdir(path.join(out,'vendor','core'),{recursive:true});await fs.mkdir(path.join(out,'vendor','lang'),{recursive:true});
for(const f of ['app-check.js','set-tip.js','rec-store.js','store-mirror.js','motion.js','dial-topic.js','gesture.js','boot-msg.js','shots.js','voice-input.js','set-fx.js','serving-size.js','food-match.js','food-pick.js','mate-meal.js','meal-fix.js','milo-float.js','day-reset.js','plan-alts.js','pr-mark.js','day-plan.js','muscle-load.js','pilates-coach.js','muscle-shares-data.js','net-status.js','billing.js','guest-merge.js','briefing.js','superset.js','superset-ui.js','extras.js','log-nav.js','log-intro.js','photo-use.js','exercise-guide.js','workout-rotation.js','push.js','push-config.js','diet-safety.js','mate-react.js','mate-past.js','plus-hub.js','read-meter.js','read-meter-ui.js','insight-engine.js','plan-sheet.js','mate-dash.js','rest-rules.js','rest-screen.js','scan-fx.js','kv-store.js','meal-rank.js','food-register.js','meal-when.js','workout-plan.js','maintenance.js','templates-data.js','pilates-moves-data.js','machine-models-data.js','machine-names-ko.js','machine-tag.js','dumbbells.js','dumbbell-ui.js','mate-filter.js','praise.js','tags.js','body-part.js','workout-day.js','gym-browse.js','record-tools.js','exercise-enrich.js','exercise-burn.js','food-db.js','food-rank.js','back-on-track.js','admin-log.js','native-auth.js','pilates.js','pilates-art.js','portion-dict.js','exercise-knowledge.js','coach-knowledge.js','coach-engine.js','plan.js','ai-client.js','ai-coach-ui.js','discovery.js','phase.js','home-voice.js','pilates-pick.js','what-to-eat.js','personas.js','micro-report.js','plus-tools.js','experiment.js','program-builder.js','weight-why.js','help.js','share-cards.js','landing.js','legal.js','privacy.html','delete-account.html','error-log.js','notice.json','catalog-promote.js','exercise-meta.js','ai-chat.js','ai-chat-fake.js','app-chat.js','ai-mode.js','ai-guard.js','cost-alert.js','terms.html','storage-scope.js','firebase-config.js','cloud-model.js','cloud-sync.js','cloud-ui.js','catalog-cloud.js','food-provider.js','food-catalog.js','index.html','story.html','app.css','quick-entry.css','aurora-theme.css','aurora-motion.css','light-theme.css','light-color.js','light-inline.js','brand-icons.js','app.js','app-state.js','app-pages.js','app-modals.js','app-actions.js','widget-sync.js','health-import.js','timeline-view.js','food-view.js','quick-entry.js','exercise-family.js','my-book.js','domain.js','store.js','inbody.js','inbody-photo.js','inbody-ai.js','schedule-plan.js','rec-find.js','rec-export.js','week-meals.js','week-work.js','coach2-handover.js','interval-timer.js','schedule-actions.js','insights.js','training.js','ai-adapter.js','ai-drafts.js','bridge-proof.js','ai-inbox.js','backup.js','session.js','meal-batch.js','model-features.js','exercise-ui.js','atlas-art.js','profile-forms.js','install.js','halo.js','halo-bloom.js','halo-mark.js','eat-when.js','prefs.js','guide.js','places.js','admin.js','admin-panel.js','nutrition-plan.js','quick-edit.js','profile.js','profile-ui.js','intl-cache.js','easy-input.js','live-session.js','session-summary.js','summary-actions.js','workout-name.js','workout-check.js','set-prefill.js','workout-menu.js','meal-more.js','snap-camera.js','data-import.js','import-actions.js','page-more.js','premium-analysis.js','exercise-data.js','machines-catalog.js','analysis-report.js','suggest.js','suggest-ui.js','machine-brands.js','ai-paste.js','ai-prompt.js','ai-config.js','body-series.js','coach-ui.js','macro-plan.js','body-goal.js','when-chips.js','date-bar.js','diet-trends.js','score-lock.js','band-chart.js','hover-tip.js','exercise-art.js','exercise-art-ui.js','exercise-base.js','mate-share.js','mate-cloud.js','mate-camera.js','mate-ui.js','swipe-motion.js','auth-ui.js','mytag.js','workout-story.js','motivation.js','trash.js','gym-machines.js','food-check.js','reminders.js','body-flow.js','workout-flow.js','workout-page.js','schedule-view.js','coach.js','coach-live.js','input-sources.js','coach-pass.js','coach-plan.js','coach-diet.js','recap-stars.js','monthly-recap.js','coach-cloud.js','coach-controller.js','coach2.js','coach2-data.js','coach2-ui.js','coach2-sheets.js','coach2-demo.js','member-coach.js','keyboard.js','kr-holidays.js','qr.js','manifest.webmanifest','icon.svg','sw.js'])await fs.copyFile(path.join(root,f),path.join(out,f));
for(const f of ['icon-192.png','icon-512.png','apple-touch-icon.png','og-image.png','badge-96.png'])await fs.copyFile(path.join(root,f),path.join(out,f));
await fs.mkdir(path.join(out,'art','ex'),{recursive:true});for(const f of await fs.readdir(path.join(root,'art','ex')).catch(()=>[]))if(/\.webp$/.test(f))await fs.copyFile(path.join(root,'art','ex',f),path.join(out,'art','ex',f));for(const f of await fs.readdir(path.join(root,'art')))if(/\.webp$/.test(f))await fs.copyFile(path.join(root,'art',f),path.join(out,'art',f));/* 5.0.4 프로필 기본 아이콘 */await fs.mkdir(path.join(out,'art','avatar'),{recursive:true});for(const f of await fs.readdir(path.join(root,'art','avatar')).catch(()=>[]))if(/\.webp$/.test(f))await fs.copyFile(path.join(root,'art','avatar',f),path.join(out,'art','avatar',f));
for(const f of ['catalog.js','nutrition.js','nutrition-goals.js','workout-times.js','reports.js','ui-helpers.js'])if(await fs.stat(path.join(root,f)).catch(()=>null))await fs.copyFile(path.join(root,f),path.join(out,f));
for(const f of ['tesseract.min.js','worker.min.js'])await fs.copyFile(path.join(root,'node_modules','tesseract.js','dist',f),path.join(out,'vendor',f));
const core=path.join(root,'node_modules','tesseract.js-core');for(const f of await fs.readdir(core))if(/^tesseract-core.*\.(wasm|js)$/.test(f))await fs.copyFile(path.join(core,f),path.join(out,'vendor','core',f));
for(const lang of ['kor','eng'])await fs.copyFile(path.join(root,'node_modules','@tesseract.js-data',lang,'4.0.0',`${lang}.traineddata.gz`),path.join(out,'vendor','lang',`${lang}.traineddata.gz`));





await fs.mkdir(path.join(out,'vendor','firebase'),{recursive:true});
for(const f of ['firebase-app.js','firebase-app-check.js','firebase-auth.js','firebase-firestore.js','firebase-storage.js','NOTICE.txt','LICENSE.txt'])await fs.copyFile(path.join(root,'vendor','firebase',f),path.join(out,'vendor','firebase',f));

console.log(`배포용 웹 앱 생성: ${out}`);
await fs.cp(path.join(root,'vendor','capacitor'),path.join(out,'vendor','capacitor'),{recursive:true});
const version=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')).version;
const apkName=`Mylogue-Beta-${version}-debug.apk`;
const apk=path.join(root,'..',apkName);
if(await fs.stat(apk).catch(()=>null)){
 await fs.mkdir(path.join(out,'downloads'),{recursive:true});
 await fs.copyFile(apk,path.join(out,'downloads',apkName));
 const zipName=`Mylogue-Beta-${version}-debug.zip`;
 const zip=path.join(root,'..',zipName);
 await packageApk(apk,zip);
 await fs.copyFile(zip,path.join(out,'downloads',zipName));
}

await fs.cp(path.join(root,'fonts'),path.join(out,'fonts'),{recursive:true});

// 4.17.0 음식 DB를 둘로 나눠 첫 검색을 빠르게: 기본(k·d·r·e·s·x) / 브랜드(p·m·f)
{const db=JSON.parse(await fs.readFile(path.join(root,'food-db.json'),'utf8'));db.rows=dedupeBrandRows(db.rows);/* 2026-11-27 같은 제품 두 줄 정리 */const CORE=new Set(['k','b','d','r','e','s','x','h']);
const core=db.rows.filter(r=>CORE.has(r[8])),more=db.rows.filter(r=>!CORE.has(r[8]));
await fs.writeFile(path.join(out,'food-db-core.json'),JSON.stringify({...db,part:'core',rows:core}));
await fs.writeFile(path.join(out,'food-db-more.json'),JSON.stringify({...db,part:'more',rows:more}));
await fs.copyFile(path.join(root,'food-db.json'),path.join(out,'food-db.json'));}

// 5.0.6 속도(대표님: '획기적으로'): 첫 화면에 필요한 JS 모듈 147개를 브라우저가 import를 따라 한 단계씩 받느라(깊이 × 왕복 시간)
// 폰 네트워크에서 4~6초가 걸렸다. 빌드 때 app.js에서 시작하는 정적 import 그래프 전체를 계산해 index.html에 modulepreload로 적으면
// 첫 요청과 함께 모두 동시에 받기 시작한다. (동적 import()로 나중에 부르는 모듈은 넣지 않는다)
// 5.16.0 첫 방문 속도: 배포본(dist)에서만 app.js와 그 모듈들을 몇 개 파일로 묶고 줄인다(원본 app/의 모듈 구조는 그대로).
// 나중에 부르는 모듈(import())은 따로 떨어진 조각이 된다. vendor/는 묶지 않는다. 끄려면 BUNDLE=0 npm run build.
const BUNDLE=process.env.BUNDLE!=='0';
if(BUNDLE){
 const esbuild=await import('esbuild'),tmp=path.join(out,'.bundle');
 const r=await esbuild.build({entryPoints:[path.join(out,'app.js')],bundle:true,format:'esm',splitting:true,minify:true,charset:'utf8',target:'es2022',outdir:tmp,entryNames:'[name]',chunkNames:'c-[hash]',external:['./vendor/*'],metafile:true,logLevel:'warning'});
 const rel=f=>path.relative(out,path.resolve(root,f)).split(path.sep).join('/');
 const bundled=new Set(Object.keys(r.metafile.inputs).map(rel)),outs=Object.keys(r.metafile.outputs).map(f=>path.basename(f));
 for(const f of outs)await fs.copyFile(path.join(tmp,f),path.join(out,f));
 await fs.rm(tmp,{recursive:true,force:true});
 // 6.15.0 꾸밈 파일은 주석·빈칸만 뺀다(규칙을 합치거나 순서를 바꾸지 않음 → 화면은 그대로)
 for(const f of (await fs.readdir(out)).filter(f=>f.endsWith('.css'))){const p=path.join(out,f);await fs.writeFile(p,(await esbuild.transform(await fs.readFile(p,'utf8'),{loader:'css',minifyWhitespace:true,charset:'utf8'})).code);}
 // 첫 화면에 바로 필요한 조각만 미리 받기
 const stat=new Set(),walk=f=>{for(const i of r.metafile.outputs[f]?.imports||[])if(i.kind==='import-statement'&&!i.external&&!stat.has(i.path)){stat.add(i.path);walk(i.path)}};
 walk(Object.keys(r.metafile.outputs).find(f=>path.basename(f)==='app.js'));
 const idx=path.join(out,'index.html');let html=await fs.readFile(idx,'utf8');
 html=html.replace('<script type="module" src="app.js',`${[...stat].map(f=>`<link rel="modulepreload" href="${path.basename(f)}">`).join('')}<script type="module" src="app.js`);
 await fs.writeFile(idx,html);
 // 오프라인 목록: 묶인 낱개 모듈은 빼고 조각을 넣는다
 const swp=path.join(out,'sw.js');let sw=await fs.readFile(swp,'utf8');
 const m=sw.match(/const FILES=\[(.*?)\];/s);if(!m)throw Error('sw.js FILES 목록을 찾지 못했어요');
 const keep=m[1].split(',').map(x=>x.trim()).filter(Boolean).filter(x=>{const f=x.replace(/^'\.\//,'').replace(/'$/,'').split('?')[0];return f==='app.js'||!bundled.has(f)});
 const list=[...keep,...outs.filter(f=>f!=='app.js').map(f=>`'./${f}'`)];
 sw=sw.replace(m[0],`const FILES=[${list.join(',')}];`);await fs.writeFile(swp,sw);
 const size=async f=>(await fs.stat(path.join(out,f))).size;let total=0;for(const f of outs)total+=await size(f);
 console.log(`묶기: 모듈 ${bundled.size}개 → 파일 ${outs.length}개(${Math.round(total/1024)}KB), 첫 화면 미리 받기 ${stat.size}개, 오프라인 목록 ${m[1].split(',').length} → ${list.length}`);
}else
{
 const seen=new Set(),order=[];
 const visit=async f=>{if(seen.has(f))return;seen.add(f);let src='';try{src=await fs.readFile(path.join(out,f),'utf8')}catch{return}
  for(const m of src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"](\.\/[^'"]+?\.js)(?:\?[^'"]*)?['"]/g)){const dep=path.posix.normalize(path.posix.join(path.posix.dirname(f),m[1]));await visit(dep)}
  order.push(f)};
 await visit('app.js');
 const idx=path.join(out,'index.html');let html=await fs.readFile(idx,'utf8');
 const links=order.filter(f=>f!=='app.js').map(f=>`<link rel="modulepreload" href="${f}">`).join('');
 html=html.replace('<script type="module" src="app.js',`${links}<script type="module" src="app.js`);
 await fs.writeFile(idx,html);
 console.log(`첫 화면 모듈 미리 받기: ${order.length-1}개`);
}
