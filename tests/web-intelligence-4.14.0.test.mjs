import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import test from 'node:test';
import {crmWebIntelligence,webDemand,webEfficiency,webEnvironment,webSla,webWindows} from '../functions/_shared/api/web-intelligence.js';
import {webFixture} from './helpers/web-intelligence-fixture.mjs';

const request=(host='localhost:8788',query='')=>new Request('http://'+host+'/api/crm/analytics/overview'+query);
const get=async (env,req=request())=>(await crmWebIntelligence(env,req)).json();
const hours=value=>value*3600_000;

test('Janelas completas, sem sobreposição, na virada de dia de São Paulo',()=>{
  const expected={start:'2026-11-26',end:'2026-12-02',previousStart:'2026-11-19',previousEnd:'2026-11-25'};
  assert.deepEqual(webWindows(7,new Date('2026-12-04T02:59:59Z')),expected);
  assert.equal(webWindows(7,new Date('2026-12-04T03:00:00Z')).end,'2026-12-03');
  for(const period of [7,30,90]) {
    const {start,end,previousStart,previousEnd}=webWindows(period,new Date('2026-01-03T03:00:00Z'));
    assert.equal((Date.parse(end)-Date.parse(start))/86400_000,period-1);
    assert.equal((Date.parse(previousEnd)-Date.parse(previousStart))/86400_000,period-1);
    assert.equal(Date.parse(start)-Date.parse(previousEnd),86400_000);
  }
  assert.equal(webEnvironment('dev.yolanda-site.pages.dev'),'DEV');
  assert.equal(webEnvironment('teste.yolanda-site.pages.dev'),'TESTE');
  assert.equal(webEnvironment('crc.yolandaimoveis.com.br'),'PRD');
  assert.equal(webEnvironment('localhost'),'EXP');
});

test('Demanda com contagem conhecida, distrito, limite R2 e score',()=>{
  const profile={purpose:'Venda',type:'Casa',location:'Penedo',bedrooms:'3'};
  const rows=[{...profile,count:3,known:true,zero:true},{...profile,purpose:'Comprar',count:1,known:false,zero:false}];
  const [partial]=webDemand(rows,[]);
  assert.deepEqual([partial.searches,partial.known,partial.noResults,partial.rate,partial.score,partial.review,partial.small],[4,3,3,1,null,true,true]);
  assert.match(partial.location,/Penedo.*Itatiaia/);
  const [complete]=webDemand(rows.slice(0,1),[]);
  assert.equal(complete.score,65);
  const [offered]=webDemand(rows.slice(0,1),[{city:'Itatiaia - RJ',neighborhood:'Penedo',purpose:'Comprar',type:'Casa',bedrooms:4,status:'Disponível'}]);
  assert.equal(offered.active,1);
  assert.equal(offered.review,false);
  const reserved={city:'Itatiaia',neighborhood:'Penedo',purpose:'Comprar',type:'Casa',bedrooms:4,status:'Reservado'};
  const [maximum]=webDemand([{...profile,count:10,known:true,zero:true}],[reserved]);
  assert.deepEqual([maximum.noResults,maximum.active,maximum.score,maximum.small,maximum.review],[10,0,100,false,true]);
  const [noStock]=webDemand(rows.slice(0,1),null);
  assert.deepEqual([noStock.active,noStock.score,noStock.review],[null,null,false]);
  const [unknownCount]=webDemand([{...profile,count:10,known:false,zero:false}],[]);
  assert.deepEqual([unknownCount.known,unknownCount.rate,unknownCount.score,unknownCount.review],[0,null,null,false]);
  assert.equal(webDemand([{...profile,location:'Texto não cadastrado',count:3,known:true,zero:true}],[])[0].score,null);
});

test('Eficiência em 10 e 20 aberturas, concorrentes, sem vínculo e imóveis encerrados',()=>{
  const counts=[9,10,20,30,25,22,0];
  const views=counts.map((count,index)=>({code:'YTI-000'+index,count}));
  const inventory=views.slice(0,6).map((row,index)=>({code:row.code,status:index===5?'Vendido':'Disponível'}));
  const contacts=[{code:'YTI-0001',count:1},{code:'YTI-0002',count:3},{code:'YTI-0003',count:3},{code:'YTI-0004',count:1}];
  const {top,closed,unmatched}=webEfficiency(views,contacts,inventory);
  const byCode=code=>top.find(row=>row.code===code);
  assert.equal(byCode('YTI-0000').review,false);
  assert.equal(byCode('YTI-0001').review,true);
  assert.equal(byCode('YTI-0001').level,null);
  assert.equal(byCode('YTI-0002').small,false);
  assert.equal(byCode('YTI-0002').level,'Alta');
  assert.equal(byCode('YTI-0003').level,'Média');
  assert.equal(byCode('YTI-0004').level,'Baixa');
  assert.equal(closed.length,1);
  assert.equal(unmatched[0].rate,null);
  const [over100]=webEfficiency([{code:'YTI-0000',count:2}],
    [{code:'YTI-0000',count:3}],[{...inventory[0],publicTitle:'Imóvel sintético'}],
    {clicks:[{code:'YTI-0000',count:8}]}).top;
  assert.deepEqual([over100.rate,over100.clicks,over100.review,over100.title],[1.5,8,false,'Imóvel sintético']);
  assert.equal(webEfficiency([],[],[inventory[5]]).closed.length,0);
  assert.equal(webEfficiency([],[],[inventory[5]],{closedCodes:[inventory[5].code]}).closed.length,1);
});

test('SLA inclui exatamente 24 e 48 horas, com pendentes e desconhecidos separados',()=>{
  const created='2026-12-01T03:00:00Z';
  assert.equal(webSla(hours(24)-1,created,created),'under24');
  assert.equal(webSla(hours(24),created,created),'from24To48');
  assert.equal(webSla(hours(48),created,created),'from24To48');
  assert.equal(webSla(hours(48)+1,created,created),'over48');
  assert.equal(webSla(-1,created,created),'unknown');
  assert.equal(webSla(null,created,null),'pending');
  assert.equal(webSla(null,null,null),'unknown');
});

test('Consulta SQLite sintética fica restrita a agregados e resiste a falhas parciais',async t=>{
  const {db,env}=webFixture();
  t.after(()=>db.close());
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('EXP não pode emitir requisições externas');});
  const batches=t.mock.method(env.DB,'batch');
  const lead=db.prepare('UPDATE leads SET created_at=?, first_contact_at=?, closed_at=?, stage=?, close_result=? WHERE id=?');
  const {start,end}=webWindows(7);
  lead.run(start+'T02:59:59Z',null,null,'Novo Lead',null,9001);
  lead.run(start+'T03:00:00Z',new Date(Date.parse(start+'T03:00:00Z')+hours(24)).toISOString(),
    end+'T03:00:00Z','Fechado','Ganho',9002);
  const [result,duplicate]=await Promise.all([get(env),get(env)]);
  assert.deepEqual(duplicate.d1,result.d1);
  assert.equal(batches.mock.callCount(),1);
  const d1=result.d1.metrics;
  assert.equal(result.status,'válido');
  assert.equal(result.state,'valid');
  assert.ok(result.d1.stockFetchedAt);
  assert.equal(result.ga4.testimonials.synthetic,true);
  assert.deepEqual(result.ga4.testimonials.directions,{prev:3,next:5});
  assert.equal(result.ga4.mock,true);
  assert.equal(d1.current.leads,2);
  assert.equal(d1.current.capture,1);
  assert.equal(result.ga4.events.owner_lead,3);
  assert.notEqual(d1.current.capture,result.ga4.events.owner_lead);
  assert.equal(d1.previous.leads,1);
  assert.equal(d1.closures.won,1);
  assert.equal(d1.sla.from24To48,1);
  assert.equal(d1.unattributed,2);
  assert.equal(result.ga4.events.whatsapp_click,21);
  assert.equal(result.ga4.events.property_search,28);
  assert.equal(result.ga4.events.property_filter,22);
  assert.doesNotMatch(JSON.stringify(result),/55000000000|Contato Sintético|Cliente Sintético/);
  assert.equal(result.d1.stock.Disponível,2);
  assert.ok(result.performance.top.length);
  for(const item of result.performance.top) {
    assert.deepEqual([item.titulo_publico,item.status,item.views_ga4,item.cliques_whatsapp,item.leads_d1,item.razao],
      [item.title,item.status,item.views,item.clicks,item.leads,item.rate]);
    assert.ok(['Disponível','Reservado'].includes(item.status));
    assert.ok(Number.isInteger(item.views_ga4));
  }
  assert.ok(result.ga4.fetchedAt&&result.d1.fetchedAt);
  assert.equal((await get({...env,EXP_GA4_DEMO:'0'})).status,'parcial');
  assert.equal((await get({...env,DB:undefined})).status,'parcial');
  assert.equal((await get({})).status,'indisponível');
  assert.equal((await get({...env,EXP_GA4_DEMO:'0'})).state,'ga4_error');
  assert.equal((await get({...env,DB:undefined})).state,'d1_error');
  assert.equal((await get({})).state,'d1_error');
  const stockOnly=await get({...env,DB:{...env.DB,batch(){throw Error('Falha de leads');}}});
  assert.equal(stockOnly.status,'parcial');
  assert.equal(stockOnly.state,'partial');
  assert.ok(stockOnly.d1.stockFetchedAt);
  assert.equal(stockOnly.d1.stock.Disponível,2);
  assert.equal(fetch.mock.callCount(),0);
  // The initial SSR open emits an independent property_view before any search interaction.
  assert.ok(result.ga4.events.property_view>result.ga4.events.property_search);
});

test('GA4 oficial simulado, concorrência, cache expirado, cooldown e estado desatualizado',async t=>{
  const {db,env}=webFixture();
  t.after(()=>db.close());
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'}});
  const vars={...env,GA4_PROPERTY_ID:'123',GA4_CLIENT_EMAIL:'fixture@example.invalid',GA4_PRIVATE_KEY:privateKey};
  db.exec("INSERT INTO blog_posts(id,slug,titulo,categoria_id,status,publicado_em) VALUES "+
    "(9510,'guia-sintetico','Guia sintético para o teste',(SELECT min(id) FROM blog_categories),'publicado','2026-11-01'),"+
    "(9511,'rascunho-sintetico','Rascunho sintético para teste',(SELECT min(id) FROM blog_categories),'rascunho',NULL)");
  let failed=false, tokens=0, noTraffic=false;
  const row=(dims,numbers)=>({dimensionValues:dims.map(value=>({value})),metricValues:numbers.map(value=>({value:String(value)}))});
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(url.startsWith('https://oauth2.googleapis.com/')) {
      tokens++;
      return failed?new Response('{}',{status:403}):Response.json({access_token:'fixture'});
    }
    assert.match(url,/v1beta\/properties\/123:runReport$/);
    const body=JSON.parse(options.body), names=body.dimensions.map(item=>item.name);
    let rows=[];
    if(!noTraffic&&!names.length) rows=[row([],[25,33,14])];
    if(!noTraffic&&names[0]==='eventName') rows=[row(['property_search'],[4]),row(['property_filter'],[3]),row(['whatsapp_click'],[1])];
    if(!noTraffic&&names[0]==='customEvent:filter_purpose') {
      assert.equal(body.dimensionFilter.filter.inListFilter.values.join(','),'property_search');
      rows=[row(['Venda','Casa','Penedo','3','0','true'],[3]),row(['Venda','Casa','Penedo','3','(not set)','(not set)'],[1])];
    }
    if(!noTraffic&&names[0]==='sessionDefaultChannelGroup') {
      rows=names.length===1?[row(['Organic Search'],[25,19]),row(['Referral'],[12,9]),row(['Direct'],[9,8])]:[
        row(['Organic Search','bing','organic'],[8]),row(['Organic Search','google','organic'],[17]),
        row(['Referral','fixture@example.invalid','referral'],[12]),row(['Direct','(direct)','(none)'],[9])
      ];
    }
    if(!noTraffic&&names[0]==='customEvent:slug') {
      rows=[row(['guia-sintetico','blog_view'],[7]),row(['guia-sintetico','blog_cta_click'],[2]),
        row(['rascunho-sintetico','blog_view'],[50]),row(['guia-sintetico?contato=dado-sintetico','blog_view'],[100]),
        row(['fora-da-allowlist','blog_view'],[40])];
    }
    if(!noTraffic&&names[0]==='customEvent:origin') {
      rows=[row(['blog'],[6]),row(['cta_final'],[2]),row(['origem-livre-sintetica'],[9])];
    }
    if(!noTraffic&&names.join(',')==='customEvent:property_code') {
      assert.deepEqual(body.dimensionFilter.filter.inListFilter.values,['whatsapp_click']);
      rows=[row(['YTI-9001'],[8]),row(['(not set)'],[70])];
    }
    if(!noTraffic&&names[0]==='sessionSource') rows=[row(['fixture@example.invalid','organic'],[3,2])];
    return Response.json({rows,metadata:{timeZone:'America/Los_Angeles'}});
  });
  const remote=request('dev.yolanda-site.pages.dev'), forced=request('dev.yolanda-site.pages.dev','?refresh=1');
  const [first,second]=await Promise.all([get(vars,remote),get(vars,remote)]);
  assert.equal(tokens,1);
  assert.equal(second.ga4.fetchedAt,first.ga4.fetchedAt);
  assert.equal(first.ga4.timeZone,'America/Los_Angeles');
  assert.equal(first.demand[0].noResults,3);
  assert.equal(first.demand[0].known,3);
  assert.equal(first.ga4.sources[0].name,'Outros / organic');
  assert.equal(first.ga4.sources[0].unclassified,true);
  assert.equal(first.performance.top.find(row=>row.code==='YTI-9001').clicks,8);
  assert.deepEqual(first.ga4.channels.map(row=>[row.name,row.primarySource,row.leads,row.rate]),[
    ['Organic Search','google / organic',null,null],['Referral',null,null,null],['Direct','(direct) / (none)',null,null]
  ]);
  assert.equal(first.ga4.testimonials,null);
  assert.deepEqual(first.ga4.articles,[{id:9510,blog_view:7,blog_card_click:0,blog_cta_click:2,blog_share:0}]);
  assert.deepEqual(first.ga4.ctaOrigins,[{origin:'cta_final',count:2},{origin:'blog',count:6},
    {origin:'faq',count:0},{origin:'como_funciona',count:0},{origin:'hero',count:0}]);
  assert.doesNotMatch(db.prepare('SELECT payload FROM analytics_cache').get().payload,
    /guia-sintetico|rascunho-sintetico|fora-da-allowlist|origem-livre-sintetica|dado-sintetico/);
  assert.doesNotMatch(db.prepare('SELECT payload FROM analytics_cache').get().payload,/fixture@example\.invalid/);
  await get(vars,forced);
  assert.equal(tokens,1);
  db.exec('UPDATE analytics_cache SET fetched_at=0');
  failed=true;
  const expired=await get(vars,remote);
  assert.equal(tokens,2);
  assert.equal(expired.status,'desatualizado');
  assert.equal(expired.state,'expired');
  assert.equal(expired.ga4.fetchedAt,first.ga4.fetchedAt);
  assert.equal((await get(vars,forced)).ga4.data,undefined);
  assert.equal(tokens,2);
  failed=false;
  noTraffic=true;
  db.exec('UPDATE leads SET deleted_at=created_at');
  const empty=await get(vars,request('teste.yolanda-site.pages.dev'));
  assert.equal(empty.status,'vazio');
  assert.equal(empty.state,'empty');
  assert.equal(tokens,3);
});

test('Pendências de primeiro contato usam prazos estritos e somente leads abertos',async t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-06T15:00:00Z')});
  const {db,env}=webFixture();
  t.after(()=>db.close());
  const update=db.prepare('UPDATE leads SET created_at=?,first_contact_at=NULL,stage=? WHERE id=?');
  update.run('2026-12-05T15:00:00Z','Novo Lead',9001);
  update.run('2026-12-04T15:00:00Z','Novo Lead',9002);
  update.run('2026-12-04T14:59:59Z','Novo Lead',9003);
  update.run('2026-12-03T15:00:00Z','Fechado',9004);
  const {d1}=await get(env);
  assert.deepEqual(d1.metrics.pendingFirstContact,{over24:2,over48:1});
  assert.equal(d1.stockFetchedAt,'2026-12-06T15:00:00.000Z');
  assert.deepEqual(d1.metrics.response,{attended:0,total:4,mean:null,median:null});
  db.exec("UPDATE leads SET first_contact_at=CASE id WHEN 9001 THEN '2026-12-06T15:00:00Z' "+
    "WHEN 9002 THEN '2026-12-06T15:00:00Z' WHEN 9003 THEN '2026-12-06T14:59:59Z' "+
    "ELSE '2026-12-03T14:59:59Z' END");
  const {metrics}=(await get(env)).d1;
  assert.deepEqual(metrics.pendingFirstContact,{over24:0,over48:0});
  assert.deepEqual(metrics.response,{attended:3,total:4,mean:40,median:48});
  assert.deepEqual(metrics.sla,{under24:0,from24To48:3,over48:0,pending:0,unknown:1});
});
