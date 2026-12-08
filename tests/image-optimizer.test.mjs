import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../public/js/image-optimizer.js',import.meta.url),'utf8').replace('export async','async');
test('canvas gera WebP ou refaz as duas imagens em JPEG se uma variante falhar', async () => {
  for (const fallback of [false,true]) {
    const attempts = [];
    let revoked = false;
    const context = vm.createContext({
      URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{revoked=true;}},
      Image:class {naturalWidth=3200;naturalHeight=1800;set src(value){this.onload();}},
      document:{createElement:() => ({
        getContext:()=>({fillRect(){},drawImage(){}}),
        toBlob(callback,type,quality) {
          attempts.push([this.width,type,quality]);
          callback({type:fallback && this.width===480 && type==='image/webp' ? 'image/png' : type,size:100});
        },
      })},
    });
    vm.runInContext(code,context);
    await assert.rejects(() => context.optimizeImage({type:'image/svg+xml',name:'x.svg'}),/Selecione/);
    const {full,thumb} = await context.optimizeImage({type:'image/heic',name:'foto.heic'});
    assert.deepEqual([full.width,full.height,thumb.width,thumb.height],[1600,900,480,270]);
    assert.equal(full.blob.type,fallback ? 'image/jpeg' : 'image/webp');
    assert.equal(thumb.blob.type,full.blob.type);
    assert.equal(attempts.length,fallback ? 4 : 2);
    assert.ok(attempts.every(attempt => attempt[2]===0.80));
    assert.equal(revoked,true);
  }
});
