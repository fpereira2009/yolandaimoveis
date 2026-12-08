import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = p => fs.readFileSync(p,'utf8');
const window = {YTIConsent:{allowsAnalytics:()=>true}};
const context = {window,document:{addEventListener(){}}};
vm.runInNewContext(read('public/js/analytics.js'),context);
const track = window.YTIAnalytics.track;
const filters = {purpose:'Comprar',type:'Casa',location:'Manejo',bedrooms:3,searchUsed:true,count:0,search:'private@example.com'};
track('property_search',null,'filters',filters);
let p=window.dataLayer.at(-1);
for(const [k,v] of Object.entries({filter_purpose:'Comprar',filter_type:'Casa',filter_location:'Manejo',filter_bedrooms:3,search_used:true,results_count:0,no_results:true})) assert.equal(p[k],v,k);
assert.ok(!JSON.stringify(p).includes('private@example.com'));
track('property_filter',null,'filters',{...filters,count:5});
assert.equal(window.dataLayer.at(-1).results_count,5);
assert.equal(window.dataLayer.at(-1).no_results,false);
track('property_filter',null,'filters',{...filters,location:'private@example.com',type:'invalid',count:-1});
p=window.dataLayer.at(-1); assert.equal(p.filter_location,null);assert.equal(p.filter_type,null);assert.equal(p.results_count,null);assert.equal(p.no_results,null);
track('whatsapp_click',{codigo:'YTI-001'},'card');
p=window.dataLayer.at(-1);assert.equal(p.property_code,'YTI-001');assert.equal(p.results_count,null);assert.equal(p.filter_location,null);
// Exercise the actual filter functions with simulated DOM and timers.
const app=read('public/js/vitrine-app.js');
const start=app.indexOf('function setFinalidadeFilter(fin)');
const end=app.indexOf('function resetFilters()',start);
assert.ok(start>=0&&end>start);
const values={'filter-location':'Todos','filter-type':'Todos','filter-bedrooms':'0','filter-search':''};
let pending;let rendered;
Object.assign(context,{document:{getElementById:id=>(id in values ? {value:values[id]} : null),querySelectorAll:()=>[]},properties:[{codigo:'YTI-001',titulo:'Casa piscina',bairro:'Manejo',cidade:'Resende',tipo:'Casa',quartos:3,finalidade:'Comprar',descricao:''}],activeFinalidade:'Todos',normalizeText:v=>String(v??'').toLowerCase(),renderProperties:v=>{rendered=v},setTimeout:(fn,ms)=>{assert.equal(ms,700);pending=fn;return 1},clearTimeout:()=>{pending=undefined}});
vm.runInNewContext(app.slice(start,end),context);
const apply=()=>vm.runInNewContext("applyFilters('property_filter')",context);
const search=()=>vm.runInNewContext("applyFilters('property_search')",context);
values['filter-type']='Casa';apply();assert.equal(rendered.length,1);assert.equal(window.dataLayer.at(-1).results_count,1);
let n=window.dataLayer.length;apply();assert.equal(window.dataLayer.length,n);
values['filter-search']='pis';search();values['filter-search']='piscina';search();assert.equal(window.dataLayer.length,n);pending();assert.equal(window.dataLayer.length,n+1);assert.equal(window.dataLayer.at(-1).event,'property_search');
values['filter-search']='private@example.com';search();pending();assert.equal(window.dataLayer.at(-1).no_results,true);assert.ok(!JSON.stringify(window.dataLayer).includes('private@example.com'));
// Navigation drops any supplied property, contact and filter context.
window.location = {hostname:'dev.yolanda-site.pages.dev'};
track('property_nav', {codigo:'YTI-001',titulo:'private@example.com',valor:250000}, 'card', {...filters,direction:'next'});
p = window.dataLayer.at(-1);
assert.deepEqual(JSON.parse(JSON.stringify(p)), {
  event:'property_nav', direction:'next', contact_origin:null,
  property_code:null, property_name:null, property_type:null, property_city:null,
  property_neighborhood:null, property_price:null, property_purpose:null,
  filter_purpose:null, filter_type:null, filter_location:null, filter_bedrooms:null,
  filter_price_min:null, filter_price_max:null, search_used:null, results_count:null, no_results:null
});
n = window.dataLayer.length;
track('property_nav', null, null, {direction:'private@example.com'});
window.location.hostname = 'localhost';
track('property_nav', null, null, {direction:'prev'});
assert.equal(window.dataLayer.length, n);
console.log('Analytics 4.7.9: testes de payload, filtros, privacidade, debounce e duplicidade aprovados.');
