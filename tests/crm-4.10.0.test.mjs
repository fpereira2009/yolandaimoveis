import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import vm from 'node:vm';
import { crmAnalytics, crmToday } from '../functions/_shared/api/analytics.js';
import { onRequest } from '../functions/_shared/api/router.js';

const root = new URL('../',import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8');
const request = suffix => new Request('https://example.test/api/crm/analytics/overview'+suffix);

test('PDF executivo segue a jornada, tem gráficos e tabelas e mantém a instalação em Meu dia', async ()=>{
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id,{
      hidden:true, innerHTML:'', textContent:id, inert:false, disabled:false,
      events:{}, addEventListener(name,handler){this.events[name]=handler;},
      setAttribute(){}, replaceChildren(){}, focus(){}, append(){}, closest(){return this;},
      querySelector(){return this;}
    });
    return elements.get(id);
  }
  const mode=element('standalone');
  const app = read('public/app/index.html');
  assert.equal([...app.matchAll(/id="crm-install"/g)].length,1);
  assert.match(app,/<main id="view-dia"[\s\S]*?crm-today-data[\s\S]*?<footer[^>]*>\s*<button[^>]*id="crm-install"[^>]*hidden[^>]*>Instalar App<\/button>\s*<\/footer>/);
  const glossary=app.split('id="crm-report-data"')[1].match(/<footer[\s\S]*?<\/footer>/)[0];
  element('crm-glossary').innerHTML=glossary.match(/<dl[^>]*>([\s\S]+?)<\/dl>/)[1];
  assert.match(glossary,/<details>\s*<summary[^>]*>Glossário dos indicadores/);
  assert.deepEqual([...glossary.matchAll(/<dt>([^<]+)<\/dt>/g)].map(m=>m[1]),
    ['Usuários','Sessões','Buscas','Imóveis vistos','Contatos registrados','Captações']);
  const sample={
    period:'7',start:'2026-11-23',end:'2026-11-29',ga4Status:'demo',crm:{pending:Array.from({length:5},(_,index)=>({
      id:'LD-'+index,name:'Contato sintético '+index,phone:'000',interest:'Casa',elapsedMinutes:75
    })),commercial:{newCount:0,returned:2,visits:1,proposals:1,responseMinutes:45,responseSample:2}},
    ga4:{audience:{visitors:82,sessions:104},events:{property_search:102,property_view:60,whatsapp_click:21,lead_whatsapp:11,owner_lead:3,lead_error:1,property_share:6},
      properties:[{code:'YTI-9001',type:'Casa',neighborhood:'Centro',count:24},{code:'YTI-9002',type:'Casa',neighborhood:'Centro',count:19},
        {code:'YTI-9003',type:'Casa',neighborhood:'Centro',count:20}],propertyContacts:[{code:'YTI-9001',count:1}],
      demand:[{location:'Centro',type:'Casa',purpose:'Comprar',bedrooms:'3',count:28}],
      noResults:[{location:'Centro',type:'Casa',purpose:'Alugar',bedrooms:'3',count:5,activeListings:0},
        {location:'Centro',type:'Casa',purpose:'Comprar',bedrooms:'3',count:10,activeListings:0}]}
  };
  const window=element('window');
  window.location={hostname:'localhost'};
  vm.runInNewContext(read('public/app/hub.js'),{
    document:{getElementById:element,querySelectorAll:()=>[]},window,navigator:{},matchMedia:()=>mode,
    switchMainTab(){}, currentMainTab:'inteligencia',api:async()=>sample
  });
  const install=element('crm-install');
  assert.equal(install.hidden,true);
  window.events.beforeinstallprompt({preventDefault(){}});
  assert.equal(install.hidden,false);
  mode.matches=true;
  mode.events.change();
  assert.equal(install.hidden,true);
  await window.loadCrmReport();
  const dashboard=element('crm-report-data').innerHTML;
  assert.match(dashboard,/Resumo da Semana · Leitura em 10s<\/h2>.*?id="crm-web-general".*?<\/header><ul>(?:<li>[^<]+<\/li>){3}<\/ul>/);
  for(const state of ['Saudável','Atenção','Agir hoje']) assert.ok(dashboard.includes(state));
  assert.deepEqual([...dashboard.matchAll(/data-web-action="lead"/g)].length,3);
  assert.doesNotMatch(dashboard,/Abrir lead no Funil/);
  const intelligence=app.split('<main id="view-analytics"')[1].split('</main>')[0];
  const copyLabels=/Copiar p\/ WhatsApp|Copiar mensagem de captação/;
  assert.doesNotMatch(intelligence+dashboard,copyLabels);
  assert.match(intelligence,/>Exportar PDF<\/button>/);
  assert.match(dashboard,/crm-insight-cards.*?<dt>Contatos<\/dt>/);
  assert.match(dashboard,/24 views · 1 contato \(4,2% por evento\)/);
  assert.match(dashboard,/19 views.*?Aguardar mais visualizações\./);
  assert.match(dashboard,/Retornado<\/span><strong>2/);
  assert.match(dashboard,/Tempo médio até a primeira nota: <strong>45 min/);
  assert.equal(element('crm-environment').textContent,'Dados sintéticos · EXP');
  assert.equal(element('crm-environment').hidden,false);
  for(const [hostname,label] of [
    ['dev.yolanda-site.pages.dev','Ambiente DEV'],['teste.yolanda-site.pages.dev','Ambiente TESTE'],
    ['yolandaimoveis.com.br',''],['www.yolandaimoveis.com.br','']
  ]){
    window.location.hostname=hostname;
    await window.loadCrmReport();
    assert.equal(element('crm-environment').textContent,label);
    assert.equal(element('crm-environment').hidden,!label);
  }
  assert.match(dashboard,/<td>YTI-9001<\/td>/);
  assert.match(dashboard,/<td>YTI-9003<\/td>/);
  assert.match(dashboard,/<td>YTI-9002<span[^>]*>amostra pequena<\/span><\/td>.*?Aguardar mais visualizações/);
  assert.match(dashboard,/<td>Alugar · Casa · Centro · 3\+ quartos<span[^>]*>amostra pequena/);
  assert.match(dashboard,/<td>Comprar · Casa · Centro · 3\+ quartos<\/td>/);
  const shareCard=dashboard.match(/<aside class="crm-share-panel[^"]*">(.*?)<\/aside>/)[1];
  assert.match(shareCard,/^<h2>Compartilhamento por WhatsApp<\/h2>.*?Fora do funil linear.*?<small>Evento property_share<\/small>.*?crm-share-count">6/);
  assert.equal(shareCard.split('Compartilhamento por WhatsApp').length-1,1);
  assert.doesNotMatch(shareCard,/Indicador lateral \(A6\)|Compartilhamento pelo WhatsApp|Compartilhamentos/);
  assert.equal([...dashboard.matchAll(/Comprar \(Venda\) × Alugar \(Locação\)/g)].length,2);
  const funnel=element('crm-web-funnel-data').innerHTML;
  assert.match(funnel,/21 cliques WhatsApp → 11 registrados<\/strong><span>10 cliques sem registro confirmado no CRM/);
  assert.match(funnel,/class="crm-error-box".*?class="crm-funnel-error">Erros de contato: 1.*?ALERTA CRÍTICO/);
  assert.match(funnel,/59% por evento/);
  assert.match(funnel,/Ponta a ponta: 11% por evento/);
  assert.match(funnel,/Nem toda ficha aberta vem de uma busca/);
  assert.doesNotMatch(funnel,/Compartilhamento por WhatsApp|property_share/);
  assert.match(element('crm-web-general').innerHTML,/Vermelho · Agir hoje/);
  sample.ga4.properties.push({code:'YTI-9014',type:'Apartamento',neighborhood:'Bairro Quatro',count:24});
  sample.ga4.demand.push({location:'Bairro Quatro',count:7},{location:'Bairro Cinco',count:6},{location:'Bairro Seis',count:5});
  sample.ga4.noResults.push({location:'Bairro Quatro',count:8},{location:'Bairro Cinco',count:7});
  await window.loadCrmReport();
  await element('crm-report-pdf').events.click();
  const pdf=element('crm-print').innerHTML;
  assert.doesNotMatch(pdf,copyLabels);
  assert.deepEqual([...pdf.matchAll(/<div><span>([^<]+)<\/span><strong>[^<]+<\/strong><small>[^<]+<\/small><\/div>/g)].map(m=>m[1]),[
    'Usuários','Sessões','Buscas','Imóveis vistos','Contatos registrados','Captações'
  ]);
  assert.equal([...pdf.matchAll(/class="crm-print-chart"/g)].length,2);
  assert.equal([...pdf.matchAll(/<table\b/g)].length,2);
  for(const heading of ['Resumo da Semana','Para hoje','Jornada do Cliente','Funil de Conversão &amp; Perdas',
    'Compartilhamento por WhatsApp','Status no Funil / CRM','Demanda Imobiliária','Eficiência da Vitrine','Oportunidades de Captação']){
    assert.ok(pdf.includes('<h2>'+heading+'</h2>'),heading);
  }
  assert.match(pdf,/<details open><summary><strong>Glossário dos Indicadores/);
  assert.match(pdf,/Pessoas distintas consideradas ativas/);
  assert.match(pdf,/<td>YTI-9014<\/td>/);
  assert.match(pdf,/<td>Bairro Cinco<span/);
  assert.match(pdf,/<li><div><span>Bairro Seis<\/span>/);
  assert.match(pdf,/<strong>LD-4<\/strong>/);
  assert.match(pdf,/crm-print-attention[^>]*><td>YTI-9001/);
  assert.match(pdf,/<td>5<\/td><td>0<\/td><td>Aguardar mais buscas<\/td>/);
  assert.ok(pdf.includes('<h2>Para hoje</h2>'));
  assert.doesNotMatch(pdf,/Contato sintético/);
  sample.ga4.properties.pop();
  sample.crm.pending=[];
  await window.loadCrmReport();
  assert.match(element('crm-web-general').innerHTML,/Amarelo · Atenção/);
  sample.ga4.events.lead_error=0;
  sample.ga4.previous={lead_whatsapp:11};
  sample.ga4.propertyContacts=[{code:'YTI-9001',count:3},{code:'YTI-9003',count:3}];
  sample.ga4.noResults=[];
  await window.loadCrmReport();
  assert.match(element('crm-web-general').innerHTML,/Verde · Saudável/);
});

test('Meu dia, barra rolável e PWA preservam as rotas operacionais',()=>{
  const home = read('public/index.html');
  const app = read('public/app/index.html');
  assert.match(app,/data-crm-tab="dia"/);
  const sidebar = app.match(/<aside id="crm-sidebar"[^>]*>([\s\S]*?)<\/aside>/)[1];
  const menu = sidebar.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.doesNotMatch(menu,/<details/);
  assert.deepEqual([...menu.matchAll(/data-crm-module="([^"]+)"/g)].map(match=>match[1]),[
    'dia','funil','crc','imoveis','inteligencia'
  ]);
  assert.match(sidebar,/Iêda Holanda F\. Sousa[\s\S]*CRECI-RJ 112406/);
  assert.match(read('public/app/hub.css'),/@media \(min-width:1024px\) \{\s*#crm-sidebar \{ inset:0 auto 0 0/);
  assert.doesNotMatch(app,/Importar CSV|Exportar CSV|view-exportar/);
  assert.match(read('public/app/hub.css'),/@page \{ size:A4 portrait/);
  assert.doesNotMatch(app,/\bCRC\b/);
  assert.doesNotMatch(home,/href="\/app\/manifest\.webmanifest"/);
  assert.match(app,/href="\/app\/manifest\.webmanifest"/);
  const manifest=JSON.parse(read('public/app/manifest.webmanifest'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.scope,'/app/');
  for(const icon of manifest.icons){
    const file=readFileSync(new URL('public'+icon.src,root));
    const [w,h]=icon.sizes.split('x').map(Number);
    assert.deepEqual([file.readUInt32BE(16),file.readUInt32BE(20)],[w,h]);
  }
  assert.doesNotMatch(read('public/app/sw.js'),/addEventListener\(['"]fetch|\bcaches\./);
  assert.match(read('public/app/hub.js'),/beforeinstallprompt/);
});

test('CRM renderiza SVGs do catálogo completo e abre o Funil sem filtro Meu dia',()=>{
  const app=read('public/app/index.html');
  const funnel=app.match(/<main id="view-funil"[\s\S]*?<\/main>/)[0];
  const todayScript=read('public/app/meu-dia.js');
  assert.doesNotMatch(funnel,/Meu dia|meu-dia-/i);
  assert.doesNotMatch(todayScript,/meuDiaFilter|meu-dia-funnel/);
  assert.match(todayScript,/diaAction==='indicator'\)\{\s*switchMainTab\('funil'\);\s*\}/);
  assert.doesNotMatch(read('public/js/crm-clients.js'),/activeCrcFilter === 'owners'/);
  const sources=[app,...['crm-navigation','crm-funnel','crm-clients'].map(name=>read('public/js/'+name+'.js'))];
  const names=[...new Set(sources.flatMap(source=>[...source.matchAll(/data-lucide="([a-z0-9-]+)"/g)].map(match=>match[1])))];
  for(const name of ['kanban','users','building-2','calendar','bar-chart-3','plus','user-plus','flame',
    'bell-ring','calendar-check','file-signature','wallet','smartphone','columns-3','alert-circle','user-check','arrow-right-left','file-text']){
    assert.ok(names.includes(name),name);
  }
  const rendered=new Map();
  const placeholders=names.map(name=>({
    attributes:[{name:'data-lucide',value:name}],
    getAttribute:key=>key==='data-lucide'?name:null,
    parentNode:{replaceChild:svg=>rendered.set(name,svg)}
  }));
  const document={
    querySelectorAll:selector=>selector==='[data-lucide]'?placeholders:[],
    createElementNS(namespace,tag){return {namespace,tag,children:[],setAttribute(){},appendChild(child){this.children.push(child);}};}
  };
  const context={document,console};
  vm.runInNewContext(read('public/js/lucide-crm-469.min.js'),context);
  context.lucide.createIcons();
  for(const name of names){
    const svg=rendered.get(name);
    assert.equal(svg?.tag,'svg',name);
    assert.equal(svg.namespace,'http://www.w3.org/2000/svg',name);
    assert.ok(svg.children.length,name);
  }
});

test('0013 é incremental e o painel preserva D1, isolamento e cache de GA4',async t=>{
  const sqlite = new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  const migrations=readdirSync(new URL('migrations/',root)).filter(x=>x.endsWith('.sql')).sort();
  for (const migration of migrations.filter(x=>x<'0013')) sqlite.exec(read('migrations/'+migration));
  sqlite.exec(read('tools/exp-410-seed.sql'));
  const snapshot=()=>sqlite.prepare("SELECT name,sql FROM sqlite_schema WHERE name NOT LIKE 'analytics_cache' AND tbl_name!='analytics_cache' ORDER BY name").all();
  const before=snapshot();
  sqlite.exec(read('migrations/0013_analytics_cache.sql'));
  assert.deepEqual(snapshot(),before);
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
  const env={DB:{prepare(sql){
    const statement=sqlite.prepare(sql);
    function wrap(params=[]){return {
      bind(...args){return wrap(args);},
      first:async()=>statement.get(...params),all:async()=>({results:statement.all(...params)}),
      run:async()=>statement.run(...params)
    };}
    return wrap();
  }}};
  const unconfigured=await(await crmAnalytics(env,request('?period=7'))).json();
  assert.equal(unconfigured.ga4Status,'not_configured');
  assert.equal(unconfigured.crm.leads,3);
  assert.equal(unconfigured.crm.properties.length,3);
  const today=await(await crmToday(env)).json();
  assert.equal(today.counts.open,4);
  assert.equal(today.counts.overdue,1);
  assert.equal(today.counts.visits,1);
  assert.equal(today.counts.prospecting,1);
  assert.equal(today.agenda.length,3);
  const noAuth=await onRequest({request:request(''),env,params:{route:['crm','analytics','overview']}});
  assert.equal(noAuth.status,503);
  const local=new Request('http://localhost:8788/api/crm/analytics/marketing?period=7');
  const demo=await(await crmAnalytics({...env,EXP_GA4_DEMO:'1'},local)).json();
  assert.equal(demo.ga4Status,'demo');
  assert.equal(demo.ga4.noResults[0].activeListings,0);
  assert.deepEqual(demo.crm.commercial,{newCount:1,returned:1,visits:1,proposals:0,responseMinutes:demo.crm.commercial.responseMinutes,responseSample:1});
  assert.ok(Math.abs(demo.crm.commercial.responseMinutes-45)<.01);
  assert.equal(demo.crm.pending.length,3);
  sqlite.exec("UPDATE leads SET followup_at=date('now','-3 hours') WHERE id=9003");
  const expanded=await(await crmAnalytics({...env,EXP_GA4_DEMO:'1'},local)).json();
  assert.equal(expanded.crm.pending.length,4);
  assert.equal((await(await crmAnalytics({...env,EXP_GA4_DEMO:'1'},request(''))).json()).ga4Status,'not_configured');

  const key=generateKeyPairSync('rsa',{modulusLength:2048});
  const pem=key.privateKey.export({type:'pkcs8',format:'pem'}).toString();
  const urls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    urls.push(url);
    if(url==='https://oauth2.googleapis.com/token'){
      const [header,payload,signature]=options.body.get('assertion').split('.');
      assert.equal(JSON.parse(Buffer.from(header,'base64url')).alg,'RS256');
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).scope,'https://www.googleapis.com/auth/analytics.readonly');
      assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+payload),key.publicKey,Buffer.from(signature,'base64url')));
      return Response.json({access_token:'token-sintetico'});
    }
    assert.match(url,/^https:\/\/analyticsdata\.googleapis\.com\/v1beta\/properties\/\d+:runReport$/);
    const query=JSON.parse(options.body);
    if(!query.dimensions.length)return Response.json({rows:[{metricValues:[{value:'12'},{value:'34'}]}]});
    if(query.dimensions[0].name==='customEvent:property_code'&&JSON.stringify(query.dimensionFilter).includes('property_view')){
      const value=query.offset==='1'?'YTI-9002':'YTI-9001';
      return Response.json({rowCount:2,rows:[{dimensionValues:[{value}],metricValues:[{value:'9'}]}]});
    }
    return Response.json({rows:[{dimensionValues:[{value:'dado-nao-permitido'}],metricValues:[{value:'9'}]}]});
  });
  const ga={...env,GA4_CLIENT_EMAIL:'demo@example.invalid',GA4_PRIVATE_KEY:pem,GA4_PROPERTY_ID:'123'};
  const first=await(await crmAnalytics(ga,request('?period=7'))).json();
  assert.equal(first.ga4Status,'ok');
  assert.deepEqual(first.ga4.audience,{visitors:12,sessions:34});
  assert.deepEqual(first.ga4.properties.map(row=>row.code),['YTI-9001','YTI-9002']);
  assert.equal(urls.length,12);
  await crmAnalytics(ga,request('?period=7&refresh=1'));
  assert.equal(urls.length,12);
  await crmAnalytics({...ga,GA4_PROPERTY_ID:'456'},request('?period=7'));
  assert.equal(urls.length,24);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM analytics_cache').get().n,2);
});
