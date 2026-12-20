// 5.1.0 AI로 입력의 '사진 찍기'도 앱 안 카메라로(메이트로그와 같은 기본 2배 · 가로 4:3). 휴대폰 기본 카메라 앱은 광각으로 열려 음식이 작게 담겼다.
// 화면 다시 그리기와 무관한 독립 덮개(body에 붙임). 찍으면 File 하나를 돌려준다.
import {openCamera,closeCamera,capture,cameraSupported} from './mate-camera.js';
import {$s} from './app-state.js';
export {cameraSupported};
// 2026-11-27 대표님: 메이트로그 방에 올리는 것 말고는 모두 앨범에서도 고를 수 있게 — 카메라 왼쪽 아래 앨범 버튼
export function openSnapCamera(onFile,{title='사진 찍기',album=true,chips=null,torch=false}={}){/* 5.22.3 chips=[키,이름,못 쓰는 이유,미리 켜기]: 찍기 전에 쓸 곳을 미리 골라도 된다 */
 const box=document.createElement('div');box.className='mate-cam snap-cam';box.setAttribute('role','dialog');box.setAttribute('aria-label',title);
 box.innerHTML=`<div class="mate-cam-top"><button type="button" class="mate-ib" data-snap-close aria-label="닫기"><svg class="mlg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span>${title}</span><button type="button" class="mate-ib" data-snap-torch aria-label="플래시" aria-pressed="false" hidden><svg class="mlg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg></button><span class="snap-pad" style="width:44px"></span></div><div class="mate-vf"><video playsinline muted></video><p class="mate-cam-err" hidden></p></div>${chips?`<div class="snap-chips" role="group" aria-label="쓸 곳 미리 고르기">${chips.map(([k,l,why,on])=>`<button type="button" data-snap-use="${k}" class="${on?'on':''}" aria-pressed="${!!on}" ${why?`disabled title="${why}"`:''}>${l}</button>`).join('')}</div>`:''}<div class="mate-shutter-row">${album?'<label class="snap-album" aria-label="앨범에서 고르기"><svg class="mlg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l5 4.5"/></svg><small>앨범</small><input type="file" accept="image/*" hidden data-snap-album></label>':'<span></span>'}<button type="button" class="mate-shutter" data-snap-shot aria-label="찍기"></button><span></span></div>`;
 document.body.appendChild(box);
 const v=box.querySelector('video'),err=box.querySelector('.mate-cam-err');
 /* 5.22.3 뒤로 가기는 카메라만 닫는다(뒤 화면은 그대로). 찍어서 닫을 때는 넣어 둔 기록을 먼저 뺀 뒤 넘겨야 다음 창의 뒤로 가기와 섞이지 않는다 */
 const shut=()=>{closeCamera();box.remove();removeEventListener('popstate',shut)};
 const done=()=>new Promise(ok=>{if(!box.isConnected)return;shut();addEventListener('popstate',()=>ok(),{once:true});history.back()});
 $s.ignorePop=true;history.pushState({...(history.state||{}),cam:1},'');addEventListener('popstate',shut);
 let light=null;const picked=()=>({uses:[...box.querySelectorAll('[data-snap-use].on')].map(b=>b.dataset.snapUse)});
 openCamera(v).then(s=>{const t=s?.getVideoTracks?.()[0];if(torch&&t?.getCapabilities?.().torch){light=t;box.querySelector('[data-snap-torch]').hidden=false;box.querySelector('.snap-pad').hidden=true}}).catch(e=>{err.hidden=false;err.textContent=`${e.message}${album?' 왼쪽 아래 앨범에서 고를 수 있어요.':''}`});
 box.addEventListener('change',async e=>{const f=e.target.matches?.('[data-snap-album]')&&e.target.files?.[0];if(!f)return;const p=picked();await done();onFile(f,{...p,cam:false})});
 box.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.snapClose!==undefined){done();return}if(b.dataset.snapUse){b.setAttribute('aria-pressed',b.classList.toggle('on'));return}if(b.dataset.snapTorch!==undefined){const on=b.getAttribute('aria-pressed')!=='true';try{await light.applyConstraints({advanced:[{torch:on}]});b.setAttribute('aria-pressed',on)}catch{}return}if(b.dataset.snapShot!==undefined){try{const shot=await capture(v,{stamp:false,maxEdge:1600}),p=picked();await done();onFile(new File([shot.blob],`mylogue-${shot.at}.${shot.blob.type==='image/webp'?'webp':'jpg'}`,{type:shot.blob.type}),{...p,cam:true})}catch(x){err.hidden=false;err.textContent=x.message}}});
 return done;
}
