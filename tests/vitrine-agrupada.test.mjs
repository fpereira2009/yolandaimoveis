import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {onRequestGet} from '../functions/index.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('public/js/vitrine-app.js');
const template = read('public/index.html');
const css = read('public/css/property-features.css');

function catalogHarness() {
  const listeners = {};
  const opened = [];
  const counter = {};
  const grid = {
    dataset:{}, classList:{toggle(_, value){grid.grouped = value;}},
    addEventListener(name, handler){listeners[name] = handler;},
    querySelectorAll(){return [];}
  };
  const context = vm.createContext({
    document:{getElementById:id=>id==='properties-grid'?grid:counter},
    safeRefreshIcons(){}, catalogFailed:false,
    properties:[{codigo:'YTI-0001',url:'/imoveis/casa-teste-yti-0001'}],
    openPropertyModal(...args){opened.push(args);},
    normalizeText:value=>String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),
    esc:value=>String(value).replace(/</g,'&lt;')
  });
  const section = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
  vm.runInContext(section('const propertyTypeLabels','function setFinalidadeFilter') +
    section('function propertyTypeKey','function parsePriceBound') +
    'renderPropertyCard = (p, priority) => "<article data-priority=" + priority + ">" + p.tipo + "</article>";',
    context);
  const render = (types, type) => {
    Object.assign(context,{items:types.map(tipo=>({tipo})),type});
    vm.runInContext('renderProperties(items, type)',context);
    return grid.innerHTML;
  };
  return {grid, counter, render, listeners, opened};
}

test('clique primário abre detalhes nas filas e na grade, com fallback para nova aba', () => {
  const {render,listeners,opened} = catalogHarness();
  const link = {
    href:'/imoveis/casa-teste-yti-0001',
    getAttribute(name){return name === 'data-property-modal-code' ? 'YTI-0001' : this.href;}
  };
  for (const type of ['Todos','Casa']) {
    render(['Casa'],type);
    const click = modifiers => {
      let prevented = false;
      listeners.click({
        button:0,...modifiers,
        target:{closest:selector=>selector === 'a[data-property-modal-code]' ? link : null},
        preventDefault(){prevented = true;}
      });
      return prevented;
    };
    for (const modifiers of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1}]) {
      assert.equal(click(modifiers),false);
    }
    assert.equal(click({}),true);
    assert.deepEqual(opened.at(-1),['YTI-0001',false,link]);
    assert.equal(link.href,'/imoveis/casa-teste-yti-0001');
  }
  assert.equal(opened.length,2);
});

test('agrupa dados já filtrados, ordena tipos e mantém prioridade no primeiro card', () => {
  const {grid,counter,render} = catalogHarness();
  const html = render(['Apartamento','Casa','Casa','Kitnet','Chácara','Sítio','Loft'],'');
  assert.equal(grid.grouped,true);
  assert.match(html,/Casas \(Exibindo 2 Imóveis\).*Apartamentos \(Exibindo 1 Imóvel\).*Kitnets \(Exibindo 1 Imóvel\).*Chácaras\/Sítios \(Exibindo 2 Imóveis\).*Imóveis do tipo Loft \(Exibindo 1 Imóvel\)/);
  assert.doesNotMatch(html,/Comerciais|Terrenos/);
  assert.equal((html.match(/data-priority=true/g)||[]).length,1);
  assert.ok(html.includes('Casas (Exibindo 2 Imóveis)') && html.indexOf('data-priority=true') < html.indexOf('Apartamentos'));
  assert.equal(counter.textContent,'Exibindo 7 imóveis');
  const direct = render(['Comercial'],'Comercial');
  assert.equal(grid.grouped,false);
  assert.doesNotMatch(direct,/property-type|Exibindo/);
  assert.match(render([],'Todos'),/Nenhum imóvel encontrado/);
  assert.doesNotMatch(grid.innerHTML, /property-type/);
});

test('controles rolam por card em cada direção e anunciam limites e ausência de overflow', () => {
  const {render,listeners} = catalogHarness();
  const html = render(['Casa','Casa'],'Todos');
  assert.match(html,/aria-controls="property-type-track-0" aria-label="Rolar Casas para a esquerda"/);
  assert.match(html,/aria-controls="property-type-track-0" aria-label="Rolar Casas para a direita"/);
  assert.match(html,/role="region" aria-labelledby="property-type-title-0"/);
  const button = step => ({
    dataset:{propertyScroll:String(step)}, setAttribute(_, value){this.disabled = value;},
    getAttribute(){return this.disabled;}, closest(){return {querySelector:()=>track};}
  });
  const previous = button(-1);
  const next = button(1);
  const controls = {querySelectorAll:()=>[previous,next]};
  const track = {
    children:[{offsetLeft:0},{offsetLeft:376}], scrollWidth:736, clientWidth:360, scrollLeft:0,
    matches:()=>true, parentElement:{querySelector:()=>controls},
    scrollBy({left}){this.scrollLeft += left;}
  };
  const update = () => listeners.scroll({target:track});
  const click = btn => listeners.click({target:{closest:()=>btn}});
  update();
  assert.equal(controls.hidden,false);
  assert.equal(previous.disabled,'true');
  click(previous);
  assert.equal(track.scrollLeft,0);
  click(next);
  update();
  assert.equal(track.scrollLeft,376);
  assert.equal(next.disabled,'true');
  click(previous);
  assert.equal(track.scrollLeft,0);
  track.scrollWidth = track.clientWidth;
  update();
  assert.equal(controls.hidden,true);
  assert.match(css,/\.property-type-controls button \{[^}]*width:var\(--touch-target-min\); height:var\(--touch-target-min\);[^}]*background:var\(--color-moss\); color:var\(--color-white\);/);
  assert.match(css,/overflow-x: auto;\s*scroll-snap-type: x mandatory/);
  assert.match(css,/\.property-type-track \.property-image-frame \{ aspect-ratio: 16 \/ 10; \}/);
});

test('home entrega links reais sem JS e usa fallback quando D1 falha', async () => {
  const request = new Request('https://example.test/');
  const next = () => new Response(template,{headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}});
  const row = {id:1,slug:'casa-teste-yti-0001',title:'Casa </script><script>alert(1)</script>',type:'Casa',purpose:'Comprar',price:1,neighborhood:'Centro',city:'Resende - RJ'};
  const DB = {prepare(sql){
    assert.match(sql,/WHERE deleted_at IS NULL/);
    return {all:async()=>({results:[row]})};
  }};
  const response = await onRequestGet({request,next,env:{DB}});
  const html = await response.text();
  assert.match(html, /id="results-counter"[^>]*>\s*Exibindo 1 imóvel\s*<\/span>/);
  assert.match(html,/<noscript>\s*<ul[\s\S]*?href="\/imoveis\/casa-teste-yti-0001"[\s\S]*?href="https:\/\/wa\.me\/[\s\S]*?<\/noscript>/);
  assert.match(html,/type="application\/json" id="catalog-initial-data"/);
  assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  for (const count of [0, 3]) {
    const result = await onRequestGet({request,next,env:{DB:{prepare(sql){return {all:async()=>({results:sql.includes('FROM properties') ? Array(count).fill(row) : []})};}}}});
    assert.match(await result.text(), new RegExp('id="results-counter"[^>]*>\\s*Exibindo '+count+' imóveis\\s*<'));
  }
  const degraded = await onRequestGet({request,next,env:{DB:{prepare(){throw new Error('offline');}}}});
  const fallback = await degraded.text();
  assert.match(fallback,/Catálogo temporariamente indisponível/);
  assert.match(fallback, /id="results-counter"[^>]*>\s*<\/span>/);
  assert.match(fallback,/href="\/sitemap.xml"/);
  assert.doesNotMatch(fallback,/id="catalog-initial-data"/);
});
