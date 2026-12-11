import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import {onRequestGet} from '../functions/index.js';
import {crmWebIntelligence} from '../functions/_shared/api/web-intelligence.js';
import {webFixture} from './helpers/web-intelligence-fixture.mjs';
import {articlePage,archivePage,listPage} from '../functions/_shared/blog-pages.js';

const chrome = [
  process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(path => path && existsSync(path));
const publicRoot = new URL('../public/', import.meta.url);
const packageVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const socialPhotos = [
  [960,480,[66,123,169]], [240,480,[188,89,86]], [480,240,[92,138,87]],
  [360,360,[125,101,163]], [320,240,[175,123,55]],
].map(([width,height,rgb],index)=>({
  width,height,rgb,url:'/api/media/file/properties/9104/12345678-1234-4234-a234-12345678900'+index+'.webp'
}));
const markup = readFileSync(new URL('index.html', publicRoot), 'utf8');
const quote = 'Experiência sintética da negociação. '.repeat(12).trim();
const types = {html: 'text/html; charset=utf-8', js: 'application/javascript', css: 'text/css',
  webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml'};

async function until(check) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  assert.fail('O Chromium não atingiu o estado esperado');
}

test('Prateleira no Chromium headless: layout, teclado, toque, cache, eventos e métricas locais', {
  skip: !chrome && 'Chromium indisponível', timeout: 120000
}, async t => {
  let baseline;
  try {
    baseline = execFileSync('git', ['show', '51f7d5c:public/index.html'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
  } catch {
    t.diagnostic('Base 4.11.10 indisponível no histórico local.');
  }
  const web = webFixture();
  t.after(()=>web.db.close());
  const auditExp = process.env.YTI_CHECK_EXP_FOOTER === '1';
  const exp = 'http://127.0.0.1:8788';
  const crmBaseline = file => execFileSync('git',['show','2ada7c7:'+file],{encoding:'utf8'});
  const blogBaseline = file => execFileSync('git',['show','5d38698:'+file],{encoding:'utf8'});
  let baselineBlog;
  const dayWrites=[];
  const publicContacts=[];
  let priorityUpdated=false;
  let menuCountsEnabled=true;
  const contactWrites=[];
  const contactClients=['Ativo','Encerrado','Sem vínculo'].map((name,index)=>({
    id:'CRC-920'+(index+1),name:'Cliente sintético '+name,phone:'552499999920'+(index+1),
    modality:'Compra',regions:'Centro',budget:'A definir',preferences:'Casa',nextAction:'Retorno sintético'
  }));
  const contactLeads=contactClients.slice(0,2).map((client,index)=>({
    id:'LD-920'+(index+1),name:client.name,phone:client.phone,clientId:client.id,
    property:'Imóvel sintético',value:100000,modality:'Compra',category:'Interessado',temp:'Morno',
    stage:index===0?'Novo Lead':'Fechado',closeResult:index===0?null:'Perdido',history:[]
  }));
  const dayVisit={id:'LD-9102',name:'Visita Sintética',phone:'5524999900010',propertyCode:'YTI-9002',propertyTitle:'Apartamento sintético',
    stage:'Visita Agendada',level:1,daysLate:2,reason:'Visita sem resultado desde 02/12/2026',canRecordVisit:true,canReschedule:true};
  const dayLead={id:'LD-9101',name:'Cliente sintético',propertyId:'YTI-9001',propertyCode:'YTI-9001',
    stage:'Novo Lead',level:2,daysLate:0,reason:'Novo lead sem primeiro contato',canRecordVisit:false,canReschedule:false};
  const dayLate={id:'LD-9103',name:'Retorno sintético',stage:'Qualificação',level:4,daysLate:1,reason:'Retorno atrasado há 1 dia',canReschedule:true};
  const todayVisit={...dayVisit,id:'LD-9104',name:'Compromisso sintético',level:5,daysLate:0};
  const dayModel={today:'2026-12-04',geradoEm:'2026-12-04T12:00:00Z',resumo:{atrasados:2,abertos:4,novos:1,novos24h:0,visitas:1},
    fila:[dayVisit,dayLead,dayLate,todayVisit],proximaAcao:dayVisit,agenda:[todayVisit],limits:{mobile:3,desktop:5},
    followupDays:{'falou com o cliente':3,'sem resposta':1,'agendou visita':1},
    commercial:{newCount:1,returned:2,visits:3,proposals:1,responseMinutes:45,responseSample:2},
    acervo:{properties:{latest:{code:'YTI-9003',title:'Imóvel sintético <img src=x onerror=alert(1)>'},
      views:60,published:5,rented:2,sold:3,inactive:1},
      blog:{latest:{title:'Artigo sintético mais recente'},published:2,drafts:1,archived:3},
      testimonials:{latest:{excerpt:'Atendimento excelente.',author:'Pessoa S.'},published:2,archived:1}}};
  const previousTailwind = html => html.replace('/css/tailwind.min.css','/tailwind-4131.css');
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      res.setHeader('Cache-Control', 'no-store');
      const articleCount = Number(url.searchParams.get('articles') ?? 4);
      const blog = Array.from({length:articleCount},(_,i) => ({
        slug:'guia-sintetico-'+(i+1), titulo:'Artigo sintético de compra', resumo:'Resumo sintético',
        capa_alt:'Paisagem sintética', capa_legenda:'Legenda sintética da capa', publicado_em:'2026-12-01T10:00:00Z', atualizado_em:'2026-12-01T10:00:00Z',
        tempo_leitura_min:2, destaque:i===0?1:0, categoria:'Compra', categoria_slug:'compra',
        object_key:'blog/1/12345678-1234-4234-a234-1234567890ab.webp',
        thumb_key:i%2 ? 'blog/1/retrato.webp' : 'blog/1/paisagem.webp',
        corpo_html:'<h2>Compra planejada</h2><p>Texto sintético para leitura.</p><h3>Próximos passos</h3><ul><li>Etapa sintética</li></ul><blockquote>Citação sintética</blockquote><figure><img src="/img/resende-hero-480.webp" alt="Paisagem sintética"><figcaption>Legenda interna</figcaption></figure>',
        imoveis_relacionados:'["YTI-0001","YTI-0002"]',
      }));
      const DB = {prepare(sql) {
        const get = args => sql.includes('SELECT COUNT(*) AS total FROM blog_posts') ? [{total:7}] : sql.includes('FROM blog_posts p') ?
          (sql.includes('p.slug=?') ? blog.filter(item => item.slug === args[0]) : sql.includes('p.arquivado_em IS NOT NULL') ? Array.from({length:7},(_,i)=>({...blog[i%2],slug:'arquivo-sintetico-'+(i+1),titulo:'Avaliação sintética '+(i+1)})) : blog) :
          sql.includes('FROM blog_categories') ? [{nome:'Compra',slug:'compra',artigos:articleCount}] :
          sql.includes('FROM property_images') ? [1,2].map(id => ({id,property_id:1,object_key:'properties/1/foto-'+id+'.webp',position:id})) :
          sql.includes('FROM properties') ? [{id:1,slug:'casa-sintetica',title:'Casa sintética',neighborhood:'Centro',status:'Disponível',price:250000,purpose:'Comprar',city:'Resende',area_m2:100,bedrooms:2,bathrooms:1,parking:1}] : [];
        const bind = (...args) => ({bind,all:async()=>({results:get(args)}),first:async()=>get(args)[0]});
        return bind();
      }};
      if (/\/blog\/1\/(?:retrato|paisagem)\.webp$/.test(url.pathname)) {
        const [w,h] = url.pathname.endsWith('retrato.webp') ? [120,240] : [240,120];
        res.setHeader('Content-Type','image/svg+xml');
        return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="green"/></svg>');
      }
      const socialPhoto=socialPhotos.find(photo=>photo.url===url.pathname.replace(/\/properties\/910[1-5]\//,'/properties/9104/'));
      if (socialPhoto) {
        const {width,height,rgb}=socialPhoto;
        res.setHeader('Content-Type','image/svg+xml');
        return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><rect width="100%" height="100%" fill="rgb('+rgb.join(',')+')"/></svg>');
      }
      if (req.method==='POST' && url.pathname==='/api/public/contact') {
        const chunks=[];
        for await (const chunk of req)chunks.push(chunk);
        const payload=JSON.parse(Buffer.concat(chunks).toString());
        publicContacts.push(payload);
        res.setHeader('Content-Type','application/json');
        res.statusCode=payload.name==='Contato inválido'?400:201;
        return res.end(JSON.stringify(res.statusCode===400?{error:'Contato inválido no teste.'}:{ok:true}));
      }
      if (req.method==='PATCH' && url.pathname==='/api/leads/LD-9101') {
        priorityUpdated=true;
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify({...dayLead,followupAt:'2026-12-09',category:'Interessado',modality:'Compra'}));
      }
      if (url.pathname.startsWith('/api/media/file/')) {
        res.setHeader('Content-Type','image/webp');
        return res.end(readFileSync(new URL('img/resende-hero-480.webp',publicRoot)));
      }
      if (url.pathname === '/blog' || url.pathname.startsWith('/blog/')) {
        const previous = auditExp && url.searchParams.has('typography-base');
        if (previous && !baselineBlog) {
          const file = new URL('../functions/_shared/blog-pages.js',import.meta.url);
          const source = blogBaseline('functions/_shared/blog-pages.js').replace(/from '(\.[^']+)'/g,(_,path)=>'from '+JSON.stringify(new URL(path,file).href));
          baselineBlog = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
        }
        const handler = url.pathname === '/blog' ? (previous ? baselineBlog.listPage : listPage) : url.pathname === '/blog/arquivo' ? archivePage : (previous ? baselineBlog.articlePage : articlePage);
        const response = await handler({env:{DB,MEDIA_ENV:'preview',MEDIA_BUCKET:{},ASSETS:{fetch:async () => new Response(markup)}},request:new Request(url),
          params:{slug:url.pathname.split('/').at(-1)}});
        res.statusCode = response.status;
        res.setHeader('Content-Type', types.html);
        const html = await response.text();
        res.end(previous ? previousTailwind(html).replace(/\/css\/editorial\.css\?[^" ]+/, '/typography-base.css') : html);
      } else if (url.pathname === '/tailwind-4131.css') {
        res.setHeader('Content-Type',types.css);
        res.end(blogBaseline('public/css/tailwind.min.css'));
      } else if (auditExp && url.pathname === '/typography-base.css') {
        res.setHeader('Content-Type',types.css);
        res.end(blogBaseline('public/css/editorial.css'));
      } else if (url.pathname === '/app/') {
        const previous = auditExp && url.searchParams.has('density-base');
        const source = previous ? crmBaseline('public/app/index.html').replace(/\/app\/hub\.css\?[^" ]+/,'/density-base.css')
          : readFileSync(new URL('app/index.html',publicRoot),'utf8');
        const app = source
          .replace(/<script src="https:[^"]*cdn[.]tailwindcss[.]com[^"]*"><[/]script>/,
            '<link rel="stylesheet" href="/tailwind-4131.css">');
        res.setHeader('Content-Type',types.html);
        res.end(app);
      } else if (url.pathname === '/') {
        const count = Number(url.searchParams.get('count'));
        const rows = Array.from({length: count}, (_, i) => ({
          id: i, name: 'Pessoa Sintética', depoimento_texto: i === 0 ? quote : 'Texto sintético.',
          depoimento_autorizado_em: '2026-11-30T14:30:00.000Z'
        }));
        const properties = url.searchParams.has('properties') ? Array.from({length: 8}, (_, i) => ({
          id: i + 1, slug: 'casa-sintetica-' + (i + 1), title: 'Casa sintética',
          type: 'Casa', purpose: 'Comprar', price: 100000, city: 'Resende - RJ', neighborhood: 'Centro',
        })) : [];
        const page = url.searchParams.has('baseline') ? previousTailwind(baseline) : markup;
        const response = await onRequestGet({
          request: new Request('http://127.0.0.1/'),
          next: async () => new Response(page, {headers: {'Content-Type': types.html}}),
          env: {DB:{prepare(sql) {
            if (sql.includes('FROM clients')) return {all:async()=>({results:rows})};
            if (sql.includes('FROM properties')) return {all:async()=>({results:properties})};
            return DB.prepare(sql);
          }}},
        });
        res.setHeader('Content-Type', types.html);
        res.end(await response.text());
      } else if (auditExp && url.pathname === '/density-base.css') {
        res.setHeader('Content-Type',types.css);
        res.end(crmBaseline('public/app/hub.css'));
      } else if (!auditExp && url.pathname === '/api/crm/analytics/overview') {
        const response=await crmWebIntelligence(web.env,new Request(url));
        const model=await response.json();
        Object.assign(model.ga4.audience,{users:88,sessions:120});
        Object.assign(model.ga4.previousAudience,{users:100,sessions:100});
        Object.assign(model.ga4.previous,{property_search:model.ga4.events.property_search,property_share:0});
        delete model.ga4.previous.property_view;
        Object.assign(model.performance.top.find(row=>row.code==='YTI-9001'),{titulo_publico:null,views_ga4:2,leads_d1:3,razao:1.5,small:true,review:false,level:null});
        model.d1.metrics.pendingFirstContact={over24:0,over48:0};
        res.setHeader('Content-Type','application/json');
        res.end(JSON.stringify(model));
      } else if (auditExp && ['/api/crm/meu-dia','/api/crm/analytics/overview'].includes(url.pathname)) {
        const result = await fetch(exp + url.pathname + url.search);
        res.statusCode = result.status;
        res.setHeader('Content-Type','application/json');
        res.end(await result.text());
      } else if (req.headers.referer?.includes('meu-dia=redesign') && url.pathname.startsWith('/api/crm/meu-dia')) {
        res.setHeader('Content-Type','application/json');
        if(req.method==='POST'){
          const chunks=[];
          for await (const chunk of req)chunks.push(chunk);
          dayWrites.push({path:url.pathname,body:JSON.parse(Buffer.concat(chunks).toString())});
          return res.end(JSON.stringify({...dayModel,agenda:[...dayModel.agenda,{...dayLead,canRecordVisit:true}]}));
        }
        const empty=req.headers.referer.includes('empty=1');
        if(req.headers.referer.includes('pending=1'))return res.end(JSON.stringify({...dayModel,proximaAcao:dayLead}));
        return res.end(JSON.stringify(empty?{...dayModel,proximaAcao:null,fila:[],agenda:[],acervo:null,
          resumo:{atrasados:0,abertos:0,novos:0,visitas:0}}:priorityUpdated?
            {...dayModel,fila:dayModel.fila.map(row=>row.id===dayLead.id?{...row,reason:'Retorno atualizado no teste'}:row)}:dayModel));
      } else if (req.headers.referer?.includes('menu=counts') && ['/api/crm/meu-dia','/api/leads','/api/clients','/api/properties','/api/blog-posts'].includes(url.pathname)) {
        res.setHeader('Content-Type','application/json');
        const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
        const today=day.format(new Date());
        const yesterday=day.format(new Date(Date.now()-86_400_000));
        const positive={
          '/api/leads':[
            {...dayLead,id:'LD-9101',clientId:'CRC-01',followupAt:yesterday},
            {...dayLead,id:'LD-9102',clientId:'CRC-01',followupAt:today},
            {...dayLead,id:'LD-9103',clientId:'CRC-02',followupAt:null},
            {...dayLead,id:'LD-9104',clientId:'CRC-03',followupAt:yesterday,stage:'Fechado',closeResult:'Ganho'},
            {...dayLead,id:'LD-9105',clientId:'CRC-04',followupAt:yesterday,closeResult:'Perdido'},
          ],
          '/api/clients':['CRC-01','CRC-02','CRC-03','CRC-04','CRC-05'].map(id=>({id,name:'Cliente sintético'})),
          '/api/properties':['Disponível','Reservado','Vendido','Alugado','Inativo'].map((status,index)=>({
            code:'YTI-901'+index,title:'Imóvel sintético',status,
          })),
          '/api/blog-posts':[
            {id:1,titulo:'Artigo público',slug:'publico',status:'publicado'},
            {id:2,titulo:'Artigo arquivado',slug:'arquivo',status:'publicado',arquivado_em:today},
            {id:3,titulo:'Rascunho do artigo',slug:'rascunho',status:'rascunho'},
          ],
        };
        if(url.pathname === '/api/crm/meu-dia'){
          return res.end(JSON.stringify({...dayModel,today,acervo:{blog:menuCountsEnabled?{published:1}:null}}));
        }
        if(!menuCountsEnabled && url.pathname === '/api/blog-posts'){
          res.statusCode=503;
          return res.end(JSON.stringify({error:'Blog indisponível no teste.'}));
        }
        return res.end(JSON.stringify({items:menuCountsEnabled?positive[url.pathname]:[]}));
      } else if (req.headers.referer?.includes('contact-mode=1') && url.pathname==='/api/clients/CRC-9202' && req.method==='PATCH') {
        const chunks=[];
        for await(const chunk of req)chunks.push(chunk);
        const body=JSON.parse(Buffer.concat(chunks).toString());
        contactWrites.push(body);
        contactClients[1].nextAction=body.next_action;
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(contactClients[1]));
      } else if (req.headers.referer?.includes('contact-mode=1') && ['/api/clients','/api/leads'].includes(url.pathname)) {
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify({items:url.pathname==='/api/clients'?contactClients:contactLeads}));
      } else if (url.pathname === '/api/crm/meu-dia') {
        res.setHeader('Content-Type','application/json');
        res.end(JSON.stringify({today:'2026-12-04',geradoEm:'2026-12-04T12:00:00Z',resumo:{atrasados:0,abertos:0,novos:0,visitas:0},fila:[],agenda:[],insights:[],limits:{mobile:4,desktop:7}}));
      } else if (url.pathname.startsWith('/api/')) {
        res.setHeader('Content-Type', 'application/json');
        const category = {id:1,nome:'Compra',slug:'compra',artigos:1};
        const post = {...blog[0],id:1,categoria_id:1,status:'publicado',corpo_md:'## Panorama\n\n### Etapas\n\n**Destaque** e *ênfase* com [link](/blog).\n\n> Citação\n\n- Um\n- Dois\n\n1. Visitar\n2. Negociar\n\n| Coluna | Valor |\n| --- | --- |\n| A | B |\n\n![Foto](/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp)',imoveis_relacionados:'["YTI-0003"]',images:[{id:1,url:'/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp',alt:'Foto de teste',legenda:'Legenda da foto'}]};
        if (url.pathname === '/api/leads' && req.headers.referer?.includes('meu-dia=redesign')) {
          return res.end(JSON.stringify({items:[{...dayLead,followupAt:'2026-12-05',category:'Interessado',modality:'Compra'}]}));
        }
        if (url.pathname === '/api/blog-posts/1') return res.end(JSON.stringify(post));
        const properties = ['Disponível','Reservado','Vendido','Inativo','Outro'].map((status,i)=>({code:'YTI-000'+(i+1),title:'Imóvel sintético '+(i+1),status}));
        const fixtures = {'/api/blog-categories':[category],'/api/blog-posts':[post],'/api/properties':properties,
          '/api/clients':[{id:1,depoimento_autorizado:1}]};
        res.end(JSON.stringify({items:fixtures[url.pathname] || []}));
      } else {
        const file = new URL('.' + url.pathname, publicRoot);
        assert.ok(file.href.startsWith(publicRoot.href));
        res.setHeader('Content-Type', types[file.pathname.split('.').at(-1)] || 'application/octet-stream');
        res.end(readFileSync(file));
      }
    } catch {
      res.statusCode = 404;
      res.end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const profile = mkdtempSync(join(tmpdir(), 'yti-testimonials-'));
  const browser = spawn(chrome, [
    '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
    '--no-sandbox', '--remote-debugging-port=0', '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--user-data-dir=' + profile, 'about:blank',
  ], {windowsHide: true, stdio: 'ignore'});
  t.after(async () => {
    if (browser.exitCode == null && browser.signalCode == null) {
      const exited = once(browser, 'exit');
      browser.kill();
      await exited;
    }
    rmSync(profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 150});
  });
  const portFile = join(profile, 'DevToolsActivePort');
  const port = await until(() => existsSync(portFile) && readFileSync(portFile, 'utf8').split('\n')[0]);
  const [tab] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws, 'open');
  t.after(() => ws.close());
  let sequence = 0;
  const pending = new Map();
  ws.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
  });
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('Tempo excedido: ' + method));
    }, method === 'Page.navigate' ? 15000 : 5000);
    pending.set(id, message => {
      clearTimeout(timer);
      pending.delete(id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
    ws.send(JSON.stringify({id, method, params}));
  });
  const evaluate = async expression => {
    const result = await command('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || expression);
    return result.result.value;
  };
  await command('Page.enable');
  await command('Network.enable');
  await command('Network.setBlockedURLs', {urls: ['https://*']});
  await command('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    window.crmConsoleErrors = [];
    window.addEventListener('error', event => window.crmConsoleErrors.push(event.message));
    window.addEventListener('unhandledrejection', event => window.crmConsoleErrors.push(String(event.reason)));
    const originalError = console.error.bind(console);
    console.error = (...args) => { window.crmConsoleErrors.push(args.map(String).join(' '));originalError(...args); };
    window.metrics = {lcp: 0, cls: 0};
    window.testimonialCalls = [];
    window.propertyNavigation = [];
    window.howNavigation = [];
    Object.defineProperty(window, 'YTIAnalytics', {configurable: true, set(value) {
      const trackEditorial = value.trackEditorial;
      value.trackEditorial = (event, payload) => {
        if (event === 'how_it_works_step') howNavigation.push(payload);
        trackEditorial(event,payload);
      };
      const trackProperty = value.track;
      value.track = (...args) => {
        if (args[0] === 'property_nav') propertyNavigation.push(args[3].direction);
        trackProperty(...args);
      };
      const track = value.trackTestimonial;
      value.trackTestimonial = (...args) => {
        testimonialCalls.push(args);
        track(...args);
      };
      Object.defineProperty(window, 'YTIAnalytics', {value, writable: true, configurable: true});
    }});
    new PerformanceObserver(list => { for (const e of list.getEntries()) metrics.lcp = e.startTime; })
      .observe({type: 'largest-contentful-paint', buffered: true});
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) metrics.cls += e.value; })
      .observe({type: 'layout-shift', buffered: true});
  `});
  const key = (type, key, code, windowsVirtualKeyCode, text) => command('Input.dispatchKeyEvent', {
    type, key, code, windowsVirtualKeyCode, nativeVirtualKeyCode: windowsVirtualKeyCode, text,
  });
  const viewport = (width, mobile = false, height=850) => command('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile,
  });
  if(!auditExp) await t.test('Menu 4.15.2: contadores operacionais e zero oculto', async menuTest => {
    const badges=()=>evaluate(`[...document.querySelectorAll('.crm-menu [data-crm-count]')].map(
      badge=>[badge.dataset.crmCount,badge.textContent,badge.hidden,getComputedStyle(badge).display==='none'])`);
    const positive=[['funil','1',false,false],['crc','2',false,false],['imoveis','2',false,false],['blog','1',false,false]];
    const zero=positive.map(([module])=>[module,'',true,true]);
    const assertLayout=async()=>{
      assert.ok(await evaluate(`(() => {
        const menu=document.querySelector('.crm-menu');
        const buttons=[...menu.querySelectorAll('button[data-crm-module]')];
        return menu.scrollWidth<=menu.clientWidth && document.documentElement.scrollWidth<=innerWidth &&
          buttons.length===6 && buttons.every(button=>button.offsetWidth>=44 && button.offsetHeight>=44);
      })()`));
    };
    for(const [width,height] of [[360,800],[390,844],[768,1024],[1440,900]]){
      menuCountsEnabled=true;
      await viewport(width,false,height);
      await command('Page.navigate',{url:origin+'/app/?menu=counts'});
      await until(async ()=>JSON.stringify(await badges())===JSON.stringify(positive));
      await assertLayout();
      await evaluate("document.querySelector('[data-crm-module=funil]').click()");
      assert.deepEqual(await badges(),positive);
      await assertLayout();
      await evaluate("document.querySelector('[data-crm-module=blog]').click()");
      await until(()=>evaluate("document.querySelector('[data-blog-total]').textContent==='1'"));
      assert.deepEqual(await badges(),positive);
      await assertLayout();

      menuCountsEnabled=false;
      await evaluate("Promise.all([loadAll(),window.loadCrmBlog()])");
      assert.deepEqual(await badges(),zero);
      await assertLayout();
      assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
      menuTest.diagnostic(width+'×'+height+' · contagens 1/2/2/1 e quatro zeros ocultos');
    }
  });
  if (!auditExp) await t.test('Contatos no Funil e Clientes, filtro de vínculos e próxima ação opcional', async () => {
    const expectedCards=['crc-card-CRC-9202','crc-card-CRC-9203'];
    for(const [width,height] of [[360,800],[390,844],[430,900],[768,1024],[1280,900]]){
      const mobile=width<768;
      await viewport(width,mobile,height);
      const url=origin+'/app/?contact-mode=1';
      await command('Page.navigate',{url});
      await until(()=>evaluate("location.href==="+JSON.stringify(url)+" && !!document.querySelector('#lead-card-LD-9201')"));
      const select=tab=>evaluate("switchMainTab("+JSON.stringify(tab)+")");
      const checkContact=async selector=>{
        const contact=await evaluate(`(() => {
          const root=document.querySelector(${JSON.stringify(selector)});
          const whatsapp=root.querySelector('.crm-contact-links .crm-whatsapp-action');
          const phone=root.querySelector('.crm-phone-action');
          const size=element=>[element.offsetWidth,element.offsetHeight];
          const footer=root.querySelector('.crm-card-actions');
          const controls=footer?[...footer.querySelectorAll('a,button')].filter(el=>el.offsetWidth):[];
          const boxes=controls.map(el=>el.getBoundingClientRect());
          const color=getComputedStyle(whatsapp);
          return {text:whatsapp.textContent.trim(),label:whatsapp.getAttribute('aria-label'),
            textVisible:getComputedStyle(whatsapp.querySelector('span')).display!=='none',
            bar:footer?{
              labels:controls.map(el=>el.getAttribute('aria-label')),
              accessible:controls.every(el=>el.title&&el.getAttribute('aria-label')&&el.offsetHeight>=44&&el.offsetWidth>=44),
              row:boxes.every(box=>Math.abs(box.top-boxes[0].top)<1),
              gaps:boxes.slice(1).map((box,i)=>Math.round(box.left-boxes[i].right)),
              fills:Math.abs(boxes.at(-1).right-footer.getBoundingClientRect().right)<1,
              center:getComputedStyle(footer.querySelector('.crm-nowrap-action')).whiteSpace,
              fixedControls:controls.filter(el=>!el.classList.contains('crm-nowrap-action')).every(el=>el.offsetWidth===44),
              colors:[color.backgroundColor,color.color],
              rounded:parseFloat(color.borderTopLeftRadius)>=22
            }:null,
            wa:new URL(whatsapp.href).hostname,phone:phone.getAttribute('href'),
            visible:getComputedStyle(phone).display!=='none',whatsappSize:size(whatsapp),phoneSize:size(phone),
            fits:root.scrollWidth<=root.clientWidth&&document.documentElement.scrollWidth<=innerWidth};
        })()`);
        assert.deepEqual([contact.text,contact.label,contact.wa],['Chamar no WhatsApp','Chamar no WhatsApp','wa.me']);
        assert.match(contact.phone,/^tel:\+55\d{10,11}$/);
        assert.equal(contact.visible,mobile);
        assert.ok(contact.whatsappSize.every(size=>size>=44) && contact.fits,JSON.stringify({width,selector,...contact}));
        if(mobile)assert.ok(contact.phoneSize.every(size=>size>=44));
        if(contact.bar){
          const isLead=selector.startsWith('#lead-card-');
          assert.equal(contact.textVisible,false);
          assert.deepEqual(contact.bar.labels,[
            'Chamar no WhatsApp',...(mobile?['Ligar']:[]),...(isLead?['Mover Etapa','Detalhes do Lead']:['Contato Feito','Editar cliente'])
          ]);
          assert.ok(contact.bar.accessible&&contact.bar.row&&contact.bar.fills&&contact.bar.fixedControls&&contact.bar.rounded);
          assert.ok(contact.bar.gaps.every(gap=>gap===8));
          assert.equal(contact.bar.center,'nowrap');
          assert.deepEqual(contact.bar.colors,['rgb(37, 211, 102)','rgb(255, 255, 255)']);
        }else assert.equal(contact.textVisible,true);
      };
      await select('funil');
      await checkContact('#lead-card-LD-9201');
      await evaluate("openLeadDetail('LD-9201')");
      await checkContact('#lead-detail-modal');
      await evaluate("closeModal('lead-detail-modal')");
      await select('crc');
      assert.ok(await evaluate(`(() => {
        const row=document.querySelector('.crm-client-status-filters');
        const buttons=[...row.querySelectorAll('button')];
        return buttons.length===5 && row.scrollWidth<=row.clientWidth &&
          buttons.every(button=>button.offsetWidth>=44&&button.offsetHeight>=44&&button.scrollWidth<=button.clientWidth&&button.offsetTop===buttons[0].offsetTop);
      })()`));
      await checkContact('#crc-card-CRC-9202');
      await evaluate("document.querySelector('[data-crc=no-active-leads]').click()");
      assert.deepEqual(await evaluate("[...document.querySelectorAll('#crc-cards-grid article')].map(card=>card.id).sort()"),expectedCards);
      assert.equal(await evaluate("document.querySelector('[data-crc=no-active-leads]').getAttribute('aria-pressed')"),'true');
      await evaluate("openEditClient('CRC-9202')");
      await checkContact('#new-crc-modal');
      assert.equal(await evaluate("document.getElementById('crc-next-action').required"),false);
      if(width===360){
        await evaluate("(() => {const field=document.getElementById('crc-next-action');field.value='';field.form.requestSubmit();})()");
        await until(()=>contactWrites.length===1);
        await until(()=>evaluate("document.getElementById('new-crc-modal').classList.contains('hidden')"));
        assert.equal(contactWrites[0].next_action,'');
      }else{
        assert.equal(await evaluate("document.getElementById('crc-next-action').value"),'');
        await evaluate("closeModal('new-crc-modal')");
      }
      await evaluate("leads=[]; renderCrc()");
      assert.equal(await evaluate("document.querySelectorAll('#crc-cards-grid article').length"),3);
      await evaluate("document.querySelector('[data-crc=Todos]').click()");
      assert.equal(await evaluate("document.querySelectorAll('#crc-cards-grid article').length"),3);
      assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
    }
  });
  if (!auditExp) await t.test('Meu Dia: sete blocos, ações e isolamento', async dayTest => {
    for (const [width,height] of [[360,800],[390,844],[430,900],[1280,900]]) {
      const touch=width<768;
      await viewport(width,touch,height);
      await command('Emulation.setTouchEmulationEnabled',{enabled:touch});
      const url=origin+'/app/?meu-dia=redesign';
      await command('Page.navigate',{url});
      await until(()=>evaluate("location.href==="+JSON.stringify(url)+" && !!document.querySelector('[data-dia-block=depoimentos]')"));
      const view=await evaluate(`(() => {
        const view=document.getElementById('view-dia');
        const columns=selector=>getComputedStyle(view.querySelector(selector)).gridTemplateColumns.split(' ').length;
        return {blocks:[...view.querySelectorAll('[data-dia-block]')].map(el=>el.dataset.diaBlock),
          queue:[...view.querySelectorAll('[data-dia-block=fila] li')].map(el=>el.dataset.diaId),
          reasons:[...view.querySelectorAll('[data-dia-block=fila] li .meu-dia-reason')].map(el=>el.textContent),
          cols:[columns('.meu-dia-indicators'),columns('.meu-dia-work'),columns('.meu-dia-portfolio-grid')],
          kpis:[...view.querySelectorAll('.meu-dia-indicator strong')].map(el=>el.textContent),
          hero:view.querySelector('.meu-dia-start').innerText, agenda:view.querySelector('[data-dia-block=agenda]').innerText,
          funnel:!!view.querySelector('.meu-dia-funnel-status'), top:view.querySelector('.meu-dia-heading').innerText,
          priorityCopy:view.querySelector('[data-dia-block=fila] > p').textContent,
          caption:[...view.querySelectorAll('.meu-dia-indicator small')].map(el=>el.textContent),
          heroBorder:getComputedStyle(view.querySelector('.meu-dia-start')).borderInlineStartWidth,
          heroFlow:columns('.meu-dia-hero-body'),
          actions:(()=>{
            const group=view.querySelector('[data-dia-priority-actions]');
            const css=getComputedStyle(group);
            const bounds=group.getBoundingClientRect();
            const buttons=[...group.querySelectorAll('button')];
            const luminance=color=>color.match(/[\\d.]+/g).slice(0,3).map(Number).map(c=>c/255)
              .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
              .reduce((sum,channel,index)=>sum+channel*[.2126,.7152,.0722][index],0);
            return {display:css.display,gap:css.gap,columns:css.gridTemplateColumns.split(' ').length,
              labels:buttons.map(button=>button.textContent),
              icons:buttons.map(button=>[button.querySelector('svg')?.getAttribute('class'),button.querySelector('svg')?.getAttribute('aria-hidden')]),
              rightAligned:Math.abs(bounds.right-group.parentElement.getBoundingClientRect().right)<1,
              stacked:buttons.every((button,i)=>i===0||Math.abs(button.getBoundingClientRect().top-buttons[i-1].getBoundingClientRect().bottom-8)<1),
              allEnabled:buttons.every(button=>!button.disabled),
              visit:[buttons[0].getAttribute('aria-label'),buttons[0].title],
              equalWidths:new Set(buttons.map(button=>Math.round(button.getBoundingClientRect().width))).size===1,
              rows:new Set(buttons.map(button=>button.getBoundingClientRect().top)).size,
              fits:buttons.every(button=>{
                const box=button.getBoundingClientRect();
                return box.width>=44&&box.height>=44&&box.left>=bounds.left&&box.right<=bounds.right&&button.scrollWidth<=button.clientWidth;
              }),
              contrast:buttons.every(button=>{
                const style=getComputedStyle(button);
                const [dark,light]=[luminance(style.color),luminance(style.backgroundColor)].sort((a,b)=>a-b);
                return (light+.05)/(dark+.05)>=4.5;
              })};
          })(),
          mobileLogout:getComputedStyle(view.querySelector('.meu-dia-lock')).display!=='none',
          filterButtons:[...view.querySelectorAll('.meu-dia-filters button')].map(el=>[el.textContent,el.getAttribute('aria-pressed')]),
          filterGap:getComputedStyle(view.querySelector('.meu-dia-filters')).gap,
          agendaOnly:view.querySelector('.meu-dia-work').lastElementChild.dataset.diaBlock==='agenda',
          portfolioOrder:[...view.querySelectorAll('.meu-dia-collection')].every(card=>
            card.querySelector('dl').nextElementSibling.classList.contains('meu-dia-latest')),
          nowrap:getComputedStyle(view.querySelector('.meu-dia-row-title')).overflowWrap==='normal',
          acervo:view.querySelector('.meu-dia-portfolio').innerText,
          views:[...view.querySelectorAll('.meu-dia-views strong')].map(el=>el.textContent),
          logos:[...document.querySelectorAll('#crm-sidebar img,#crm-top-header img')].map(el=>[el.getAttribute('src'),el.complete]),
          overflow:document.documentElement.scrollWidth>innerWidth||view.scrollWidth>view.clientWidth,
          injected:!!view.querySelector('img[src=x]'), controls:[...view.querySelectorAll('[data-dia-action]')].every(el=>el.offsetHeight>=44&&el.offsetWidth>=44),
          cache:localStorage.getItem('yolanda-meu-dia-v2')};
      })()`);
      assert.deepEqual(view.blocks,['critico','indicadores','fila','agenda','imoveis','blog','depoimentos']);
      assert.deepEqual(view.cols,width>=1024?[4,2,3]:[2,1,1]);
      assert.deepEqual(view.kpis,['2','4','0','1']);
      assert.deepEqual(view.caption,['Exigem contato hoje','Em atendimento ativo','Últimas 24 horas','Agendadas no calendário']);
      assert.deepEqual(view.filterButtons,[['Todos','true'],['Visitas','false'],['Retornos','false']]);
      assert.equal(view.filterGap,'8px');
      assert.equal(view.heroBorder,'4px');
      assert.equal(view.heroFlow,2);
      assert.ok(view.nowrap&&view.agendaOnly&&view.portfolioOrder);
      assert.match(view.top,/Resende e Região[\s\S]*Olá, Iêda\. Hoje o foco é recuperar 2 retornos/);
      assert.doesNotMatch(view.top,/Corretora de Imóveis|CRECI-RJ 112406/);
      assert.equal(view.mobileLogout,width<1024);
      assert.deepEqual(view.actions.labels,['Registrar visita','Registrar retorno','Abrir lead']);
      assert.deepEqual(view.actions.visit,['Registrar visita','Registrar visita']);
      assert.deepEqual(view.actions.icons,['clipboard-pen','message-square-quote','book-user']
        .map(icon=>['lucide lucide-'+icon,'true']));
      assert.ok(view.actions.rightAligned&&view.actions.allEnabled&&view.actions.stacked);
      assert.ok(view.actions.fits && view.actions.contrast && view.actions.equalWidths);
      assert.equal(view.actions.gap,'8px');
      assert.deepEqual([view.actions.display,view.actions.columns,view.actions.rows],['grid',1,3]);
      assert.match(view.hero,/COMECE POR AQUI • LEAD #1 EM PRIORIDADE/);
      assert.equal(view.funnel,false);
      assert.equal(view.priorityCopy,'Ordenada por risco de perda: 1º Visita sem desfecho – 2º Lead Aguardando qualificação – 3º Follow-up atrasado.');
      assert.deepEqual(view.queue.slice(0,3),['LD-9102','LD-9101','LD-9103']);
      assert.ok(view.queue.length===view.reasons.length && view.reasons.every(reason=>reason.startsWith('Critério: ')));
      assert.match(view.hero,/Atrasado[\s\S]*Visita pendente[\s\S]*Visita Sintética · YTI-9002/);
      assert.match(view.agenda,/Agenda de Visitas[\s\S]*\+ Agendar visita[\s\S]*Sem horário cadastrado[\s\S]*Compromisso sintético/);
      assert.match(view.acervo,/Artigo sintético mais recente[\s\S]*Atendimento excelente.[\s\S]*Pessoa S\./);
      assert.deepEqual(view.views,['60','0','0']);
      assert.ok(view.logos.length>=2 && view.logos.every(([src,complete])=>src==='/img/logo.png'&&complete));
      assert.ok(view.controls && !view.overflow && !view.injected);
      assert.doesNotMatch(view.cache,/Pessoa S\.|Visita Sintética|Imóvel sintético|"acervo"/);
      const queue=()=>evaluate("[...document.querySelectorAll('[data-dia-block=fila] li')].map(el=>el.dataset.diaId)");
      const filter=key=>evaluate("document.querySelector('[data-dia-action=queue-filter][data-dia-id="+key+"]').click()");
      await filter('visits');
      assert.deepEqual(await queue(),['LD-9102','LD-9104']);
      await filter('returns');
      assert.deepEqual(await queue(),['LD-9101','LD-9103']);
      assert.equal(await evaluate("document.activeElement.dataset.diaId"),'returns');
      assert.deepEqual(await evaluate("[...document.querySelectorAll('[data-dia-block=fila] .meu-dia-order')].map(el=>el.textContent)"),['#2','#3']);
      await filter('all');
      const queueActions=await evaluate(`['LD-9102','LD-9101','LD-9103'].map(id=>{
        const group=document.querySelector('[data-dia-block=fila] li[data-dia-id='+id+'] .meu-dia-row-actions');
        const buttons=[...group.querySelectorAll('button')];
        const boxes=buttons.map(button=>button.getBoundingClientRect());
        return {
          labels:buttons.map(button=>button.getAttribute('aria-label')),
          icons:buttons.map(button=>[button.querySelector('svg').getAttribute('class'),button.querySelector('svg').getAttribute('aria-hidden')]),
          stacked:boxes.every((box,i)=>i===0||Math.abs(box.top-boxes[i-1].bottom-8)<1),
          rightAligned:Math.abs(group.getBoundingClientRect().right-group.parentElement.getBoundingClientRect().right)<1,
          touch:buttons.every(button=>button.offsetWidth>=44&&button.offsetHeight>=44&&button.scrollWidth<=button.clientWidth&&!button.disabled)
        };
      })`);
      for(const [i,labels,icons] of [
        [0,['Registrar visita','Abrir lead'],['clipboard-pen','book-user']],
        [1,['Retomar','Abrir lead'],['message-square-quote','book-user']],
        [2,['Retomar','Abrir lead'],['message-square-quote','book-user']]
      ]){
        assert.deepEqual(queueActions[i],{labels,icons:icons.map(icon=>['lucide lucide-'+icon,'true']),stacked:true,rightAligned:true,touch:true});
      }
      const activate=async selector=>{
        const box=await evaluate(`(() => {
          const target=document.querySelector(${JSON.stringify(selector)});
          target.scrollIntoView({block:'center'});
          const rect=target.getBoundingClientRect();
          const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
          return {x,y,hit:target.contains(document.elementFromPoint(x,y)),label:target.textContent};
        })()`);
        assert.ok(box.hit,width+'px · '+box.label);
        const {x,y}=box;
        if(touch){
          await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
          await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }else{
          for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
        }
      };
      const actionChecks=[
        ['.meu-dia-start [data-dia-action=registrar-visita]','Registrar visita'],
        ['.meu-dia-start [data-dia-action=registrar-retorno]','Registrar retorno'],
        ['[data-dia-block=fila] [data-dia-action=registrar-retorno][data-dia-id=LD-9101]','Registrar retorno']
      ];
      for(const [selector,title] of actionChecks){
        await activate(selector);
        await until(()=>evaluate("document.getElementById('meu-dia-sheet').open"));
        assert.equal(await evaluate("document.getElementById('meu-dia-sheet-title').textContent"),title);
        if(selector==='.meu-dia-start [data-dia-action=registrar-retorno]'){
          const message=await evaluate("new URL(document.querySelector('#meu-dia-contact-actions a').href).searchParams.get('text')");
          assert.match(message,/^Olá Visita, aqui é a Iêda/);
        }
        await evaluate("document.querySelector('#meu-dia-sheet [data-meu-dia-close]').click()");
        await until(()=>evaluate("!document.getElementById('meu-dia-sheet').open"));
      }
      await activate('[data-dia-block=fila] [data-dia-action=abrir-lead][data-dia-id=LD-9101]');
      await until(()=>evaluate("!document.getElementById('lead-detail-modal').classList.contains('hidden')"));
      assert.equal(await evaluate("document.body.dataset.crmTab"),'dia');
      assert.match(await evaluate("document.getElementById('lead-detail-content').innerText"),/Cliente sintético/);
      if(width===360)await evaluate("saveLeadFollowup('LD-9101','2026-12-09')");
      await key('keyDown','Escape','Escape',27);
      await key('keyUp','Escape','Escape',27);
      await until(()=>evaluate("document.getElementById('lead-detail-modal').classList.contains('hidden') && !document.getElementById('app-shell').inert && document.getElementById('crm-today-status').textContent===''"));
      if(width===360) {
        assert.ok(priorityUpdated);
        assert.match(await evaluate("document.querySelector('[data-dia-block=fila]').innerText"),/Retorno atualizado no teste/);
        await until(()=>evaluate("leads.some(lead=>lead.id==='LD-9101')"));
        for(const [route,title] of [['registrar-visita','Registrar visita'],['registrar-retorno','Registrar retorno']]){
          await evaluate("document.querySelector('.meu-dia-start [data-dia-action="+route+"]').click()");
          assert.equal(await evaluate("document.getElementById('meu-dia-sheet-title').textContent"),title);
          await evaluate("document.querySelector('#meu-dia-sheet [data-meu-dia-close]').click()");
          await until(()=>evaluate("!document.getElementById('meu-dia-sheet').open"));
        }
        await evaluate("document.querySelector('[data-dia-action=agendar]').click()");
        assert.equal(await evaluate("document.getElementById('meu-dia-sheet-title').textContent"),'Agendar visita');
        await evaluate("(() => { const form=document.getElementById('meu-dia-sheet-form'); form.elements.lead.value='LD-9101'; form.requestSubmit(); })()");
        await until(()=>dayWrites.length===1);
        await until(()=>evaluate("!document.getElementById('meu-dia-sheet').open && document.querySelector('[data-dia-block=agenda]').innerText.includes('Cliente sintético')"));
        assert.deepEqual(dayWrites[0],{path:'/api/crm/meu-dia/LD-9101/registrar-retorno',
          body:{result:'agendou visita',note:'',date:'2026-12-04'}});
        for(const [card,tab] of [['imoveis','imoveis'],['blog','blog'],['depoimentos','crc']]){
          await evaluate("document.querySelector('[data-dia-block="+card+"] [data-dia-action=manage]').click()");
          assert.equal(await evaluate('document.body.dataset.crmTab'),tab);
          if(tab==='crc')assert.equal(await evaluate("document.querySelector('[data-crc=Depoimento]').getAttribute('aria-pressed')"),'true');
          await evaluate("document.querySelector('[data-crm-module=dia]').click()");
          await until(()=>evaluate("document.getElementById('crm-today-status').textContent===''"));
        }
      }
      for(const [module,root] of [['funil','funil'],['crc','crc'],['imoveis','imoveis'],['blog','blog'],['inteligencia','analytics']]){
        await evaluate("document.querySelector('[data-crm-module="+module+"]').click()");
        assert.equal(await evaluate("!document.getElementById('view-"+root+"').classList.contains('hidden')"),true);
        assert.equal(await evaluate("document.querySelectorAll('#view-"+root+" [data-dia-block]').length"),0);
      }
      await until(()=>evaluate("document.getElementById('crm-report-status').dataset.state==='valid'"));
      assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
      const pendingUrl=url+'&pending=1';
      await command('Page.navigate',{url:pendingUrl});
      await until(()=>evaluate("location.href==="+JSON.stringify(pendingUrl)+" && !!document.querySelector('[data-dia-priority-actions]')"));
      const pending=await evaluate(`(() => {
        const group=document.querySelector('[data-dia-priority-actions]');
        const buttons=[...group.querySelectorAll('button')];
        const actions=buttons.map(control=>control.textContent);
        const fits=buttons.every(control=>!control.disabled&&control.offsetWidth>=44&&control.offsetHeight>=44&&control.scrollWidth<=control.clientWidth);
        const forged=document.createElement('button');
        forged.dataset.diaAction='reagendar';
        forged.dataset.diaId='LD-9101';
        group.append(forged);
        forged.click();
        forged.remove();
        return {actions,fits,overflow:document.documentElement.scrollWidth>innerWidth,opened:document.getElementById('meu-dia-sheet').open};
      })()`);
      assert.deepEqual(pending,{actions:['Registrar retorno','Abrir lead'],fits:true,overflow:false,opened:false});
      assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
      dayTest.diagnostic(width+'×'+height+' · ações com 1º contato e pendente, sem rolagem horizontal');
    }
    await command('Emulation.setTouchEmulationEnabled',{enabled:false});
    await command('Page.navigate',{url:origin+'/app/?meu-dia=redesign&empty=1'});
    await until(()=>evaluate("location.search.includes('empty=1') && !!document.querySelector('[data-dia-block=agenda] .meu-dia-empty')"));
    assert.match(await evaluate("document.querySelector('[data-dia-block=critico]').innerText"),/Sem pendências críticas/);
    assert.match(await evaluate("document.querySelector('[data-dia-block=agenda] .meu-dia-empty').innerText"),/Sem visitas marcadas hoje/);
    assert.equal(await evaluate("document.querySelector('[data-dia-block=blog] .meu-dia-views strong').textContent"),'0');
  });
  if (!auditExp) await t.test('Vitrine: contato confirmado fecha os detalhes e preserva os eventos', async () => {
    await viewport(390,true);
    const home=origin+'/?properties=1';
    await command('Page.navigate',{url:home});
    await until(()=>evaluate("location.href==="+JSON.stringify(home)+" && !!document.querySelector('[data-property-modal-code]')"));
    const code=await evaluate("document.querySelector('[data-property-modal-code]').dataset.propertyModalCode");
    const submit=async name=>evaluate(`(() => {
      const form=document.getElementById('interest-form');
      document.getElementById('interest-name').value=${JSON.stringify(name)};
      document.getElementById('interest-phone').value='(24) 99999-0000';
      return submitInterest({preventDefault(){}},${JSON.stringify(code)});
    })()`);
    await evaluate(`(() => {
      window.interestEvents=[];
      window.YTIAnalytics.track=(event,property,origin)=>interestEvents.push([event,property.codigo,origin]);
      window.fakeWhatsApp={closed:false,location:{},close(){this.closed=true}};
      window.open=()=>fakeWhatsApp;
      openPropertyModal(${JSON.stringify(code)});
    })()`);
    assert.notEqual(await evaluate('location.href'),origin+'/');
    await submit('Contato inválido');
    assert.equal(await evaluate("document.getElementById('property-modal').classList.contains('hidden')"),false);
    assert.equal(await evaluate('fakeWhatsApp.closed'),true);
    await evaluate("interestEvents.length=0; fakeWhatsApp.closed=false;");
    await submit('Contato sintético');
    assert.equal(await evaluate('location.href'),origin+'/');
    assert.deepEqual(await evaluate("interestEvents"),[['lead_whatsapp',code,'interest_form'],['whatsapp_click',code,'interest_form']]);
    assert.equal(publicContacts.at(-1).property_code,code);
    assert.equal(publicContacts.length,2);
    assert.match(await evaluate("fakeWhatsApp.location.href"),/^https:\/\/wa\.me\//);
    assert.ok(await evaluate("document.getElementById('property-modal').classList.contains('hidden') && document.body.style.overflow!=='hidden' && !history.state?.yolandaProperty && document.documentElement.scrollWidth<=innerWidth"));
    assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
  });
  if (!auditExp) await t.test('Vitrine: captação limita ambos os campos a 500 caracteres', async () => {
    const url=origin+'/?cap=154';
    await command('Page.navigate',{url});
    await until(()=>evaluate("location.href==="+JSON.stringify(url)+" && typeof handleOwnerSubmit==='function'"));
    const submitOwner=async(field,length)=>evaluate(`(() => {
      document.getElementById('owner-name').value='Proprietário Sintético';
      document.getElementById('owner-phone').value='(24) 99999-0000';
      for(const id of ['owner-type','owner-notes'])document.getElementById(id).value='x'.repeat(id===${JSON.stringify(field)}?${length}:500);
      window.open=()=>({closed:false,location:{}});
      const form=document.getElementById('owner-type').form;
      return handleOwnerSubmit({target:form,preventDefault(){}});
    })()`);
    assert.deepEqual(await evaluate("['owner-type','owner-notes'].map(id=>document.getElementById(id).maxLength)"),[500,500]);
    const before=publicContacts.length;
    for(const field of ['owner-type','owner-notes']){
      await submitOwner(field,501);
      assert.equal(await evaluate('document.activeElement.id'),field);
      assert.equal(publicContacts.length,before);
    }
    await submitOwner('owner-notes',500);
    assert.equal(publicContacts.length,before+1);
    const owner=publicContacts.at(-1);
    assert.deepEqual([owner.kind,owner.what.length,owner.message.length],['proprietario',500,500]);
    assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
  });
  if (!auditExp) await t.test('Inteligência Web: tendências responsivas na tela e no A4', async webTest => {
  const assertPublicReport = async selector => {
    const report=await evaluate("(() => { const report=document.querySelector("+JSON.stringify(selector)+"); return [report.innerText,report.outerHTML]; })()");
    for(const content of report) assert.doesNotMatch(content,/\bRF-\d+\b/i,selector);
  };
  const webUrl=(process.env.YTI_CHECK_EXP_WEB==='1'?exp:origin)+'/app/?web=414';
  for (const [width,height] of [[360,800],[390,844],[430,900],[768,1024],[1280,850],[1440,900]]) {
    await viewport(width,false,height);
    await command('Page.navigate',{url:webUrl});
    await until(()=>evaluate("location.href === "+JSON.stringify(webUrl)+" && typeof window.loadCrmReport === 'function'"));
    await evaluate("document.querySelector('[data-crm-module=inteligencia]').click()");
    await until(()=>evaluate("document.getElementById('crm-report-status').dataset.state === 'valid'"));
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('#view-analytics').scrollWidth <= innerWidth"),width+'px Inteligência Web');
    assert.ok(await evaluate("[...document.querySelectorAll('#view-analytics button, #view-analytics select')].filter(control=>control.getClientRects().length).every(control=>control.getBoundingClientRect().height >= 44)"));
    const collapseState=()=>evaluate("([document.querySelectorAll('[data-web-section][open]').length, document.getElementById('crm-glossary').hidden, document.getElementById('crm-report-expand').hidden])");
    assert.deepEqual(await collapseState(),[0,true,false]);
    const toolbar=await evaluate(`(() => {
      const controls=document.querySelector('.crm-export-actions');
      const expand=document.getElementById('crm-report-expand');
      const titles=[...document.querySelectorAll('[data-web-section] > summary, #crm-glossary-eyebrow')];
      const luminance=value=>value.match(/[\\d.]+/g).slice(0,3).map(Number).map(channel=>channel/255)
        .map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4)
        .reduce((sum,channel,index)=>sum+channel*[.2126,.7152,.0722][index],0);
      return {onlyButtons:controls.children.length===2&&[...controls.children].every(el=>el.tagName==='BUTTON'),
        icon:!!expand.querySelector('.lucide-chevrons-up-down'),
        touch:[...controls.children].every(el=>el.offsetWidth>=44&&el.offsetHeight>=44),
        label:expand.textContent.trim(),
        colors:titles.map(title=>getComputedStyle(title).color),
        contrast:titles.every(title=>{
          const styles=getComputedStyle(title);
          const background=title.closest('.web-glossary')??title;
          return (luminance(getComputedStyle(background).backgroundColor)+.05)/(luminance(styles.color)+.05)>=4.5;
        })};
    })()`);
    assert.deepEqual(toolbar,{onlyButtons:true,icon:true,touch:true,label:'Expandir tudo',
      colors:Array(5).fill('rgb(147, 62, 41)'),contrast:true});
    await evaluate("document.getElementById('crm-report-expand').click()");
    assert.deepEqual(await collapseState(),[4,false,false]);
    await evaluate("document.getElementById('crm-report-expand').click()");
    assert.deepEqual(await collapseState(),[0,true,false]);
    await evaluate("document.getElementById('crm-report-expand').click()");
    assert.deepEqual(await collapseState(),[4,false,false]);
    assert.ok(await evaluate("!!document.querySelector('#crm-report-refresh .lucide-refresh-cw') && !!document.querySelector('#crm-report-pdf .lucide-file-chart-column')"));
    const environmentLabel = await evaluate("document.getElementById('crm-environment').textContent");
    assert.match(environmentLabel, /EXP.*GA4 sintético/);
    assert.ok(environmentLabel.includes('App ' + packageVersion + ' ·'));
    assert.match(await evaluate("document.getElementById('crm-report-data').textContent"),/Estoque baixo/);
    const executive=await evaluate("(() => { const section=document.querySelector('.crm-week-summary'); const grid=document.querySelector('.web-executive-kpis'); return {title:section.querySelector('h2').textContent, eyebrow:section.querySelector('.web-executive-eyebrow').textContent, period:section.querySelector('.web-executive-period').textContent, scope:section.querySelector('.web-executive-scope').textContent, reading:[...section.querySelectorAll('ol strong')].map(el=>el.textContent), labels:[...grid.querySelectorAll('dt')].map(el=>el.textContent), sources:[...grid.querySelectorAll('.web-executive-source')].map(el=>el.textContent), deltas:grid.querySelectorAll('.web-executive-delta').length, cols:getComputedStyle(grid).gridTemplateColumns.split(' ').length, boxes:getComputedStyle(section.querySelector('.web-executive-overview')).gridTemplateColumns.split(' ').length, contact:grid.querySelector('.web-executive-kpi-contact dt').textContent, looks:[getComputedStyle(section.querySelector('.web-executive-eyebrow')).color,getComputedStyle(section.querySelector('h2')).color,getComputedStyle(section.querySelector('.web-executive-card')).backgroundColor,getComputedStyle(section.querySelector('.web-executive-card')).borderColor]}; })()");
    assert.equal(executive.title,'Resumo Executivo e Semáforo');
    assert.equal(executive.eyebrow,'1. VISÃO EXECUTIVA');
    assert.match(executive.period,/^Comparado ao período anterior equivalente: \d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4} \(sem sobreposição\)$/);
    assert.match(executive.scope,/Escopo analítico:.*Meu Dia nem edita registros/s);
    assert.deepEqual(executive.reading,['Mudança relevante:','Principal oportunidade:','Limitação de dados:']);
    assert.deepEqual(executive.labels,['Usuários','Sessões','Buscas','Imóveis vistos','Leads confirmados','Captações','Compartilhamentos','Leituras no Blog','Interações FAQ','Cliques WhatsApp']);
    assert.deepEqual(executive.sources,['GA4','GA4','GA4','GA4','D1','D1','GA4','GA4','GA4','GA4']);
    assert.equal(executive.deltas,10);
    if (process.env.YTI_CHECK_EXP_WEB!=='1') {
      const variations=await evaluate("Array.from(document.querySelectorAll('#crm-report-data .web-executive-delta')).slice(0,4).map(el=>[el.textContent,getComputedStyle(el).color,el.querySelector('span')?.textContent??null])");
      assert.deepEqual(variations,[
        ['▼ -12,0% (100)','rgb(220, 38, 38)','▼'],
        ['▲ +20,0% (100)','rgb(37, 80, 57)','▲'],
        ['0,0% (28)','rgb(35, 40, 37)',null],
        ['N/D','rgb(35, 40, 37)',null]
      ]);
      assert.equal(await evaluate("document.querySelectorAll('#crm-report-data .web-executive-delta')[6].textContent"),'N/D (0)');
    }
    assert.equal(executive.cols,width>=1024?5:width>=768?3:2);
    assert.equal(executive.boxes,width>=1024?2:1);
    assert.equal(executive.contact,'Cliques WhatsApp');
    const behavior=await evaluate("(() => { const section=document.querySelector('.web-behavior'); return { title:section.querySelector('h2').textContent, steps:[...section.querySelectorAll('.web-behavior-grid .web-journey li')].map(li=>li.textContent), headers:[...section.querySelectorAll('th')].map(th=>th.textContent), channels:[...section.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(td=>td.textContent)), order:[...section.querySelectorAll('select option')].map(option=>option.textContent), columns:getComputedStyle(section.querySelector('.web-behavior-grid')).gridTemplateColumns.split(' ').length, cellWrap:getComputedStyle(section.querySelector('td')).overflowWrap }; })()");
    assert.equal(behavior.title,'Jornada do Cliente, Conversão e Aquisição');
    assert.equal(behavior.columns,width>=1024?2:1);
    assert.equal(behavior.cellWrap,'normal');
    assert.equal(behavior.steps.length,5);
    const editorial=await evaluate("(() => { const s=document.querySelector('.web-retention'); return {title:s.querySelector('h2').textContent,cards:[...s.querySelectorAll('h3')].map(h=>h.textContent),widths:getComputedStyle(s.querySelector('.web-retention-grid')).gridTemplateColumns.split(' ').length,labels:[...s.querySelectorAll('.web-retention-metrics dt')].map(dt=>dt.textContent),text:s.textContent}; })()");
    assert.equal(editorial.title,'Recorrência, Coortes e Performance de Conteúdo');
    assert.deepEqual(editorial.cards,['Recorrência e Frequência','Coorte de Retenção Semanal','Engajamento por Artigo do Blog','FAQ, Como Funciona e CTAs por Origem','Seção Depoimentos']);
    assert.equal(editorial.widths,width>=1024?2:1);
    const market=await evaluate("(() => { const s=document.querySelector('.web-market'); return {title:s.querySelector('h2').textContent,cards:[...s.querySelectorAll('h3')].map(h=>h.textContent),statuses:[...s.querySelectorAll('.web-market-stock dt')].map(dt=>dt.textContent),columns:[...s.querySelectorAll('.web-market-profile h4')].map(h=>h.textContent),profileTracks:getComputedStyle(s.querySelector('.web-market-profile')).gridTemplateColumns.split(' ').length,tableWrap:getComputedStyle(s.querySelector('.web-market-table td')).overflowWrap,text:s.textContent}; })()");
    assert.equal(market.title,'Perfil de Demanda, Demanda Reprimida e Estoque Atual');
    assert.deepEqual(market.cards,['Fotografia Atual do Portfólio','Perfil da Demanda Buscada','Buscas sem Resultado e Demanda Reprimida']);
    assert.deepEqual(market.statuses,['Disponível','Reservado','Vendido','Alugado','Inativo']);
    assert.deepEqual(market.columns,['Cidade / Bairro','Tipo de Imóvel','Finalidade (Normalizada)','Dormitórios','Faixa de Preço']);
    assert.equal(market.profileTracks,width>=1024?5:width>=768?3:1);
    const commercial=await evaluate("(() => { const s=document.querySelector('.web-commercial');const grid=s.querySelector('.web-commercial-grid');const scroll=s.querySelector('.web-commercial-scroll');return {title:s.querySelector('h2').textContent,cards:[...s.querySelectorAll('h3')].map(h=>h.textContent),headers:[...scroll.querySelectorAll('th')].map(h=>h.textContent),numbers:[getComputedStyle(scroll.querySelector('tbody td:nth-child(4)')).textAlign,getComputedStyle(scroll.querySelector('table')).fontVariantNumeric],columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,overflow:getComputedStyle(scroll).overflowX,localScroll:scroll.scrollWidth>scroll.clientWidth,pending:[...s.querySelectorAll('.web-commercial-pending-metrics .web-executive-value')].map(el=>el.textContent),text:s.textContent,recent:s.querySelector('.web-commercial-leads')?.textContent??''};})()");
    assert.equal(commercial.title,'Eficiência dos Imóveis e Operação CRM Agregada');
    assert.deepEqual(commercial.cards,['Eficiência por Imóvel (Top 10) e Anúncios a Revisar','Operação CRM Agregada','Tempo de Resposta e SLA']);
    assert.deepEqual(commercial.headers,['Código YTI','Imóvel (Título Público)','Status','Views (GA4)','Cliques WhatsApp','Leads D1 (Vínculo Atual)','Razão Leads/Views','Classificação / Alerta']);
    assert.deepEqual(commercial.numbers,['right','tabular-nums']);
    assert.equal(commercial.columns,width>=1024?2:1);
    assert.equal(commercial.overflow,'auto');
    if(width<768) assert.equal(commercial.localScroll,true);
    assert.doesNotMatch(commercial.text,/Imóveis encerrados ou inativos|Códigos sem correspondência no estoque/);
    assert.match(commercial.text,/REGRA R2: ≥ 10 VIEWS E ≤ 1 LEAD/);
    const prototype=await evaluate("(() => { const s=document.querySelector('.web-commercial'); const list=selector=>[...s.querySelectorAll(selector)].map(el=>el.textContent); const row=[...s.querySelectorAll('.web-commercial-efficiency tbody tr')].find(el=>el.cells[0].textContent==='YTI-9001'); return {assets:['link[href*=hub]','script[src*=hub]'].map(sel=>{ const el=document.querySelector(sel);return el.href??el.src; }),eyebrow:s.querySelector('.web-executive-eyebrow').textContent,labels:list('.web-commercial-operation-metrics dt'),sla:list('.web-commercial-response-metrics dt'),pills:list('.web-commercial-efficiency .web-commercial-pill'),reviews:list('.web-commercial-alert li strong'),leadHeaders:list('.web-commercial-leads th'),row:row?[...row.cells].map(el=>el.textContent):[]}; })()");
    assert.deepEqual(prototype.assets.map(url=>new URL(url).searchParams.get('rev')),['24','13']);
    assert.equal(prototype.eyebrow,'5. PORTFÓLIO & OPERAÇÃO COMERCIAL');
    assert.deepEqual(prototype.labels,['Recebidos (Fluxo)','Abertos (Estoque)','Sem 1º Contato','Pendentes Follow-up','Ganhos / Perdidos','Captações (Fluxo)']);
    assert.deepEqual(prototype.sla,['Média','Mediana','Cobertura']);
    assert.deepEqual(prototype.leadHeaders,['Imóvel / Origem','Tipo','Etapa Atual','Data de Criação']);
    assert.ok(prototype.pills.includes('Revisar (≥10v / ≤1L)'));
    assert.ok(prototype.reviews.length>0);
    for(const review of prototype.reviews) assert.match(review,/^YTI-\d+ — .+ \(\d+ views · [01] leads D1\)$/);
    assert.match(commercial.text,/Amostra pequena \(<20 views\)/);
    if(process.env.YTI_CHECK_EXP_WEB!=='1') {
      assert.equal(prototype.row[1],'YTI-9001');
      assert.equal(prototype.row[6],'150,00%');
      assert.equal(commercial.pending[0],'0');
      assert.match(commercial.pending[1],/^0 \/ /);
    }
    assert.doesNotMatch(commercial.recent,/LD-|Cliente Sintético|Contato Sintético|55000000000|@/);
    const glossary=await evaluate(`(() => {
      const button=document.getElementById('crm-glossary-toggle');
      const body=document.getElementById(button.getAttribute('aria-controls'));
      return {expanded:button.getAttribute('aria-expanded'),height:button.getBoundingClientRect().height,
        title:button.textContent.trim(),eyebrow:document.getElementById('crm-glossary-eyebrow').textContent,
        columns:getComputedStyle(body).gridTemplateColumns.split(' ').length,
        headings:[...body.querySelectorAll('h3')].map(el=>el.textContent),
        code:[...body.querySelectorAll('code')].map(el=>el.textContent),
        emphasis:[...body.querySelectorAll('strong,em')].map(el=>el.textContent),
        fits:[body,...body.children].every(el=>el.scrollWidth<=el.clientWidth)};
    })()`);
    assert.equal(glossary.title,'Glossário de Indicadores, Fórmulas e Limitações de Dados');
    assert.equal(glossary.eyebrow,'TRANSPARÊNCIA ANALÍTICA');
    assert.equal(glossary.expanded,'true');
    assert.ok(glossary.height>=44 && glossary.fits);
    assert.equal(glossary.columns,width>=768?2:1);
    assert.deepEqual(glossary.headings,['1. Diferença entre Eventos GA4 e Leads D1','2. Leads de Captação (Proprietários)',
      '3. Score de Demanda Reprimida (0–100)','4. Eficiência por Imóvel e Gatilho de Revisão']);
    assert.deepEqual(glossary.code,['property_view','whatsapp_click','owner_lead / D1',
      '50 × min(buscas_sem_resultado/10, 1) + 30 × taxa_sem_resultado + 20 × indicador_zero_oferta']);
    assert.deepEqual(glossary.emphasis,['não são somados novamente','Amostra pequena','≥ 10 views e ≤ 1 lead D1','≥ 20 views']);
    await evaluate("document.getElementById('crm-glossary-toggle').focus()");
    const glossaryState=()=>evaluate(`(() => {
      const button=document.getElementById('crm-glossary-toggle');
      const body=document.getElementById('crm-glossary');
      return [button.getAttribute('aria-expanded'),body.hidden,getComputedStyle(body).display,document.activeElement===button];
    })()`);
    await key('keyDown','Enter','Enter',13,'\r');
    await key('keyUp','Enter','Enter',13);
    assert.deepEqual(await glossaryState(),['false',true,'none',true]);
    await key('keyDown',' ','Space',32,' ');
    await key('keyUp',' ','Space',32);
    assert.deepEqual(await glossaryState(),['true',false,'grid',true]);
    await assertPublicReport('#view-analytics');
    webTest.diagnostic('Relatório · '+width+'x'+height+' · sem referências internas; teclado e grade aprovados');
    assert.deepEqual(await evaluate("window.crmConsoleErrors"),[]);
    webTest.diagnostic('Portfólio e Operação Comercial · '+width+'x'+height+' · sem erro de console ou overflow na página');
    assert.equal(market.tableWrap,'normal');
    assert.match(market.text,/Faixa de PreçoNão informado28 · 100%/);
    assert.match(market.text,/50×min\(sem_res\/10,1\) \+ 30×taxa \+ 20×zero_oferta/);
    assert.match(market.text,/Gatilho R2 \(≥3\/sem & 0 disp\.\).*Monitorar/s);
    assert.ok(editorial.labels.includes('Returning / 3+ Sessões'));
    assert.match(editorial.text,/ART-9001/);
    assert.match(editorial.text,/Final da página.*Blog.*FAQ.*Como Funciona/s);
    assert.match(editorial.text,/Dados sintéticos do EXP.*Navegação \(prev \/ next\)3 \/ 5/s);
    assert.match(behavior.steps[2],/property_view.*aberturas\/sessão/);
    assert.match(behavior.steps[4],/Leads Confirmados.*Razão agregada: .* vs\. sessões/);
    assert.deepEqual(behavior.order,['Leads Atribuídos','Taxa (%)','Sessões']);
    assert.deepEqual(behavior.headers,['Canal de Sessão (GA4)','Source / Medium Principal','Sessões','Usuários*','Leads D1 Atrib.','Taxa Atrib.','Ganhos (D1)','Taxa Ganho']);
    assert.deepEqual(behavior.channels[0].slice(0,2),['Organic Search','google / organic']);
    assert.deepEqual(behavior.channels[0].slice(4),['N/D','N/D','N/D','N/D']);
    assert.deepEqual(behavior.channels.at(-1).slice(0,2),['Não atribuído (D1)','origem não persistida no D1']);
    if(process.env.YTI_CHECK_EXP_WEB!=='1') {
      assert.match(behavior.steps[1],/23,3% vs\. sessões/);
      assert.match(behavior.steps[2],/0,5 aberturas\/sessão/);
      assert.match(behavior.steps[3],/35% vs\. visualizações/);
    }
    assert.deepEqual(executive.looks,['rgb(200, 109, 81)','rgb(44, 74, 62)','rgb(255, 255, 255)','rgb(229, 223, 211)']);
    assert.match(await evaluate("document.getElementById('crm-environment').textContent"),/GTM\/Analytics não verificada/);
    assert.match(await evaluate("document.querySelector('.crm-week-summary').textContent"),/VERMELHO.*erros registrados/s);
    assert.ok(await evaluate("document.querySelectorAll('.crm-week-summary li').length <= 3"));
    assert.match(await evaluate("document.getElementById('crm-report-data').textContent"),/Razão Agregada Leads \/ Sessões.*Taxa por sessão elegível N\/D.*Snapshot do estoque.*Pendentes > 24h.*Pendentes > 48h/s);
    assert.ok(await evaluate("document.querySelector('.web-read-link').getBoundingClientRect().height >= 44 && !!document.getElementById('web-crm')"));
    assert.doesNotMatch(await evaluate("document.getElementById('crm-report-data').textContent"),/5500000000|Cliente Sintético|Fila de retorno/);
  }
  await evaluate(`(async () => {
    const original=api;
    api=async path=>{
      const model=await original(path);
      model.ga4.channels=[
        {name:'Canal Z',sessions:20,users:10,leads:1,rate:.05},
        {name:'Canal A',sessions:10,users:5,leads:2,rate:.2},
        {name:'Canal B',sessions:20,users:12,leads:2,rate:.1}
      ];
      model.d1.metrics.latest=[
        {code:'YTI-9001',type:'Interessado',stage:'Novo Lead',day:'2026-12-04',firstContactMissing:true},
        {code:'YTI-9002',type:'Interessado',stage:'Qualificação',day:'2026-12-03',firstContactMissing:false}
      ];
      return model;
    };
    try{await window.loadCrmReport()}finally{api=original}
  })()`);
  const selection=async(id,value)=>evaluate(`(() => {
    const control=document.getElementById(${JSON.stringify(id)});
    control.value=${JSON.stringify(value)};
    control.dispatchEvent(new Event('change',{bubbles:true}));
    return [document.activeElement.id,document.getElementById(${JSON.stringify(id)}).value,
      document.querySelectorAll('[data-web-section][open]').length];
  })()`);
  const readSort=()=>evaluate("[...document.querySelectorAll('.web-acquisition tbody tr')].map(row=>row.cells[0].textContent)");
  for(const [mode,first] of [['rate','Canal A'],['sessions','Canal B'],['leads','Canal B']]){
    assert.deepEqual(await selection('web-sort',mode),['web-sort',mode,4]);
    const channels=await readSort();
    assert.equal(channels[0],first);
    assert.equal(channels.at(-1),'Não atribuído (D1)');
  }
  for(const [mode,expected] of [['pending',['YTI-9001']],['responded',['YTI-9002']],['all',['YTI-9001','YTI-9002']]]){
    assert.deepEqual(await selection('web-response-filter',mode),['web-response-filter',mode,4]);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.web-commercial-leads tbody tr')].map(row=>row.cells[0].textContent)"),expected);
  }
  await evaluate("document.getElementById('crm-report-period').value='30';document.getElementById('crm-report-period').dispatchEvent(new Event('change'))");
  await until(()=>evaluate("document.querySelector('#crm-report-status').dataset.state==='valid'"));
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.web-retention-grid > div:nth-child(2) th'), th=>th.textContent)"),
    ['Semana de Aquisição','Coorte Inicial','W1 (Sem. 1)','W2 (Sem. 2)','W4 (Sem. 4)']);
  assert.ok(await evaluate("Array.from(document.querySelectorAll('.web-retention td'), td=>td.textContent).includes('Pendente')"));
  await evaluate("document.getElementById('crm-report-refresh').click()");
  await until(()=>evaluate("document.querySelector('#crm-report-status').dataset.state==='valid' && document.getElementById('crm-report-refresh').disabled"));
  await evaluate("(async () => { const original=api; try { api=async path=>{ const model=await original(path); return {...model,demand:null,version:null,state:'ga4_error',ga4:{...model.ga4,timeZone:'UTC',testimonials:null,cohorts:null,articles:null,ctaOrigins:null,status:'indisponível',events:null}}; }; await window.loadCrmReport(); } finally { api=original; } })()");
  assert.equal(await evaluate("document.querySelector('#crm-report-status').dataset.state"),'ga4_error');
  assert.match(await evaluate("document.getElementById('crm-environment').textContent"),/App não verificada.*Fuso da propriedade GA4 UTC diverge/s);
  assert.match(await evaluate("document.querySelector('.crm-week-summary').textContent"),/VERMELHO.*GA4 indisponíveis/s);
  assert.match(await evaluate("document.querySelector('.web-market').textContent"),/D1 independente.*Estoque baixo.*Snapshot do estoque.*Dados indisponíveis/s);
  assert.equal(await evaluate("document.querySelectorAll('.web-market-stock dd').length"),5);
  assert.match(await evaluate("document.getElementById('crm-report-data').textContent"),/Consulta de coorte indisponível.*Consulta por artigo indisponível.*Distribuição por origem indisponível.*Depoimentos indisponíveis/s);
  await evaluate("(async () => { const original=api; try { api=async ()=>{ throw new Error('offline sintético'); }; await window.loadCrmReport(); } finally { api=original; } })()");
  assert.equal(await evaluate("document.querySelector('#crm-report-status').dataset.state"),'expired');
  await evaluate("window.loadCrmReport()");
  for (const [state,label] of [['partial','AMARELO — Atenção'],['valid','VERDE — Saudável']]) {
    await evaluate("(async () => { const original=api; try { api=async path=>{ const model=await original(path); return {...model,state:"+JSON.stringify(state)+",ga4:{...model.ga4,events:{...model.ga4.events,lead_error:0}},d1:{...model.d1,stock:{'Disponível':5}},demand:[],performance:null}; }; await window.loadCrmReport(); } finally { api=original; } })()");
    assert.match(await evaluate("document.querySelector('.web-executive-signal-title').textContent"),new RegExp(label));
  }
  await evaluate("window.loadCrmReport()");
  await evaluate("document.getElementById('crm-report-expand').click()");
  for(const [width,height] of [[360,800],[390,844],[768,1024],[1440,900]]) {
    await viewport(width,false,height);
    await evaluate("document.getElementById('crm-report-pdf').click()");
    assert.match(await evaluate("document.getElementById('crm-print-title').textContent"),/Relatório completo/);
    assert.ok(await evaluate("document.getElementById('app-shell').inert && !document.getElementById('crm-print').hidden"));
    const printGlossary=await evaluate(`(() => {
      const glossary=document.querySelector('#crm-print .web-print-glossary');
      const cards=glossary.querySelectorAll('.web-glossary-card');
      return [document.getElementById('crm-glossary').hidden,glossary.querySelector('h2').textContent,cards.length,
        [...cards].every(card=>card.offsetHeight>0),glossary.querySelectorAll('button').length];
    })()`);
    assert.deepEqual(printGlossary,[true,'Glossário de Indicadores, Fórmulas e Limitações de Dados',4,true,0]);
    await assertPublicReport('#crm-print');
    assert.ok(await evaluate("document.getElementById('crm-print').scrollWidth <= innerWidth"));
    assert.equal(await evaluate("document.querySelectorAll('#crm-print .web-executive-kpi').length"),10);
    assert.ok(await evaluate("!!document.querySelector('#crm-print .web-acquisition-table') && !!document.querySelector('#crm-print .web-retention')"));
    assert.equal(await evaluate("document.querySelectorAll('#crm-print .web-market-card').length"),3);
    if (process.env.YTI_CHECK_EXP_WEB!=='1') {
      await command('Emulation.setEmulatedMedia',{media:'print'});
      assert.deepEqual(await evaluate("(() => { const delta=document.querySelector('#crm-print .web-executive-delta-negative'); const css=getComputedStyle(delta); return [delta.textContent,css.color,css.printColorAdjust]; })()"),
        ['▼ -12,0% (100)','rgb(220, 38, 38)','exact']);
      await command('Emulation.setEmulatedMedia',{media:'',features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    }
    const printed=await command('Page.printToPDF',{printBackground:true,preferCSSPageSize:true});
    const pdf=Buffer.from(printed.data,'base64').toString('latin1');
    const pages=[...pdf.matchAll(/\/Type\s*\/Page\b/g)].length;
    assert.match(pdf,/\/MediaBox\s*\[0 0 59[45][.\d]* 84[12][.\d]*\]/);
    assert.ok(pages>=3,'PDF completo A4 · '+pages+' páginas');
    webTest.diagnostic('Inteligência Web · '+width+'px · PDF completo A4 '+pages+' páginas · sem referências internas');
    await evaluate("document.getElementById('crm-print-close').click()");
  }

  });
  if (!auditExp) await t.test('Card Instagram: mosaico e download JPEG', async cardTest => {
    await viewport(1280);
    await command('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
    await command('Page.navigate',{url:origin+'/app/?card=instagram'});
    await until(()=>evaluate("typeof downloadPropertySocialCard === 'function'"));
    await evaluate("document.querySelector('[data-crm-module=imoveis]').click()");
    await until(()=>evaluate("!!document.querySelector('.crm-property-save-card')"));
    const scenarios = [
      {id:9104,count:5,visible:4,values:['160 m²','3','2','1']},
      {id:9103,count:3,visible:3,attributes:{area_m2:145.5,bedrooms:0,parking:null},values:['145,5 m²','2']},
      {id:9102,count:2,visible:2,attributes:{area_m2:null,bedrooms:2,bathrooms:0,parking:0},values:['2','0']},
      {id:9101,count:1,visible:1,attributes:{area_m2:0,bedrooms:null,bathrooms:0,parking:null},values:[]},
      {id:9105,count:1,visible:1,logoUnavailable:true,values:['160 m²','3','2','1']}
    ];
    const properties = scenarios.map(({id,count,attributes})=>({
      code:'YTI-'+id, title:id===9104?'Casa sintética de demonstração com varanda, jardim e vista para a serra e para a cidade em localização residencial':'Casa sintética de demonstração',
      purpose:id===9102?'Alugar':'Comprar',
      type:'Casa', neighborhood:'Centro', city:'Resende - RJ', price:350000,
      area_m2:160, bedrooms:3, bathrooms:2, parking:1, status:'Disponível', ...attributes,
      description:'**Descrição sintética longa.** '.repeat(70), photo_url:id===9104 ? socialPhotos[0].url : '',
      images:(id===9104 ? [socialPhotos[3], ...socialPhotos.filter((_,index)=>index!==3)] : socialPhotos).slice(0,count)
        .map(({url},index)=>({id:index+1, url:url.replace('/9104/','/'+id+'/'), cover:index===0, position:index+1})),
    }));
    await evaluate('('+(function installCardFixture(properties) {
      crmProps=properties;
      renderProps();
      window.cardFrames=[];
      window.cardDrawingText=[];
      window.cardIcons=[];
      const drawIcon=drawSocialIcon;
      drawSocialIcon=(ctx,paths,x,y,size,strokeWidth)=>{
        cardIcons.push({paths:paths.length,x,y,size,strokeWidth,color:ctx.fillStyle});
        return drawIcon(ctx,paths,x,y,size,strokeWidth);
      };
      window.cardLogo=null;
      window.cardPreview=null;
      window.cardLogoUnavailable=false;
      const loadImage=loadCanvasImageSafe;
      loadCanvasImageSafe=src=>cardLogoUnavailable && src==='/img/logo.png' ? Promise.resolve(null) : loadImage(src);
      window.inspectCardPixels=ctx=>{
        const pixel=(x,y)=>[...ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data].slice(0,3);
        const isGreen=(color)=>color.every((value,index)=>Math.abs(value-[41,67,53][index])<=8);
        const bands=ctx.getImageData(24,0,1,1920).data;
        const greenAt=y=>isGreen([...bands.slice(y*4,y*4+3)]);
        const header=[...Array(160).keys()].find(y=>!greenAt(y));
        const footer=[...Array(160).keys()].find(offset=>!greenAt(1919-offset));
        const logo=ctx.getImageData(50,32,76,76).data;
        let terracotta=0, ivory=0;
        for(let i=0;i<logo.length;i+=4) {
          const r=logo[i],g=logo[i+1],b=logo[i+2];
          if(r>120 && r-g>35 && g-b>12) terracotta++;
          if(r>190 && g>180 && b>160) ivory++;
        }
        const palette=[[40,120],[40,154],[40,1782],[40,1900],[375,1734],[72,1080]].map(([x,y])=>pixel(x,y));
        return {header,footer,terracotta,ivory,palette};
      };
      const encode=HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL=function(...args) {
        if(this.width===1080 && this.height===1920) cardPreview=inspectCardPixels(this.getContext('2d'));
        return encode.apply(this,args);
      };
      const draw=drawSocialCoverImage;
      drawSocialCoverImage=(ctx,image,...frame)=>{
        cardFrames.push({path:new URL(image.src).pathname,cors:image.crossOrigin,
          source:[image.naturalWidth,image.naturalHeight],frame});
        return draw(ctx,image,...frame);
      };
      const drawImage=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(image,...box) {
        if (this.canvas.width===1080 && image.src && image.crossOrigin==='anonymous') {
          const path=new URL(image.src).pathname;
          if (path==='/img/logo.png') cardLogo={path,box,cors:image.crossOrigin,source:[image.naturalWidth,image.naturalHeight]};
          else cardFrames.at(-1).box=box;
        }
        return drawImage.call(this,image,...box);
      };
      const drawText=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(value,x,y,...rest) {
        if (this.canvas.width===1080) cardDrawingText.push({value,x,y,font:this.font,color:this.fillStyle});
        return drawText.call(this,value,x,y,...rest);
      };
    }).toString()+')('+JSON.stringify(properties)+')');

    for(const {id,count,visible,values,logoUnavailable=false} of scenarios) {
      const code='YTI-'+id;
      const path=join(profile,'card-'+code+'.jpg');
      const album=properties.find(property=>property.code===code).images;
      const expectedPhotos=id===9104 ? [socialPhotos[3], ...socialPhotos.filter((_,index)=>index!==3)] : socialPhotos;
      await evaluate("cardFrames.length=0;cardDrawingText.length=0;cardIcons.length=0;cardLogo=null;cardPreview=null;cardLogoUnavailable="+logoUnavailable+";[...document.querySelectorAll('.crm-property-save-card')].find(button=>button.getAttribute('onclick').includes("+JSON.stringify(code)+")).click()");
      const file=await until(()=>{
        if(!existsSync(path)) return false;
        const bytes=readFileSync(path);
        return bytes.length>4 && bytes[0]===0xff && bytes[1]===0xd8 && bytes.at(-2)===0xff && bytes.at(-1)===0xd9 && bytes;
      });
      const src='data:image/jpeg;base64,'+file.toString('base64');
      const card=await evaluate('('+(async function inspectExport(src) {
        const image=new Image();
        image.src=src;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.naturalWidth;
        canvas.height=image.naturalHeight;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);
        const pixel=(x,y)=>[...ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data].slice(0,3);
        const centers=cardFrames.map(({frame:[x,y,w,h]})=>pixel(x+w/2,y+h/2));
        const corners=cardFrames.map(({frame:[x,y]})=>pixel(x+3,y+3));
        return {size:[image.naturalWidth,image.naturalHeight],frames:cardFrames,text:cardDrawingText,centers,corners,
          logo:cardLogo, icons:cardIcons, preview:cardPreview, exportPixels:inspectCardPixels(ctx)};
      }).toString()+')('+JSON.stringify(src)+')');

      assert.deepEqual(card.size,[1080,1920]);
      assert.deepEqual(card.frames.map(frame=>frame.path),album.slice(0,visible).map(photo=>photo.url));
      assert.ok(card.frames.every(frame=>frame.cors==='anonymous'));
      const [[heroX,heroY,heroW,heroH],...thumbnails]=card.frames.map(image=>image.frame);
      assert.deepEqual([heroX,heroY,heroW],[50,164,980]);
      assert.equal(heroH,visible===1?734:400);
      assert.equal(thumbnails.length,visible-1);
      if(thumbnails.length) {
        const first=thumbnails[0], last=thumbnails.at(-1);
        assert.equal((first[0]+last[0]+last[2])/2,540);
        for(const [index,[x,y,w,h,radius]] of thumbnails.entries()) {
          assert.deepEqual([y,w,h,radius],[582,316,316,24]);
          assert.equal(x,first[0]+index*(w+16));
        }
      }
      for(const {frame:[x,y,w,h],source:[sw,sh],box:[dx,dy,dw,dh]} of card.frames) {
        assert.ok(Math.abs(dw/dh-sw/sh)<0.001);
        assert.ok(dw>=w && dh>=h);
        assert.ok(Math.abs(dx+dw/2-x-w/2)<0.001 && Math.abs(dy+dh/2-y-h/2)<0.001);
      }
      const near=(actual,expected)=>actual.every((channel,index)=>Math.abs(channel-expected[index])<=8);
      assert.ok(card.centers.every((pixel,index)=>near(pixel,expectedPhotos[index].rgb)),JSON.stringify(card.centers));
      assert.ok(card.corners.every(pixel=>near(pixel,[245,242,235])),JSON.stringify(card.corners));
      const palette=[[41,67,53],[245,242,235],[245,242,235],[41,67,53],[180,98,69],[255,255,255]];
      assert.deepEqual([card.preview.header,card.preview.footer],[140,124]);
      assert.ok(Math.abs(card.exportPixels.header-140)<=2 && Math.abs(card.exportPixels.footer-124)<=2);
      for(const rendering of [card.preview,card.exportPixels]) {
        assert.ok(rendering.palette.every((pixel,index)=>near(pixel,palette[index])),JSON.stringify(rendering.palette));
        assert.ok(rendering.terracotta>20 && rendering.ivory>80, JSON.stringify(rendering));
      }
      if (logoUnavailable) assert.equal(card.logo,null);
      else {
        assert.deepEqual(card.logo.box,[50,32,76,76]);
        assert.equal(card.logo.path,'/img/logo.png');
        assert.equal(card.logo.cors,'anonymous');
        assert.ok(card.logo.source.every(dimension=>dimension>=76));
      }
      const find=value=>card.text.find(entry=>entry.value===value);
      const brand=find('Yolanda Transações Imobiliárias'), broker=find('Iêda Holanda • CRECI-RJ 112406 • Resende e Região');
      assert.deepEqual([brand.x,brand.y,broker.x,broker.y],[150,54,150,88]);
      assert.match(brand.font,/800 34px/);
      assert.match(broker.font,/600 22px/);
      assert.ok(find(id===9102?'ALUGUEL':'VENDA').y<230);
      assert.ok(find(code).y<230);
      const eyebrow=find('Casa • Centro, Resende - RJ');
      assert.match(eyebrow.font,/(?:bold|700) 28px .*Inter/);
      assert.equal(eyebrow.color,'#c86d51');
      assert.ok(card.text.some(entry=>entry.value.startsWith('R$') && entry.color==='#294335'));
      const cta=find('Mais detalhes');
      assert.ok(cta && !find('Mais detalhes ↗'));
      const send=card.icons.at(-1);
      assert.deepEqual([send.paths,send.size,send.strokeWidth,send.color],[2,28,2,'#ffffff']);
      assert.equal(send.y+send.size/2,cta.y);
      assert.ok(Math.abs((cta.x+send.x+send.size)/2-540)<0.001);
      const footer=card.text.filter(entry=>entry.y>=1796);
      assert.deepEqual(footer.map(entry=>[entry.value,entry.x,entry.y]),[['WhatsApp: (24) 99904-0775 • yolandaimoveis.com.br',540,1858]]);
      assert.match(footer[0].font,/(?:bold|700) 32px/);
      assert.ok(['Área Total','Quartos','Banheiros','Vagas'].every(label=>!find(label)));
      const attributes=card.text.filter(entry=>entry.y>1516&&entry.y<cta.y);
      assert.deepEqual(attributes.map(entry=>entry.value),values);
      const icons=card.icons.slice(0,-1);
      assert.equal(icons.length,values.length);
      assert.ok(icons.every((icon,index)=>icon.paths===1&&icon.size===38&&icon.strokeWidth===1.5&&icon.x+19===attributes[index].x));
      if(attributes.length)assert.ok(Math.abs((attributes[0].x+attributes.at(-1).x)/2-540)<0.001);
      const description=card.text.filter(entry=>entry.font.includes('27px')&&entry.font.includes('Inter'));
      assert.equal(description.length,6);
      assert.match(description.at(-1).value,/…$/);
      assert.ok(description.at(-1).y<1516);
      assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
      cardTest.diagnostic('Álbum de '+count+' foto(s) · '+(logoUnavailable?'fallback vetorial':'logo oficial')+' · '+visible+' quadro(s) · '+values.length+' atributo(s) · Canvas e JPEG 1080×1920 validados');
    }
    await evaluate("crmProps.unshift({code:'YTI-9100',title:'Sem fotos',images:[],status:'Disponível'});renderProps()");
    assert.ok(await evaluate("document.querySelector('.crm-property-save-card[onclick*=YTI-9100]').disabled"));
    await evaluate("downloadPropertySocialCard('YTI-9100')");
    assert.equal(existsSync(join(profile,'card-YTI-9100.jpg')),false);

    for (const width of [360,390,430,1280]) {
      await viewport(width);
      const layout = await evaluate(`(() => {
        openNewPropertyModal();
        propGallery = Array.from({length:10}, (_,index)=>({id:index+1,url:'/img/logo.png'}));
        renderPropertyPhotoEditor();
        const box=document.getElementById('prop-gallery-editor');
        const cards=()=>[...box.querySelectorAll('[data-photo-key]')];
        cards()[3].querySelector('[data-photo-action=cover]').click();
        cards()[0].querySelector('[data-photo-action=next]').click();
        const drag=(type,target,transfer,relatedTarget=null)=>target.dispatchEvent(
          new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:transfer,relatedTarget}));
        const source=cards()[1];
        const target=cards()[4];
        const size=card=>[card.offsetWidth,card.offsetHeight];
        const sizesBefore=[size(source),size(target)];
        const transfer=new DataTransfer();
        drag('dragstart',source.querySelector('img'),transfer);
        drag('dragover',target.querySelector('img'),transfer);
        const visual=[getComputedStyle(source),getComputedStyle(target)].map(style=>[
          style.backgroundColor,style.borderTopColor,style.borderTopStyle,style.transitionDuration
        ]);
        const dragSizeUnchanged=JSON.stringify(sizesBefore)===JSON.stringify([size(source),size(target)]);
        drag('dragleave',target.querySelector('img'),transfer,box);
        const targetClearedOnLeave=source.classList.contains('is-dragging') && !target.classList.contains('is-drop-target');
        drag('dragover',target,transfer);
        drag('dragend',source.querySelector('img'),transfer);
        const statesAfterCancel=box.querySelectorAll('.is-dragging,.is-drop-target').length;

        drag('dragstart',source.querySelector('img'),transfer);
        drag('dragover',target,transfer);
        drag('drop',target,transfer);
        const statesAfterDrop=box.querySelectorAll('.is-dragging,.is-drop-target').length;
        const colorsAfterDrop=cards().map(card=>getComputedStyle(card).backgroundColor);
        const modal=document.getElementById('property-modal');
        const controls=[...box.querySelectorAll('.crm-gallery-controls')];
        const stars=[...box.querySelectorAll('button[data-photo-action=cover]')];
        const tracks=getComputedStyle(box).gridTemplateColumns.split(' ').map(parseFloat);
        const card=cards()[0].getBoundingClientRect();
        return {
          visual,dragSizeUnchanged,targetClearedOnLeave,statesAfterDrop,statesAfterCancel,colorsAfterDrop,
          badges:[...box.querySelectorAll('.crm-gallery-badge')].map(el=>el.textContent),
          order:propGallery.map(photo=>photo.id),
          columns:tracks.length,
          cardWidth:card.width,
          trackAligned:cards().every((item,index)=>Math.abs(item.getBoundingClientRect().width-tracks[index%tracks.length])<.03),
          buttonSizes:[...controls[0].children].map(button=>{
            const rect=button.getBoundingClientRect();
            return [rect.width,rect.height];
          }),
          stars:stars.map(button=>[button.title,button.getAttribute('aria-pressed'),getComputedStyle(button.querySelector('.lucide-star')).fill]),
          icons:[...box.querySelectorAll('button')].every(button=>{
            const icon=button.querySelector('svg');
            return !button.textContent.trim() && !!button.getAttribute('aria-label') && icon.getAttribute('aria-hidden')==='true'
              && icon.getBoundingClientRect().width===16 && icon.getBoundingClientRect().height===16;
          }),
          photosDraggable:cards().every(item=>item.querySelector('img[data-photo-drag]').draggable),
          singleRow:controls.every(group=>{
            const buttons=[...group.children];
            const rects=buttons.map(button=>button.getBoundingClientRect());
            const bounds=group.getBoundingClientRect();
            const style=getComputedStyle(group);
            return buttons.map(button=>button.dataset.photoAction).join(',')==='cover,previous,next,remove'
              && style.flexWrap==='nowrap' && style.gap==='3px' && group.scrollWidth<=group.clientWidth
              && rects.every((r,i)=>r.width>16 && r.height===44 && r.top===rects[0].top
                && r.left>=bounds.left && r.right<=bounds.right+.03
                && (i===0 || r.left-rects[i-1].right>=2.97));
          }),
          fits:document.documentElement.scrollWidth<=innerWidth && modal.scrollWidth<=modal.clientWidth && box.scrollWidth<=box.clientWidth
        };
      })()`);
      assert.deepEqual(layout.badges,['★ Destaque (Card 1/4)','Card 2/4','Card 3/4','Card 4/4','5','6','7','8','9','10']);
      assert.deepEqual(layout.order,[1,2,3,5,4,6,7,8,9,10]);
      assert.equal(layout.columns,width<640?2:3);
      assert.deepEqual(layout.visual,[
        ['rgb(249, 236, 232)','rgb(200, 109, 81)','solid','0s'],
        ['rgb(235, 240, 238)','rgb(44, 74, 62)','dashed','0s'],
      ]);
      assert.ok(layout.dragSizeUnchanged && layout.targetClearedOnLeave);
      assert.deepEqual([layout.statesAfterDrop,layout.statesAfterCancel],[0,0]);
      assert.ok(layout.colorsAfterDrop.every(color=>color==='rgb(245, 242, 235)'));
      assert.deepEqual(layout.stars.map(([,pressed,fill])=>[pressed,fill]),
        [['true','rgb(200, 109, 81)'], ...Array.from({length:9},()=>['false','none'])]);
      assert.ok(layout.stars.every(([title])=>title==='Definir como destaque (Card 1/4)'));
      assert.ok(layout.icons && layout.photosDraggable && layout.singleRow && layout.trackAligned && layout.fits, width+'px controles e galeria');
      if (width === 390) {
        await command('Emulation.setTouchEmulationEnabled',{enabled:true});
        const points = await evaluate(`(() => {
          const items=[...document.querySelectorAll('#prop-gallery-editor img[data-photo-drag]')];
          items[1].scrollIntoView({block:'center',behavior:'instant'});
          return [items[1],items[0]].map(item=>{
            const rect=item.getBoundingClientRect();
            return {x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2)};
          });
        })()`);
        for (const type of ['touchCancel','touchEnd']) {
          await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
          await command('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[points[1]]});
          const active = await evaluate(`['.is-dragging','.is-drop-target'].map(selector=>{
            const card=document.querySelector('#prop-gallery-editor '+selector);
            return card && [card.dataset.photoKey,getComputedStyle(card).backgroundColor];
          })`);
          assert.deepEqual(active,[['saved-2','rgb(249, 236, 232)'],['saved-1','rgb(235, 240, 238)']]);
          await command('Input.dispatchTouchEvent',{type,touchPoints:[]});
          assert.equal(await evaluate("document.querySelectorAll('#prop-gallery-editor :is(.is-dragging,.is-drop-target)').length"),0);
          assert.ok(await evaluate("[...document.querySelectorAll('#prop-gallery-editor .crm-gallery-photo')].every(card=>getComputedStyle(card).backgroundColor==='rgb(245, 242, 235)')"));
          const order = type==='touchCancel' ? [1,2,3,5,4,6,7,8,9,10] : [2,1,3,5,4,6,7,8,9,10];
          assert.deepEqual(await evaluate('propGallery.map(photo=>photo.id)'),order);
        }
        await command('Emulation.setTouchEmulationEnabled',{enabled:false});
        cardTest.diagnostic('390px Pointer Events: Terracota na origem, Musgo no alvo e limpeza ao soltar ou cancelar');
      }
      await evaluate("closeModal('property-modal')");
      cardTest.diagnostic(width+'px HTML5: cores de origem e alvo, limpeza e dimensões estáveis · card '+layout.cardWidth+' px');
    }
    await command('Page.setDownloadBehavior',{behavior:'default'});
  });
  const articleButtonStyle = selector => evaluate('(() => {const el=document.querySelector('+JSON.stringify(selector)+'); const css=getComputedStyle(el); return [el.offsetHeight,getComputedStyle(el.querySelector("svg")).stroke,...["borderRadius","padding","fontSize","fontWeight","fontFamily","lineHeight","backgroundColor","color","boxShadow","borderWidth","columnGap"].map(key=>css[key])]})()');
  const ownerSubmit = '#anunciar button[type=submit]';
  const brokerContact = '#sobre [data-contact-origin=broker]';
  if (process.env.YTI_CHECK_EXP_ARTICLE === '1') {
    const response = await fetch(exp+'/api/artigos?limit=1');
    assert.equal(response.status,200);
    const {items:[article]} = await response.json();
    const articlePath = '/blog/' + encodeURIComponent(article.slug);
    for (const width of [360,390,1280]) {
      await viewport(width);
      await command('Page.navigate',{url:exp+'/'});
      await until(() => evaluate("location.pathname==='/' && document.readyState==='complete'"));
      const shareModel = await articleButtonStyle(ownerSubmit);
      const contactModel = await articleButtonStyle(brokerContact);
      await command('Page.navigate',{url:exp+articlePath});
      await until(() => evaluate('location.pathname==='+JSON.stringify(articlePath)+" && !!document.querySelector('[data-blog-cta] svg')"));
      for (const channel of ['whatsapp','copy_link']) {
        assert.deepEqual(await articleButtonStyle('[data-blog-share='+channel+']'),shareModel);
      }
      assert.deepEqual(await articleButtonStyle('[data-blog-cta]'),contactModel);
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
      const whatsapp = await evaluate(`(() => {
        const share = document.querySelector('[data-blog-share=whatsapp]');
        const direct = document.querySelector('[data-blog-cta]');
        const floating = document.querySelector('[data-contact-origin=floating_button]');
        return {share:share.href, direct:direct.href, floating:floating.href,
          target:share.target, rel:share.rel, label:share.textContent.trim(),
          height:share.offsetHeight, canonical:document.querySelector('link[rel=canonical]').href};
      })()`);
      const message = `Olha este artigo do blog da Yolanda Imóveis: "${article.titulo}" — ${whatsapp.canonical}`;
      assert.equal(whatsapp.share, 'https://api.whatsapp.com/send?text=' + encodeURIComponent(message));
      assert.match(whatsapp.direct, /^https:\/\/wa\.me\/5524999040775\?text=/);
      assert.match(whatsapp.floating, /^https:\/\/wa\.me\/5524999040775(?:\?|$)/);
      assert.deepEqual([whatsapp.target,whatsapp.rel,whatsapp.label], ['_blank','noopener noreferrer','Enviar no WhatsApp']);
      assert.ok(whatsapp.height >= 44);
      t.diagnostic(width + 'px localhost: compartilhamento sem destinatário fixo, atendimento direto e estilos preservados');
    }
  }
  if (process.env.YTI_CHECK_EXP_CRM === '1') {
    const base = exp;
    const [privateList, publicList] = await Promise.all([fetch(base+'/api/blog'),fetch(base+'/api/public/blog')]);
    assert.equal(privateList.status,200);
    assert.equal(publicList.status,200);
    const {items:posts} = await privateList.json();
    const {items:published} = await publicList.json();
    assert.ok(posts.some(item => item.status === 'rascunho') && posts.some(item => item.status === 'publicado'));
    assert.ok(published.length>0);
    await viewport(1280);
    await command('Page.navigate',{url:base+'/app/'});
    await until(() => evaluate("document.readyState==='complete' && location.pathname==='/app/'"));
    assert.equal(await evaluate('typeof window.loadCrmBlog'),'function',JSON.stringify(await evaluate('window.crmConsoleErrors')));
    await evaluate("document.querySelector('[data-crm-module=dia]').click()");
    try {
      await until(() => evaluate("document.querySelector('#crm-today-data .meu-dia-start') !== null"));
    } catch (error) {
      t.diagnostic(JSON.stringify(await evaluate("({status:document.querySelector('#crm-today-status')?.textContent,errors:window.crmConsoleErrors})")));
      throw error;
    }
    assert.match(await evaluate("document.querySelector('#meu-dia-focus').textContent"),/^Olá, Iêda\./);
    await evaluate("document.querySelector('[data-crm-module=blog]').click()");
    await until(() => evaluate("!document.querySelector('#view-blog').classList.contains('hidden') && !!document.querySelector('[data-blog-post-list] button[title=Editar]')"));
    await evaluate("document.querySelector('[data-blog-post-list] button[title=Editar]').click()");
    await until(() => evaluate("document.querySelector('#blog-editor [data-blog-editor-title]').textContent==='Editar artigo' && document.querySelector('#blog-editor [contenteditable=true]')?.getClientRects().length>0"));
    await evaluate("document.querySelector('[data-crm-module=dia]').click()");
    await until(() => evaluate("document.body.dataset.crmTab==='dia' && !!document.querySelector('#crm-today-data .meu-dia-start')"));
    assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
    t.diagnostic('localhost: Meu dia, lista de artigos e editor visual com zero pageerror/console.error.');
    await command('Page.navigate',{url:base+'/'});
    await until(() => evaluate("location.pathname==='/' && !!document.querySelector('[data-blog-card]')"));
    t.diagnostic('localhost: '+posts.length+' artigos no CRM e '+published.length+' publicados na API pública.');
  }

  async function load(query) {
    await command('Page.navigate', {url: origin + '/?' + query});
    await until(() => evaluate(`location.search === ${JSON.stringify('?' + query)} && document.readyState === 'complete'`));
  }
  const layout = () => evaluate(`(() => {
    const track = document.querySelector('#testimonials-track');
    const [first, second, third, fourth] = Array.from(track.children, element => element.getBoundingClientRect());
    const box = track.getBoundingClientRect();
    const section = track.closest('section');
    const quote = track.querySelector('blockquote');
    const author = track.querySelector('strong');
    const navBox = section.querySelector('.testimonial-nav').getBoundingClientRect();
    const buttons = [...document.querySelectorAll('.testimonial-nav button')];
    return {
      sectionOrder: [section.previousElementSibling.id, section.nextElementSibling.id],
      navOnRight: Math.abs(navBox.right - box.right) < 1,
      buttonStyles: buttons.map(button => {
        const css = getComputedStyle(button);
        return [button.querySelector("svg")?.getAttribute("class").split(" ").at(-1), css.backgroundColor, css.color, css.borderRadius];
      }),
      typography: quote && [getComputedStyle(quote).fontFamily, getComputedStyle(author).fontFamily,
        getComputedStyle(quote).textAlign, getComputedStyle(author).textAlign],
      quoteColor: quote && getComputedStyle(track.querySelector('.testimonial-quote')).color,
      verticalAlignment: quote && getComputedStyle(track.firstElementChild).justifyContent,
      count: track.children.length, hidden: document.querySelector('#depoimentos').hidden,
      links: [...document.querySelectorAll('[data-testimonials-link]')].map(link => link.hidden),
      controls: document.querySelector('.testimonial-nav').hidden,
      disabled: buttons.map(el => el.disabled),
      targets: buttons.map(el => [el.offsetWidth, el.offsetHeight]),
      pageFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      cardHeight: [first?.height, second?.height],
      visible: [first, second, third, fourth].map(el => el ? Math.min(el.right, box.right) - el.left : null),
      width: first?.width, text: track.querySelector('blockquote')?.textContent,
      colors: [getComputedStyle(document.querySelector('#testimonials-title')).color, getComputedStyle(document.querySelector('#depoimentos')).backgroundColor,
        getComputedStyle(track.firstElementChild || track).color, getComputedStyle(track.firstElementChild || track).backgroundColor],
      review: [...document.querySelectorAll('script[type="application/ld+json"]')].some(el => /AggregateRating|"Review"/i.test(el.textContent))
    };
  })()`);
  function assertPartialNext(state, fullCards = 3) {
    assert.ok(state.pageFits, 'A página deve caber na viewport');
    assert.ok(state.visible.slice(0, fullCards).every(width => Math.abs(width - state.width) < 1));
    assert.ok(Math.abs(state.visible[fullCards] / state.width - 0.15) < 0.01, JSON.stringify(state));
  }
  await viewport(1280);
  for (let count = 0; count <= 4; count++) {
    await load('count=' + count);
    const state = await layout();
    const hidden = count < 3;
    assert.deepEqual([state.count, state.hidden, state.links, state.controls], [hidden ? 0 : count, hidden, [hidden, hidden], count <= 3]);
    if (count === 4) assertPartialNext(state);
  }
  await evaluate("sessionStorage.removeItem('yti:testimonials-viewed')");
  await load('count=8');
  let state = await layout();
  assert.deepEqual(state.disabled, [true, false]);
  assert.deepEqual(state.targets, [[44, 44], [44, 44]]);
  assert.equal(state.text, quote);
  assert.deepEqual(state.sectionOrder, ['diferenciais', 'como-funciona']);
  assert.equal(state.navOnRight, true);
  assert.deepEqual(state.buttonStyles, [
    ['lucide-chevron-left', 'rgb(245, 242, 235)', 'rgb(44, 74, 62)', '12px'],
    ['lucide-chevron-right', 'rgb(44, 74, 62)', 'rgb(255, 255, 255)', '12px'],
  ]);
  assert.match(state.typography[0], /Caveat/);
  assert.match(state.typography[1], /Inter/);
  assert.deepEqual(state.typography.slice(2), ['left', 'right']);
  assert.equal(state.quoteColor, 'rgb(200, 109, 81)');
  assert.ok(['flex-start','flow-start','start'].includes(state.verticalAlignment));
  assert.equal(state.cardHeight[0], state.cardHeight[1]);
  assert.equal(state.review, false);
  assertPartialNext(state);
  function luminance(rgb) {
    const [r, g, b] = rgb.match(/\d+/g).map(Number).map(value => value / 255)
      .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const [moss, sand, charcoal, white] = state.colors.map(luminance);
  const ratios = [(sand + 0.05) / (moss + 0.05), (white + 0.05) / (charcoal + 0.05)];
  assert.ok(ratios.every(value => value >= 4.5));
  t.diagnostic('Contrastes título/fundo e corpo/cartão: ' + ratios.map(value => value.toFixed(2)).join(', '));
  const navigation = () => evaluate("testimonialCalls.filter(([name]) => name === 'testimonial_nav')");
  await evaluate("document.querySelector('#testimonials-track').scrollIntoView({block: 'center', behavior: 'instant'})");
  await evaluate("document.querySelector('.testimonial-nav button:last-child').focus()");
  await key('keyDown', 'Enter', 'Enter', 13, '\r');
  await key('keyUp', 'Enter', 'Enter', 13);
  await until(() => evaluate("document.querySelector('#testimonials-track').scrollLeft > 0"));
  await until(async () => (await navigation()).length === 1);
  await key('rawKeyDown', 'Tab', 'Tab', 9);
  await key('keyUp', 'Tab', 'Tab', 9);
  assert.equal(await evaluate('document.activeElement.id'), 'testimonials-track');
  await evaluate("document.querySelector('.testimonial-nav button').focus()");
  assert.equal(await evaluate("document.activeElement.matches(':focus-visible')"), true);
  await key('keyDown', ' ', 'Space', 32, ' ');
  await key('keyUp', ' ', 'Space', 32);
  await until(() => evaluate("document.querySelector('#testimonials-track').scrollLeft === 0"));
  await until(() => evaluate("testimonialCalls.some(([name]) => name === 'testimonial_view')"));
  await until(async () => (await navigation()).length === 2);
  assert.deepEqual(await navigation(), [
    ['testimonial_nav', 'next'], ['testimonial_nav', 'prev'],
  ]);
  await evaluate("document.querySelector('#testimonials-track').scrollIntoView({block: 'center', behavior: 'instant'})");
  const dragY = await evaluate("Math.round(document.querySelector('#testimonials-track').getBoundingClientRect().top + 40)");
  await command('Input.dispatchMouseEvent', {type:'mousePressed', x:720, y:dragY, button:'left', buttons:1, clickCount:1});
  await command('Input.dispatchMouseEvent', {type:'mouseMoved', x:420, y:dragY, button:'left', buttons:1});
  await until(() => evaluate("document.querySelector('#testimonials-track').hasAttribute('data-dragging')"));
  await delay(250);
  assert.equal((await navigation()).length, 2);
  await command('Input.dispatchMouseEvent', {type:'mouseMoved', x:180, y:dragY, button:'left', buttons:1});
  await command('Input.dispatchMouseEvent', {type:'mouseReleased', x:180, y:dragY, button:'left', buttons:0, clickCount:1});
  await until(async () => (await navigation()).length === 3);
  assert.deepEqual((await navigation()).at(-1), ['testimonial_nav', 'next']);
  await evaluate("document.querySelector('#testimonials-track').scrollLeft = 100000");
  await until(async () => (await layout()).disabled[1]);
  await until(async () => (await navigation()).length === 4);
  assert.deepEqual((await navigation()).at(-1), ['testimonial_nav', 'next']);
  assert.deepEqual(await evaluate(`(async () => ({
    testimonialEvents: (window.dataLayer || []).filter(x => x.event?.startsWith('testimonial_')),
    cacheNames: await caches.keys(),
    storage: [...Object.values(localStorage), ...Object.values(sessionStorage)].some(value => value.includes('Experiência sintética'))
  }))()`), {testimonialEvents: [], cacheNames: [], storage: false});
  await viewport(800);
  await load('count=8&tablet=1');
  await evaluate("document.querySelector('#depoimentos').scrollIntoView()");
  await delay(150);
  assert.deepEqual(await evaluate('testimonialCalls'), []);
  state = await layout();
  assertPartialNext(state);
  await viewport(768);
  await load('count=4&boundary=desktop');
  assertPartialNext(await layout());
  await viewport(767);
  await load('count=4&boundary=mobile');
  assertPartialNext(await layout(), 1);
  await viewport(390, true);
  await command('Emulation.setTouchEmulationEnabled', {enabled: true});
  await load('count=1&mobile=1');
  state = await layout();
  assert.ok(state.pageFits && state.controls && state.hidden);
  assert.equal(await evaluate("document.querySelector('#testimonials-track').scrollWidth - document.querySelector('#testimonials-track').clientWidth"), 0);
  await load('count=2&mobile=1');
  assert.equal((await layout()).hidden, true);
  assert.deepEqual(await evaluate('testimonialCalls'), []);
  await load('count=8&mobile=1');
  assertPartialNext(await layout(), 1);
  await evaluate("document.querySelector('#testimonials-track').scrollIntoView({block: 'center', behavior: 'instant'})");
  const y = await evaluate("(() => { const {top, bottom} = document.querySelector('#testimonials-track').getBoundingClientRect(); return Math.round((Math.max(0, top) + Math.min(innerHeight, bottom)) / 2); })()");
  await command('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 330, y}]});
  for (const x of [280, 230, 180, 130, 80]) {
    await command('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y}]});
  }
  await command('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await until(() => evaluate("document.querySelector('#testimonials-track').scrollLeft > 0"));
  await until(async () => (await navigation()).length === 1);
  assert.deepEqual(await navigation(), [['testimonial_nav', 'next']]);
  await load('properties=1&mobile=1');
  await until(() => evaluate("document.querySelector('[data-property-scroll=\"1\"]')?.getAttribute('aria-disabled') === 'false'"));
  await evaluate("document.querySelector('[data-property-scroll=\"1\"]').click()");
  await until(() => evaluate('propertyNavigation.length === 1'));
  assert.deepEqual(await evaluate('propertyNavigation'), ['next']);
  await evaluate("document.querySelector('[data-property-scroll=\"-1\"]').click()");
  await until(() => evaluate('propertyNavigation.length === 2'));
  assert.deepEqual(await evaluate('propertyNavigation'), ['next', 'prev']);
  assert.equal(await evaluate("(window.dataLayer || []).some(entry => entry.event === 'property_nav')"), false);
  const metrics = [[], []];
  for (let repeat = 0; repeat < 3; repeat++) {
    for (const [index, query] of ['baseline=1', 'count=8'].entries()) {
      if (index === 0 && !baseline) continue;
      await load(query + '&run=' + repeat);
      await until(() => evaluate('window.metrics?.lcp > 0'));
      await delay(300);
      metrics[index].push(await evaluate('window.metrics'));
    }
  }
  await command('Emulation.setTouchEmulationEnabled', {enabled:false});
  for (const width of [360,390,430,768,1280]) {
    await viewport(width);
    const filterStyle = selector => evaluate('(() => {const el=document.querySelector('+JSON.stringify(selector)+'); const css=getComputedStyle(el); return [el.offsetHeight,...["borderRadius","padding","borderWidth","fontSize","fontWeight","fontFamily","lineHeight","backgroundColor","color","borderStyle","transitionProperty","transitionDuration"].map(key=>css[key])]})()');
    const hover = async selector => {
      const {x,y} = await evaluate("(() => {const el=document.querySelector("+JSON.stringify(selector)+");el.scrollIntoView({block:'center',behavior:'instant'});const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
      await command('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
      await until(() => evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        return el.matches(':hover') && !el.getAnimations().some(animation =>
          animation instanceof CSSTransition && (animation.pending || animation.playState === 'running')
        );
      })()`));
    };
    const clearHover = async () => {
      await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
      await evaluate("window.scrollTo({top:0,behavior:'instant'})");
    };
    let homeFilter, homeSelected, homeHovered, homeShareStyle, homeContactStyle, homeContactHover;
    for (const path of ['/?count=4&articles=4&properties=1','/blog','/blog/arquivo','/blog/guia-sintetico-1','/app/']) {
      await command('Page.navigate',{url:origin+path});
      await until(() => evaluate('document.readyState === "complete" && location.pathname + location.search === ' + JSON.stringify(path)));
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,width+'px '+path);
      if (path.startsWith('/?')) {
        homeShareStyle = await articleButtonStyle(ownerSubmit);
        homeContactStyle = await articleButtonStyle('#sobre [data-contact-origin=broker]');
        await hover('#sobre [data-contact-origin=broker]');
        homeContactHover = await articleButtonStyle('#sobre [data-contact-origin=broker]');
        await clearHover();
        homeFilter = await filterStyle('[data-fin=Comprar]');
        homeSelected = await filterStyle('[data-fin=Todos]');
        await hover('[data-fin=Comprar]');
        homeHovered = await filterStyle('[data-fin=Comprar]');
        assert.equal(homeFilter[8], 'rgb(245, 242, 235)', width + 'px Comprar em repouso (Areia)');
        assert.equal(homeHovered[8], 'rgb(235, 240, 238)', width + 'px Comprar sob o ponteiro (Musgo suave)');
        assert.ok(await evaluate(`(() => {
          const button = document.querySelector('[data-fin=Comprar]');
          const {width, height} = button.getBoundingClientRect();
          return button.matches(':hover') && width >= 44 && height >= 44;
        })()`), width + 'px Comprar mantém hover e alvo de 44 × 44 px');
        t.diagnostic(width + 'px Comprar: ' + homeFilter[8] + ' → ' + homeHovered[8]);
        await clearHover();
        await until(() => evaluate("!!document.querySelector('#blog-track [data-blog-cover] img')"));
        await evaluate("document.querySelector('#blog-track [data-blog-cover] img').loading = 'eager'");
        await until(() => evaluate("document.querySelector('#blog-track [data-blog-cover] img').naturalWidth > 0"));
        const footer = await evaluate("document.querySelector('footer').textContent");
        assert.match(footer,/Regiões de Atuação\s+Atendimento em Resende, Itatiaia \(incluindo Penedo\), Quatis e Porto Real\./);
        assert.ok(await evaluate(`(() => {
          const toggle=document.getElementById('property-filters-toggle');
          const filters=document.getElementById(toggle.getAttribute('aria-controls'));
          const floating=document.querySelector('[data-contact-origin=floating_button]');
          const marker=document.querySelector('#inicio .bg-whatsapp');
          const closed=filters.hidden && toggle.getAttribute('aria-expanded')==='false';
          const buy=document.querySelector('[data-fin=Comprar]');
          const parity=['height','borderRadius','fontSize'].every(key=>getComputedStyle(buy)[key]===getComputedStyle(toggle)[key]);
          const integrated=filters.parentElement.contains(toggle) && getComputedStyle(filters).borderTopWidth==='0px';
          const toolbar=[...document.querySelectorAll('[data-fin],#results-counter')].every(el=>el.getClientRects().length);
          toggle.click();
          const footerLink=document.querySelector('footer [data-contact-origin=footer]');
          const hero=document.querySelector('[data-cta-origin=hero]');
          const rgb=value=>value.match(/[\\d.]+/g).slice(0,3).map(Number);
          const luma=input=>rgb(input).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
          const primary=getComputedStyle(hero);
          const ratio=(luma(primary.color)+.05)/(luma(primary.backgroundColor)+.05);
          const footerContrast=(luma(getComputedStyle(footerLink).color)+.05)/(luma(getComputedStyle(footerLink.closest("footer")).backgroundColor)+.05);
          return parity && integrated && footerContrast>=4.5 && closed && toolbar && footerLink.offsetHeight>=44 && getComputedStyle(footerLink).color==="rgb(255, 194, 174)" && !filters.hidden && toggle.getAttribute('aria-expanded')==='true' && toggle.offsetHeight>=44 && toggle.offsetWidth>=44 &&
            getComputedStyle(marker).backgroundColor==='rgb(37, 211, 102)' && floating.offsetHeight===56 && floating.offsetWidth===56 && getComputedStyle(floating).borderRadius==="9999px" && !floating.textContent.trim() &&
            hero.textContent.trim()==='Ver imóveis disponíveis' && ratio>=4.5 && !!document.querySelector('.testimonial-card .testimonial-attribution strong') &&
            [...document.querySelectorAll('.property-type-controls button')].every(btn=>btn.querySelector('svg') && (!btn.getClientRects().length || btn.offsetHeight>=44 && btn.offsetWidth>=44));
        })()`));
        assert.equal(await evaluate("getComputedStyle(document.querySelector('.faq-sign')).color"),'rgb(147, 67, 47)');
        if ([360,390,430,1280].includes(width)) {
          const labels = await evaluate(`(() => {
            const properties=['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','textTransform','display','color','backgroundColor','padding','borderWidth','borderStyle','borderRadius'];
            const ids=['#anunciar','#diferenciais','#depoimentos','#como-funciona','#faq'];
            const expected=['Proprietários','Confiança em cada etapa','Confiança comprovada','Como funciona','Dúvidas frequentes'];
            const luminance=value=>value.match(/[\\d.]+/g).slice(0,3).map(Number).map(c=>c/255)
              .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
            return ids.map((id,i)=>{
              const label=[...document.querySelectorAll(id+' span')].find(node=>node.textContent===expected[i]);
              const css=getComputedStyle(label);
              let surface=label;
              while (surface && getComputedStyle(surface).backgroundColor==='rgba(0, 0, 0, 0)') surface=surface.parentElement;
              const background=getComputedStyle(surface).backgroundColor;
              const pair=[css.color,background].map(luminance).sort((a,b)=>a-b);
              return {style:Object.fromEntries(properties.map(key=>[key,css[key]])),background,contrast:(pair[1]+.05)/(pair[0]+.05)};
            });
          })()`);
          for (const label of labels) {
            assert.deepEqual(label.style,labels[0].style,width+'px rótulos de seção');
            assert.ok(label.contrast>=4.5,width+'px contraste do rótulo');
          }
          t.diagnostic('Rótulos de seção '+width+'px '+JSON.stringify({style:labels[0].style,surfaces:labels.map(({background,contrast})=>({background,contrast}))}));
        }
        if ([360,390,430,1280].includes(width)) {
          const cards = await evaluate(`(() => {
            const grid=document.getElementById('hero-highlights');
            const entries=[...grid.children];
            const luma=rgb=>rgb.map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
            const rgb=value=>value.match(/[\\d.]+/g).map(Number);
            const contrast=(foreground,background)=>{
              const base=rgb(background);
              const [r,g,b,a=1]=rgb(foreground);
              const blended=[r,g,b].map((channel,i)=>channel*a+base[i]*(1-a));
              const pair=[luma(blended),luma(base.slice(0,3))].sort((a,b)=>a-b);
              return (pair[1]+.05)/(pair[0]+.05);
            };
            return {
              columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
              fits:entries.every(card=>[card,...card.querySelectorAll('p')].every(el=>el.scrollWidth<=el.clientWidth)),
              icons:entries.map(card=>{const box=card.firstElementChild;return [box.offsetWidth,box.offsetHeight];}),
              boxes:entries.map(card=>{const r=card.getBoundingClientRect();return [r.top,r.height];}),
              contrast:entries.flatMap(card=>[...card.querySelectorAll('p')].map(node=>
                contrast(getComputedStyle(node).color,getComputedStyle(card).backgroundColor))),
            };
          })()`);
          assert.equal(cards.columns,width<640?1:3);
          assert.ok(cards.fits && cards.contrast.every(ratio=>ratio>=4.5));
          assert.deepEqual(cards.icons,[[44,44],[44,44],[44,44]]);
          if (width>=640) assert.ok(cards.boxes.every(box=>box[0]===cards.boxes[0][0] && box[1]===cards.boxes[0][1]));
          t.diagnostic('Cards do hero '+width+'px '+JSON.stringify(cards));
        }
        const blog = await evaluate(`(() => {
          const track=document.getElementById('blog-track');
          const b=track.getBoundingClientRect();
          const cards=[...track.children].map(el=>el.getBoundingClientRect());
          return {full:cards.filter(el=>el.right<=b.right+1).length,partial:(b.right-cards[3].left)/cards[3].width,
            cta:document.querySelector('#blog [data-cta-origin]').offsetHeight,
            featured:track.firstElementChild.textContent.includes('Destaque'),
            target:[...document.querySelectorAll('#blog button')].every(el=>el.offsetHeight>=44&&el.offsetWidth>=44),
            metadata:!!track.querySelector('time'),read:track.textContent.includes('Ler artigo →')&&track.textContent.includes('2 min')};
        })()`);
        assert.ok(blog.featured && blog.metadata && blog.read && blog.target && blog.cta>=44);
        await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
        await delay(180);
        const controls = await evaluate("(() => {const read=(el,keys)=>keys.map(key=>getComputedStyle(el)[key]);const ctaKeys=['height','borderRadius','fontSize','fontWeight','fontFamily','padding','borderWidth','backgroundColor','color'];const arrowKeys=['width','height','borderRadius','borderWidth','borderColor','backgroundColor','color','boxShadow','opacity']; const cta=document.querySelector('#blog [data-cta-origin]');const arrows=id=>[...document.querySelectorAll('button[aria-controls='+id+']')].map(el=>[read(el,arrowKeys),el.disabled,el.querySelector('svg')?.innerHTML]);return {cta:read(cta,ctaKeys),buy:read(document.querySelector('[data-fin=Comprar]'),ctaKeys),target:cta.offsetWidth,gap:parseFloat(getComputedStyle(document.querySelector('#blog .editorial-controls')).gap),blog:arrows('blog-track'),testimonials:arrows('testimonials-track')};})()");
        assert.deepEqual(controls.cta,controls.buy);
        assert.deepEqual(controls.blog,controls.testimonials);
        assert.ok(controls.target>=44 && controls.gap>=8 && controls.blog.every(([box])=>parseFloat(box[0])>=44 && parseFloat(box[1])>=44));
        for (const [bg,fg] of [controls.cta.slice(-2),...controls.blog.map(([box])=>box.slice(5,7))]) {
          const pair=[luminance(bg),luminance(fg)].sort((a,b)=>a-b);
          assert.ok((pair[1]+.05)/(pair[0]+.05)>=4.5);
        }
        t.diagnostic(width+'px controles do Blog '+JSON.stringify({cta:controls.cta.slice(0,3),navegacao:controls.blog[0][0].slice(0,3),gap:controls.gap}));
        if(width===1280) {assert.equal(blog.full,3);assert.ok(Math.abs(blog.partial-.15)<.01);}
        await evaluate("openPropertyModal('YTI-0001')");
        const details=await evaluate(`(() => {const btn=document.getElementById('interest-submit'); const css=getComputedStyle(btn);
          return [css.color,css.backgroundColor,btn.offsetHeight];})()`);
        assert.equal(details[0],'rgb(255, 255, 255)');
        assert.ok(details[2]>=44 && (luminance(details[0])+.05)/(luminance(details[1])+.05)>=4.5);
        await evaluate("closePropertyModal()");
        t.diagnostic(width+'px Blog e detalhes '+JSON.stringify({blog,details}));
        const shelves = await evaluate(`['.property-type-track','#testimonials-track','#how-track','#blog-track'].map(selector=>{
          const element=document.querySelector(selector);
          const css=getComputedStyle(element);
          const webkit=getComputedStyle(element,'::-webkit-scrollbar');
          return [css.scrollbarWidth,webkit.display,webkit.width,webkit.height,css.overflowX,css.scrollSnapType,element.scrollWidth>element.clientWidth];
        })`);
        for (const shelf of shelves) assert.deepEqual(shelf,['none','none','0px','0px','auto','x mandatory',true]);
        const geometry = await evaluate(`(() => {
          const clear = document.querySelector('button[onclick="resetFilters()"]');
          const buttons = ['#como-funciona [data-contact-origin="como_funciona"]'].map(selector => document.querySelector(selector));
          const style = element => {
            const css = getComputedStyle(element);
            return [element.offsetHeight,css.padding,css.border,css.borderRadius,css.fontFamily,css.fontSize,css.fontWeight,css.backgroundColor,css.color];
          };
          const questions = [...document.querySelectorAll('[data-faq]')];
          const faq = questions[0].parentElement.parentElement;
          const track = document.getElementById('how-track');
          const cards = [...track.children];
          const gap = Math.max(8,Math.min(innerWidth*.02,16));
          const rect = element => element.getBoundingClientRect();
          const mobile = innerWidth < 768;
          const initialWidth = rect(cards[0]).width;
          const initialHeight = rect(cards[0]).height;
          const preview = (rect(track).right-rect(cards[1]).left)/rect(cards[1]).width;
          let baseline;
          if (mobile) {
            track.style.setProperty('--how-width','calc((100% - var(--editorial-gap)) / 1.15 * .7)');
            track.style.setProperty('--how-padding-block','1rem');
            baseline = {width:rect(cards[0]).width,height:rect(cards[0]).height};
            track.style.removeProperty('--how-width');
            track.style.removeProperty('--how-padding-block');
          }
          const cta = [...document.querySelectorAll('.final-cta-actions a')];
          const service = document.querySelector('.footer-service-area');
          const lineCount = element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return new Set([...range.getClientRects()].map(box=>box.top)).size;
          };
          const ctaText = link => {
            const nodes = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
            const rectangles = [];
            const range = document.createRange();
            while (nodes.nextNode()) {
              const text = nodes.currentNode;
              if (!text.data.trim() || text.parentElement.closest('[aria-hidden="true"]')) continue;
              range.selectNodeContents(text);
              rectangles.push(...range.getClientRects());
            }
            const bounds = rect(link);
            return {
              lines:new Set(rectangles.map(box=>box.top)).size,
              fits:rectangles.every(box=>box.left>=bounds.left && box.right<=bounds.right)
            };
          };
          const next = document.querySelector('[aria-controls="how-track"][data-step="1"]');
          next.click();
          return {
            buttons: buttons.map(style), clear:style(clear),
            faqWidth:rect(faq).width/rect(faq.parentElement).width,
            signs:questions.map(button=>Boolean(button.querySelector('.faq-sign svg')) && button.offsetHeight>=44 && button.offsetWidth>=44),
            answers:questions.map(button=>document.getElementById(button.getAttribute('aria-controls')).textContent),
            width:initialWidth, height:initialHeight, preview, baseline,
            expectedWidth:mobile?(track.clientWidth-10)/1.15:.7*(track.clientWidth-3*gap)/3.15,
            footerLines:lineCount(service), ctaText:cta.map(ctaText), ctaStyles:cta.map(link=>[getComputedStyle(link).fontFamily,getComputedStyle(link).lineHeight,getComputedStyle(link).fontSize,getComputedStyle(link).fontWeight]),
            cta:cta.map(link=>[rect(link).width,rect(link).height,rect(link).top,getComputedStyle(link).backgroundColor,
              getComputedStyle(link).color,getComputedStyle(link).fontSize,getComputedStyle(link).fontWeight,link.getAttribute('href'),
              link.dataset.ctaOrigin,link.dataset.contactOrigin]),
            watermarks:cards.map(card=>{
              const panel=card.firstElementChild;
              const watermark=panel.querySelector('.how-watermark');
              const number=watermark.firstElementChild;
              const copy=panel.querySelector('.how-copy');
              const css=getComputedStyle(watermark);
              return {number:number.textContent,ratio:parseFloat(getComputedStyle(number).fontSize)/watermark.clientHeight,
                color:css.color,hidden:watermark.getAttribute('aria-hidden'),pointer:css.pointerEvents,select:css.userSelect,
                position:css.position,overflow:getComputedStyle(panel).overflow,
                layers:[css.zIndex,getComputedStyle(copy).zIndex],heading:getComputedStyle(copy.querySelector('h3')).color,
                description:getComputedStyle(copy.querySelector('p')).color,
                top:rect(copy).top-rect(panel).top,previousBadge:Boolean(panel.querySelector('.text-2xl.font-extrabold'))};
            }),
            separators:track.querySelectorAll('.how-connector').length,
            chevrons:cards.map((card,i)=>{
              const panel=card.firstElementChild;
              const css=getComputedStyle(panel);
              const bounds=rect(panel);
              const content=panel.querySelector('.how-copy');
              const copy=rect(content);
              const range=document.createRange();
              range.selectNodeContents(content);
              const contentFits=[...range.getClientRects()].every(line=>
                line.left>=copy.left-1 && line.right<=copy.right+1 && line.top>=bounds.top && line.bottom<=bounds.bottom);
              return {clip:css.clipPath, shadow:getComputedStyle(card).filter, background:css.backgroundColor,
                gap:i ? rect(card).left-rect(cards[i-1]).right : null,
                left:copy.left-bounds.left,right:bounds.right-copy.right,
                contentFits};
            }),
            scroll:track.scrollLeft, stride:Math.min(cards[1].offsetLeft-cards[0].offsetLeft,track.scrollWidth-track.clientWidth),
          };
        })()`);
        assert.ok(geometry.clear[0] >= 44);
        for (const button of geometry.buttons) assert.deepEqual(button,geometry.clear);
        assert.ok(Math.abs(geometry.faqWidth-1)<.01);
        assert.equal(geometry.signs.length,8);
        assert.ok(geometry.signs.every(Boolean));
        assert.ok(geometry.answers.every(answer=>answer.startsWith('R. ')));
        assert.ok(Math.abs(geometry.width-geometry.expectedWidth)<1,width + "px: " + geometry.width + " vs " + geometry.expectedWidth);
        if(width<768) {
          assert.ok(geometry.width>geometry.baseline.width && geometry.height<geometry.baseline.height);
          assert.ok(Math.abs(geometry.preview-.15)<.01);
        }
        const [whatsapp,properties]=geometry.cta;
        assert.equal(whatsapp[0],properties[0]);
        assert.equal(whatsapp[1],properties[1]);
        assert.ok(whatsapp[1]>=44 && whatsapp[1]<=48);
        assert.deepEqual(geometry.ctaText,[{lines:1,fits:true},{lines:1,fits:true}],width+'px CTA final');
        assert.deepEqual(geometry.ctaStyles[0],geometry.ctaStyles[1]);
        assert.match(geometry.ctaStyles[0][0],/Plus Jakarta Sans/);
        assert.deepEqual(geometry.ctaStyles[0].slice(1),['14px','14px','700']);
        assert.equal(whatsapp[2]===properties[2],width>=640);
        assert.deepEqual(properties.slice(3),['rgb(255, 255, 255)','rgb(44, 74, 62)','14px','700','#imoveis','cta_final',null]);
        assert.equal(whatsapp[9],'cta_final');
        const colors = await evaluate(`(() => {
          const eyebrow=document.querySelector('#fale-com-a-ieda .text-terracotta-on-dark');
          const help=document.querySelector('#faq [data-contact-origin=faq]');
          return {color:getComputedStyle(eyebrow).color,bg:getComputedStyle(eyebrow.parentElement).backgroundColor,
            help:[help.offsetWidth,help.offsetHeight,getComputedStyle(help).color,getComputedStyle(help).backgroundColor]};
        })()`);
        assert.ok((luminance(colors.color)+.05)/(luminance(colors.bg)+.05)>=4.5);
        assert.ok(colors.help.slice(0,2).every(n=>n>=44));
        assert.ok((luminance(colors.help[2])+.05)/(luminance(colors.help[3])+.05)>=4.5);
        assert.ok((luminance(whatsapp[4])+.05)/(luminance(whatsapp[3])+.05)>=4.5);
        assert.deepEqual(geometry.watermarks.map(item=>item.number),['1','2','3','4','5','6']);
        for(const item of geometry.watermarks) {
          assert.ok(item.ratio >= .89 && item.ratio <= .91);
          assert.deepEqual([item.color,item.hidden,item.pointer,item.select,item.position,item.overflow],
            ['rgba(44, 74, 62, 0.09)','true','none','none','absolute','hidden']);
          assert.deepEqual(item.layers,['0','10']);
          assert.deepEqual([item.heading,item.description],['rgb(44, 74, 62)','rgb(35, 40, 37)']);
          assert.ok(Math.abs(item.top-(width<768?12:16))<=1 && !item.previousBadge);
        }
        assert.equal(geometry.separators,0);
        assert.equal(geometry.chevrons.length,6);
        const first = 'polygon(0px 0px, calc(100% - 22px) 0px, 100% 50%, calc(100% - 22px) 100%, 0px 100%)';
        const middle = first.slice(0,-1)+', 22px 50%)';
        const last = 'polygon(0px 0px, 100% 0px, 100% 100%, 0px 100%, 22px 50%)';
        for (const [i,card] of geometry.chevrons.entries()) {
          assert.equal(card.clip,i===0?first:i===5?last:middle);
          assert.match(card.shadow,/drop-shadow/);
          assert.equal(card.background,'rgb(255, 255, 255)');
          assert.ok(card.contentFits && card.left >= (i===0 ? 16 : 38) && card.right >= (i===5 ? 16 : 38),JSON.stringify(card));
          if (i) assert.ok(Math.abs(card.gap-(width<768 ? 10 : -10))<1);
        }
        assert.ok(Math.abs(geometry.scroll-geometry.stride)<2);
        await until(() => evaluate("howNavigation.some(event=>event.direction==='next' && event.step_number>=2 && event.step_number<=6)"));
        await evaluate("document.querySelector('[aria-controls=how-track][data-step=\"-1\"]').click()");
        await until(() => evaluate("howNavigation.some(event=>event.direction==='prev' && event.step_number===1)"));
        await evaluate("document.querySelector('[aria-controls=blog-track][data-step=\"1\"]').click()");
        await until(() => evaluate("document.getElementById('blog-track').scrollLeft>0"));
        await until(() => evaluate("document.querySelector('[aria-controls=blog-track][data-step=\"-1\"]').getAttribute('aria-disabled')==='false'"));
        await evaluate("document.querySelector('[aria-controls=blog-track][data-step=\"-1\"]').click()");
        await until(() => evaluate("document.getElementById('blog-track').scrollLeft===0 && !document.querySelector('[aria-controls=blog-track][data-step=\\\"1\\\"]').disabled"));
        await evaluate("document.getElementById('blog-track').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))");
        await until(() => evaluate("document.getElementById('blog-track').scrollLeft>0"));
        const howPosition = () => evaluate("document.getElementById('how-track').scrollLeft");
        await evaluate("document.getElementById('how-track').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))");
        await until(async () => (await howPosition()) > 0);
        await until(() => evaluate("document.querySelector('[aria-controls=how-track][data-step=\"-1\"]').getAttribute('aria-disabled')==='false'"));
        await evaluate("document.getElementById('how-track').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))");
        await until(async () => (await howPosition()) === 0);
        if (width === 360) {
          await command('Emulation.setTouchEmulationEnabled',{enabled:true});
          await evaluate("document.getElementById('how-track').scrollIntoView({block:'center',behavior:'instant'})");
          const y = await evaluate("Math.round(document.getElementById('how-track').getBoundingClientRect().top + 30)");
          await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:285,y}]});
          for (const x of [245,200,155,110,65]) await command('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
          await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await until(async () => (await howPosition()) > 0);
          await command('Emulation.setTouchEmulationEnabled',{enabled:false});
        }
        t.diagnostic(width+'px: CTA '+properties[0].toFixed(1)+' × '+properties[1]+'px por botão, rodapé '+geometry.footerLines+' linha(s), chevrons '+geometry.width.toFixed(1)+' × '+geometry.height.toFixed(1)+'px'+(width<768?', próximos '+(geometry.preview*100).toFixed(1)+'%, altura anterior '+geometry.baseline.height.toFixed(1)+'px':''));
      }
      if (path === '/app/') {
        await until(() => evaluate("document.querySelector('#crm-today-data .meu-dia-start') !== null"));
        assert.match(await evaluate("document.getElementById('meu-dia-focus').textContent"),/^Olá, Iêda\./);
        assert.equal(await evaluate("Boolean(document.querySelector('[data-crm-module=blog]')) && !window.YTIConsent"),true);
        await evaluate("document.querySelector('[data-crm-module=blog]').click()");
        assert.equal(await evaluate("!document.getElementById('view-blog').classList.contains('hidden')"),true);
        await until(() => evaluate("document.querySelector('[data-blog-testimonials]').textContent === '1'"));
        assert.ok(await evaluate("document.getElementById('blog-editor').hidden"));
        await evaluate("document.querySelector('[data-blog-new]').click()");
        await until(() => evaluate("!document.getElementById('blog-editor').hidden"));
        assert.match(await evaluate("document.querySelector('#view-blog h2').textContent"), /Gestão do Blog/);
        assert.ok(await evaluate("document.querySelector('[data-blog-new]').offsetHeight >= 44"));
        assert.equal(await evaluate("document.querySelector('[data-blog-total]').textContent + document.querySelector('[data-blog-testimonials]').textContent"),'11');
        assert.equal(await evaluate("getComputedStyle(document.querySelector('.crm-blog-table tbody tr')).display"),width < 768 ? 'block' : 'table-row');
        await evaluate("document.querySelector('[data-blog-tab=categories]').click()");
        assert.equal(await evaluate("!document.getElementById('blog-categories-dialog').hidden && [...document.querySelectorAll('[data-blog-category-list] button')].find(el=>el.textContent==='Excluir').disabled"),true);
        await evaluate("document.querySelector('[data-blog-tab=articles]').click()");
        assert.ok(await evaluate("document.getElementById('blog-editor').getBoundingClientRect().width <= innerWidth"));
        await evaluate("document.querySelector('[data-blog-publish]').click()");
        await until(() => evaluate("!document.querySelector('[data-blog-errors]').hidden"));
        const pasted = await evaluate(`(() => {
          const fields = document.querySelector('#blog-editor form').elements;
          fields.titulo.value = 'Título de teste';
          fields.titulo.dispatchEvent(new Event('input',{bubbles:true}));
          const data = new DataTransfer();
          data.setData('text/html','<h2 onclick="noop()">Teste</h2><script>Suprimido</script><p><strong>negrito</strong> <em>itálico</em><img src="https://images.invalid/a.png"><a href="javascript:alert(1)">texto</a></p><table><tr><th>A</th></tr><tr><td>B</td></tr></table>');
          const visual = document.getElementById('blog-visual-body');
          visual.focus();
          visual.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data}));
          const preview = document.querySelector('[data-blog-preview]');
          return {seo:fields.seo_title.value, tags:[...preview.querySelector(':scope > div').querySelectorAll('h2,strong,em,table')].map(el=>el.tagName), unsafe:!!preview.querySelector('img,a') || !!visual.querySelector('script,[onclick]') || visual.textContent.includes('Suprimido')};
        })()`);
        assert.deepEqual(pasted,{seo:'Título de teste',tags:['H2','STRONG','EM','TABLE'],unsafe:false});
        assert.equal(await evaluate("[...document.querySelectorAll('[data-blog-tools] button')].every(el=>el.getAttribute('aria-label') && !el.textContent.trim() && el.querySelector('svg'))"),true);
        assert.ok(await evaluate("document.querySelector('#blog-upload-dialog input[name=image_alt]').required"));
        const formatted = await evaluate("(() => {const field=document.getElementById('blog-visual-body'); const selected=document.getSelection(); const select=node=>{const range=document.createRange();range.selectNodeContents(node);selected.removeAllRanges();selected.addRange(range);}; const action=title=>{const b=[...document.querySelectorAll('[data-blog-tools] button')].find(el=>el.title===title);b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));b.click();};field.innerHTML='<p>Comprar</p><p>Visitar</p><p>Negociar</p>';field.focus(); select(field);action('Lista numerada');const ordered=[...field.querySelectorAll('ol li')].map(el=>el.textContent);field.innerHTML='<p>Um título visual</p>';select(field.firstChild);action('H2');select(field.querySelector('h2'));action('Negrito');return {ordered,heading:field.querySelector('h2 strong')?.textContent,visible:field.textContent,markdown:document.querySelector('[name=corpo_md]').value,preview:!!document.querySelector('[data-blog-preview] h2 strong')};})()");
        assert.deepEqual(formatted,{ordered:['Comprar','Visitar','Negociar'],heading:'Um título visual',visible:'Um título visual',markdown:'## **Um título visual**',preview:true});
        await evaluate("(() => {const field=document.getElementById('blog-visual-body');field.focus();const select=getSelection();select.selectAllChildren(field)})()");
        await command('Input.insertText',{text:'Texto digitado no editor'});
        assert.ok(await evaluate("document.getElementById('blog-visual-body').textContent==='Texto digitado no editor' && document.querySelector('[data-blog-preview]').textContent.includes('Texto digitado no editor')"));
        assert.ok(await evaluate("getComputedStyle(document.querySelector('[data-blog-preview]')).overflowY==='auto' && document.querySelector('#blog-editor input[name=destaque]').closest('fieldset').querySelector('legend').textContent==='Detalhes Finais'"));
        const previewLayout = await evaluate("(() => {const field=document.getElementById('blog-visual-body');const previous=field.innerHTML;const panel=document.querySelector('[data-blog-preview]');const column=panel.parentElement;const editor=document.querySelector('[data-blog-fields]'); const update=()=>field.dispatchEvent(new Event('input',{bubbles:true}));field.innerHTML=Array(120).fill('<p>Trecho sintético para verificar a rolagem da prévia.</p>').join('');update();const before=(()=>{column.style.display='block';column.style.contain='none';panel.style.maxHeight='384px';const height=panel.getBoundingClientRect().height;panel.removeAttribute('style');column.removeAttribute('style');return height})();panel.scrollTop=120;const outer=column.getBoundingClientRect();const body=panel.getBoundingClientRect();const fields=editor.getBoundingClientRect();const css=getComputedStyle(column);const result={before,after:body.height,viewport:innerHeight,overflow:getComputedStyle(panel).overflowY,scrolls:panel.scrollTop>0,aligned:Math.abs(outer.bottom-fields.bottom)<1&&Math.abs(outer.top-fields.top)<1,remaining:outer.bottom-body.bottom-parseFloat(css.paddingBottom)-parseFloat(css.borderBottomWidth),fits:document.documentElement.scrollWidth<=innerWidth};field.innerHTML=previous;update();panel.scrollTop=0;return result})()");
        assert.equal(previewLayout.before,384);
        assert.equal(previewLayout.overflow,'auto');
        assert.ok(previewLayout.scrolls && previewLayout.fits);
        if (width >= 1024) {
          assert.ok(previewLayout.aligned && Math.abs(previewLayout.remaining)<1 && previewLayout.after>previewLayout.before);
        } else {
          assert.ok(Math.abs(previewLayout.after-previewLayout.viewport*.7)<1);
        }
        t.diagnostic(width+'px prévia '+JSON.stringify(previewLayout));
        assert.deepEqual(await evaluate("[...document.querySelector('[data-blog-fields]').children].slice(0,5).map(el=>el.hasAttribute('data-blog-tools') ? 'toolbar' : el.querySelector('input,textarea,select')?.name)"),['categoria_id','titulo','resumo','toolbar','corpo_md']);
        assert.ok(await evaluate("!document.querySelector('#crm-profile-name,#crm-top-creci') && !document.body.textContent.includes('Iêda Holanda F. Sousa')"));
        assert.deepEqual(await evaluate("[...document.querySelectorAll('[data-blog-post-list] td[data-label=Status] span')].map(el=>el.textContent)"),['Publicado','Destaque']);
        assert.ok(await evaluate("[...document.querySelectorAll('[data-blog-post-list] button')].every(el=>el.textContent!=='Excluir') && document.querySelector('[data-blog-delete]').hidden"));
        await evaluate("document.querySelector('[data-blog-post-list] button[title=Editar]').click()");
        await until(() => evaluate("!document.querySelector('[data-blog-delete]').hidden"));
        assert.ok(await evaluate("(() => {const body=document.getElementById('blog-visual-body'); return body.isContentEditable && ['h2','h3','strong','em','a','blockquote','ul li','ol li','table td','figure img','figcaption'].every(tag=>body.querySelector(tag)) && !body.textContent.includes('##')})()"));
        assert.deepEqual(await evaluate("[...document.querySelector('#blog-editor form footer').children].slice(-3).map(el=>el.textContent)"),['Despublicar','Excluir','Fechar']);
        assert.deepEqual(await evaluate("[...document.querySelectorAll('#blog-editor select[name=property] option')].map(el=>el.value)"),['','YTI-0001','YTI-0002']);
        assert.match(await evaluate("document.querySelector('[data-blog-properties]').textContent"),/YTI-0003/);
        await evaluate("window.confirm = () => false; document.querySelector('[data-blog-delete]').click()");
        assert.ok(await evaluate("!document.getElementById('blog-editor').hidden"));
        assert.ok(await evaluate("!document.querySelector('#blog-editor [data-blog-library], #blog-editor input[type=file]') && !!document.querySelector('#blog-editor [name=capa_image_id]')"));
        const openImages = "document.querySelector('[data-blog-upload-open]').click()";
        const toolbar = await evaluate("(() => {const row=document.querySelector('[data-blog-tools]');const buttons=[...row.querySelectorAll('button')];return {tops:[...new Set(buttons.map(b=>b.offsetTop))],height:Math.min(...buttons.map(b=>b.offsetHeight)),width:Math.min(...buttons.map(b=>b.offsetWidth)),fits:row.scrollWidth<=row.clientWidth}})()");
        assert.equal(toolbar.tops.length,1);
        assert.ok(toolbar.height>=44 && toolbar.width>=44);
        if (width === 1280) assert.ok(toolbar.fits);
        assert.equal(await evaluate("getComputedStyle(document.querySelector('[name=destaque]').closest('label')).fontSize"),'16px');
        const colors = await evaluate("[getComputedStyle(document.querySelector('[data-blog-tools] button')).color,getComputedStyle(document.getElementById('blog-editor')).backgroundColor]");
        const contrast = (luminance(colors[1])+.05)/(luminance(colors[0])+.05);
        assert.ok(contrast>=4.5);
        t.diagnostic(width+'px toolbar '+JSON.stringify({...toolbar,contrast}));
        await evaluate(openImages);
        assert.ok(await evaluate("(() => {const d=document.querySelector('#blog-upload-dialog');return d.matches(':modal') && !d.querySelector('[name=capa_image_id],[name=capa_alt],[title=\"Inserir no artigo\"]') && !!d.querySelector('button[title=Editar]') && !!d.querySelector('button[title=Excluir]')})()"));
        await evaluate("document.querySelector('#blog-upload-dialog footer button').click()");
        await evaluate("(() => {const cover=document.querySelector('#blog-editor [name=capa_image_id]');cover.value='1';cover.dispatchEvent(new Event('change'));document.querySelector('[data-blog-tools] [title=\"Inserir imagem\"]').click()})()");
        await evaluate("document.querySelector('[data-blog-image-options] button').click()");
        assert.ok(await evaluate("document.activeElement.id==='blog-visual-body' && document.querySelector('#blog-visual-body img') && document.querySelector('[name=corpo_md]').value.includes('/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp') && !document.querySelector('[data-blog-cover-preview]').hidden"));
        await evaluate(openImages);
        assert.ok(await evaluate("document.querySelector('#blog-image-draft-dialog').matches(':modal')"));
        await evaluate("document.querySelector('[data-blog-image-draft-no]').click()");
        assert.ok(await evaluate("document.activeElement.id==='blog-visual-body' && !document.querySelector('#blog-upload-dialog').open"));
        await evaluate("(() => {const original=window.fetch;window.fetch=(url,options)=>{if(url==='/api/blog-posts/1'&&options?.method==='PATCH'){window.savedVisualArticle=JSON.parse(options.body);return Promise.resolve(Response.json({id:1,status:'rascunho'}));} if(url==='/api/blog-posts/1'&&window.savedVisualArticle) return original(url,options).then(async r=>Response.json({...await r.json(),...window.savedVisualArticle,imoveis_relacionados:JSON.stringify(window.savedVisualArticle.imoveis_relacionados)}));if(url==='/api/media/blog/1/images/1') return Promise.resolve(Response.json(options?.method==='DELETE'?{status:'rascunho'}:{status:'rascunho',item:{...JSON.parse(options.body),id:1,url:'/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp'}}));return original(url,options);};})()");
        await evaluate(openImages);
        await evaluate("document.querySelector('[data-blog-image-draft-yes]').click()");
        await until(() => evaluate("document.querySelector('#blog-upload-dialog').matches(':modal')"));
        assert.match(await evaluate('window.savedVisualArticle.corpo_md'),/## Panorama[\s\S]*### Etapas[\s\S]*\*\*Destaque\*\*[\s\S]*1\. Visitar[\s\S]*\| Coluna \| Valor \|/);
        await evaluate("window.headingBeforeReopen=document.querySelector('#blog-visual-body h2');document.querySelector('#blog-upload-dialog footer button').click();document.querySelector('[data-blog-post-list] button[title=Editar]').click()");
        await until(() => evaluate("document.querySelector('[data-blog-publish]').textContent==='Validar e Publicar no Site' && !!document.querySelector('#blog-visual-body h2') && window.headingBeforeReopen!==document.querySelector('#blog-visual-body h2')"));
        assert.ok(await evaluate("!!document.querySelector('#blog-visual-body figcaption') && !!document.querySelector('[data-blog-preview] table')"));
        await evaluate(openImages);
        await evaluate("document.querySelector('[data-blog-library] button[title=Editar]').click()");
        await evaluate("(() => {const form=document.querySelector('[data-blog-library] form');form.querySelector('input').value='Nome revisado';form.requestSubmit()})()");
        await until(() => evaluate("document.querySelector('[data-blog-library] img')?.alt==='Nome revisado'"));
        await evaluate("window.confirm=()=>true;document.querySelector('[data-blog-library] button[title=Excluir]').click()");
        await until(() => evaluate("!document.querySelector('[data-blog-library] li') && !document.querySelector('#blog-editor [name=capa_image_id]').value"));
        assert.ok(await evaluate("!document.querySelector('#blog-editor [name=corpo_md]').value.includes('/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp')"));
        await evaluate("document.querySelector('#blog-upload-dialog footer button').click()");
        if (width === 360) {
          await evaluate("document.querySelector('[data-blog-new]').click()");

          await until(() => evaluate("document.querySelector('#blog-editor [name=titulo]').value === '' && document.querySelector('[data-blog-delete]').hidden"));
          await evaluate("(() => {const original=window.fetch; window.fetch=(url,options)=>{if (url==='/api/blog-posts' && options?.method==='POST') return Promise.resolve(Response.json({id:2,status:'rascunho'})); if (String(url).startsWith('/api/media/blog/2/images?') && options?.method==='PUT') {window.imageUploadParts=[...options.body.keys()];window.imageUploadFormat=[options.body.get('main').type,options.body.get('width'),options.body.get('thumbWidth')];return Promise.resolve(Response.json({item:{id:2,url:'/api/media/file/blog/2/upload.webp',alt:'Foto enviada',legenda:'Legenda enviada'}},{status:201}));} return original(url,options);};const form=document.querySelector('#blog-editor form');form.elements.titulo.value='Novo artigo sintético';form.elements.categoria_id.value='1';form.querySelector('[data-blog-upload-open]').click()})()");
          assert.ok(await evaluate("document.querySelector('#blog-image-draft-dialog').matches(':modal')"));
          const targets = await evaluate("[...document.querySelectorAll('#blog-image-draft-dialog button')].map(el=>[el.offsetWidth,el.offsetHeight,getComputedStyle(el).color,getComputedStyle(el).backgroundColor])");
          assert.ok(targets.every(([w,h])=>w>=44 && h>=44));
          assert.deepEqual(targets[0].slice(2),['rgb(255, 255, 255)','rgb(44, 74, 62)']);
          await evaluate("document.querySelector('[data-blog-image-draft-yes]').click()");
          await until(() => evaluate("document.querySelector('#blog-upload-dialog').matches(':modal')"));
          await evaluate("(async () => {const form=document.querySelector('#blog-upload-dialog form');const data=new DataTransfer();const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=600;const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));data.items.add(new File([blob],'foto.png',{type:'image/png'}));form.elements.image_file.files=data.files;form.elements.image_file.dispatchEvent(new Event('change'));form.elements.image_alt.value='Foto enviada';form.elements.image_caption.value='Legenda enviada'})()");
          await until(() => evaluate("document.querySelector('[data-upload-preview]').naturalWidth===480 && !document.querySelector('[data-upload-preview]').hidden"));
          await evaluate("document.querySelector('#blog-upload-dialog form').requestSubmit()");
          await until(() => evaluate("document.querySelector('[data-upload-feedback]').textContent.startsWith('Imagem enviada.')"));
          assert.deepEqual(await evaluate('window.imageUploadFormat'),['image/webp','1600','480']);
          assert.deepEqual(await evaluate('window.imageUploadParts'),['main','thumb','width','height','thumbWidth','thumbHeight']);
          await evaluate("document.querySelector('#blog-upload-dialog footer button').click()");
          assert.ok(await evaluate("document.querySelector('[data-blog-image-count]').textContent.includes('capa definida') && document.querySelector('#blog-editor [name=titulo]').value==='Novo artigo sintético'"));
        }
        if ([360,390,1280].includes(width)) {
          const closed = () => evaluate("document.getElementById('blog-editor').hidden");
          await evaluate((
            function mockSaves() {
              const fetchFixture = window.fetch;
              let saved;
              window.editorWrites = [];
              window.fetch = async (url, options) => {
                if (url === '/api/blog-posts' && options?.method !== 'POST' && saved) {
                  const listing = await (await fetchFixture(url,options)).json();
                  return Response.json({...listing,items:[...listing.items,saved]});
                }
                if ((url === '/api/blog-posts' && options?.method === 'POST') || url === '/api/blog-posts/33') {
                  if (!options?.body) return Response.json(saved);
                  const post = JSON.parse(options.body);
                  window.editorWrites.push(options.method + ' ' + post.status);
                  if (window.rejectBlogPublication) return Response.json({error:'Conflito sintético'},{status:409});
                  saved = {...post,id:33,imoveis_relacionados:JSON.stringify(post.imoveis_relacionados),
                    images:[{id:33,url:'/api/media/file/blog/1/12345678-1234-4234-a234-1234567890ab.webp',alt:'Capa sintética'}]};
                  return Response.json(saved,{status:options.method === 'POST' ? 201 : 200});
                }
                return fetchFixture(url,options);
              };
            }
          ).toString().replace(/^/, '(').concat(')()'));
          await evaluate("document.querySelector('[data-blog-new]').click()");
          await until(() => evaluate("document.querySelector('#blog-editor [name=titulo]').value === ''"));
          await evaluate("(() => {const f=document.querySelector('#blog-editor form').elements; f.titulo.value='Ciclo sintético do editor'; f.categoria_id.value='1'; f.resumo.value='Resumo sintético'; const body=document.querySelector('#blog-visual-body');body.textContent='Corpo curto';body.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-blog-draft]').click()})()");
          await until(closed);
          const reopen = async () => {
            const edit = "[...document.querySelectorAll('[data-blog-post-list] tr')].find(row => row.textContent.includes('Ciclo sintético do editor'))?.querySelector('button[title=Editar]')";
            await until(async () => {
              if (!(await closed())) return true;
              await evaluate(edit + '?.click()');
              return false;
            });
          };
          await reopen();
          await evaluate("document.querySelector('#blog-editor button[value=save]').click()");
          await until(closed);
          await reopen();
          await evaluate("document.querySelector('[data-blog-publish]').click()");
          assert.match(await evaluate("document.querySelector('[data-blog-errors]').textContent"),/300 caracteres/);
          assert.equal(await closed(),false);
          await evaluate("(() => {const body=document.querySelector('#blog-visual-body');body.textContent='Conteúdo sintético para publicação. '.repeat(12);body.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#blog-editor [name=capa_image_id]').value='33';window.rejectBlogPublication=true;document.querySelector('[data-blog-publish]').click()})()");
          await until(() => evaluate("window.editorWrites.length === 3 && !document.querySelector('[data-blog-publish]').disabled"));
          assert.equal(await closed(),false);
          assert.match(await evaluate("document.querySelector('#blog-visual-body').textContent"),/Conteúdo sintético/);
          await evaluate("window.rejectBlogPublication=false;document.querySelector('[data-blog-publish]').click()");
          await until(closed);
          assert.deepEqual(await evaluate('window.editorWrites'),['POST rascunho','PATCH rascunho','PATCH publicado','PATCH publicado']);
          await reopen();
          await evaluate("document.querySelector('[data-crm-module=dia]').click();document.querySelector('[data-crm-module=blog]').click()");
          assert.equal(await closed(),true);
          t.diagnostic(width + 'px: ciclo do editor do Blog, com respostas HTTP simuladas');
        }
        assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
        assert.deepEqual(await evaluate('window.crmConsoleErrors'),[]);
      } else {
        assert.equal(await evaluate("Boolean(document.querySelector('.cookie-banner:not([hidden])'))"),true);
        if (path.startsWith('/blog')) {
          assert.equal(await evaluate("document.querySelector('header [data-contact-origin=header]').classList.contains('bg-terracotta') && !!document.querySelector('footer .footer-service-area')"),true);
        }
        if (path === '/blog') {
          const category = '.blog-category-filters a:last-child';
          assert.deepEqual(await filterStyle(category),homeFilter);
          assert.deepEqual(await filterStyle('.blog-category-filters [aria-current=page]'),homeSelected);
          await hover(category);
          assert.deepEqual(await filterStyle(category),homeHovered);
          await clearHover();
          assert.equal(await evaluate("getComputedStyle(document.querySelector('.blog-back-link')).textDecorationLine"),'none');
          await hover('.blog-back-link');
          assert.equal(await evaluate("getComputedStyle(document.querySelector('.blog-back-link')).textDecorationLine"),'none');
          await clearHover();
          assert.ok(await evaluate("new Set([...document.querySelectorAll('main nav a.fin-pill')].map(a=>a.offsetTop)).size === 1"));
          t.diagnostic(width+'px filtro '+JSON.stringify(homeFilter));
          assert.match(await evaluate("document.querySelector('main h1').textContent"), /Artigos e orientações imobiliárias/);
          assert.ok(await evaluate("!document.querySelector('#arquivo') && document.querySelector('main a[href=\"/blog/arquivo\"]').textContent.includes('(7)')"));
          assert.equal(await evaluate("document.querySelector('main nav [aria-current=page]').textContent"),'Todas');
          assert.equal(await evaluate("getComputedStyle(document.querySelector('main ul')).gridTemplateColumns.split(' ').length"), width < 768 ? 1 : width < 1024 ? 2 : 3);
          assert.ok(await evaluate("document.querySelector('#public-header') && document.querySelector('#public-footer') && document.querySelector('[data-contact-origin=floating_button]') ? true : false"));
        }
        if (path === '/blog' || path === '/blog/arquivo') {
          await evaluate("document.querySelectorAll('main [data-blog-cover] img').forEach(img=>img.loading='eager')");
          await until(() => evaluate("[...document.querySelectorAll('main [data-blog-cover] img')].slice(0,2).every(img=>img.naturalWidth>0)"));
          const covers = await evaluate("[...document.querySelectorAll('main [data-blog-cover] img')].slice(0,2).map(img=>({orientation:Math.sign(img.naturalWidth-img.naturalHeight),width:img.offsetWidth,height:img.offsetHeight,card:img.closest('li').getBoundingClientRect().height,fit:getComputedStyle(img).objectFit,position:getComputedStyle(img).objectPosition}))");
          assert.deepEqual(covers.map(c=>c.orientation),[1,-1]);
          assert.ok(covers.every(c=>Math.abs(c.width/c.height-16/9)<.03 && c.fit==='cover' && c.position==='50% 50%'));
          assert.ok(Math.abs(covers[0].card-covers[1].card)<1);
        }
        if (path === '/blog/arquivo') {
          assert.equal(await evaluate("document.querySelectorAll('#arquivo [data-blog-origin=arquivo]').length"),6);
          assert.ok(await evaluate("document.querySelector('#arquivo nav a').href.endsWith('/blog/arquivo?arq_page=2#arquivo')"));
        }
        if (path.startsWith('/blog/') && path !== '/blog/arquivo') {
          assert.equal(await evaluate("document.querySelector('article nav [aria-current=page]').textContent"),'Compra');
          const cover = await evaluate("(() => {const box=document.querySelector('.blog-article-cover > div'); const r=box.getBoundingClientRect();return [r.width,r.height,getComputedStyle(box.firstElementChild).objectFit]})()");
          assert.ok(Math.abs(cover[0]*9/16-cover[1]) < 1 && cover[2] === 'cover');
          if (width === 1280) assert.deepEqual(cover,[576,324,'cover']);
          const type = await evaluate("(() => {const css=el=>getComputedStyle(el);return {body:[...document.querySelectorAll('.blog-prose :is(p,li,blockquote,h2,h3)')].map(el=>css(el).fontSize),captions:[...document.querySelectorAll('[data-blog-article] figcaption')].map(el=>[css(el).textAlign,css(el).fontStyle,css(el).fontSize,css(el).marginTop])}})()");
          assert.deepEqual(type.body,['18px','15px','16px','15px','15px']);
          assert.deepEqual(type.captions,Array.from({length:2},()=>['center','italic','12px','8px']));
          assert.ok(await evaluate("document.querySelector('[data-blog-share=whatsapp]').offsetHeight >= 44 && !!document.querySelector('[data-blog-share=copy_link] svg')"));
          assert.equal(await evaluate("document.querySelector('[data-blog-cta]').textContent"),'Conversar sobre este tema');
          assert.ok(await evaluate("!!document.querySelector('main a[href^=\\\"/imoveis/\\\"]')"));
          assert.ok(await evaluate("[...document.querySelectorAll('section h2')].some(el=>el.textContent==='Leia também')"));
          const ctaSelector = '[data-blog-cta]';
          const ctaStyle = await articleButtonStyle(ctaSelector);
          assert.deepEqual(ctaStyle,homeContactStyle);
          await hover(ctaSelector);
          const ctaHover = await articleButtonStyle(ctaSelector);
          assert.deepEqual(ctaHover,homeContactHover);
          await clearHover();
          const shares = await Promise.all(['whatsapp','copy_link'].map(channel => articleButtonStyle('[data-blog-share='+channel+']')));
          for (const style of shares) {
            assert.deepEqual(style,homeShareStyle);
            assert.equal(style.at(-1),'8px');
          }
          const targets = await evaluate("(() => { const share=[...document.querySelectorAll('[data-blog-share]')];const rects=share.map(el=>el.getBoundingClientRect());const [a,b]=rects;const gap=Math.max(b.left-a.right,b.top-a.bottom);return {gap,widths:[...rects,document.querySelector('[data-blog-cta]').getBoundingClientRect()].map(rect=>rect.width)} })()");
          assert.ok(targets.gap >= 8 && targets.widths.every(n => n >= 44));
          const luminance = color => color.match(/\d+/g).map(Number).map(value => value/255).map(value => value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
          const contrast = style => (luminance(style[9])+0.05)/(luminance(style[8])+0.05);
          assert.ok([ctaStyle,ctaHover,...shares].every(style => style[0]>=44 && contrast(style)>=4.5));
          t.diagnostic(width + 'px botões artigo: ' + JSON.stringify({shares:shares[0],cta:ctaStyle,alturaReferencia:homeContactStyle[0],contraste:[contrast(ctaStyle),contrast(ctaHover),contrast(shares[0])],folga:targets.gap}));
          if (width === 360) {
            await evaluate('(' + function exerciseSharing() {
              const article = document.querySelector('[data-blog-article]');
              window.capturedEditorial = [];
              window.YTIAnalytics.trackEditorial = (event,payload) => window.capturedEditorial.push([event,payload.channel ?? null]);
              Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async url => {window.copiedArticle = url;}}});
              article.addEventListener('click',event => event.preventDefault());
              for (const control of article.querySelectorAll('[data-blog-share], [data-blog-cta]')) control.click();
            }.toString() + ')()');
            await until(() => evaluate("document.querySelector('[data-blog-status]').textContent === 'Copiado!'"));
            assert.equal(await evaluate("window.copiedArticle === document.querySelector('[data-blog-share=copy_link]').dataset.url"),true);
            assert.deepEqual(await evaluate('window.capturedEditorial'),[['blog_share','whatsapp'],['blog_cta_click',null],['blog_share','copy_link']]);
          }
          const aligned = await evaluate("[...document.querySelector('[data-blog-article]').children].slice(0,4).map(el=>{const {left,width}=el.getBoundingClientRect();return [left,width]})");
          assert.ok(aligned.every(box=>box[0]===aligned[0][0] && box[1]===aligned[0][1]));
          const contact = await evaluate("(() => {const a=document.querySelector('[data-property-contact]'); const css=getComputedStyle(a);return [css.color,css.backgroundColor,a.offsetHeight,a.offsetWidth]})()");
          assert.deepEqual(contact.slice(0,2),['rgb(255, 255, 255)','rgb(44, 74, 62)']);
          assert.ok(contact.slice(2).every(n=>n>=44));
          assert.ok(await evaluate("(() => { const cards=[...document.querySelectorAll('[data-blog-article] ~ section a[data-blog-card]')]; return cards.length>0 && cards.every(card=>card.children.length===1 && !card.querySelector('[data-blog-cover], img') && card.querySelector('h3') && card.querySelector('time') && card.textContent.includes('Ler artigo →')); })()"));
          assert.ok(await evaluate("document.body.textContent.includes('Compartilhar este artigo:')"));
          await evaluate("document.querySelector('[data-related-properties] a[data-property-modal-code]').click()");
          assert.equal(await evaluate("document.getElementById('property-gallery-counter').textContent"),'1 / 2');
          await until(() => evaluate("document.querySelector('#property-gallery-swipe img').naturalWidth > 0"));
          await evaluate("movePropertyGallery(1)");
          assert.equal(await evaluate("document.getElementById('property-gallery-counter').textContent"),'2 / 2');
          await until(() => evaluate("(() => {const img=document.querySelector('#property-gallery-swipe img'); return img.src.endsWith('foto-2.webp') && img.naturalWidth>0})()"));
          await evaluate("closePropertyModal()");
          assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth && location.pathname.startsWith('/blog/')"));
          t.diagnostic(width+'px coluna do artigo [esquerda, largura] '+JSON.stringify(aligned[0]));
        }
        assert.ok(await evaluate("[...document.querySelectorAll('.cookie-actions button')].filter(el=>el.getClientRects().length).every(el=>el.offsetHeight>=44)"));
      }
    }
  }
  await load('count=3&articles=0');
  assert.equal(await evaluate("document.querySelector('#blog').hidden && [...document.querySelectorAll('[data-blog-link]')].every(el=>el.hidden)"),true);
  await viewport(1280);
  for (const path of ['/?count=3&articles=1','/blog?articles=1']) {
    await command('Page.navigate',{url:origin+path});
    await until(() => evaluate('location.pathname+location.search==='+JSON.stringify(path)+" && document.readyState==='complete' && !!document.querySelector('[data-blog-cover] img')"));
    const [count,w,h,fit] = await evaluate("(() => {const covers=document.querySelectorAll('[data-blog-cover]');const r=covers[0].getBoundingClientRect();return [covers.length,r.width,r.height,getComputedStyle(covers[0].firstElementChild).objectFit]})()");
    assert.equal(count,1);
    assert.ok(w>300 && w<420 && Math.abs(w*9/16-h)<1 && fit==='cover',JSON.stringify({path,w,h,fit}));
    t.diagnostic('1280px, '+path+': capa única '+w.toFixed(1)+' × '+h.toFixed(1)+' px');
  }
  await load('count=3&articles=3');
  assert.equal(await evaluate("document.querySelector('#blog-track').children.length"),3);
  const faq = await evaluate(`(()=>{const [first,second]=document.querySelectorAll('[data-faq]');
    first.click();second.click();
    const schema=[...document.querySelectorAll('script[type="application/ld+json"]')].map(el=>JSON.parse(el.textContent)).find(item=>item['@type']==='FAQPage');
    return [first.getAttribute('aria-expanded'),second.getAttribute('aria-expanded'),schema.mainEntity.length,
      schema.mainEntity[1].acceptedAnswer.text===document.getElementById(second.getAttribute('aria-controls')).textContent];
  })()`);
  assert.deepEqual(faq,['false','true',8,true]);
  assert.equal(await evaluate("typeof dataLayer === 'undefined'"),true);
  await evaluate("document.querySelector('.cookie-banner [data-cookie-accept]').click()");
  assert.equal(await evaluate("window.YTIConsent.allowsAnalytics()"),true);
  await evaluate("document.cookie='_ga=synthetic; Path=/'; document.cookie='_ga_TEST=synthetic; Path=/'; document.querySelector('footer [data-cookie-preferences]').click()");
  assert.equal(await evaluate("document.querySelector('.cookie-dialog').open"),true);
  await evaluate("document.querySelector('[data-cookie-refuse]').click()");
  assert.equal(await evaluate("!window.YTIConsent.allowsAnalytics() && !document.cookie.includes('_ga') && JSON.parse(localStorage.getItem('yti:cookie-preferences:v1')).analytics===false"),true);

  if (auditExp) {
    const {items:published} = await (await fetch(exp+'/api/artigos')).json();
    assert.ok(published.length,'O Wrangler local precisa de ao menos um artigo sintético publicado.');
    const articlePath = '/blog/' + published[0].slug;
    const sitemap = await (await fetch(exp+'/sitemap.xml')).text();
    const propertyPath = new URL(sitemap.match(/<loc>([^<]+\/imoveis\/[^<]+)<\/loc>/)[1]).pathname;
    for (const width of [360,390,430,1280]) {
      await viewport(width);
      await command('Page.navigate',{url:exp+propertyPath});
      await until(() => evaluate('document.readyState === "complete" && location.href === ' + JSON.stringify(exp+propertyPath)));
      const controls = await evaluate("Array.from(document.querySelectorAll('[data-contact-origin=seo_sidebar], #seo-interest button[type=submit]'), el => [getComputedStyle(el).color,getComputedStyle(el).backgroundColor,el.offsetHeight])");
      assert.equal(controls.length,2);
      for (const [color,background,height] of controls) {
        assert.equal(color,'rgb(255, 255, 255)');
        assert.equal(background,'rgb(44, 74, 62)');
        assert.ok(height >= 44);
      }
      t.diagnostic(width+'px ficha SSR '+JSON.stringify(controls));
    }
    for (const width of [360,768,1280]) {
      await viewport(width);
      for (const path of ['/',propertyPath,'/blog',articlePath,'/app/']) {
        await command('Page.navigate',{url:exp+path});
        await until(() => evaluate('document.readyState === "complete" && location.href === ' + JSON.stringify(exp+path)));
        if (path === '/app/') {
          await until(() => evaluate("typeof window.loadCrmBlog === 'function'"));
          await evaluate("document.querySelector('[data-crm-module=blog]').click()");
          await until(() => evaluate("document.getElementById('blog-editor').hidden && document.querySelector('[data-blog-post-list] tr') !== null"));
          assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('[data-blog-new]').offsetHeight >= 44"));
          await evaluate("document.querySelector('[data-blog-tab=categories]').click()");
          assert.ok(await evaluate("!document.getElementById('blog-categories-dialog').hidden && document.querySelector('[data-blog-category-list] input') !== null"));
          continue;
        }
        if (path === '/blog') assert.equal(await evaluate("getComputedStyle(document.querySelector('main ul')).gridTemplateColumns.split(' ').length"),width < 768 ? 1 : width < 1024 ? 2 : 3);
        if (path === articlePath) assert.ok(await evaluate("!!document.querySelector('.prose-yolanda') && !!document.querySelector('[data-blog-share=copy_link]') && !!document.querySelector('[data-blog-cta]')"));
        const layout = await evaluate(`(() => {
          const footer=document.querySelector('footer');
          return {text:footer?.textContent, fits:document.documentElement.scrollWidth<=innerWidth};
        })()`);
        assert.ok(layout.text && layout.fits,width+'px '+path);
        assert.doesNotMatch(layout.text,/Manejo|Campos Elíseos|Jardim Jalisco|Cidade Alegria|Boa Vista I e II|Mirante da (?:Serra|Colina)/);
        if (path === '/') assert.match(layout.text,/Regiões de Atuação\s+Atendimento em Resende, Itatiaia \(incluindo Penedo\), Quatis e Porto Real\./);
      }
    }
    const selectors = {
      Funil:['#crm-greeting','#funnel-tabs-container h3','#view-funil [data-cat=Todas] span','#funnel-search','#mode-tabs-btn'],
      CRC:['#view-crc h3','#view-crc h3','#crc-modal label','#crc-search','#view-crc [data-crc=Todos]'],
      MeuDia:['#meu-dia-focus','.meu-dia-card h2','#meu-dia-sheet label','#meu-dia-sheet select','.meu-dia-lock'],
      Blog:['#view-blog > section h2','#view-blog h3','#blog-editor label','#blog-editor input[name=titulo]','[data-blog-new]'],
      Inteligencia:['#crm-report-title','.crm-week-summary h2','label[for=crm-report-period]','#crm-report-period','#crm-report-refresh'],
    };
    async function measure(url, width, candidate) {
      await command('Page.navigate',{url});
      await until(() => evaluate('document.readyState === "complete" && location.href === ' + JSON.stringify(url)));
      for (const tab of ['dia','funil','crc','blog','inteligencia']) {
        await evaluate('document.querySelector(' + JSON.stringify('[data-crm-module='+tab+']') + ').click()');
        if (tab === 'blog') {
          await evaluate("if (document.getElementById('blog-editor').hidden) document.querySelector('[data-blog-new]').click()");
          await until(() => evaluate("!document.getElementById('blog-editor').hidden"));
        }
        if (tab === 'inteligencia') await until(() => evaluate("!!document.querySelector('.crm-week-summary h2')"));
        if (candidate && ['dia','blog','inteligencia'].includes(tab)) {
          const id = tab === 'inteligencia' ? 'analytics' : tab;
          assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'),tab+' '+width+'px');
          assert.ok(await evaluate(`[...document.querySelectorAll('#view-${id} button')].filter(el=>el.getClientRects().length).every(el=>el.offsetWidth>=44 && el.offsetHeight>=44)`),tab+' alvos a '+width+'px');
        }
      }
      return evaluate(`Object.fromEntries(Object.entries(${JSON.stringify(selectors)}).map(([key,rows])=>[key,rows.map(selector=>{
        const el=document.querySelector(selector); return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      })]))`);
    }
    for (const width of [360,390,430,1280]) {
      await viewport(width);
      const before = await measure(origin+'/app/?density-base',width,false);
      const after = await measure(exp+'/app/',width,true);
      const heading = width < 640 ? 16 : 18;
      const card = width < 640 ? 14 : 16;
      const field = width < 640 ? 12 : 14;
      assert.deepEqual(after.Blog,[heading,card,field,field,12]);
      assert.deepEqual(after.Inteligencia,[heading,heading,field,field,12]);
      assert.equal(after.MeuDia[0],heading);
      assert.equal(after.MeuDia[1],card);
      assert.equal(after.MeuDia[4],12);
      assert.equal(after.Funil[3],field);
      assert.equal(after.CRC[3],field);
      t.diagnostic('Escala CRM '+width+'px '+JSON.stringify({before,after}));
    }
    const typography = {
      home:['h1','#diferenciais h2','#diferenciais h3','#diferenciais p.mt-2','#diferenciais p.text-xs','.final-cta-actions a'],
      property:['h1','.property-ssr-details h2',null,'.property-description','.property-detail-header span','[data-contact-origin=seo_sidebar]'],
      list:['main h1','main li h2',null,'main li p.line-clamp-3','main li time','main nav a'],
      article:['main h1','.prose-yolanda h2','main li h3','.prose-yolanda p','main article time','[data-blog-cta]'],
    };
    async function publicScale(url, selectors, checkTargets = false) {
      await command('Page.navigate',{url});
      await until(() => evaluate('document.readyState === "complete" && location.href === ' + JSON.stringify(url)));
      const result = await evaluate(`(() => {
        const selected=${JSON.stringify(selectors)};
        const styles=selected.map(selector=>{
          const node=selector && document.querySelector(selector);
          if(!node) return null;
          const css=getComputedStyle(node);
          return [parseFloat(css.fontSize),css.fontFamily.split(',')[0].replace(/["']/g,'')];
        });
        const targets=[...document.querySelectorAll('body.public-blog :is(#public-header,#public-footer,main nav) :is(a,button),main [data-blog-share],main [data-blog-cta],main [data-blog-card],main [data-contact-origin=card]')].filter(el=>el.getClientRects().length);
        const cta=document.querySelector('[data-blog-cta]');
        const rgb=value=>value.match(/[\\d.]+/g).slice(0,3).map(Number);
        const luma=input=>rgb(input).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
        const contrast=(fg,bg)=>{const pair=[fg,bg].map(luma).sort((a,b)=>a-b);return (pair[1]+.05)/(pair[0]+.05)};
        const eyebrow=document.querySelector('main .text-terracotta-on-dark');
        const ctaContrast=cta ? contrast(getComputedStyle(cta).color,getComputedStyle(cta).backgroundColor) : null;
        const eyebrowContrast=eyebrow ? contrast(getComputedStyle(eyebrow).color,getComputedStyle(eyebrow.closest('section')).backgroundColor) : null;
        return {styles, fits:document.documentElement.scrollWidth<=innerWidth, targets:targets.filter(el=>el.offsetWidth<44 || el.offsetHeight<44).map(el=>[el.textContent.trim(),el.offsetWidth,el.offsetHeight]),
          contrast:ctaContrast, eyebrowContrast};
      })()`);
      if (checkTargets) {
        assert.ok(result.fits,url+' largura');
        assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--touch-target-min').trim()"),'44px');
        assert.equal(await evaluate("getComputedStyle(document.body).backgroundColor"),'rgb(245, 242, 235)');
        assert.deepEqual(result.targets,[],url+' alvos abaixo de 44 px');
        if (result.contrast !== null) assert.ok(result.contrast>=4.5,url+' contraste do CTA');
        if (result.eyebrowContrast !== null) assert.ok(result.eyebrowContrast>=4.5,url+' contraste do rótulo no Musgo');
      }
      return result.styles;
    }
    for (const width of [360,390,430,1280]) {
      await viewport(width);
      const home = await publicScale(exp+'/',typography.home);
      const property = await publicScale(exp+propertyPath,typography.property);
      const listBefore = await publicScale(origin+'/blog?typography-base',typography.list);
      const articleBefore = await publicScale(origin+'/blog/guia-sintetico-1?typography-base',typography.article);
      const list = await publicScale(exp+'/blog',typography.list,true);
      const article = await publicScale(exp+articlePath,typography.article,true);
      const sampleHeading = await publicScale(origin+'/blog/guia-sintetico-1',['.prose-yolanda h2']);
      assert.deepEqual(sampleHeading[0],[18,'Plus Jakarta Sans']);
      assert.deepEqual(list[0],home[0]);
      assert.deepEqual(article[0],property[0]);
      assert.deepEqual(list[3],[16,'Inter']);
      assert.deepEqual(list[4],[12,'Inter']);
      assert.deepEqual(article[3],[15,'Inter']);
      assert.deepEqual(article[5],home[5]);
      t.diagnostic('Tipografia pública '+width+'px '+JSON.stringify({home,property,listBefore,list,articleBefore,article,sampleHeading}));
    }
    t.diagnostic('Wrangler local: home, imóvel SSR, listagem, artigo e workspace do Blog conferidos em 360, 768 e 1280 px.');
  }
  t.diagnostic('390 px, recursos externos bloqueados, sem throttling. Base e candidato: ' + JSON.stringify(metrics));
  assert.ok(metrics[1].every(sample => sample.cls === 0 && sample.lcp <= 2500));
});
