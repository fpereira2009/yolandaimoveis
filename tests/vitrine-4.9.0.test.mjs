import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {makeHtml} from '../functions/_shared/property-seo.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('public/index.html');
const app = read('public/js/vitrine-app.js');
const css = read('public/css/property-features.css');
const property = {
  id: 1, slug: 'casa-teste-yti-0001', title: 'Imóvel sintético', neighborhood: 'Centro',
  city: 'Resende - RJ', price: 500000, purpose: 'Comprar', type: 'Casa'
};
const key = 'properties/1/12345678-1234-4234-a234-1234567890ab';
const photos = [
  {object_key:key+'.webp', thumb_key:key+'-thumb.webp', width:960, height:640, thumb_width:480, thumb_height:320},
  {object_key:key.replace(/ab$/, 'ac')+'.jpg'}
];
const ssr = makeHtml(property, photos, 'https://example.test/imoveis/' + property.slug);

test('Home tem um main que contém a vitrine e preserva cabeçalho e rodapé', () => {
  assert.equal((home.match(/<main\b/g) || []).length, 1);
  const main = home.match(/<main id="conteudo-principal">([\s\S]*?)<\/main>/);
  assert.ok(main);
  assert.match(main[1], /id="properties-grid"/);
  assert.doesNotMatch(main[1], /<footer\b/);
  assert.ok(home.indexOf('</header>') < main.index);
});

test('acesso privado apenas no rodapé, diálogo acessível e sem sincronização pública', () => {
  assert.doesNotMatch(home + ssr, /Sincronizar|loadCatalog\(true\)/i);
  const [body, footer] = home.split('<footer');
  assert.doesNotMatch(body, /crc\.yolandaimoveis\.com\.br|Área da Corretora/);
  assert.match(footer.split('</footer>')[0], /href="https:\/\/crc\.yolandaimoveis\.com\.br"[^>]*>.*Área da Corretora/);
  assert.match(home, /role="dialog" aria-modal="true" aria-labelledby="property-modal-title"/);
  assert.match(app, /id="property-modal-title"/);
});

test('faixa inclusiva, limites independentes, invalidez, limpeza e privacidade', () => {
  const input = value => ({value, attrs:{}, setAttribute(attr, value) {this.attrs[attr] = value;}});
  const nodes = {
    'filter-location':input('Todos'), 'filter-type':input('Todos'), 'filter-bedrooms':input('0'),
    'filter-search':input(''), 'filter-price-min':input(''), 'filter-price-max':input(''),
    'price-filter-status':{textContent:''}
  };
  let rendered;
  const window = {YTIConsent:{allowsAnalytics:()=>true}};
  const context = vm.createContext({
    window, document:{addEventListener(){}, querySelectorAll:()=>[], getElementById:id=>nodes[id]},
    activeFinalidade:'Todos', properties:[0, 100000, 200000.10, 400000, null].map((valor, i)=>({
      valor, codigo:'YTI-000'+i, bairro:'Centro', finalidade:'Comprar', tipo:'Casa', quartos:2
    })),
    normalizeText:value=>String(value ?? '').toLowerCase(), renderProperties:items=>{rendered=items;},
    clearTimeout(){}
  });
  vm.runInContext(read('public/js/analytics.js'), context);
  vm.runInContext(app.slice(app.indexOf('function setFinalidadeFilter'),app.indexOf('// Carrossel do detalhe')), context);
  const min = nodes['filter-price-min'];
  const max = nodes['filter-price-max'];
  const apply = (lo, hi) => {
    min.value = lo;
    max.value = hi;
    vm.runInContext("applyFilters('property_filter')", context);
    return Array.from(rendered, item=>item.valor);
  };
  assert.deepEqual(apply('100.000','200.000'),[100000]);
  assert.equal(window.dataLayer.at(-1).filter_price_min,100000);
  assert.equal(window.dataLayer.at(-1).filter_price_max,200000);
  assert.deepEqual(apply('200.000',''),[200000.10,400000]);
  assert.equal(window.dataLayer.at(-1).filter_price_max,null);
  assert.deepEqual(apply('','0'),[0]);
  assert.deepEqual(apply('450000','500000'),[]);
  assert.equal(window.dataLayer.at(-1).no_results, true);
  assert.deepEqual(apply('0',''),[0,100000,200000.10,400000]);
  const emitted = window.dataLayer.length;
  assert.deepEqual(apply('10','1'),[0,100000,200000.10,400000,null]);
  assert.equal(max.attrs['aria-invalid'], 'true');
  assert.deepEqual(apply('privado@example.test',''),[0,100000,200000.10,400000,null]);
  assert.equal(min.attrs['aria-invalid'], 'true');
  assert.equal(window.dataLayer.length, emitted);
  assert.equal(JSON.stringify(window.dataLayer).includes('privado@example.test'),false);
  assert.equal(window.dataLayer.at(-1).property_code,null);
  assert.equal(window.dataLayer.at(-1).property_price,null);
  const panel = home.slice(home.indexOf('<!-- Barra de Filtros Interativos -->'),home.indexOf('<!-- Grid Responsivo'));
  const reset = panel.match(/<\/fieldset>\s*<button type="button" onclick="([^"]+)"\s+class="property-detail-control[^"]+">\s*Limpar filtros\s*<\/button>\s*<\/div>\s*$/);
  assert.ok(reset);
  assert.equal((panel.match(/onclick="resetFilters\(\)"/g) || []).length,1);
  nodes['filter-type'].value = 'Casa';
  nodes['filter-location'].value = 'Centro';
  nodes['filter-bedrooms'].value = '2';
  nodes['filter-search'].value = 'YTI-0001';
  vm.runInContext(reset[1], context);
  assert.deepEqual([min.value,max.value,min.attrs['aria-invalid']],['','','false']);
  assert.deepEqual(['filter-type','filter-location','filter-bedrooms','filter-search'].map(id=>nodes[id].value),['Todos','Todos','0','']);
  assert.equal(window.dataLayer.at(-1).filter_price_min,null);
  assert.equal(rendered.length,5);
});

test('os dois campos reutilizam a máscara do CRM e concluem pelo Enter', () => {
  const listeners = {};
  const document = {addEventListener(name, callback){listeners[name] = callback;}};
  const context = vm.createContext({window:{},document,Event});
  vm.runInContext(read('public/js/crm-input-masks.js'),context);
  const start = app.indexOf('function finishPriceInput');
  const end = app.indexOf('function applyFilters',start);
  vm.runInContext(app.slice(start,end),context);
  for (const id of ['filter-price-min','filter-price-max']) {
    assert.match(home,new RegExp('id="'+id+'" type="text" inputmode="numeric" enterkeyhint="done"'));
    const input = {
      id,value:'200000',selectionStart:6,selectionEnd:6,
      setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;},
      dispatchEvent(event){listeners[event.type]({target:this});},
      blur(){this.blurred=true;}
    };
    document.activeElement = input;
    listeners.input({target:input});
    assert.equal(input.value,'200.000');
    assert.equal(input.selectionStart,7);
    input.value = '1a500000';
    input.setSelectionRange(4,4);
    listeners.input({target:input});
    assert.equal(input.value,'1.500.000');
    assert.equal(input.selectionStart,4);
    input.setSelectionRange(2,2);
    let prevented = 0;
    listeners.keydown({target:input,key:'Backspace',preventDefault(){prevented++;}});
    assert.equal(input.value,'500.000');
    assert.equal(input.selectionStart,0);
    context.finishPriceInput({key:'Enter',currentTarget:input,preventDefault(){prevented++;}});
    assert.equal(input.blurred,true);
    assert.equal(prevented,2);
  }
});

test('modal percorre o foco nos dois sentidos e o devolve ao acionar Escape ou backdrop', () => {
  const handlers = {};
  const document = {body:{style:{overflow:'hidden'}}};
  const control = () => ({
    tabIndex:0, matches:()=>false, getClientRects:()=>[{}],
    focus(){document.activeElement = this;}
  });
  const first = control();
  const last = control();
  const opener = {...control(),isConnected:true};
  const background = {inert:true};
  const modal = {
    classList:{add(value){assert.equal(value,'hidden');}},
    addEventListener(name,callback){handlers[name] = callback;}
  };
  const dialog = {querySelectorAll:()=>[first, {...control(),tabIndex:-1}, last]};
  document.getElementById = id => ({'property-modal':modal,'property-modal-content':dialog})[id];
  const start = app.indexOf('function installPropertyModalControls');
  const end = app.indexOf('// Inicialização Protegida',start);
  const closeStart = app.indexOf('function closePropertyModal');
  const closeEnd = app.indexOf('// ==================== ÁREA DA CORRETORA',closeStart);
  const context = vm.createContext({
    document, modalOpener:opener, previousOverflow:'auto', inertBackground:[background],
    resetPropertyZoom(){}
  });
  vm.runInContext(app.slice(closeStart,closeEnd) + app.slice(start,end) + 'installPropertyModalControls()',context);
  first.focus();
  let prevented = 0;
  const key = (key,shiftKey=false) => handlers.keydown({key,shiftKey,preventDefault(){prevented++;}});
  key('Tab',true);
  assert.equal(document.activeElement,last);
  key('Tab');
  assert.equal(document.activeElement,first);
  handlers.click({target:{closest:()=>dialog}});
  assert.equal(document.activeElement,first);
  key('Escape');
  assert.equal(prevented,3);
  assert.equal(document.activeElement,opener);
  assert.equal(document.body.style.overflow,'auto');
  assert.equal(background.inert,false);
  context.modalOpener = opener;
  context.previousOverflow = '';
  first.focus();
  handlers.click({target:{closest:()=>null}});
  assert.equal(document.activeElement,opener);
});

function luminance(hex) {
  const rgb = hex.match(/\w\w/g).map(component => parseInt(component,16)/255)
    .map(value => value <= 0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4);
  return rgb[0]*0.2126 + rgb[1]*0.7152 + rgb[2]*0.0722;
}
const contrast = (a,b) => {
  const light = luminance(a);
  const dark = luminance(b);
  return (Math.max(light,dark)+0.05)/(Math.min(light,dark)+0.05);
};

test('tokens de terracota e WhatsApp atendem contraste AA nos fundos usados', () => {
  const source = Object.fromEntries([...read('public/css/tokens.css').matchAll(/--color-([\w-]+): #([\da-f]{6});/gi)].map(m=>[m[1],m[2]]));
  const tokens = Object.fromEntries([...css.matchAll(/--([\w-]+): var\(--color-([\w-]+)\);/g)].map(([,alias,token])=>[alias,source[token]]));
  const pairs = [
    ['terracotta-text','f5f2eb'], ['terracotta-text','ffffff'], ['terracotta-text','f8ebe7'],
    ['terracotta-hover','f5f2eb'], ['terracotta-button','ffffff'], ['terracotta-hover','ffffff'],
    ['terracotta-on-dark','42564e'], ['terracotta-on-dark','1e352c'], ['whatsapp-text','25d366']
  ];
  for(const [foreground, background] of pairs) {
    assert.ok(contrast(tokens[foreground],background) >= 4.5, foreground+' sobre #'+background);
  }
});

test('ficha com CSS local, scripts diferidos, mídia responsiva e contexto do navegador livre', () => {
  assert.doesNotMatch(ssr, /cdn\.tailwindcss\.com/);
  assert.match(ssr, /href="\/css\/tailwind\.min\.css"/);
  assert.equal([...ssr.matchAll(/<script src=[^>]+>/g)].every(([tag])=>tag.includes('defer')),true);
  const head = ssr.split('</head>')[0];
  const preload = head.match(/<link rel="preload" as="image" href="([^"]+)" fetchpriority="high" imagesrcset="([^"]+)" imagesizes="([^"]+)" media="\(width > 440px\)">/);
  const cover = ssr.match(/data-slide="0"><picture[^>]*><source[^>]*><img src="([^"]+)" width="960" height="640" srcset="([^"]+)" sizes="([^"]+)"[^>]+loading="eager" fetchpriority="high" decoding="async"/);
  assert.ok(preload);
  assert.ok(cover);
  assert.deepEqual(preload.slice(1),cover.slice(1));
  const phonePreload = head.match(/<link rel="preload" as="image" href="([^"]+-thumb\.webp)" fetchpriority="high" media="\(width <= 440px\)">/);
  const phoneSource = ssr.match(/<source media="\(width <= 440px\)" srcset="([^"]+)">/);
  assert.ok(phonePreload);
  assert.ok(phoneSource);
  assert.equal(phonePreload[1],phoneSource[1]);
  assert.equal((ssr.match(/fetchpriority="high"/g)||[]).length,3);
  const legacy = makeHtml(property, photos.slice(1), 'https://example.test/imoveis/' + property.slug);
  assert.match(legacy, /<link rel="preload" as="image" href="[^"]+\.jpg" fetchpriority="high">/);
  assert.match(legacy, /data-slide="0"><img [^>]*width="1600" height="1000"/);
  assert.doesNotMatch(makeHtml(property, [], 'https://example.test/imoveis/' + property.slug), /rel="preload" as="image"/);
  assert.doesNotMatch(home, /fetchpriority="high"/);
  assert.match(ssr, /width="960" height="640" srcset="[^"]+-thumb\.webp 480w, [^"]+\.webp 960w"/);
  assert.match(ssr, /data-slide="1"><img [^>]+loading="lazy" decoding="async"/);
  const gallery = read('public/js/property-detail-preview.js');
  assert.doesNotMatch(gallery+app,/addEventListener\(['"]contextmenu/);
  assert.match(gallery,/addEventListener\('dblclick'/);
  assert.match(gallery,/event\.touches\.length === 2/);
  assert.match(css,/\.seo-slide \{ overflow: hidden; \}/);
});
