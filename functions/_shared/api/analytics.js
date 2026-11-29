import {HttpError, json, leadCode} from './common.js';
import {published, propertyPath} from '../property-url.js';

const defaultTtlSeconds = 6 * 3600;
const tokenUrl = 'https://oauth2.googleapis.com/token';
const encoder = new TextEncoder();
const pending = new Map();
const configuration = ['GA4_PROPERTY_ID','GA4_CLIENT_EMAIL','GA4_PRIVATE_KEY'];
const httpCodes = new Map([[400,'INVALID_ARGUMENT'],[401,'UNAUTHENTICATED'],[403,'PERMISSION_DENIED'],
  [404,'NOT_FOUND'],[429,'RESOURCE_EXHAUSTED'],[500,'INTERNAL'],[503,'UNAVAILABLE']]);
const oauthErrors = new Set(['invalid_grant','invalid_client','invalid_request','invalid_scope',
  'unauthorized_client','unsupported_grant_type','access_denied','server_error','temporarily_unavailable']);
const networkNames = new Set(['TypeError','AbortError','TimeoutError','NetworkError']);
const networkMessages = [
  [/\bAbortSignal\.timeout is not a function\b/i,'AbortSignal.timeout is not a function'],
  [/\billegal invocation\b/i,'Illegal invocation'],
  [/\b(?:failed to fetch|fetch failed)\b/i,'Fetch failed'],
  [/\bnetwork connection lost\b/i,'Network connection lost']
];
class GoogleRequestError extends Error {}
function googleError(operation, status=null, code=httpCodes.get(status) ?? 'GA4_REQUEST_FAILED') {
  return Object.assign(new GoogleRequestError('Consulta GA4 indisponível'),{operation,status,code});
}
function diagnostic(error) {
  return error instanceof GoogleRequestError
    ? {stage:error.operation,httpStatus:error.status,code:error.code,...error.safeDetails}
    : {stage:'connector',httpStatus:null,code:'GA4_REQUEST_FAILED'};
}
function logGoogleError(error) {
  const {stage,httpStatus,code}=diagnostic(error);
  console.warn('[GA4]',stage,httpStatus,code);
}
function unquote(value='') {
  const text=value.trim();
  return /^(["'])[\s\S]*\1$/.test(text)?text.slice(1,-1).trim():text;
}
const demo = {
  audience: {visitors: 82, sessions: 104},
  events: {property_view:60,property_search:102,whatsapp_click:21,lead_whatsapp:11,owner_lead:3,lead_error:2,property_share:6},
  previous: {property_view:48,property_search:109,lead_whatsapp:8,owner_lead:2},
  previousAudience: {visitors:78,sessions:98},
  segmented: {
    Comprar:{property_search:69,property_view:41,whatsapp_click:13,lead_whatsapp:8},
    Alugar:{property_search:33,property_view:19,whatsapp_click:8,lead_whatsapp:3}
  },
  properties: [{code:'YTI-9001', count:36},{code:'YTI-9002', count:24}],
  propertyContacts: [{code:'YTI-9001', count:10},{code:'YTI-9002', count:1}],
  demand: [{purpose:'Comprar',type:'Casa',location:'Jardim da Serra',bedrooms:'3',count:28},
    {purpose:'Alugar',type:'Apartamento',location:'Estação',bedrooms:'2',count:18}],
  noResults: [{purpose:'Alugar', type:'Casa', location:'Jardim da Serra',bedrooms:'3',count:5}]
};
const purposes = new Set(['Todos','Comprar','Alugar']);
const types = new Set(['Todos','Casa','Apartamento','Kitnet','Terreno','Comercial','Chácara/Sítio']);

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}

async function tokenHttpError(response) {
  const body=await response.text().catch(()=>'');
  let fields;
  try {
    fields=JSON.parse(body);
  } catch {
    const form=new URLSearchParams(body);
    fields={error:form.get('error') ?? body.trim(),error_description:form.get('error_description')};
  }
  const oauthError=oauthErrors.has(fields?.error)?fields.error:'unknown_error';
  // Emit fixed summaries because upstream descriptions can contain credentials and identifiers.
  const description=typeof fields?.error_description==='string'?fields.error_description:'';
  const summary=/^Invalid JWT Signature\b/i.test(description)?'Invalid JWT Signature.'
    : /\b(?:reasonable timeframe|short-lived token|iat and exp)\b/i.test(description)?'JWT timing rejected.'
    : undefined;
  const error=googleError('oauth',response.status,'OAUTH_HTTP_'+response.status+'_'+oauthError.toUpperCase());
  error.safeDetails={oauthError,...(summary?{summary}:{})};
  return error;
}

async function googlePost(url, headers, body, operation, timeoutMs) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try {
    // Workers reject redirect:"error". Manual mode also keeps credentials on the original host.
    const response=await fetch(url,{method:'POST',redirect:'manual',signal:controller.signal,headers,body});
    if (!response.ok) {
      throw operation==='oauth'?await tokenHttpError(response):googleError(operation,response.status);
    }
    return await response.json();
  } catch (cause) {
    if (cause instanceof GoogleRequestError) throw cause;
    const code=operation==='oauth'?'OAUTH_NETWORK_ERROR':'GA4_NETWORK_ERROR';
    const error=googleError(operation,null,code);
    const exceptionName=controller.signal.aborted?'TimeoutError':networkNames.has(cause?.name)?cause.name:'Error';
    // Map known message fragments to fixed text. Never copy an upstream exception into the API.
    const safeMessage=typeof cause?.message==='string'
      ? networkMessages.find(([pattern])=>pattern.test(cause.message))?.[1]
      : undefined;
    error.safeDetails={exceptionName,...(safeMessage?{exceptionMessage:safeMessage}:{})};
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function accessToken(credentials) {
  const pem=credentials.GA4_PRIVATE_KEY.replace(/\\r\\n|\\n|\\r/g,'\n')
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const iat = Math.floor(Date.now()/1000)-30;
  const encode = obj => base64url(encoder.encode(JSON.stringify(obj)));
  const claim = encode({alg:'RS256',typ:'JWT'})+'.'+encode({
    iss:credentials.GA4_CLIENT_EMAIL, aud:tokenUrl, scope:'https://www.googleapis.com/auth/analytics.readonly',iat,exp:iat+3600
  });
  let signed;
  try {
    const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),
      {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    signed=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(claim));
  } catch { throw googleError('oauth',null,'JWT_KEY_INVALID'); }
  const body=new URLSearchParams({
    grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion:claim+'.'+base64url(new Uint8Array(signed))
  }).toString();
  const data=await googlePost(tokenUrl,{'Content-Type':'application/x-www-form-urlencoded'},body,'oauth',6000);
  if (typeof data?.access_token !== 'string' || !/^[A-Za-z0-9._~+\/-]+=*$/.test(data.access_token)) {
    throw googleError('oauth',null,'OAUTH_TOKEN_INVALID');
  }
  return data.access_token;
}

const count = value => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
};
const dimension = (row,index) => row.dimensionValues?.[index]?.value;
const metric = (row,index=0) => count(row.metricValues?.[index]?.value);
const eventFilter = values => ({filter:{fieldName:'eventName',inListFilter:{values,caseSensitive:true}}});
const eventNames = Object.keys(demo.events);
const eventAliases = {view_item:'property_view',generate_lead:'lead_whatsapp'};
const reportEvents = [...eventNames,...Object.keys(eventAliases)];
const searchEvents = ['property_search','property_filter'];
const viewEvents = ['view_item','property_view'];
const contactEvents = ['generate_lead','lead_whatsapp'];
const demandFields = ['filter_purpose','filter_type','filter_location','filter_bedrooms'].map(key=>'customEvent:'+key);
const dateKey = () => new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'
}).format(new Date());
const shiftDate = (date, days) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0,10);

async function fetchReports(env, credentials, start, end, previousStart, previousEnd) {
  const catalog=(await env.DB.prepare('SELECT id,code,slug,public_url_terms,neighborhood FROM properties WHERE '+published).all()).results;
  const locations = new Set(catalog.map(row=>row.neighborhood));
  const codesByPath = new Map(catalog.map(row=>[propertyPath(row),row.code]));
  const knownCodes=new Set(catalog.map(row=>row.code));
  const token = await accessToken(credentials);
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${credentials.GA4_PROPERTY_ID}:runReport`;
  async function report(dimensions, metrics, dimensionFilter, from=start, to=end) {
    const body = {dateRanges:[{startDate:from,endDate:to}], dimensions:dimensions.map(name=>({name})),
      metrics:metrics.map(name=>({name})), ...(dimensionFilter ? {dimensionFilter} : {})};
    if (dimensions.length) {
      body.limit = '1000';
      body.orderBys = [{metric:{metricName:metrics[0]},desc:true},
        ...dimensions.map(dimensionName=>({dimension:{dimensionName}}))];
    }
    const rows=[];
    for (;;) {
      const result=await googlePost(url,{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        JSON.stringify(body),'runReport',8000);
      const {rows:page=[],rowCount=page?.length}=result??{};
      if (!result || !Array.isArray(page)) throw googleError('runReport',null,'GA4_RESPONSE_INVALID');
      rows.push(...page);
      if (rows.length>=rowCount) break;
      if (!page.length) throw new Error('Relatório incompleto');
      body.offset=String(rows.length);
    }
    return rows;
  }
  const eventCount = ['eventCount'];
  function aggregateEvents(rows) {
    if(!rows)return null;
    const raw=new Map();
    for(const row of rows){
      const name=dimension(row,0);
      if(reportEvents.includes(name))raw.set(name,(raw.get(name)??0)+metric(row));
    }
    const totals=Object.fromEntries(eventNames.filter(name=>raw.has(name)).map(name=>[name,raw.get(name)]));
    for(const [alias,name] of Object.entries(eventAliases)){
      if(raw.has(alias))totals[name]=raw.get(alias);
    }
    return totals;
  }
  async function propertyTotals(events, pathFallback=false) {
    let fields=await report(['customEvent:property_code','eventName'],eventCount,eventFilter(events)).catch(error=>{
      if(!pathFallback||error.status!==400)throw error;
      logGoogleError(error);
      return [];
    });
    let codeFor=row=>dimension(row,0);
    if(pathFallback&&!fields.some(row=>/^YTI-\d{4,}$/.test(codeFor(row)))){
      fields=await report(['pagePath','eventName'],eventCount,eventFilter(events));
      codeFor=row=>{
        const path=dimension(row,0);
        const code=/^\/imoveis\/[a-z0-9-]*?(yti-\d{4,})\/?$/i.exec(path??'')?.[1].toUpperCase();
        return codesByPath.get(path) ?? (knownCodes.has(code)?code:undefined);
      };
    }
    const primary=fields.some(row=>dimension(row,1)===events[0]&&/^YTI-\d{4,}$/.test(codeFor(row)));
    const totals=new Map();
    for(const row of fields){
      const code=codeFor(row);
      if(!/^YTI-\d{4,}$/.test(code)||dimension(row,1)!==(primary?events[0]:events[1]))continue;
      totals.set(code,(totals.get(code)??0)+metric(row));
    }
    return [...totals].map(([code,count])=>({code,count})).sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
  }
  const result = await Promise.allSettled([
    report([],['activeUsers','sessions']),
    propertyTotals(viewEvents,true),
    report(demandFields,eventCount,{andGroup:{expressions:[
      eventFilter(searchEvents),
      {filter:{fieldName:'customEvent:no_results',inListFilter:{values:['true','1']}}}
    ]}}),
    report(['eventName'],eventCount,eventFilter(reportEvents)),
    report(['eventName'],eventCount,eventFilter(reportEvents),previousStart,previousEnd),
    report(demandFields,eventCount,eventFilter(searchEvents)),
    propertyTotals(contactEvents),
    report(['eventName','customEvent:filter_purpose'],eventCount,eventFilter(['property_search'])),
    report(['eventName','customEvent:property_purpose'],eventCount,eventFilter([...viewEvents,'whatsapp_click',...contactEvents])),
    report([],['activeUsers','sessions'],undefined,previousStart,previousEnd)
  ]);
  for(const item of result)if(item.status==='rejected')logGoogleError(item.reason);
  const core=[result[0],result[3]];
  const failedCore=core.find(item=>item.status==='rejected');
  const coreDiagnostic=failedCore?diagnostic(failedCore.reason):undefined;
  if (core.every(item=>item.status==='rejected')) return {status:'unavailable',data:null,diagnostic:coreDiagnostic};
  const rows = index => result[index].status === 'fulfilled' ? result[index].value : null;
  const [audience] = rows(0) ?? [];
  const [previousAudience] = rows(9) ?? [];
  const demand = index => rows(index)?.map(row=>({
    purpose:dimension(row,0),type:dimension(row,1),
    location:dimension(row,2)==='Todos' || locations.has(dimension(row,2)) ? dimension(row,2) : null,
    bedrooms:dimension(row,3),count:metric(row)
  })).filter(row=>purposes.has(row.purpose)&&types.has(row.type)&&/^(?:\d{1,2}|\(not set\))$/.test(row.bedrooms)) ?? null;
  const segmented = {};
  for (const purpose of ['Comprar','Alugar']) {
    segmented[purpose] = rows(7) && rows(8) ? aggregateEvents([...rows(7),...rows(8)]
      .filter(row=>dimension(row,1)===purpose)) : null;
  }
  return {
    status:result.some(item=>item.status==='rejected')?'partial':'ok',
    diagnostic:coreDiagnostic,
    data:{
      audience:rows(0) ? {visitors:metric(audience ?? {}),sessions:metric(audience ?? {},1)} : null,
      previousAudience:rows(9) ? {visitors:metric(previousAudience ?? {}),sessions:metric(previousAudience ?? {},1)} : null,
      properties:rows(1), noResults:demand(2), events:aggregateEvents(rows(3)), previous:aggregateEvents(rows(4)),
      demand:demand(5), propertyContacts:rows(6), segmented
    }
  };
}

export async function analyticsData(env, request, start, end, {cacheOnly=false}={}) {
  const url = new URL(request.url);
  if (env.EXP_GA4_DEMO === '1' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
    return {status:'demo',data:demo};
  }
  const credentials=Object.fromEntries(configuration.map(name=>[name,unquote(env[name]??'')]));
  credentials.GA4_PROPERTY_ID=credentials.GA4_PROPERTY_ID.replace(/^properties\//,'').trim();
  const missing=configuration.filter(name=>!credentials[name]);
  const id=credentials.GA4_PROPERTY_ID;
  const invalid=id && !/^\d{1,20}$/.test(id)?['GA4_PROPERTY_ID']:[];
  if (missing.length || invalid.length) {
    return {status:'not_configured',data:null,missing,invalid};
  }
  const dates=start+'/'+end;
  const period='report-v4:'+dates;
  const lookup = env.DB.prepare(`SELECT period_key,payload,fetched_at FROM analytics_cache
    WHERE property_id=? AND period_key IN (?,?) ORDER BY (period_key=?) DESC LIMIT 1`).bind(id,period,'report-v3:'+dates,period);
  let previous;
  try { previous = await lookup.first(); } catch { return {status:'unavailable',data:null}; }
  const age = previous?.period_key===period ? Date.now()-previous.fetched_at : Infinity;
  let cached;
  if (previous) {
    try {
      const entry=JSON.parse(previous.payload);
      if(entry.data && ['ok','partial'].includes(entry.status))cached=entry;
    } catch { /* cache local inválido */ }
  }
  const seconds=Number(env.GA4_CACHE_TTL_SECONDS ?? defaultTtlSeconds);
  const ttl=(Number.isSafeInteger(seconds)&&seconds>0?seconds:defaultTtlSeconds)*1000;
  if (cached && age<ttl && (cacheOnly || url.searchParams.get('refresh')!=='1')) return cached;
  if (cacheOnly) return cached?{status:'stale',data:cached.data}:{status:'unavailable',data:null};
  const key = id+'/'+period;
  if (!pending.has(key)) {
    const task = (async () => {
      let report;
      const previousEnd = shiftDate(start,-1);
      const days = (Date.parse(end)-Date.parse(start))/86400000;
      try { report = await fetchReports(env,credentials,start,end,shiftDate(previousEnd,-days),previousEnd); }
      catch(error) {
        logGoogleError(error);
        report={status:'unavailable',data:null,diagnostic:diagnostic(error)};
      }
      if(report.diagnostic&&cached)return {status:'stale',data:cached.data,diagnostic:report.diagnostic};
      if(!report.data || report.diagnostic || (report.status==='partial'&&cached?.status==='ok'))return report;
      try {
        await env.DB.prepare(`INSERT INTO analytics_cache(property_id,period_key,payload,fetched_at) VALUES(?,?,?,?)
          ON CONFLICT(property_id,period_key) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at`)
          .bind(id,period,JSON.stringify(report),Date.now()).run();
      } catch { /* métricas D1 continuam disponíveis */ }
      return report;
    })().finally(()=>pending.delete(key));
    pending.set(key,task);
  }
  return pending.get(key);
}

export async function crmAnalytics(env, request) {
  const period = new URL(request.url).searchParams.get('period') ?? '7';
  if (!['7','30','90'].includes(period)) throw new HttpError(400, 'Período inválido.');
  const end = dateKey();
  const start = shiftDate(end,1-Number(period));
  const [leads,properties,funnel,listing,ga4,commercial,pendingLeads,propertyLeads] = await Promise.all([
    env.DB.prepare("SELECT count(*) AS count FROM leads WHERE deleted_at IS NULL AND date(created_at, '-3 hours') BETWEEN ? AND ?").bind(start,end).first(),
    env.DB.prepare('SELECT purpose,type,count(*) AS count FROM properties WHERE '+published+' GROUP BY purpose,type ORDER BY purpose,type').all(),
    env.DB.prepare('SELECT stage,count(*) AS count FROM leads WHERE deleted_at IS NULL GROUP BY stage').all(),
    env.DB.prepare('SELECT code,type,neighborhood,purpose,bedrooms,status FROM properties WHERE '+published).all(),
    analyticsData(env,request,start,end),
    env.DB.prepare(`WITH first_note AS (
      SELECT l.id,l.stage,MIN(julianday(e.created_at)) AS first_at,l.created_at FROM leads l
      LEFT JOIN lead_events e ON e.lead_id=l.id AND e.kind='nota' AND julianday(e.created_at)>=julianday(l.created_at)
      WHERE l.source='Site' AND l.deleted_at IS NULL AND date(l.created_at,'-3 hours') BETWEEN ? AND ?
      GROUP BY l.id
    ) SELECT
      COUNT(*) FILTER (WHERE stage='Novo Lead' AND first_at IS NULL) AS newCount,
      COUNT(*) FILTER (WHERE stage='Qualificação' OR (stage='Novo Lead' AND first_at IS NOT NULL)) AS returned,
      COUNT(*) FILTER (WHERE stage='Visita Agendada') AS visits,
      COUNT(*) FILTER (WHERE stage IN ('Proposta Enviada','Documentação/Crédito')) AS proposals,
      AVG((first_at-julianday(created_at))*1440) AS responseMinutes,
      COUNT(first_at) AS responseSample FROM first_note`).bind(start,end).first(),
    env.DB.prepare(`SELECT l.id,l.name,l.phone,p.code,p.neighborhood,COALESCE(p.title,l.property) AS interest,
      MAX(0,ROUND((julianday('now')-julianday(l.created_at))*1440)) AS elapsedMinutes
      FROM leads l LEFT JOIN properties p ON p.id=l.property_id
      WHERE l.deleted_at IS NULL AND l.stage!='Fechado'
        AND (l.followup_at<=? OR (l.source='Site' AND l.stage='Novo Lead'
        AND NOT EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id=l.id AND e.kind='nota')))
      ORDER BY COALESCE(l.followup_at,date(l.created_at)),l.created_at,l.id`).bind(end).all(),
    env.DB.prepare(`SELECT p.code, count(*) AS count FROM leads l JOIN properties p ON p.id=l.property_id
      WHERE l.deleted_at IS NULL AND l.source='Site' AND date(l.created_at,'-3 hours') BETWEEN ? AND ?
      GROUP BY p.code`).bind(start,end).all()
  ]);
  const catalog = new Map(listing.results.map(row=>[row.code,row]));
  const locations = new Set(listing.results.map(row=>row.neighborhood));
  const cleanDemand = rows => rows?.map(row=>({
    ...row,location:row.location==='Todos' || locations.has(row.location) ? row.location : null
  })) ?? null;
  const noResults = cleanDemand(ga4.data?.noResults)?.map(row=>({
    ...row,
    activeListings: row.location === null || row.bedrooms === '(not set)' ? null : listing.results.filter(property=>
      property.status==='Disponível' &&
      (row.purpose==='Todos' || property.purpose===row.purpose) &&
      (row.type==='Todos' || property.type===row.type) &&
      (row.location==='Todos' || property.neighborhood===row.location) &&
      Number(property.bedrooms)>=Number(row.bedrooms)
    ).length
  })) ?? null;
  const report = ga4.data && {...ga4.data,
    properties:ga4.data.properties?.map(row=>{
      const property = catalog.get(row.code);
      return {...row,type:property?.type,neighborhood:property?.neighborhood,purpose:property?.purpose};
    }) ?? null,
    demand:cleanDemand(ga4.data.demand), noResults
  };
  return json({period,start,end,crm:{leads:leads.count,properties:properties.results,funnel:funnel.results,
    commercial,propertyContacts:propertyLeads.results,pending:pendingLeads.results.map(({id,...row})=>({...row,id:leadCode(id)}))},
    ga4Status:ga4.status,ga4Diagnostic:ga4.diagnostic,
    ga4Configuration:ga4.status==='not_configured'?{missing:ga4.missing,invalid:ga4.invalid}:undefined,
    ga4:report},200,{'Cache-Control':'no-store'});
}

export async function crmToday(env) {
  const date = dateKey();
  const [counts,properties,agenda] = await Promise.all([
    env.DB.prepare(`SELECT
      count(*) FILTER (WHERE stage!='Fechado') AS open,
      count(*) FILTER (WHERE date(created_at,'-3 hours')>=?) AS newLeads,
      count(*) FILTER (WHERE stage='Visita Agendada' AND followup_at=?) AS visits,
      count(*) FILTER (WHERE stage!='Fechado' AND category='Captação') AS prospecting,
      count(*) FILTER (WHERE stage!='Fechado' AND followup_at<?) AS overdue,
      count(*) FILTER (WHERE stage!='Fechado' AND followup_at=?) AS today
      FROM leads WHERE deleted_at IS NULL`).bind(shiftDate(date,-1),date,date,date).first(),
    env.DB.prepare(`SELECT count(*) FILTER (WHERE status='Disponível') AS available,
      count(*) FILTER (WHERE status='Reservado') AS reserved FROM properties WHERE deleted_at IS NULL`).first(),
    env.DB.prepare(`SELECT l.name,l.followup_at AS date,l.stage='Visita Agendada' AS visit,p.code
      FROM leads l LEFT JOIN properties p ON p.id=l.property_id
      WHERE l.deleted_at IS NULL AND l.stage!='Fechado' AND l.followup_at<=?
      ORDER BY l.followup_at,l.id LIMIT 50`).bind(date).all()
  ]);
  return json({date,counts,properties,agenda:agenda.results},200,{'Cache-Control':'no-store'});
}
