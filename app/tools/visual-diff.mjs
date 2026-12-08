// 5.16.0 화면 회귀 비교: 고치기 전에 `npm run shots:base`, 고친 뒤 `npm run shots:check`.
// 전 화면을 다섯 폭으로 찍어(tools/ui-unify-audit.mjs) 그림을 픽셀로 비교하고, 달라진 화면만 .visual/diff 에 나란히 남긴다.
// node tools/visual-diff.mjs base|check [폭들] [화면 정규식]   (그림 비교는 파이썬 PIL 사용)
import {spawnSync} from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..'), V = path.join(root, '.visual');
const [mode = 'check', widths = '360,412,560,860,1280', only = ''] = process.argv.slice(2), dir = path.join(V, mode === 'base' ? 'base' : 'now');
fs.rmSync(dir, {recursive: true, force: true});
const r = spawnSync(process.execPath, [path.join(here, 'ui-unify-audit.mjs'), dir, widths, ...(only ? [only] : [])], {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
if (r.status) { console.error('캡처 실패'); process.exit(1); }
console.log(`${mode === 'base' ? '기준' : '지금'} 화면 ${fs.readdirSync(path.join(dir, 'shots')).length}장 → ${path.relative(root, dir)}`);
if (mode === 'base') process.exit(0);
const py = `
import sys,os
from PIL import Image,ImageChops
a,b,out=sys.argv[1:4]; os.makedirs(out,exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out,f))
A,B=set(os.listdir(a)),set(os.listdir(b)); same=0; diff=[]
for n in sorted(A&B):
    x=Image.open(os.path.join(a,n)).convert('RGB'); y=Image.open(os.path.join(b,n)).convert('RGB')
    bb=None if x.size!=y.size else ImageChops.difference(x,y).getbbox()
    if x.size==y.size and bb is None: same+=1; continue
    # shortcut: 초시계·움직이는 그림도 '다름'으로 잡힌다. 달라진 넓이로 줄 세워 사람이 판단, 잡음이 많아지면 시각을 고정
    area=1.0 if bb is None else (bb[2]-bb[0])*(bb[3]-bb[1])/(x.size[0]*x.size[1])
    w=x.size[0]+y.size[0]+8; side=Image.new('RGB',(w,max(x.size[1],y.size[1])),'#ff00ff'); side.paste(x,(0,0)); side.paste(y,(x.size[0]+8,0)); side.save(os.path.join(out,n))
    diff.append((area,n,bb))
print('비교',len(A&B),'같음',same,'다름',len(diff),'기준에만',len(A-B),'지금만',len(B-A))
for area,n,bb in sorted(diff,reverse=True): print(f'  {area*100:5.1f}%  {n}  {bb}')
sys.exit(1 if diff else 0)
`;
const c = spawnSync('python3', ['-c', py, path.join(V, 'base', 'shots'), path.join(dir, 'shots'), path.join(V, 'diff')], {stdio: 'inherit'});
process.exit(c.status ?? 1);
