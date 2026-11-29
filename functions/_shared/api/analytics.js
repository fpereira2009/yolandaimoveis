import {HttpError, json, leadCode} from './common.js';
import {published} from '../property-url.js';

const ttl = 20 * 60_000;
const refreshFloor = 5 * 60_000;
const tokenUrl = 'https://oauth2.googleapis.com/token';
const encoder = new TextEncoder();
const pending = new Map();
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

async function accessToken(env) {
  const pem = env.GA4_PRIVATE_KEY.replace(/\\n/g,'\n').replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), c=>c.charCodeAt(0)),
    {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}, false, ['sign']);
  const iat = Math.floor(Date.now()/1000);
  const encode = obj => base64url(encoder.encode(JSON.stringify(obj)));
  const claim = encode({alg:'RS256',typ:'JWT'})+'.'+encode({
    iss:env.GA4_CLIENT_EMAIL, aud:tokenUrl, scope:'https://www.googleapis.com/auth/analytics.readonly',iat,exp:iat+300
  });
  const signed = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(claim));
  const response = await fetch(tokenUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
    body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:claim+'.'+base64url(new Uint8Array(signed))})});
  if (!response.ok) throw new Error('OAuth indisponível');
  const data = await response.json();
  if (typeof data.access_token !== 'string' || !data.access_token) throw new Error('OAuth indisponível');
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
const searchEvents = ['property_search','property_filter'];
const funnelEvents = ['property_search','property_view','whatsapp_click','lead_whatsapp'];
const demandFields = ['filter_purpose','filter_type','filter_location','filter_bedrooms'].map(key=>'customEvent:'+key);
const dateKey = () => new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'
}).format(new Date());
const shiftDate = (date, days) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0,10);

async function fetchReports(env, start, end, previousStart, previousEnd) {
  const locations = new Set((await env.DB.prepare('SELECT DISTINCT neighborhood FROM properties WHERE '+published).all())
    .results.map(row=>row.neighborhood));
  const token = await accessToken(env);
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY_ID}:runReport`;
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
      const response = await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
      if (!response.ok) throw new Error('Relatório indisponível');
      const {rows:page=[],rowCount=page.length}=await response.json();
      rows.push(...page);
      if (rows.length>=rowCount) break;
      if (!page.length) throw new Error('Relatório incompleto');
      body.offset=String(rows.length);
    }
    return rows;
  }
  const eventCount = ['eventCount'];
  const result = await Promise.allSettled([
    report([],['activeUsers','sessions']),
    report(['customEvent:property_code'],eventCount,eventFilter(['property_view'])),
    report(demandFields,eventCount,{andGroup:{expressions:[
      eventFilter(searchEvents),
      {filter:{fieldName:'customEvent:no_results',inListFilter:{values:['true','1']}}}
    ]}}),
    report(['eventName'],eventCount,eventFilter(eventNames)),
    report(['eventName'],eventCount,eventFilter(eventNames),previousStart,previousEnd),
    report(demandFields,eventCount,eventFilter(searchEvents)),
    report(['customEvent:property_code'],eventCount,eventFilter(['lead_whatsapp'])),
    report(['eventName','customEvent:filter_purpose'],eventCount,eventFilter(['property_search'])),
    report(['eventName','customEvent:property_purpose'],eventCount,eventFilter(funnelEvents.slice(1))),
    report([],['activeUsers','sessions'],undefined,previousStart,previousEnd)
  ]);
  if (result.every(item=>item.status==='rejected')) throw new Error('GA4 indisponível');
  const rows = index => result[index].status === 'fulfilled' ? result[index].value : null;
  const [audience] = rows(0) ?? [];
  const [previousAudience] = rows(9) ?? [];
  const eventTotals = index => rows(index) && Object.fromEntries(rows(index)
    .map(row=>[dimension(row,0),metric(row)]).filter(([event])=>eventNames.includes(event)));
  const propertyTotals = index => rows(index)?.map(row=>({code:dimension(row,0),count:metric(row)}))
    .filter(row=>/^YTI-\d{4,}$/.test(row.code)) ?? null;
  const demand = index => rows(index)?.map(row=>({
    purpose:dimension(row,0),type:dimension(row,1),
    location:dimension(row,2)==='Todos' || locations.has(dimension(row,2)) ? dimension(row,2) : null,
    bedrooms:dimension(row,3),count:metric(row)
  })).filter(row=>purposes.has(row.purpose)&&types.has(row.type)&&/^(?:\d{1,2}|\(not set\))$/.test(row.bedrooms)) ?? null;
  const segmented = {};
  for (const purpose of ['Comprar','Alugar']) {
    segmented[purpose] = rows(7) && rows(8) ? Object.fromEntries([...rows(7),...rows(8)]
      .filter(row=>dimension(row,1)===purpose && funnelEvents.includes(dimension(row,0)))
      .map(row=>[dimension(row,0),metric(row)])) : null;
  }
  return {
    status:result.some(item=>item.status==='rejected')?'partial':'ok',
    data:{
      audience:rows(0) ? {visitors:metric(audience ?? {}),sessions:metric(audience ?? {},1)} : null,
      previousAudience:rows(9) ? {visitors:metric(previousAudience ?? {}),sessions:metric(previousAudience ?? {},1)} : null,
      properties:propertyTotals(1), noResults:demand(2), events:eventTotals(3), previous:eventTotals(4),
      demand:demand(5), propertyContacts:propertyTotals(6), segmented
    }
  };
}

export async function analyticsData(env, request, start, end) {
  const url = new URL(request.url);
  if (env.EXP_GA4_DEMO === '1' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
    return {status:'demo',data:demo};
  }
  const id = env.GA4_PROPERTY_ID;
  if (!/^\d{1,20}$/.test(id ?? '') || !env.GA4_CLIENT_EMAIL || !env.GA4_PRIVATE_KEY) {
    return {status:'not_configured',data:null};
  }
  const period = 'report-v3:'+start+'/'+end;
  const lookup = env.DB.prepare('SELECT payload, fetched_at FROM analytics_cache WHERE property_id=? AND period_key=?').bind(id,period);
  let previous;
  try { previous = await lookup.first(); } catch { return {status:'unavailable',data:null}; }
  const age = previous ? Date.now()-previous.fetched_at : Infinity;
  let cached;
  if (previous) {
    try { cached = JSON.parse(previous.payload); } catch { /* cache local inválido */ }
  }
  const cacheAge = url.searchParams.get('refresh')==='1' ? refreshFloor : ttl;
  if (cached && age < cacheAge) return cached;
  const key = id+'/'+period;
  if (!pending.has(key)) {
    const task = (async () => {
      let report;
      const previousEnd = shiftDate(start,-1);
      const days = (Date.parse(end)-Date.parse(start))/86400000;
      try { report = await fetchReports(env,start,end,shiftDate(previousEnd,-days),previousEnd); }
      catch { report = cached?.data ? {status:'stale',data:cached.data} : {status:'unavailable',data:null}; }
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
  const [leads,properties,funnel,listing,ga4,commercial,pendingLeads] = await Promise.all([
    env.DB.prepare("SELECT count(*) AS count FROM leads WHERE deleted_at IS NULL AND date(created_at, '-3 hours') BETWEEN ? AND ?").bind(start,end).first(),
    env.DB.prepare('SELECT purpose,type,count(*) AS count FROM properties WHERE '+published+' GROUP BY purpose,type ORDER BY purpose,type').all(),
    env.DB.prepare('SELECT stage,count(*) AS count FROM leads WHERE deleted_at IS NULL GROUP BY stage').all(),
    env.DB.prepare('SELECT code,type,neighborhood,purpose,bedrooms FROM properties WHERE '+published).all(),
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
      ORDER BY COALESCE(l.followup_at,date(l.created_at)),l.created_at,l.id`).bind(end).all()
  ]);
  const catalog = new Map(listing.results.map(row=>[row.code,row]));
  const locations = new Set(listing.results.map(row=>row.neighborhood));
  const cleanDemand = rows => rows?.map(row=>({
    ...row,location:row.location==='Todos' || locations.has(row.location) ? row.location : null
  })) ?? null;
  const noResults = cleanDemand(ga4.data?.noResults)?.map(row=>({
    ...row,
    activeListings: row.location === null || row.bedrooms === '(not set)' ? null : listing.results.filter(property=>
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
    commercial,pending:pendingLeads.results.map(({id,...row})=>({...row,id:leadCode(id)}))},
    ga4Status:ga4.status,ga4:report},200,{'Cache-Control':'no-store'});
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
