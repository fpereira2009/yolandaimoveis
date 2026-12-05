import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('v9 exige consentimento e emite somente os campos oficiais', () => {
  let allowed = false;
  const window = {location:{hostname:'yolandaimoveis.com.br'},YTIConsent:{allowsAnalytics:()=>allowed}};
  vm.runInNewContext(read('public/js/analytics.js'),{window,document:{addEventListener(){}}});
  const {track,trackTestimonial,trackEditorial} = window.YTIAnalytics;
  track('property_view', {titulo:'Texto privado'}, 'card');
  trackTestimonial('testimonial_view');
  trackEditorial('faq_toggle',{faq_id:'tempo-venda'});
  assert.equal(window.dataLayer,undefined);
  allowed = true;
  const cases = [
    ['how_it_works_step',{step_number:2,direction:'next'}],
    ['faq_toggle',{faq_id:'tempo-venda'}],
    ['cta_click',{origin:'cta_final'}],
    ['blog_card_click',{slug:'guia-de-compra',position:1,origin:'home'}],
    ['blog_card_click',{slug:'guia-do-arquivo',position:7,origin:'arquivo'}],
    ['blog_view',{slug:'guia-de-compra',category:'Compra'}],
    ['blog_cta_click',{slug:'guia-de-compra'}],
    ['blog_share',{slug:'guia-de-compra',channel:'copy_link'}],
  ];
  for (const [event,params] of cases) trackEditorial(event,{...params,email:'synthetic@example.invalid',message:'privado',arq_q:'consulta sintética'});
  trackEditorial('how_it_works_step',{step_number:2,direction:'prev'});
  trackEditorial('faq_toggle',{faq_id:'synthetic@example.invalid'});
  trackEditorial('blog_share',{slug:'synthetic@example.invalid',channel:'copy_link'});
  assert.deepEqual(JSON.parse(JSON.stringify(window.dataLayer)),cases.map(([event,params])=>({event,...params})));
  for (const origin of ['como_funciona','faq','cta_final','blog']) {
    track('whatsapp_click',null,origin);
    assert.equal(window.dataLayer.at(-1).contact_origin,origin);
  }
  allowed = false;
  const count = window.dataLayer.length;
  trackEditorial('faq_toggle',{faq_id:'tempo-venda'});
  assert.equal(window.dataLayer.length,count);
});

test('carregador do GTM depende da ativação explícita no hostname permitido', () => {
  const added = [];
  const listeners = {};
  const form = {elements:{analytics:{},campaigns:{}},addEventListener(){}};
  const document = {
    cookie:'',
    createElement(tag) {
      return {tag,style:{},setAttribute(){},addEventListener(){},querySelector:()=>form,closest(){}};
    },
    documentElement:{style:{setProperty(){}}},
    head:{append(element){added.push(element);}},
    body:{append(){}},
    addEventListener(type,fn){listeners[type]=fn;},
  };
  const location = {hostname:'yolandaimoveis.com.br',reload(){}};
  const window = {};
  const writes = [];
  vm.runInNewContext(read('public/js/consent.js'),{window,document,location,
    localStorage:{getItem:()=>null,setItem:(...args)=>writes.push(args)},ResizeObserver:class{observe(){}},
  });
  assert.equal(added.length,0);
  assert.equal(window.dataLayer,undefined);
  listeners.click({target:{closest:()=>({hasAttribute:name=>name==='data-cookie-accept'})}});
  assert.equal(added.length,1);
  assert.equal(added[0].src,'https://www.googletagmanager.com/gtm.js?id=GTM-PT6FQG5R');
  assert.equal(writes.length,1);
  assert.equal(window.YTIConsent.allowsAnalytics(),true);
  assert.equal(window.dataLayer[1].event,'gtm.js');
});
