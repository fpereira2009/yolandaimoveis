import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import vm from 'node:vm';
import { crmAnalytics, crmToday } from '../functions/_shared/api/analytics.js';
import { getMeuDia } from '../functions/_shared/api/meu-dia.js';
import { onRequest } from '../functions/_shared/api/router.js';

const root = new URL('../',import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8').replace(/\r\n/g,'\n');
const request = suffix => new Request('https://example.test/api/crm/analytics/overview'+suffix);

test('Meu dia, barra rolável e PWA preservam as rotas operacionais',()=>{
  const home = read('public/index.html');
  const app = read('public/app/index.html');
  assert.match(app,/data-crm-tab="dia"/);
  const sidebar = app.match(/<aside id="crm-sidebar"[^>]*>([\s\S]*?)<\/aside>/)[1];
  const menu = sidebar.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.doesNotMatch(menu,/<details/);
  assert.deepEqual([...menu.matchAll(/data-crm-module="([^"]+)"/g)].map(match=>match[1]),[
    'dia','funil','crc','imoveis','blog','inteligencia'
  ]);
  assert.doesNotMatch(sidebar,/Iêda Holanda F\. Sousa|CRECI-RJ 112406/);
  assert.match(read('public/app/hub.css'),/@media \(min-width:1024px\) \{\s*#crm-sidebar \{ inset:0 auto 0 0/);
  assert.doesNotMatch(app,/Importar CSV|Exportar CSV|view-exportar/);
  assert.match(read('public/app/hub.css'),/@page \{ size:A4 portrait/);
  assert.doesNotMatch(app,/\bCRC\b/);
  assert.doesNotMatch(home,/href="\/app\/manifest\.webmanifest"/);
  assert.match(app,/<link rel="manifest" href="\/app\/manifest\.webmanifest" crossorigin="use-credentials">/);
  const manifest=JSON.parse(read('public/app/manifest.webmanifest'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.scope,'/app/');
  assert.equal(manifest.start_url,'/app/');
  assert.equal(manifest.name,'Yolanda CRM');
  assert.equal(manifest.short_name,'Yolanda CRM');
  assert.equal(manifest.theme_color,'#2C4A3E');
  assert.equal(manifest.background_color,'#F5F2EB');
  assert.deepEqual(manifest.icons.filter(icon=>icon.purpose==='any').map(icon=>icon.sizes),['192x192','512x512']);
  for(const icon of manifest.icons){
    const file=readFileSync(new URL('public'+icon.src,root));
    assert.equal(icon.type,'image/png');
    assert.equal(file.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const [w,h]=icon.sizes.split('x').map(Number);
    assert.deepEqual([file.readUInt32BE(16),file.readUInt32BE(20)],[w,h]);
  }
  assert.doesNotMatch(read('public/app/sw.js'),/addEventListener\(['"]fetch|\bcaches\./);
});

test('Menu usa pendências em São Paulo, vínculos únicos e oculta contagens não positivas',()=>{
  const badges=Object.fromEntries(['funil','crc','imoveis','blog'].map(key=>[key,{hidden:true,textContent:''}]));
  const context=vm.createContext({
    document:{querySelectorAll(selector){return [badges[selector.match(/"([^"]+)"/)[1]]];}}
  });
  vm.runInContext(read('public/js/crm-core.js')+read('public/js/crm-navigation.js'),context);
  vm.runInContext(`
    const RealDate = Date;
    Date = class extends RealDate { static now(){ return RealDate.parse('2026-12-07T02:59:59Z'); } };
    leads=[
      {stage:'Novo Lead',clientId:'CRC-01',followupAt:'2026-12-05'},
      {stage:'Qualificação',clientId:'CRC-01',followupAt:'2026-12-06'},
      {stage:'Proposta Enviada',clientId:'CRC-02',followupAt:'2026-12-07'},
      {stage:'Novo Lead',clientId:'CRC-03',followupAt:null},
      {stage:'Fechado',clientId:'CRC-04',closeResult:'Ganho',followupAt:'2026-12-05'},
      {stage:'Qualificação',clientId:'CRC-05',closeResult:'Perdido',followupAt:'2026-12-05'},
      {stage:'Encerrado',clientId:'CRC-06',followupAt:'2026-12-05'},
      {stage:'Qualificação',clientId:'CRC-07',closedAt:'2026-12-05',followupAt:'2026-12-05'}
    ];
    crcClients=['CRC-01','CRC-01','CRC-02','CRC-04','CRC-05','CRC-06','CRC-07','CRC-08'].map(id=>({id}));
    const crmProps=['Disponível','Reservado','Vendido','Alugado','Inativo'].map(status=>({status}));
    updateCrmLeadMenuCounts();
    updateCrmPropertyMenuCount();
    updateCrmBlogMenuCount(3);
  `,context);
  assert.deepEqual(badges.funil,{hidden:false,textContent:'1'});
  assert.deepEqual(badges.crc,{hidden:false,textContent:'2'});
  assert.deepEqual(badges.imoveis,{hidden:false,textContent:'2'});
  assert.deepEqual(badges.blog,{hidden:false,textContent:'3'});
  vm.runInContext(`
    Date = class extends RealDate { static now(){ return RealDate.parse('2026-12-07T03:00:00Z'); } };
    updateCrmLeadMenuCounts();
    updateCrmBlogMenuCount(0,true);
    updateCrmBlogMenuCount(3);
    setCrmMenuCount('imoveis',-1);
  `,context);
  assert.deepEqual(badges.funil,{hidden:false,textContent:'2'});
  assert.deepEqual(badges.blog,{hidden:true,textContent:''});
  assert.deepEqual(badges.imoveis,{hidden:true,textContent:''});
  vm.runInContext('leads=[]; updateCrmLeadMenuCounts();',context);
  assert.deepEqual(badges.funil,{hidden:true,textContent:''});
  assert.deepEqual(badges.crc,{hidden:true,textContent:''});
});

test('Instalar App preserva a oferta recebida antes de Meu dia e a consome uma vez',async()=>{
  const app=read('public/app/index.html');
  const head=app.split('</head>')[0];
  assert.match(head,/<script src="\/app\/install\.js\?v=[^"]+"><\/script>\s*<link rel="manifest"/);
  assert.match(app,/<button title="[^"]+"[^>]*id="crm-install"[^>]*hidden>Instalar App<\/button>/);
  const target=()=>({
    events:{},addEventListener(name,listener){this.events[name]=listener;}
  });
  const button={...target(),hidden:true};
  const standalone={...target(),matches:false};
  const window={...target(),isSecureContext:true};
  const document={...target(),readyState:'loading',getElementById:()=>button};
  const calls=[];
  vm.runInNewContext(read('public/app/install.js'),{
    window,document,matchMedia:()=>standalone,navigator:{serviceWorker:{async register(url,options){
      calls.push([url,options.scope]);
    }}}
  });
  let shown=0, prevented=false;
  const prompt={preventDefault(){prevented=true;},async prompt(){shown++;}};
  window.events.beforeinstallprompt(prompt);
  assert.equal(prevented,true);
  assert.equal(button.hidden,true);
  document.events.DOMContentLoaded();
  assert.equal(button.hidden,false);
  standalone.matches=true;
  standalone.events.change();
  assert.equal(button.hidden,true);
  standalone.matches=false;
  standalone.events.change();
  await button.events.click();
  await button.events.click();
  assert.equal(shown,1);
  assert.equal(button.hidden,true);
  window.events.beforeinstallprompt(prompt);
  window.events.appinstalled();
  assert.equal(button.hidden,true);
  assert.deepEqual(calls,[['/app/sw.js','/app/']]);
});

test('Meu dia apresenta saudação, ações de retorno e status do funil com layout responsivo',()=>{
  const app=read('public/app/index.html');
  const today=read('public/app/meu-dia.js');
  const css=read('public/app/hub.css');
  assert.match(app,/id="crm-greeting"[^>]*>Olá, Iêda<\/h2>/);
  assert.doesNotMatch(app,/crm-profile-name|crm-top-creci|Iêda Holanda F\. Sousa/);
  assert.match(today,/'desistiu'\?'Desistiu'/);
  const contacts=app.split('id="meu-dia-contact-actions"')[1].split('</div>')[0];
  assert.doesNotMatch(contacts,/Ligar para o contato|crm-phone-action/);
  assert.match(contacts,/aria-label="Abrir conversa no WhatsApp".*?data-lucide="message-circle"/);
  assert.doesNotMatch(contacts,/<span>/);
  assert.match(today,/<select name="result" required title="[^"]+"><option value="" selected><\/option>/);
  assert.match(today,/submit\.disabled=!event\.target\.value/);
  assert.match(css,/\.crm-contact-button,\.crm-contrast-action\s*\{[^}]*background:var\(--color-sand\)/);
  assert.match(css,/:is\(:hover,:active\)\s*\{[^}]*background:var\(--color-moss\)/);
  assert.match(css,/\.crm-overdue-card[^\n]*\{[^}]*background:var\(--color-stone\); border-color:var\(--color-border-muted\); color:var\(--color-brand-deep\)/);
  assert.match(css,/\.crm-whatsapp-action[^\n]*\{[^}]*background:var\(--color-whatsapp\)[^}]*color:var\(--color-white\)[^}]*border-radius:var\(--radius-pill\)/);
  for(const path of ['public/js/crm-funnel.js','public/js/crm-clients.js','public/app/meu-dia.js']){
    assert.match(read(path),/crm-overdue-card/);
  }
  assert.match(css,/font:700 var\(--text-crm-card-title\)\/1\.375 var\(--font-heading\)/);
  assert.match(today,/whatsapp\.href='https:\/\/wa\.me\/'.*?encodeURIComponent\(message\)/);
  assert.match(today,/const greeting=name\?'Olá '\+name:'Olá';/);
  assert.match(today,/greeting\+', aqui é a Iêda, gostaria de retomar o contato '/);
  assert.match(today,/'sobre o imóvel '\+row\.propertyCode\+'\.\.\.':'para\.\.\.'/);
  assert.doesNotMatch(today,/Status no Funil \/ CRM/);
  assert.match(today,/work\.append\(priorities\(panel\.fila,limit\),agenda\(panel\.agenda,returns\)\)/);
  assert.match(css,/#view-dia \.meu-dia-work\s*\{\s*grid-template-columns:/);
  assert.match(css,/\.crm-web-kpis > div > span\s*\{[^}]*white-space:nowrap/);
});

test('Controles do CRM têm títulos e as ações de card preservam a ordem e a linha única',()=>{
  const files=['public/app/index.html','public/app/hub.js','public/app/meu-dia.js',
    'public/js/crm-clients.js','public/js/crm-funnel.js','public/js/crm-lead-detail.js','public/js/crm-properties.js'];
  for(const path of files){
    for(const [tag] of read(path).matchAll(/<(?:button|select|input|textarea|summary)\b[^>]*>|<a\b[^>]*role="button"[^>]*>/g)){
      if(/type="hidden"/.test(tag))continue;
      assert.match(tag,/\btitle="[^"]+"/,path+' '+tag);
    }
  }
  const clients=read('public/js/crm-clients.js');
  assert.match(clients,/title="Marcar contato como feito"\s+class="[^"]*crm-nowrap-action[^"]*"[^>]*>[\s\S]*?<span>Contato Feito<\/span>[\s\S]*?openEditClient[^\n]*ml-auto/);
  assert.match(read('public/js/crm-funnel.js'),/crm-nowrap-action[^>]*>[\s\S]*?<span>Mover Etapa<\/span>/);
  assert.match(read('public/app/hub.css'),/\.crm-nowrap-action\s*\{\s*white-space:nowrap/);
  const properties=read('public/js/crm-properties.js');
  assert.match(properties,/<button[^>]*title="Editar imóvel" aria-label="Editar imóvel"[^>]*crm-contrast-action crm-icon-action"[^>]*><i[^>]*data-lucide="pencil"[^>]*><\/i><\/button>/);
  assert.match(properties,/<select[^>]*class="crm-contrast-action crm-property-status"/);
  assert.match(clients,/crm-contrast-action crm-nowrap-action crm-contact-done/);
  const css=read('public/app/hub.css');
  assert.match(css,/\.crm-contact-done\s*\{ flex:1;/);
  assert.match(css,/\.crm-property-actions \.crm-property-status\s*\{[^}]*height:44px/);
});

test('Ações de criação do CRM compartilham Terracota e preservam títulos em cada aba',()=>{
  const app=read('public/app/index.html');
  const css=read('public/app/hub.css');
  const navigation=read('public/js/crm-navigation.js');
  assert.match(app,/<button title="Criar novo lead"[^>]*id="header-primary-cta" class="crm-create-action"/);
  assert.match(app,/<button title="Cadastrar cliente no CRM"[^>]*class="crm-create-action"/);
  assert.match(css,/\.crm-create-action\s*\{[^}]*background:var\(--color-terracotta\)[^}]*color:var\(--color-white\)[^}]*white-space:nowrap/);
  assert.match(css,/\.crm-create-action:is\(:hover,:active\)\s*\{[^}]*background:var\(--color-terracotta-hover\)/);
  assert.match(css,/\.crm-create-action:focus-visible\s*\{[^}]*outline:2px solid var\(--color-moss\)/);
  for(const label of ['Novo Lead','Novo Cliente','Novo Imóvel']){
    assert.ok(navigation.includes('<span>'+label+'</span>'));
  }
});

test('CRM renderiza SVGs do catálogo completo e abre o Funil sem filtro Meu dia',()=>{
  const app=read('public/app/index.html');
  const funnel=app.match(/<main id="view-funil"[\s\S]*?<\/main>/)[0];
  const todayScript=read('public/app/meu-dia.js');
  assert.doesNotMatch(funnel,/Meu dia|meu-dia-/i);
  assert.doesNotMatch(todayScript,/meuDiaFilter/);
  assert.match(todayScript,/diaAction==='indicator'\)\{\s*switchMainTab\('funil'\);\s*\}/);
  assert.doesNotMatch(read('public/js/crm-clients.js'),/activeCrcFilter === 'owners'/);
  const sources=[app,...['crm-navigation','crm-funnel','crm-clients'].map(name=>read('public/js/'+name+'.js'))];
  const names=[...new Set(sources.flatMap(source=>[...source.matchAll(/data-lucide="([a-z0-9-]+)"/g)].map(match=>match[1])))];
  for(const name of ['kanban','users','building-2','calendar','bar-chart-3','plus','user-plus','flame',
    'bell-ring','calendar-check','file-signature','wallet','smartphone','columns-3','user-check','arrow-right-left','file-text','pencil']){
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
  assert.deepEqual(unconfigured.ga4Configuration,{missing:['GA4_PROPERTY_ID','GA4_CLIENT_EMAIL','GA4_PRIVATE_KEY'],invalid:[]});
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
  let rejectStatus=0;
  let rejectOAuth=0;
  let failNetwork=false;
  let failReportNetwork=false;
  let optionalInvalid=false;
  let signatures=0;
  const log=t.mock.method(console,'warn',()=>{});
  const row=(values,value)=>({dimensionValues:values.map(value=>({value})),metricValues:[{value:String(value)}]});
  const timeoutDescriptor=Object.getOwnPropertyDescriptor(AbortSignal,'timeout');
  Object.defineProperty(AbortSignal,'timeout',{value:undefined});
  t.after(()=>Object.defineProperty(AbortSignal,'timeout',timeoutDescriptor));
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    urls.push(url);
    assert.equal(options.redirect,'manual');
    assert.equal(options.method,'POST');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(typeof options.body,'string');
    if(url==='https://oauth2.googleapis.com/token'){
      if(failNetwork)throw new TypeError('AbortSignal.timeout is not a function: demo@example.invalid Bearer token-sintetico https://example.invalid/?assertion=jwt '+pem);
      if(rejectOAuth)return Response.json({error:'invalid_grant',
        error_description:'Invalid JWT Signature. demo@example.invalid token-sintetico '+pem},{status:rejectOAuth});
      assert.equal(options.method,'POST');
      assert.equal(new Headers(options.headers).get('content-type'),'application/x-www-form-urlencoded');
      assert.equal(typeof options.body,'string');
      const form=new URLSearchParams(options.body);
      assert.equal(form.get('grant_type'),'urn:ietf:params:oauth:grant-type:jwt-bearer');
      const assertion=form.get('assertion');
      assert.match(assertion,/^[\w-]+\.[\w-]+\.[\w-]+$/);
      const [header,payload,signature]=assertion.split('.');
      signatures++;
      assert.deepEqual(JSON.parse(Buffer.from(header,'base64url')),{alg:'RS256',typ:'JWT'});
      const {iat,exp}=JSON.parse(Buffer.from(payload,'base64url'));
      const now=Math.floor(Date.now()/1000);
      assert.ok(iat<=now-30&&iat>=now-32);
      assert.equal(exp-iat,3600);
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).scope,'https://www.googleapis.com/auth/analytics.readonly');
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).aud,'https://oauth2.googleapis.com/token');
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).iss,'demo@example.invalid');
      assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+payload),key.publicKey,Buffer.from(signature,'base64url')));
      return Response.json({access_token:'token-sintetico'});
    }
    assert.match(url,/^https:\/\/analyticsdata\.googleapis\.com\/v1beta\/properties\/\d+:runReport$/);
    assert.equal(new Headers(options.headers).get('authorization'),'Bearer token-sintetico');
    if(failReportNetwork)throw new TypeError('Failed to fetch https://example.invalid/?key=hidden demo@example.invalid');
    if(rejectStatus)return Response.json({message:'conteúdo sensível de teste'},{status:rejectStatus});
    const query=JSON.parse(options.body);
    if(optionalInvalid&&['customEvent:filter_purpose','customEvent:property_code'].includes(query.dimensions[0]?.name)){
      return Response.json({error:{status:'INVALID_ARGUMENT',message:'conteúdo sensível de teste'}},{status:400});
    }
    if(!query.dimensions.length)return Response.json({rows:[{metricValues:[{value:'12'},{value:'34'}]}]});
    if(query.dimensions[0].name==='customEvent:property_code'&&JSON.stringify(query.dimensionFilter).includes('property_view')){
      if(url.includes('/456:'))return Response.json({}, {status:400});
      const value=query.offset==='1'?'YTI-9002':'YTI-9001';
      return Response.json({rowCount:2,rows:[row([value,'view_item'],9)]});
    }
    if(query.dimensions[0].name==='pagePath'){
      const {slug}=sqlite.prepare("SELECT slug FROM properties WHERE code='YTI-9001'").get();
      return Response.json({rows:[row(['/imoveis/'+slug,'property_view'],8),row(['/fora-do-catalogo','property_view'],70)]});
    }
    if(query.dimensions.length===1&&query.dimensions[0].name==='eventName'){
      return Response.json({rows:[row(['view_item'],18),row(['property_view'],99),row(['generate_lead'],4),
        row(['lead_whatsapp'],89),row(['whatsapp_click'],11),row(['property_filter'],9),row(['property_share'],6),row(['lead_error'],2)]});
    }
    if(query.dimensions[0].name==='customEvent:filter_purpose'){
      return Response.json({rows:[row(['Alugar','Casa','Jardim da Serra','3'],7),row(['Alugar','Casa','dado-nao-permitido','3'],4)]});
    }
    return Response.json({rows:[{dimensionValues:[{value:'dado-nao-permitido'}],metricValues:[{value:'9'}]}]});
  });
  const ga={...env,GA4_CLIENT_EMAIL:'demo@example.invalid',GA4_PRIVATE_KEY:pem,GA4_PROPERTY_ID:'123'};
  const first=await(await crmAnalytics(ga,request('?period=7'))).json();
  assert.equal(first.ga4Status,'ok');
  assert.deepEqual(first.ga4.audience,{visitors:12,sessions:34});
  assert.deepEqual(first.ga4.properties.map(row=>row.code),['YTI-9001','YTI-9002']);
  assert.equal(first.ga4.events.property_view,18);
  assert.equal(first.ga4.events.lead_whatsapp,4);
  assert.equal(first.ga4.events.property_share,6);
  assert.equal(first.ga4.noResults[0].count,7);
  assert.equal(first.ga4.noResults[1].location,null);
  assert.ok(first.crm.propertyContacts.some(row=>row.code==='YTI-9001'&&row.count===1));
  assert.equal(urls.length,12);
  await crmAnalytics(ga,request('?period=7'));
  assert.equal(urls.length,12);
  const escapedKey=pem.replace(/\n/g,'\\r\\n');
  await crmAnalytics({...ga,GA4_PRIVATE_KEY:' "'+escapedKey+'" ',GA4_PROPERTY_ID:" 'properties/123' ",
    GA4_CLIENT_EMAIL:' "demo@example.invalid" '},request('?period=7&refresh=1'));
  assert.equal(urls.length,24);
  assert.equal(signatures,2);
  sqlite.exec(read('migrations/0014_meu_dia_v2.sql'));
  const day=await getMeuDia(ga,request(''));
  assert.deepEqual({...day.commercial},demo.crm.commercial);
  assert.ok(day.insights.some(item=>item.title==='Oportunidade de captação'));
  assert.equal(urls.length,24);
  const withPaths=await(await crmAnalytics({...ga,GA4_PROPERTY_ID:'456'},request('?period=7'))).json();
  assert.deepEqual(withPaths.ga4.properties.map(row=>[row.code,row.count]),[['YTI-9001',8]]);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM analytics_cache').get().n,2);
  const cachedBefore=sqlite.prepare("SELECT payload,fetched_at FROM analytics_cache WHERE property_id='123'").get();
  assert.doesNotMatch(cachedBefore.payload,/dado-nao-permitido|demo@example\.invalid|token-sintetico/);
  optionalInvalid=true;
  const optional=await(await crmAnalytics({...ga,GA4_PRIVATE_KEY:" '"+pem.replace(/\n/g,'\r\n')+"' "},
    request('?period=7&refresh=1'))).json();
  assert.equal(optional.ga4Status,'partial');
  assert.equal(optional.ga4Diagnostic,undefined);
  assert.deepEqual(optional.ga4.audience,first.ga4.audience);
  assert.deepEqual(optional.ga4.events,first.ga4.events);
  assert.equal(optional.ga4.noResults,null);
  assert.deepEqual(optional.ga4.properties.map(row=>row.code),['YTI-9001']);
  optionalInvalid=false;
  rejectOAuth=400;
  const unauthorized=await(await crmAnalytics(ga,request('?period=7&refresh=1'))).json();
  assert.deepEqual(unauthorized.ga4Diagnostic,{stage:'oauth',httpStatus:400,code:'OAUTH_HTTP_400_INVALID_GRANT',
    oauthError:'invalid_grant',summary:'Invalid JWT Signature.'});
  assert.doesNotMatch(JSON.stringify(unauthorized.ga4Diagnostic),/demo@example|token-sintetico|PRIVATE KEY/);
  assert.equal(unauthorized.ga4Status,'stale');
  rejectOAuth=0;
  failNetwork=true;
  const networkFailure=await(await crmAnalytics(ga,request('?period=7&refresh=1'))).json();
  assert.deepEqual(networkFailure.ga4Diagnostic,{stage:'oauth',httpStatus:null,code:'OAUTH_NETWORK_ERROR',
    exceptionName:'TypeError',exceptionMessage:'AbortSignal.timeout is not a function'});
  assert.equal(networkFailure.ga4Status,'stale');
  failNetwork=false;
  failReportNetwork=true;
  const reportNetworkFailure=await(await crmAnalytics(ga,request('?period=7&refresh=1'))).json();
  assert.deepEqual(reportNetworkFailure.ga4Diagnostic,{stage:'runReport',httpStatus:null,code:'GA4_NETWORK_ERROR',
    exceptionName:'TypeError',exceptionMessage:'Fetch failed'});
  assert.equal(reportNetworkFailure.ga4Status,'stale');
  failReportNetwork=false;
  const keyInvalid=await(await crmAnalytics({...ga,GA4_PRIVATE_KEY:'PEM INVÁLIDO'},request('?period=7&refresh=1'))).json();
  assert.deepEqual(keyInvalid.ga4Diagnostic,{stage:'oauth',httpStatus:null,code:'JWT_KEY_INVALID'});
  for(const code of [400,401,403,429]){
    rejectStatus=code;
    const degraded=await(await crmAnalytics(ga,request('?period=7&refresh=1'))).json();
    assert.equal(degraded.ga4Status,'stale');
    assert.equal(degraded.ga4Diagnostic.stage,'runReport');
    assert.equal(degraded.ga4Diagnostic.httpStatus,code);
    assert.equal(degraded.ga4.events.property_share,6);
    assert.equal(degraded.crm.leads,first.crm.leads);
    assert.ok(log.mock.calls.some(call=>call.arguments.includes(code)));
  }
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map(call=>call.arguments)),/conteúdo sensível|token-sintetico/);
  assert.deepEqual(sqlite.prepare("SELECT payload,fetched_at FROM analytics_cache WHERE property_id='123'").get(),cachedBefore);
  const noFallback=await(await crmAnalytics({...ga,GA4_PROPERTY_ID:'789'},request('?period=30'))).json();
  assert.equal(noFallback.ga4Status,'unavailable');
  assert.deepEqual(noFallback.ga4Diagnostic,{stage:'runReport',httpStatus:429,code:'RESOURCE_EXHAUSTED'});
  assert.doesNotMatch(JSON.stringify(noFallback.ga4Diagnostic),/conteúdo sensível/);
  assert.equal(noFallback.ga4,null);
  assert.ok(noFallback.crm.leads>0);
  const callsBeforeMiss=urls.length;
  const uncachedDay=await getMeuDia({...ga,GA4_PROPERTY_ID:'987'},request(''));
  assert.ok(uncachedDay.insights.every(item=>item.title==='Estoque baixo'));
  assert.equal(urls.length,callsBeforeMiss);
  rejectStatus=0;
  sqlite.prepare("UPDATE analytics_cache SET fetched_at=? WHERE property_id='123'").run(Date.now()-10_000);
  const refreshed=await(await crmAnalytics({...ga,GA4_CACHE_TTL_SECONDS:'5'},request('?period=7'))).json();
  assert.equal(refreshed.ga4Status,'ok');
  assert.ok(urls.length>callsBeforeMiss);
});

test('Meu dia, Blog e Inteligência Web usam a escala compacta e reservam 44 px aos controles',()=>{
  const app=read('public/app/index.html');
  const css=read('public/app/hub.css');
  assert.match(app,/text-base sm:text-lg mt-2">Gestão do Blog/);
  assert.match(css,/#view-dia,#view-blog,#view-analytics[^\n]+\{\s*font-size:var\(--text-crm-field\);/);
  assert.match(css,/#view-dia,#view-blog,#view-analytics[^\n]+:is\(button,summary\)\s*\{\s*min-width:var\(--touch-target-min\);\s*min-height:var\(--touch-target-min\);/);
});
