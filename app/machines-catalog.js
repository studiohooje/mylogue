// 3.12.0 일반 머신: 웬만한 헬스장에 있는 머신을 제조사와 상관없이 고를 수 있게 한다.
// load: stack(핀 꽂는 웨이트 스택) | plate(원판 끼우는 방식) | cable(케이블) | smith(스미스·가이드 바) | body(자기 체중·보조)
// sided: both(양쪽 함께) | iso(양팔·양다리가 따로 움직이지만 함께 밀기 — 한쪽 무게로 기록) | single(한쪽씩 번갈아)
// 스택에 적힌 숫자는 도르래·캠 비율 때문에 실제 저항과 다를 수 있어, 다른 제조사 머신끼리 숫자 비교는 대략적이다.
// 근거: research_notes/gym_machines/machines.md (Life Fitness·Cybex·Technogym·Matrix·Precor·Hammer Strength 사양, 2026-11-20 조사)
import {EXERCISE_CATALOG, resolveExercise, setMachineNames} from './catalog.js';
// 4.27.0 전수검사 S-01: 공용 도감의 헬스장 머신 방식 값은 읽을 때도 허용 목록만(이미 저장된 이상한 값이 화면에 나가지 않게)
export function safeGymSpec(s){ if(!s||typeof s!=='object') return null; const ok=(v,l)=>l.includes(v)?v:'', n=v=>{const x=Number(v);return v!=null&&v!==''&&Number.isFinite(x)&&x>=0&&x<=1000?x:undefined}; const r={load:ok(s.load,['plate','stack','cable','smith','body']),sided:ok(s.sided,['both','iso','single']),unit:ok(s.unit,['kg','lb','level'])}; const lf=n(s.levelFirst),ls=n(s.levelStep); if(lf!==undefined)r.levelFirst=lf; if(ls!==undefined)r.levelStep=ls; return r.load||r.sided||r.unit?r:null; }

const M = (slug, name, exercise, load, sided='both', aliases=[], note='') => ({id:`gm:${slug}`, generic:true, name, exercise, load, sided, aliases, note});
export const GENERIC_MACHINES = ([
 // 하체
 M('leg-press-45','45° 레그 프레스 (원판식)','레그 프레스','plate','both',['인클라인 레그 프레스'],'썰매 자체 무게는 기계마다 달라요(대략 34~57kg). 끼운 원판 무게만 적으면 비교하기 쉬워요.'),
 M('leg-press-seated','시티드 레그 프레스 (스택식)','수평 레그 프레스','stack','both',['수평 레그 프레스 머신']),
 M('leg-press-iso','아이소래터럴 레그 프레스','레그 프레스','plate','iso',['해머 레그 프레스']),
 M('leg-press-vertical','버티컬 레그 프레스','버티컬 레그 프레스','plate','both'),
 M('power-squat','파워 스쿼트 머신 (레버식)','파워 스쿼트','plate','both',['레버 스쿼트','슈퍼 스쿼트']),
 M('hack-squat','핵 스쿼트 머신','핵 스쿼트','plate','both',[],'썰매 무게는 기계마다 달라요(대략 27~61kg). 원판 무게만 적기를 권해요.'),
 M('hack-press','핵 프레스 머신','핵 프레스','plate','both',['핵 레그 프레스'],'등을 기대 앉아 발로 미는 썰매식이에요. 원판 무게만 적기를 권해요.'), /* 2026-11-28 대표님: 핵 스쿼트와 다른 기구(뉴텍 엠토처 T-HP 등) */
 M('v-squat','브이·펜듈럼 스쿼트','브이 스쿼트','plate','both',['펜듈럼 스쿼트 머신'],'시작 저항은 기계마다 달라요(대략 21~50kg). 원판 무게만 적기를 권해요.'),
 M('belt-squat','벨트 스쿼트 머신','벨트 스쿼트','plate','both'),
 M('smith','스미스 머신','스미스 스쿼트','smith','both',[],'바 무게는 기계마다 달라요(보통 7~20kg).'),
 M('leg-extension','레그 익스텐션','레그 익스텐션','stack','both'),
 M('leg-extension-iso','아이소래터럴 레그 익스텐션','싱글 레그 레그 익스텐션','plate','single'),
 M('leg-curl-seated','시티드 레그 컬','시티드 레그 컬','stack','both'),
 M('leg-curl-lying','라잉 레그 컬','라잉 레그 컬','stack','both',['엎드려 레그 컬']),
 M('leg-curl-standing','스탠딩 레그 컬','스탠딩 레그 컬','stack','single'),
 M('leg-curl-kneeling','니링 레그 컬 (무릎 꿇는 방식)','니링 레그 컬','plate','single'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('hip-abduction','힙 어브덕션 (아웃타이)','힙 어브덕션','stack','both'),
 M('hip-abduction-standing','스탠딩 힙 어브덕션','스탠딩 힙 어브덕션 머신','stack','single'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('hip-adduction','힙 어덕션 (이너타이)','힙 어덕션','stack','both'),
 M('hip-thrust','힙 쓰러스트 머신','힙 쓰러스트 머신','plate','both',['글루트 드라이브']),
 M('glute-kickback','글루트 킥백 머신','글루트 킥백 머신','stack','single'),
 M('multi-hip','멀티 힙','멀티 힙','stack','single'),
 M('reverse-hyper','리버스 하이퍼','리버스 하이퍼','plate','both'),
 M('ghd','글루트 햄 디벨로퍼 (GHD)','글루트 햄 레이즈','body','both'),
 M('nordic-assist','어시스트 노르딕 햄 컬','어시스트 노르딕 햄 컬','body','both'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('calf-standing','스탠딩 카프 레이즈 머신','스탠딩 카프 레이즈 머신','stack','both'),
 M('calf-seated','시티드 카프 레이즈 머신','시티드 카프 레이즈','plate','both'),
 M('donkey-calf','동키 카프 레이즈 머신','동키 카프 레이즈','plate','both'),
 // 가슴
 M('chest-press','체스트 프레스 (스택식)','체스트 프레스','stack','both'),
 M('chest-press-iso','아이소래터럴 체스트 프레스 (원판식)','아이소래터럴 체스트 프레스','plate','iso',['해머 체스트 프레스']),
 M('chest-press-wide','와이드 체스트 프레스 (원판식)','아이소래터럴 체스트 프레스','plate','iso'),
 M('incline-press','인클라인 체스트 프레스','인클라인 체스트 프레스 머신','stack','both'),
 M('incline-press-iso','아이소래터럴 인클라인 프레스 (원판식)','인클라인 체스트 프레스 머신','plate','iso'),
 M('decline-press','디클라인 체스트 프레스','디클라인 체스트 프레스 머신','plate','iso'),
 M('pec-deck','펙덱 (체스트 플라이)','펙덱 플라이','stack','both',['버터플라이']),
 M('chest-fly-incline','인클라인 펙덱 플라이','인클라인 펙덱 플라이','stack','both'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('chest-fly-standing','스탠딩 체스트 플라이 머신','스탠딩 체스트 플라이 머신','stack','both'),
 M('cable-crossover','케이블 크로스오버','케이블 크로스오버','cable','both',['듀얼 케이블']),
 M('dip-assist','어시스트 딥스·풀업 머신','어시스트 딥스','body','both',[],'보조 무게가 클수록 쉬워요(적은 숫자가 더 무거운 운동).'),
 // 등
 M('lat-pulldown','랫풀다운','랫풀다운','stack','both'),
 M('lat-pulldown-iso','아이소래터럴 풀다운 (원판식)','머신 랫풀다운','plate','iso',['해머 풀다운']),
 M('seated-row','시티드 케이블 로우','시티드 케이블 로우','cable','both',['케이블 로우']),
 M('row-machine','시티드 로우 머신 (가슴 받침)','시티드 로우 머신','stack','both'),
 M('row-iso','아이소래터럴 로우 (원판식)','아이소래터럴 로우','plate','iso',['해머 로우']),
 M('low-row','로우 로우 (원판식)','아이소래터럴 로우','plate','iso',['해머 로우 로우']),
 M('high-row','하이 로우 머신','하이 로우 머신','plate','iso'),
 /* 5.21.5 대표님(뉴텍 티바로우 사진): 가슴 받침 없이 서서 하는 T바 로우 */M('t-bar-row-stand','T바 로우 (서서, 받침 없음)','T바 로우','plate','both',['티바 로우','랜드마인 로우 머신'],'손잡이·레버 자체 무게는 빼고 원판만 적어요.'),
 M('t-bar-row','T바 로우 (가슴 받침)','체스트 서포티드 T바 로우','plate','both',[],'손잡이·레버 자체 무게(대략 18kg)는 빼고 원판만 적어요.'),
 M('pullup-assist','어시스트 풀업 머신','어시스트 풀업','body','both',[],'보조 무게가 클수록 쉬워요.'),
 M('back-extension','백 익스텐션 (로만체어)','백 익스텐션','body','both',['45도 백 익스텐션']),
 M('lower-back','로어 백 (시티드 백 익스텐션)','시티드 백 익스텐션 머신','stack','both'),
 M('pullover','풀오버 머신','풀오버 머신','stack','both'), /* 5.13.53 대표님: 기준 운동 세분화 — 케이블 스트레이트 암 풀다운과 나눔 */
 // 어깨
 M('shoulder-press','숄더 프레스 (스택식)','숄더 프레스 머신','stack','both'),
 M('shoulder-press-iso','아이소래터럴 숄더 프레스 (원판식)','숄더 프레스 머신','plate','iso'),
 M('lateral-raise','레터럴 레이즈 머신','사이드 레터럴 레이즈 머신','stack','both'),
 M('lateral-raise-standing','스탠딩 레터럴 레이즈 머신','스탠딩 레터럴 레이즈 머신','stack','both'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('rear-delt','리어 델트 (리버스 펙덱)','리버스 펙덱','stack','both'),
 M('shrug','슈러그 머신','머신 슈러그','plate','both'),
 M('cable-station','케이블 스테이션 (단일)','케이블 레터럴 레이즈','cable','single'),
 // 팔
 M('biceps-curl','바이셉스 컬 머신 (시티드)','머신 바이셉스 컬','stack','both',['암 컬 머신']),
 M('biceps-curl-overhead','오버헤드 바이셉스 컬 머신','오버헤드 바이셉스 컬 머신','stack','both'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('preacher-curl','프리처 컬 머신','머신 프리처 컬','stack','both',['바이셉스 컬 머신']),
 M('tricep-ext','트라이셉스 익스텐션 머신','트라이셉스 익스텐션 머신','stack','both'),
 M('tricep-ext-overhead','오버헤드 트라이셉스 익스텐션 머신','오버헤드 트라이셉스 익스텐션 머신','stack','both'), /* 5.13.53 대표님: 기준 운동 세분화 */
 M('seated-dip','시티드 딥 머신','트라이셉스 딥 머신','stack','both'),
 M('cable-pushdown','케이블 푸시다운 (케이블 스테이션)','케이블 푸시다운','cable','both'),
 // 복근
 M('ab-crunch','앱도미널 크런치 머신','앱도미널 크런치 머신','stack','both'),
 M('torso-rotation','토르소 로테이션 머신','토르소 로테이션 머신','stack','single'),
 M('captains-chair','캡틴스 체어 (니 레이즈)','캡틴스 체어 니 레이즈','body','both'),
]);

// 머신별 근육 부하 [주동근, 보조근]. 근거: research_notes/gym_machines/machines.md 1절(ExRx·제조사 설명). 마이로그 15구역으로 단순화.
// 케이블·스미스처럼 동작에 따라 달라지는 머신은 비워 두고 종목의 타깃을 쓴다.
const T = {
 'leg-press-45':[['quads','glutes'],['hamstrings','adductors']], 'leg-press-seated':[['quads','glutes'],['hamstrings']], 'leg-press-iso':[['quads','glutes'],['hamstrings','adductors']], 'leg-press-vertical':[['quads','glutes'],['hamstrings']],
 'power-squat':[['quads','glutes'],['hamstrings','adductors']], 'hack-squat':[['quads'],['glutes','adductors']], 'hack-press':[['quads','glutes'],['adductors']], 'v-squat':[['quads','glutes'],['adductors']], 'belt-squat':[['quads','glutes'],['adductors']],
 'leg-extension':[['quads'],[]], 'leg-extension-iso':[['quads'],[]], 'leg-curl-seated':[['hamstrings'],['calves']], 'leg-curl-lying':[['hamstrings'],['calves','glutes']], 'leg-curl-standing':[['hamstrings'],['calves']], 'leg-curl-kneeling':[['hamstrings'],['glutes','calves']],
 'hip-abduction':[['glutes'],[]], 'hip-abduction-standing':[['glutes'],['abs']], 'nordic-assist':[['hamstrings'],['glutes','calves']], 'chest-fly-incline':[['chest'],['shoulders']], 'chest-fly-standing':[['chest'],['shoulders']], 'lateral-raise-standing':[['shoulders'],[]], 'tricep-ext-overhead':[['triceps'],[]], 'biceps-curl-overhead':[['biceps'],[]], 'hip-adduction':[['adductors'],[]], 'hip-thrust':[['glutes'],['hamstrings','adductors']], 'glute-kickback':[['glutes'],['hamstrings']], 'multi-hip':[['glutes','adductors'],['abs']],
 'reverse-hyper':[['glutes','hamstrings'],['erectors']], 'ghd':[['hamstrings','glutes'],['erectors','calves']], 'calf-standing':[['calves'],[]], 'calf-seated':[['calves'],[]], 'donkey-calf':[['calves'],[]],
 'chest-press':[['chest'],['shoulders','triceps']], 'chest-press-iso':[['chest'],['shoulders','triceps']], 'chest-press-wide':[['chest'],['shoulders']], 'incline-press':[['chest','shoulders'],['triceps']], 'incline-press-iso':[['chest','shoulders'],['triceps']],
 'decline-press':[['chest'],['triceps','shoulders']], 'pec-deck':[['chest'],['shoulders']], 'dip-assist':[['triceps','chest'],['shoulders']],
 'lat-pulldown':[['back'],['biceps','shoulders']], 'lat-pulldown-iso':[['back'],['biceps']], 'seated-row':[['back'],['biceps','traps']], 'row-machine':[['back','traps'],['biceps','shoulders']], 'row-iso':[['back'],['biceps','traps']],
 'low-row':[['back'],['biceps']], 'high-row':[['back'],['biceps','shoulders']], 't-bar-row':[['back'],['biceps','erectors']], 't-bar-row-stand':[['back'],['biceps','erectors','traps']], 'pullup-assist':[['back'],['biceps']], 'back-extension':[['erectors','glutes'],['hamstrings']],
 'lower-back':[['erectors'],['glutes']], 'pullover':[['back'],['chest','triceps']], 'shoulder-press':[['shoulders'],['triceps']], 'shoulder-press-iso':[['shoulders'],['triceps']], 'lateral-raise':[['shoulders'],['traps']],
 'rear-delt':[['shoulders'],['back','traps']], 'shrug':[['traps'],['forearms']], 'preacher-curl':[['biceps'],['forearms']], 'biceps-curl':[['biceps'],['forearms']], 'tricep-ext':[['triceps'],[]], 'seated-dip':[['triceps'],['chest']], 'cable-pushdown':[['triceps'],[]],
 'ab-crunch':[['abs'],['obliques']], 'torso-rotation':[['obliques'],['abs']], 'captains-chair':[['abs'],['obliques']],
};
for(const m of GENERIC_MACHINES){ const t = T[m.id.slice(3)]; if(t){ m.primaryMuscleIds = t[0]; m.secondaryMuscleIds = t[1]; } }
GENERIC_MACHINES.forEach(Object.freeze); Object.freeze(GENERIC_MACHINES);
const byId = new Map(GENERIC_MACHINES.map(m => [m.id, m]));
// 제조사 모델은 연결된 머신 종류의 방식·좌우·근육을 물려받는다.
// 2026-11-27 대표님: 제조사 머신 도감(약 600KB)은 앱을 켤 때 받지 않는다. 내가 쓴 머신·다니는 헬스장 머신은 기기에 작은 사본(mylogue.brandCache.v1),
// 사본에 없는 머신이 필요할 때(새 헬스장·기구 등록·검색·AI 붙여넣기)만 전체를 받는다(loadBrands). 시험(Node)에서는 처음부터 전체.
const withBase = b => { const g = byId.get(b.baseId); return g && Object.freeze({...b, name:`${b.makerLabel||b.manufacturer} ${b.modelLabel||b.model}`, exercise:g.exercise, load:g.load, sided:g.sided, note:g.note, primaryMuscleIds:g.primaryMuscleIds, secondaryMuscleIds:g.secondaryMuscleIds}); };
export let BUILTIN_BRANDS = Object.freeze([]);
let brandById = new Map(), brandsFull = false, brandsLoading = null;
const brandWaiters = new Set(), BRAND_CACHE = 'mylogue.brandCache.v1', NODE = typeof window === 'undefined';
function setBrands(models){ BUILTIN_BRANDS = Object.freeze((models||[]).map(withBase).filter(Boolean)); brandById = new Map(BUILTIN_BRANDS.map(b => [b.id, b])); }
export const brandsReady = () => brandsFull;
export function loadBrands(){
 if(brandsFull) return Promise.resolve(true);
 return brandsLoading ||= import('./machine-brands.js').then(m => { setBrands(m.BRAND_MODELS); brandsFull = true; for(const f of brandWaiters) try{ f(); }catch{} return true; }).catch(e => { brandsLoading = null; throw e; });
}
export const onBrandsReady = f => { brandWaiters.add(f); };
// 사본에 없는 머신을 찾을 때 → 전체를 받아 두고 다 받으면 다시 그린다(onBrandsReady)
export const wantBrands = () => { if(!brandsFull && !NODE) loadBrands().catch(() => {}); };
// 다 받은 뒤: 쓴 머신·다니는 헬스장 머신만 사본으로(파생값은 빼고 원래 행만)
export function rememberBrands(ids = []){
 if(!brandsFull) return 0;
 const raw = [...new Set(ids)].map(id => brandById.get(id)).filter(Boolean).map(({name, exercise, load, sided, note, primaryMuscleIds, secondaryMuscleIds, ...r}) => r);
 try{ globalThis.localStorage?.setItem(BRAND_CACHE, JSON.stringify(raw)); }catch{}
 return raw.length;
}
if(NODE){ setBrands((await import('./machine-brands.js')).BRAND_MODELS); brandsFull = true; }
else { let c = []; try{ c = JSON.parse(globalThis.localStorage?.getItem(BRAND_CACHE) || '[]'); }catch{} setBrands(Array.isArray(c) ? c : []); }
export const brandSpec = id => brandById.get(id)?.spec || null;
export const brandsOf = genericId => { wantBrands(); return BUILTIN_BRANDS.filter(b => b.baseId===genericId); };
// 같은 머신으로 하는 다른 종목들(3.14.1 전수 점검). 케이블 운동은 듀얼 케이블·단일 스테이션 둘 다 가능.
const CABLE = ['cable-crossover','cable-station'];
const ALSO = {
 /* 5.13.53 대표님(뉴텍 스탠딩 플라이 체스트&백): 서서 하는 플라이 머신은 돌아서서 리어 델트(등·어깨 뒤)도 함 */'리버스 펙덱':['chest-fly-standing'],
 '레그 프레스':['leg-press-seated','leg-press-vertical'], '체스트 프레스':['chest-press-iso','chest-press-wide'], '싱글 레그 프레스':['leg-press-45','leg-press-seated','leg-press-iso'], '레그 프레스 카프 레이즈':['leg-press-45','leg-press-seated'],
 '레그 컬':['leg-curl-seated','leg-curl-lying','leg-curl-standing','leg-curl-kneeling'], '카프 레이즈':['calf-standing','calf-seated','donkey-calf','smith'],
 '랫풀다운':['lat-pulldown-iso'], '클로즈그립 랫풀다운':['lat-pulldown'], '언더그립 랫풀다운':['lat-pulldown'], '원암 케이블 랫풀다운':['lat-pulldown','cable-station'],
 '원암 케이블 로우':['seated-row','cable-station'], '시티드 케이블 로우':['cable-station'],
 '케이블 플라이':['cable-crossover'], '로우 투 하이 케이블 플라이':['cable-crossover'], '케이블 체스트 프레스':['cable-crossover'], '케이블 딥스':['cable-crossover'] /* 5.13.48 양쪽 위 도르래 */,
 '케이블 크런치':CABLE, '케이블 킥백':CABLE, '케이블 힙 어브덕션':CABLE, '케이블 리어 델트 플라이':['cable-crossover','rear-delt'], '케이블 프론트 레이즈':CABLE,
 '케이블 컬':CABLE, '로프 푸시다운':['cable-pushdown',...CABLE], '스트랩 푸시다운':['cable-pushdown',...CABLE], '원암 케이블 푸시다운':['cable-pushdown',...CABLE], /* 5.13.65 대표님: 크로스오버(펑셔널 트레이너)로도 푸시다운을 함 */'케이블 푸시다운':CABLE,
 /* 5.13.29 대표님: 케이블로 암 풀다운하려는데 풀오버 머신만 나왔다 */'스트레이트 암 풀다운':[...CABLE,'lat-pulldown','pullover']/* 5.13.53 풀오버 머신은 제 종목이 됐지만 5.13.29대로 이 종목에서도 고를 수 있게 */, '프론트 로우':['row-iso'], '와이드 풀다운':['lat-pulldown-iso'], '케이블 트라이셉스 익스텐션':CABLE, '케이블 우드찹':CABLE, '팔로프 프레스':CABLE, '페이스 풀':CABLE, '케이블 레터럴 레이즈':['cable-crossover'],
 '스미스 벤치프레스':['smith'], '스미스 인클라인 프레스':['smith'], '스미스 런지':['smith'], '스미스 숄더 프레스':['smith'],
 // 5.0.5 세분화 종목
 '로우 로우 머신':['low-row'], /* 2026-11-27 겸용 기구: 어시스트 딥스·풀업 한 대, 힙 어덕션·어브덕션 콤보 */'어시스트 풀업':['pullup-assist','dip-assist'], '힙 어덕션':['hip-adduction','hip-abduction'], '와이드 그립 머신 로우':['row-iso','row-machine'], '내로우 그립 머신 로우':['row-iso','row-machine'], '풀오버 머신':['pullover'], '펜듈럼 스쿼트':['v-squat'], '리버스 핵 스쿼트':['hack-squat'], '아이소래터럴 인클라인 체스트 프레스':['incline-press-iso'], '아이소래터럴 디클라인 체스트 프레스':['decline-press'], '머신 바이셉스 컬':['biceps-curl','preacher-curl'],
 '인클라인 케이블 플라이':['cable-crossover'], '싱글 암 케이블 플라이':CABLE, '와이드 그립 시티드 로우':['seated-row','cable-station'], '비하인드 넥 풀다운':['lat-pulldown'], '케이블 슈러그':CABLE, '케이블 풀스루':CABLE, '케이블 힙 어덕션':CABLE, '케이블 업라이트 로우':CABLE, '케이블 Y 레이즈':['cable-crossover'],
 '로프 해머 컬':CABLE, '베이지안 컬':CABLE, '하이 케이블 컬':['cable-crossover'], '리버스 그립 푸시다운':['cable-pushdown',...CABLE], '케이블 트라이셉스 킥백':CABLE,
 '스미스 디클라인 프레스':['smith'], '스미스 로우':['smith'], '스미스 힙 쓰러스트':['smith'], '스미스 카프 레이즈':['smith'], '스미스 불가리안 스플릿 스쿼트':['smith'],
};
const MACHINE_ONLY = new Set(['머신','케이블','스미스']);
// 머신 없이는 할 수 없는 종목(레그 프레스, 케이블 운동, 스미스 운동 등)
export const needsMachine = ex => !!ex && MACHINE_ONLY.has(ex.equipment);
// 일반 머신·앱 기본 제조사 모델을 ID로 찾는다.
export const genericMachine = id => byId.get(id) || brandById.get(id) || (String(id||'').startsWith('bm:') ? (wantBrands(), null) : null);
// 2026-11-27 대표님: 양팔이 따로 움직이는 머신(원판 한쪽 기준 무게)인지 — 세트 칸 안내와 저장(총 무게 ×2)이 같은 판단을 쓰게. 내 머신·헬스장 머신은 고른 움직임, 없으면 바탕 머신 종류
export const pairLever = m => !!m && m.gymSpec?.sided !== 'iso' && (m.spec?.sided || genericMachine(m.id)?.spec?.sided) === 'pair';
// 2026-11-27 대표님: 무게판이 둘인 케이블(뉴텍 멀티 풀리)은 양쪽 손잡이를 같이 쓰는 종목만 '한쪽 무게판 값'(크로스오버·플라이 등). 페이스 풀·푸시다운·컬처럼 한 줄이면 적은 값 그대로
export const CABLE_TWO = new Set(['exercise:케이블 딥스','exercise:케이블 크로스오버','exercise:케이블 플라이','exercise:로우 투 하이 케이블 플라이','exercise:인클라인 케이블 플라이','exercise:케이블 체스트 프레스','exercise:케이블 리어 델트 플라이','exercise:케이블 Y 레이즈']);
const loadOf = m => m?.load || genericMachine(m?.baseId)?.load || genericMachine(m?.id)?.load || '';
// 한쪽 무게로 적고 총 무게를 ×2로 보는가(머신 + 종목)
export function perSideFor(m, ex){
 if(!m) return false;
 if(loadOf(m) === 'cable') return (m.spec?.sided || genericMachine(m.id)?.spec?.sided) === 'iso' && CABLE_TWO.has(ex?.id || ex?.exerciseId || '');
 return isoMachine(m);
}
export const isoMachine = m => !!m && (pairLever(m) || (m.sided || genericMachine(m.baseId)?.sided || genericMachine(m.id)?.sided) === 'iso');
// 팔(다리)이 정말 따로 움직이는지 — '번갈아'를 보여 줄지. 헬스장에서 고른 움직임 > 모델 사양 > 바탕 종류 (가온핏 리니어 로우는 레버 하나라 번갈아 없음)
export const armsIso = m => !!m && (m.gymSpec?.sided || m.spec?.sided || m.sided || genericMachine(m.baseId)?.sided || genericMachine(m.id)?.sided) === 'iso';
const exId = name => EXERCISE_CATALOG.find(x => x.name===name)?.id || '';
// 종목에 맞는 일반 머신(종목 이름·같은 부위 머신 계열)
export function genericMachinesFor(exerciseId){
 const ex = EXERCISE_CATALOG.find(x => x.id===exerciseId); if(!ex) return [];
 const also = ALSO[ex.name] || [];
 return GENERIC_MACHINES.filter(m => exId(m.exercise)===exerciseId || (ex.aliases||[]).includes(m.exercise) || also.includes(m.id.slice(3)));
}
export const machineExerciseId = m => m?.generic || m?.builtin ? exId(m.exercise) : (m?.exerciseId||'');
// 머신을 고르면 근육 부하를 앱이 정한다: 머신의 주동근이 종목의 주동근과 겹치면 머신 값, 다른 동작(예: 레그 프레스로 카프 레이즈)이면 종목 값.
export function machineTargets(machine, exercise){
 const m = machine?.baseId && !machine.primaryMuscleIds ? byId.get(machine.baseId) : machine;
 const ep = exercise?.primaryMuscleIds || [];
 if(m?.primaryMuscleIds?.length && (!ep.length || m.primaryMuscleIds.some(x => ep.includes(x)))) return {primaryMuscleIds:[...m.primaryMuscleIds], secondaryMuscleIds:m.secondaryMuscleIds.filter(x => !m.primaryMuscleIds.includes(x))};
 return ep.length ? {primaryMuscleIds:[...ep], secondaryMuscleIds:[...(exercise.secondaryMuscleIds||[])]} : null;
}

// 무게 단계: 단위와 방식에 맞춰 ± 버튼으로 쓴다. 원판식은 양쪽에 한 장씩 끼우는 기준(×2)으로 보여 준다.
export function weightSteps(load, unit){
 if(unit==='level') return [-2,-1,1,2]; // 4.7.0 숫자 단계(핀 번호)
 if(load==='plate') return unit==='lb' ? [-90,-50,-20,20,50,90] : [-40,-20,-10,10,20,40];
 if(load==='smith') return unit==='lb' ? [-10,-5,5,10] : [-5,-2.5,2.5,5];
 if(load==='body') return unit==='lb' ? [-10,10] : [-5,5];
 return unit==='lb' ? [-10,-5,5,10] : [-5,-2.5,2.5,5];
}
// 2026-11-28 대표님: −/+ 한 번에 움직이는 무게. 덤벨을 쓰는 종목이면 어떤 운동이든 kg 1씩(소수점은 칸에 직접 적기), 그 밖은 kg 2.5·lb 5·단계 1
export const weightStep = (unit, equipment = '') => unit === 'level' ? 1 : unit === 'lb' ? 5 : /덤벨/.test(equipment || '') ? 1 : 2.5;
// 2026-12-15 대표님: ± 한 번에 움직이는 무게는 이 종목(+머신) 지난 기록에서 저절로(30·35·50 → 5, 30·32.5·35 → 2.5). 기록이 모자라면 위 기본값
const STEPS = [5, 2.5, 2, 1.25, 1, 0.5];
export function learnedStep(weights, fallback){
 const w = [...new Set((weights || []).map(Number).filter(x => Number.isFinite(x) && x > 0).map(x => Math.round(x * 100)))];
 if (w.length < 2) return fallback;
 const d = w.slice(1).map(x => Math.abs(x - w[0])).filter(Boolean);
 return STEPS.find(st => d.every(x => x % Math.round(st * 100) === 0)) ?? fallback;
}
export function historyStep(db, {exerciseId, machineId = '', unit = 'kg', equipment = '', extra = []} = {}){
 const fb = weightStep(unit, equipment); if (unit === 'level' || !exerciseId) return fb;
 const out = [];
 for (const w of (db?.workouts || [])) { if (w.planned || w.rest) continue; for (const e of (w.exercises || [])) if (e.exerciseId === exerciseId && (e.machineId || '') === (machineId || '')) for (const x of (e.sets || [])) if ((x.unit || 'kg') === unit && x.completed !== false) out.push(x.weight); }
 for (const x of extra) if (x.exerciseId === exerciseId && (x.machineId || '') === (machineId || '') && (x.unit || 'kg') === unit) out.push(x.weight);
 return learnedStep(out.slice(-80), fb);
}
export const KG_PER_LB = 0.45359237;
export const otherUnit = (value, unit) => { const v = Number(value); if(unit==='level' || !Number.isFinite(v) || v<=0) return ''; return unit==='lb' ? `≈ ${Math.round(v*KG_PER_LB*10)/10} kg` : ''; }; // 5.13.69: kg 쓰는 사람에게 lb 환산은 군더더기
export const UNIT_LABEL = {kg:'kg', lb:'lb', level:'숫자 단계(핀 번호)'};
export const LOAD_LABEL = {stack:'핀 꽂는 스택식', plate:'원판 끼우는 방식', cable:'케이블', smith:'스미스 바', body:'자기 체중·보조'};
export const SIDED_LABEL = {both:'양쪽 함께', iso:'양쪽 따로 움직임 · 한쪽 무게로 기록', single:'한쪽씩'};

// 관리자 승인으로 들어온 제조사 머신(공용 도감)을 헬스장별로 고른다.
// 4.7.0 헬스장에 등록된 머신: 일반 머신 종류·앱 기본 제조사 모델·관리자가 더한 모델 모두. 지도 장소 ID(gymKey)가 있으면 그걸로 맞춘다. removed는 뺀 것.
/* 5.18.15 대표님(헬스장 케이블이 두세 종류인데 하나만 나옴): 케이블 종목이면 이 헬스장의 케이블 기구(크로스오버·케이블 스테이션)는 모두 고를 수 있게 */
const CABLE_BASES = new Set(['gm:cable-crossover', 'gm:cable-station']);
export const cableExercise = exerciseId => genericMachinesFor(exerciseId).some(g => CABLE_BASES.has(g.id));
export const cableMachine = m => CABLE_BASES.has(m?.generic ? m.id : m?.baseId || inferBaseId(m || {}) || '');
/* 이 종목에 쓸 수 있는 머신인지(5.13.29 프론트 로우 머신은 '프론트 로우' 종목 전용, 케이블 종목이면 케이블 기구 모두) */
function fitsFor(exerciseId){
 const gens = exerciseId ? new Set(genericMachinesFor(exerciseId).map(g => g.id)) : null, cabEx = !!gens && [...gens].some(g => CABLE_BASES.has(g));
 return m => !exerciseId || (ownExerciseOf(m) ? ownExerciseOf(m)===exerciseId : OWN_EX.has(exerciseId) && !m.generic ? false : m.generic ? gens.has(m.id) : m.baseId ? gens.has(m.baseId) || (CABLE_BASES.has(m.baseId) && cabEx) || m.exerciseId===exerciseId : (!m.exerciseId || m.exerciseId===exerciseId));
}
/* 5.18.16 대표님(목업 확정): 머신 창 안에서 제조사·모델을 찾아 이 헬스장에 바로 추가 — 이 종목에 맞는 제조사 모델만(도감 전체를 받아 둠) */
export function brandModelsFor(shared = {}, exerciseId = '', q = '', skip = new Set()){
 wantBrands();
 const fits = fitsFor(exerciseId), seen = new Set(), words = String(q).toLocaleLowerCase('ko').split(/\s+/).filter(Boolean);
 const hay = m => [m.makerLabel, m.manufacturer, m.modelLabel, m.model, m.line, m.name].filter(Boolean).join(' ').toLocaleLowerCase('ko');
 return [...BUILTIN_BRANDS, ...(shared.machineModels||[])].filter(m => { if(!m?.id || seen.has(m.id) || skip.has(m.id)) return false; seen.add(m.id); return fits(m) && words.every(w => hay(m).includes(w)); }).slice(0, 20);
}
export function brandMachinesAt(shared={}, gymName='', exerciseId='', gymKey=''){
 const models = new Map([...GENERIC_MACHINES.map(g => [g.id, {...g, generic:true}]), ...BUILTIN_BRANDS.map(b => [b.id, b]), ...(shared.machineModels||[]).map(m => [m.id, m])]);
 if((shared.gymMachines||[]).some(g => !g.removed && String(g.modelId||'').startsWith('bm:') && !models.has(g.modelId))) wantBrands();
 const fits = fitsFor(exerciseId);
 // 헬스장에서 고른 방식(spec: 무게 방식·움직임·무게 표시)을 모델 기본값 위에 덮는다
 return (shared.gymMachines||[]).filter(g => !g.removed && (gymKey && g.gymKey ? g.gymKey===gymKey : g.gymName===gymName)).map(g => { const m = models.get(g.modelId), sp = safeGymSpec(g.spec); return m && {...m, ...(sp?.load?{load:sp.load}:{}), ...(sp?.sided?{sided:sp.sided}:{}), ...(sp?.unit?{unit:sp.unit}:{}), ...(sp?.levelFirst!=null?{levelFirst:sp.levelFirst}:{}), ...(sp?.levelStep!=null?{levelStep:sp.levelStep}:{}), gymSpec:sp}; }).filter(m => m && fits(m)).map(m => ({...m, brand:!m.generic, atGym:true}));
}
export const brandModelId = (manufacturer, model) => `mm:${String(manufacturer).trim()}:${String(model).trim()}`.replace(/[^\p{L}\p{N}._: -]/gu, '-').slice(0, 120);
export const gymMachineId = (gymName, modelId) => `gx:${String(gymName).trim()}:${modelId}`.replace(/[^\p{L}\p{N}._: -]/gu, '-').slice(0, 120);

// 4.18.0 머신 중복 막기(대표님: '뉴텍 레그프레스 머신'·'뉴텍 레그 프레스 머신'·'뉴텍레그프레스머신'이 따로 생기는 건 시스템으로 막는다).
// 1) 같은 머신인지는 '정리한 이름'(machineKey)으로 본다: 띄어쓰기·대소문자·기호·'머신' 꼬리말 무시, 제조사 한글·영문 표기 통일,
//    운동 이름의 한글 표기를 영문 낱말로(레그 프레스 = Leg Press).
// 2) 새 모델 ID를 정리한 이름으로 만든다 → 누가 어떻게 적어도 공용 도감(Firestore) 문서가 하나다.
// 3) 이미 생긴 중복은 불러올 때 하나로 합치고(dedupeMachines), 옛 ID는 새 ID로 이어 준다(기록이 끊기지 않게).
const MAKER_ALIAS = [
 ['hammer-strength', ['hammerstrength','해머스트렝스','해머스트랭스','햄머스트렝스','해머','hammer']],
 ['life-fitness', ['lifefitness','라이프피트니스','라이프휘트니스']],
 ['cybex', ['cybex','싸이벡스','사이벡스']],
 ['technogym', ['technogym','테크노짐']],
 ['matrix', ['matrix','매트릭스']],
 ['panatta', ['panatta','파나타']],
 ['gym80', ['gym80','짐80']],
 ['drax', ['drax','드랙스','드락스']],
 ['precor', ['precor','프리코어','프레코']],
 ['nautilus', ['nautilus','노틸러스']],
 ['hoist', ['hoist','호이스트']],
 ['atlantis', ['atlantis','아틀란티스']],
 ['prime-fitness', ['primefitness','프라임피트니스','프라임']],
 ['watson', ['watson','왓슨']],
 ['bh-fitness', ['bhfitness','비에이치피트니스']],
 ['newtech', ['newtechwellness','newtech','뉴텍웰니스','뉴텍']],
];
const GENERIC_MAKER = new Set(['', '일반', '일반머신', '모름', '없음', '기타', 'generic', 'unknown']);
// 한글 운동 낱말 → 영문(길게 맞는 것부터)
const WORD = [['아이소래터럴','isolateral'],['아이소레터럴','isolateral'],['아이소라테랄','isolateral'],['백익스텐션','backextension'],['크로스오버','crossover'],['익스텐션','extension'],['인클라인','incline'],['디클라인','decline'],['리어델트','reardelt'],['트라이셉스','tricep'],['트라이셉','tricep'],['바이셉스','bicep'],['바이셉','bicep'],['어브덕션','abduction'],['업덕션','abduction'],['어덕션','adduction'],['아웃타이','abduction'],['이너타이','adduction'],['풀다운','pulldown'],['풀오버','pullover'],['스쿼트','squat'],['버티컬','vertical'],['래터럴','lateral'],['라테랄','lateral'],['레터럴','lateral'],['프레스','press'],['체스트','chest'],['숄더','shoulder'],['시티드','seated'],['로우','row'],['레그','leg'],['라잉','lying'],['펙덱','pecdeck'],['플라이','fly'],['벤치','bench'],['글루트','glute'],['카프','calf'],['레이즈','raise'],['크런치','crunch'],['케이블','cable'],['스미스','smith'],['와이드','wide'],['토르소','torso'],['로터리','rotary'],['듀얼','dual'],['딥스','dip'],['친업','chinup'],['티바','tbar'],['델트','delt'],['리어','rear'],['랫','lat'],['렛','lat'],['힙','hip'],['핵','hack'],['컬','curl'],['앱','ab']];
const squash = s => String(s||'').toLocaleLowerCase('ko').replace(/[\s·.,_\-/°'"+&()]+/g, '');
const squashOuter = s => squash(String(s||'').replace(/\([^)]*\)/g, ' '));
export function makerKey(maker){
 const outer = squashOuter(maker), full = squash(maker);
 for(const [k, names] of MAKER_ALIAS) if(names.some(n => outer===n || outer.startsWith(n) || full.startsWith(n))) return k;
 return GENERIC_MAKER.has(outer) ? '' : outer;
}
export function modelKey(model, maker=''){
 let s = squash(model).replace(/biceps/g,'bicep').replace(/triceps/g,'tricep').replace(/dips/g,'dip');
 const mk = makerKey(maker), names = MAKER_ALIAS.find(a => a[0]===mk)?.[1] || (mk ? [mk] : []);
 for(const n of [...names].sort((a, b) => b.length - a.length)) if(n.length >= 2 && s.startsWith(n) && s.length > n.length){ s = s.slice(n.length); break; }
 for(const [ko, en] of WORD) s = s.split(ko).join(en);
 const t = s.replace(/(머신|기구|기계|machine)$/, '').replace(/^(머신|machine)/, '');
 return t || s;
}
export const machineKey = (maker, model) => `${makerKey(maker)}|${modelKey(model, maker)}`;
const keyOf = m => machineKey(m.manufacturer, m.model || m.name);
// 같은 머신으로 이미 있는 모델들(앱 기본 모델 먼저). 기본 모델은 같은 이름이 라인별로 여럿일 수 있어(해머 Plate-Loaded·MTS) 후보를 모두 돌려준다.
export function findSameMachines(maker, model, shared = {}){
 wantBrands(); const k = machineKey(maker, model); if(k.endsWith('|')) return [];
 const lineKey = b => machineKey(b.manufacturer, `${b.line||''} ${b.model}`);
 return [...BUILTIN_BRANDS.filter(b => keyOf(b)===k || lineKey(b)===k), ...(shared.machineModels||[]).filter(m => !m.hidden && keyOf(m)===k)];
}
export const canonicalModelId = (maker, model) => `mm:${makerKey(maker)||'etc'}:${modelKey(model, maker)}`.replace(/[^\p{L}\p{N}._: -]/gu, '-').slice(0, 120);
// 불러온 공용 도감에서 이미 생긴 중복을 하나로: 앱 기본 모델 > ID 사전순 첫 번째. gymMachines의 modelId도 옮기고 같은 헬스장 같은 머신은 하나만.
// 2026-11-28 대표님: 헬스플러스 안산1호점 벤치프레스 머신은 사이벡스가 아니라 드랙스 퓨어 플레이트 벤치(PPFB128) → 옛 ID를 옮김(헬스장 목록·지난 기록 모두)
export const FIXED_ALIAS = {'bm:cybex:plate-loaded:converging-bench-press':'bm:drax:pure-plate-plate-loaded:bench'};
export function dedupeMachines(shared = {}){
 // 기본 모델과 같은 키가 하나뿐일 때만 기본 모델로 잇는다(라인이 여럿이면 어느 것인지 몰라 그대로 둠)
 const alias = {...FIXED_ALIAS}, keep = [], byKey = new Map(), multi = new Set();
 for(const b of BUILTIN_BRANDS){ const k = keyOf(b); if(byKey.has(k)) multi.add(k); else byKey.set(k, b.id); }
 for(const k of multi) byKey.delete(k);
 const models = [...(shared.machineModels||[])].sort((a, b) => String(a.id).localeCompare(String(b.id)));
 for(const m of models){
  const k = keyOf(m), first = k.endsWith('|') || multi.has(k) ? null : byKey.get(k);
  if(first && first!==m.id){ alias[m.id] = first; continue; }
  if(!k.endsWith('|')) byKey.set(k, m.id);
  const b = m.baseId || inferBaseId(m); keep.push(b && b!==m.baseId ? {...m, baseId:b, baseInferred:true} : m);
 }
 const to = id => alias[id] || id, live = new Set(), out = [];
 for(const g of shared.gymMachines||[]) if(!g.removed) live.add(`${g.gymKey||g.gymName}|${to(g.modelId)}`);
 const seen = new Map(), gymDupes = {};
 for(const g of shared.gymMachines||[]){
  const modelId = to(g.modelId), k = `${g.gymKey||g.gymName}|${modelId}`;
  if(g.removed && live.has(k)) continue; // 같은 머신이 살아 있으면 '뺌' 표시는 무시
  if(seen.has(k)){ if(!g.removed) (gymDupes[seen.get(k)] ??= []).push(g); continue; } seen.set(k, g.id);
  out.push(modelId===g.modelId ? g : {...g, modelId, mergedFrom:g.modelId});
 }
 return {...shared, machineModels:keep, gymMachines:out, gymDupes, machineAlias:{...(shared.machineAlias||{}), ...alias}};
}
export const resolveMachineId = (shared = {}, id = '') => shared?.machineAlias?.[id] || FIXED_ALIAS[id] || id;

// 4.18.0 상위 머신 종류(gm:…) 찾기: 이미 있으면 그대로, 없으면 종목 번호 → 이름(괄호·제조사 빼고)으로. 못 찾으면 ''.
export function inferBaseId(m = {}){
 if(GENERIC_MACHINES.some(g => g.id===m.baseId)) return m.baseId;
 const ex = (m.exerciseId && EXERCISE_CATALOG.find(x => x.id===m.exerciseId)) || resolveExercise(m.model) || resolveExercise(m.name) || resolveExercise(`${m.manufacturer||''} ${m.model||''}`);
 return ex ? genericMachinesFor(ex.id)[0]?.id || '' : '';
}
// 상위 종류가 없는 머신 목록(관리 화면·점검용)
export function orphanMachines(shared = {}, personal = []){
 return [...(shared.machineModels||[]).filter(m => !m.hidden && !inferBaseId(m)).map(m => ({where:'공용', id:m.id, name:m.name || `${m.manufacturer} ${m.model}`})),
  ...personal.filter(m => !inferBaseId(m)).map(m => ({where:'내 머신', id:m.id, name:m.name}))];
}

/* 5.13.31 대표님: 종목을 찾는 모든 곳에서 머신 공식 이름(한글·영문)으로 쳐도 그 종목이 나오게.
   일반 머신 종류 → 그 종류로 하는 종목들, 제조사 모델 → 모델의 바탕 종류 → 종목들. 프론트 로우 모델은 프론트 로우 종목만 */
/* 전용 머신: 이 모델들은 그 종목에만(다른 종목 목록에 안 섞이고, 그 종목엔 이 모델들만) */
export const OWN_MACHINES = [[/:front-row$/, 'exercise:프론트 로우'], [/[:-]wide-pulldown(-front|-rear)?$/, 'exercise:와이드 풀다운']];
const OWN_EX = new Set(OWN_MACHINES.map(([, ex]) => ex));
export const ownExerciseOf = m => { const id = String(m?.id || ''); for(const [re, ex] of OWN_MACHINES) if(re.test(id)) return ex; return ''; };
export const frontRowOwn = ownExerciseOf;
let EXN = null, EXN_N = -1;
function exNameIndex(){
 wantBrands();
 if(EXN && EXN_N === BUILTIN_BRANDS.length) return EXN;
 EXN = new Map(); EXN_N = BUILTIN_BRANDS.length;
 const genEx = new Map();
 for(const x of EXERCISE_CATALOG) for(const g of genericMachinesFor(x.id)){ if(!genEx.has(g.id)) genEx.set(g.id, []); genEx.get(g.id).push(x.id); }
 const add = (id, n) => { if(!n) return; if(!EXN.has(id)) EXN.set(id, new Set()); EXN.get(id).add(String(n)); };
 for(const g of GENERIC_MACHINES) for(const id of genEx.get(g.id) || []){ add(id, g.name); for(const a of g.aliases || []) add(id, a); }
 for(const b of BUILTIN_BRANDS){ const own = ownExerciseOf(b); for(const id of own ? [own] : (genEx.get(b.baseId) || []).filter(i => !OWN_EX.has(i))){ add(id, b.name); add(id, b.model); } }
 return EXN;
}
export const machineNamesFor = exerciseId => [...(exNameIndex().get(exerciseId) || [])];
// 이 머신으로 하는 대표 종목: 내가 이 머신으로 기록한 종목 > 프론트 로우 전용 > 바탕 종류의 종목
export function exerciseOfMachine(m, workouts = []){
 const id = String(m?.id || ''), own = ownExerciseOf(m); if(own) return own;
 for(const w of [...workouts].sort((a, b) => String(b.date).localeCompare(String(a.date)))) for(const e of w.exercises || []) if(e.machineId === id && e.exerciseId) return e.exerciseId;
 /* 5.13.53 대표님: 케이블 스테이션은 여러 운동을 하는 기구라 기본 종목을 정하지 않음(쓴 적 있으면 위에서 그 종목) */
 if((m?.baseId || m?.id) === 'gm:cable-station') return ownExerciseOf(m) || '';
 return ownExerciseOf(m) || machineExerciseId(genericMachine(m?.baseId) || m) || '';
}
setMachineNames(id => machineNamesFor(id));
/** 세트에 함께 남기는 종목 모습(그 머신에서 한쪽 무게로 적는지까지) */
export const exSnap = (item, m) => ({...structuredClone(item), ...(perSideFor(m, item) ? {weightBasis: 'per-hand', handCount: 2, ...(pairLever(m) ? {oneLever: true} : {})} : {})});
