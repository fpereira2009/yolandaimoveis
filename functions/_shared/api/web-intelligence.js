import {openGa4Report, unquote} from './analytics.js';
import {HttpError, json, leadCode} from './common.js';

export const webAnalyticsVersion = '4.16.3';
const zone = 'America/Sao_Paulo';
const ttl = 30 * 60_000;
const cooldown = 60_000;
const dateFormat = new Intl.DateTimeFormat('en-CA', {timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit'});
const loopback = new Set(['localhost','127.0.0.1','[::1]']);
const allowedSources = new Set(['(direct)','google','bing','instagram','facebook','l.facebook.com','m.facebook.com',
  'l.instagram.com','whatsapp','youtube','linkedin','duckduckgo','tiktok','(not set)']);
const allowedMedia = new Set(['(none)','(not set)','organic','cpc','paid','paid_social','referral','social','email','display','video','messaging']);
const allowedChannels = new Set(['Direct','Organic Search','Organic Social','Referral','Unassigned','Paid Search','Paid Social',
  'Email','Display','Organic Video','Paid Video','Cross-network','Organic Shopping','Paid Shopping','Affiliates','SMS','Audio',
  'Mobile Push Notifications','Paid Other']);
const types = new Set(['Todos','Casa','Apartamento','Kitnet','Terreno','Comercial','Chácara/Sítio']);
const propertyStatuses = ['Disponível','Reservado','Vendido','Alugado','Inativo'];
const leadTypes=new Set(['Interessado','Captação']);
const leadSources=new Set(['Site','Painel','CRC']);
const phases = new Set(['Novo Lead','Qualificação','Visita Agendada','Proposta Enviada','Documentação/Crédito','Fechado']);
const events = ['property_search','property_filter','property_view','whatsapp_click','lead_error','property_share',
  'owner_lead','blog_card_click','blog_view','blog_cta_click','blog_share','faq_toggle','cta_click','how_it_works_step',
  'testimonial_view','testimonial_nav'];
const ranges = [1,2,4];
const blogEvents=['blog_view','blog_card_click','blog_cta_click','blog_share'];
const knownCtaOrigins=['cta_final','blog','faq','como_funciona','hero'];
const pending = new Map();
const recent = new Map();
const pendingCrm = new WeakMap();

const SQLDay = column => "date(" + column + ",'-3 hours')";
const shift = (day, offset) => new Date(Date.parse(day)+offset*86400_000).toISOString().slice(0,10);
const dayOf = date => dateFormat.format(date);
const sum = (rows, get) => rows.reduce((total,row)=>total+get(row),0);
const fraction = (part, whole) => Number.isFinite(part) && whole > 0 ? part/whole : null;
const code = value => /^YTI-\d{4,}$/.test(value ?? '') ? value : null;
const safeValue = (set,value) => set.has(value) ? value : null;
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();

export function webWindows(period, now=new Date()) {
  const end=shift(dayOf(now),-1);
  const start=shift(end,1-period);
  return {start,end,previousStart:shift(start,-period),previousEnd:shift(start,-1)};
}

export function webEnvironment(host) {
  if (loopback.has(host)) return 'EXP';
  if (/^(?:[a-f0-9]+\.)?dev\.yolanda-site\.pages\.dev$/.test(host)) return 'DEV';
  if (/^(?:[a-f0-9]+\.)?teste\.yolanda-site\.pages\.dev$/.test(host)) return 'TESTE';
  if (/^(?:(?:www|crc)\.)?yolandaimoveis\.com\.br$/.test(host)) return 'PRD';
  return null;
}

function purpose(value) {
  const clean=normalize(value);
  if (['comprar','venda'].includes(clean)) return 'Comprar';
  if (['alugar','locacao'].includes(clean)) return 'Alugar';
  return clean==='todos' ? 'Todos' : null;
}

function locationLookup(inventory) {
  const values=new Map([['todos',{label:'Todos'}],['penedo',{label:'Penedo · Itatiaia',key:'penedo',city:'itatiaia'}],
    ['itatiaia',{label:'Itatiaia',city:'itatiaia'}]]);
  for (const row of inventory) {
    const city=String(row.city ?? '').replace(/\s*-\s*RJ$/i,'').trim();
    const district=String(row.neighborhood ?? '').trim();
    if (city && !values.has(normalize(city))) values.set(normalize(city),{label:city,city:normalize(city)});
    if (district && !values.has(normalize(district))) {
      values.set(normalize(district),{label:district,key:normalize(district)});
    }
  }
  return values;
}

export function webDemand(rows, inventory) {
  if (rows===null) return null;
  const locations=locationLookup(inventory ?? []);
  const groups=new Map();
  for (const row of rows) {
    const location=locations.get(normalize(row.location));
    const profile={purpose:purpose(row.purpose),type:safeValue(types,row.type),location:location?.label ?? null,
      bedrooms:row.bedrooms!=null && /^\d{1,2}$/.test(row.bedrooms) ? Number(row.bedrooms) : null};
    const key=JSON.stringify(profile);
    const group=groups.get(key) ?? {...profile,searches:0,known:0,noResults:0,locationFilter:location};
    group.searches+=row.count;
    if (row.known) group.known+=row.count;
    if (row.zero) group.noResults+=row.count;
    groups.set(key,group);
  }
  return [...groups.values()].map(({locationFilter,...row})=>{
    const {purpose,type,bedrooms}=row;
    const complete=Boolean(purpose && type && locationFilter && bedrooms!==null);
    const active=complete && inventory ? inventory.filter(property=>{
      const city=normalize(String(property.city ?? '').replace(/\s*-\s*RJ$/i,''));
      return property.status==='Disponível' && (purpose==='Todos'||property.purpose===purpose) &&
        (type==='Todos'||property.type===type) && Number(property.bedrooms)>=bedrooms &&
        (!locationFilter.key||normalize(property.neighborhood)===locationFilter.key) &&
        (!locationFilter.city||city===locationFilter.city);
    }).length : null;
    const rate=fraction(row.noResults,row.known);
    return {...row,active,rate,small:row.searches<10,review:row.noResults>=3 && active===0,
      score:active===null||rate===null||row.known!==row.searches ? null :
        50*Math.min(row.noResults/10,1)+30*rate+20*Number(active===0)};
  }).sort((a,b)=>(b.score??-1)-(a.score??-1)||b.noResults-a.noResults||b.searches-a.searches);
}

export function webEfficiency(views, contacts, inventory, {clicks=null,closedCodes=[]}={}) {
  if (views===null) return null;
  const catalog=inventory && new Map(inventory.map(row=>[row.code,row]));
  const linked=contacts && new Map(contacts.map(row=>[row.code,row.count]));
  const viewByCode=new Map(views.map(row=>[row.code,row.count]));
  const clickByCode=clicks && new Map(clicks.map(row=>[row.code,row.count]));
  const codes=new Set([...viewByCode.keys(),...(clickByCode?.keys()??[]),...(catalog?.keys()??[])]);
  const closedInPeriod=new Set(closedCodes);
  const rows=[...codes].map(property=>{
    const counted=viewByCode.get(property)??0;
    const listing=catalog?.get(property);
    const leads=linked ? linked.get(property)??0 : null;
    return {code:property,title:listing?.publicTitle??null,views:counted,
      clicks:clickByCode ? clickByCode.get(property)??0 : null,leads,rate:fraction(leads,counted),small:counted<20,
      review:counted>=10 && leads!==null && leads<=1,
      status:listing?.status ?? null, unmatched:catalog ? !listing : null};
  });
  const eligible=rows.filter(row=>row.views>=20 && row.rate!==null && row.unmatched===false
    && ['Disponível','Reservado'].includes(row.status)).map(row=>row.rate).sort((a,b)=>a-b);
  const half=Math.floor(eligible.length/2);
  const median=eligible.length ? (eligible[half]+eligible[Math.floor((eligible.length-1)/2)])/2 : null;
  const classify=row=>({...row,level:median===null || row.rate===null || row.small ? null :
    row.rate>median ? 'Alta' : row.rate<median ? 'Baixa' : 'Média'});
  const tracked=rows.filter(row=>row.unmatched===false && ['Disponível','Reservado'].includes(row.status))
    .sort((a,b)=>(b.rate??-1)-(a.rate??-1)||b.views-a.views||a.code.localeCompare(b.code));
  const top=tracked.slice(0,10).map(row=>({
    ...classify(row),titulo_publico:row.title,views_ga4:row.views,
    cliques_whatsapp:row.clicks,leads_d1:row.leads,razao:row.rate
  }));
  return {median,top,review:tracked.filter(row=>row.review),
    closed:rows.filter(row=>row.unmatched===false && !['Disponível','Reservado'].includes(row.status)
      && (row.views>0 || row.clicks>0 || row.leads>0 || closedInPeriod.has(row.code))),
    unmatched:catalog ? rows.filter(row=>row.unmatched) : null};
}

export function webSla(milliseconds, createdAt, contactedAt) {
  if (createdAt == null || !Number.isFinite(Date.parse(createdAt))) return 'unknown';
  if (contactedAt===null) return 'pending';
  if (!Number.isFinite(Date.parse(contactedAt))||!Number.isFinite(milliseconds)||milliseconds<0) return 'unknown';
  const hours=milliseconds/3600_000;
  return hours<24 ? 'under24' : hours<=48 ? 'from24To48' : 'over48';
}

async function loadCrm(db, dates) {
  const {start,end,previousStart,previousEnd}=dates;
  const created=SQLDay('l.created_at');
  const closed=SQLDay('l.closed_at');
  const firstContactMs="ROUND((julianday(l.first_contact_at)-julianday(l.created_at))*86400000)";
  const inventoryPromise=Promise.resolve().then(async ()=>{
    const {results}=await db.prepare("SELECT code,purpose,type,neighborhood,city,bedrooms,status, CASE WHEN status IN ('Disponível','Reservado') THEN title END AS publicTitle FROM properties WHERE deleted_at IS NULL").all();
    return {results,fetchedAt:new Date().toISOString()};
  });
  const leadPromise=Promise.resolve().then(()=>db.batch([
    db.prepare("SELECT l.id,l.created_at,l.first_contact_at,l.stage,l.category,l.source,p.code AS code,"+
      firstContactMs+" AS contactMs FROM leads l LEFT JOIN properties p ON p.id=l.property_id AND p.deleted_at IS NULL "+
      "WHERE l.deleted_at IS NULL AND "+created+" BETWEEN ? AND ? ORDER BY l.created_at DESC,l.id DESC").bind(previousStart,end),
    db.prepare("SELECT stage,count(*) AS count FROM leads WHERE deleted_at IS NULL GROUP BY stage"),
    db.prepare("SELECT l.close_result,p.code,count(*) AS count FROM leads l LEFT JOIN properties p ON p.id=l.property_id "+
      "WHERE l.deleted_at IS NULL AND "+closed+" BETWEEN ? AND ? GROUP BY l.close_result,p.code").bind(start,end),
    db.prepare("SELECT COUNT(*) AS open, COUNT(*) FILTER (WHERE first_contact_at IS NULL) AS withoutFirstContact, "+
      "COUNT(*) FILTER (WHERE followup_at<=?) AS pendingFollowup FROM leads "+
      "WHERE deleted_at IS NULL AND stage<>'Fechado' AND close_result IS NULL").bind(dayOf(new Date()))
  ]));
  const [stock,leads]=await Promise.allSettled([inventoryPromise,leadPromise]);
  const inventory=stock.status==='fulfilled' ? stock.value.results : null;
  const now=Date.now();
  const fetchedAt=new Date(now).toISOString();
  const stockFetchedAt=stock.status==='fulfilled' ? stock.value.fetchedAt : null;
  if (leads.status!=='fulfilled') return {inventory,metrics:null,fetchedAt,stockFetchedAt};
  const [flow,stages,closures,[operation]]=leads.value.map(result=>result.results);
  const current=flow.filter(row=>dayOf(new Date(row.created_at))>=start);
  const previous=flow.filter(row=>dayOf(new Date(row.created_at))<=previousEnd);
  const site=current.filter(row=>row.source==='Site');
  const totals=rows=>({leads:rows.filter(row=>row.source==='Site').length,
    capture:rows.filter(row=>row.source==='Site' && row.category==='Captação').length});
  const tally=(rows,key)=>Object.fromEntries(key.map(value=>[value,rows.filter(row=>row.source===value).length]));
  const byProperty=new Map();
  for(const row of current) if(code(row.code)) byProperty.set(row.code,(byProperty.get(row.code)??0)+1);
  const sla={under24:0,from24To48:0,over48:0,pending:0,unknown:0};
  const pendingFirstContact={over24:0,over48:0};
  const responseHours=[];
  for(const row of current) {
    const bucket=webSla(row.contactMs,row.created_at,row.first_contact_at);
    sla[bucket]++;
    if(bucket!=='pending' && bucket!=='unknown') responseHours.push(row.contactMs/3600_000);
    if (bucket==='pending' && row.stage!=='Fechado') {
      const age=now-Date.parse(row.created_at);
      if (age>24*3600_000) pendingFirstContact.over24++;
      if (age>48*3600_000) pendingFirstContact.over48++;
    }
  }
  const attended=responseHours.length;
  const middle=Math.floor(attended/2);
  responseHours.sort((a,b)=>a-b);
  const response={attended,total:current.length,
    mean:attended ? sum(responseHours,value=>value)/attended : null,
    median:attended ? (responseHours[middle]+responseHours[Math.floor((attended-1)/2)])/2 : null};
  return {inventory,fetchedAt,stockFetchedAt,metrics:{
    current:totals(current),previous:totals(previous),leadsAll:current.length,captureAll:current.filter(row=>row.category==='Captação').length,
    origins:tally(current,['Site','Painel','CRC']),unattributed:site.length,
    noProperty:site.filter(row=>!code(row.code)&&row.category!=='Captação').length,
    contacts:[...byProperty].map(([code,count])=>({code,count})),sla,pendingFirstContact,response,operation,
    stages:stages.filter(row=>phases.has(row.stage)),closures:{
      won:sum(closures.filter(row=>row.close_result==='Ganho'),row=>row.count),
      lost:sum(closures.filter(row=>row.close_result==='Perdido'),row=>row.count),
      unknown:sum(closures.filter(row=>!['Ganho','Perdido'].includes(row.close_result)),row=>row.count)
    },
    closedCodes:[...new Set(closures.map(row=>code(row.code)).filter(Boolean))],
    latest:current.slice(0,5).map(row=>({id:leadCode(row.id),day:dayOf(new Date(row.created_at)),code:code(row.code),
      stage:safeValue(phases,row.stage),type:safeValue(leadTypes,row.category),source:safeValue(leadSources,row.source),
      firstContactMissing:row.first_contact_at===null}))
  }};
}

function crmSnapshot(db, dates) {
  if (!db) return Promise.resolve({inventory:null,metrics:null});
  const requests=pendingCrm.get(db)??new Map();
  pendingCrm.set(db,requests);
  const key=dates.start+'/'+dates.end;
  if (!requests.has(key)) {
    const task=loadCrm(db,dates).catch(()=>({inventory:null,metrics:null})).finally(()=>requests.delete(key));
    requests.set(key,task);
  }
  return requests.get(key);
}

const dim=(row,index)=>row.dimensionValues?.[index]?.value;
const metric=(row,index=0)=>{
  const value=Number(row?.metricValues?.[index]?.value);
  return Number.isSafeInteger(value)&&value>=0 ? value : 0;
};
const eventFilter=values=>({filter:{fieldName:'eventName',inListFilter:{values,caseSensitive:true}}});
const audience=({rows})=>({users:metric(rows[0]),sessions:metric(rows[0],1),newUsers:metric(rows[0],2)});
function eventMap({rows}) {
  const counts=new Map(rows.map(row=>[dim(row,0),metric(row)]));
  return Object.fromEntries(events.map(name=>[name,counts.get(name)??(name==='property_view'?counts.get('view_item'):undefined)??0]));
}

function acquisition(rows, dimensions) {
  const groups=new Map();
  for (const row of rows) {
    const names=dimensions.map((allow,index)=>safeValue(allow,dim(row,index))??'Outros');
    const key=names.join(' / ');
    const unclassified=names.some(name=>['Unassigned','(not set)','Outros'].includes(name));
    const entry=groups.get(key);
    if(entry) {
      entry.sessions+=metric(row);
      entry.users=null;
    } else {
      groups.set(key,{name:key,sessions:metric(row),users:metric(row,1),leads:null,rate:null,unclassified});
    }
  }
  return [...groups.values()].sort((a,b)=>b.sessions-a.sessions||a.name.localeCompare(b.name,'pt-BR'));
}

function primarySourcesByChannel(rows) {
  const primary=new Map();
  for (const row of rows) {
    const channel=safeValue(allowedChannels,dim(row,0));
    const sessions=metric(row);
    if (!channel || sessions===0) continue;
    const source=safeValue(allowedSources,dim(row,1));
    const medium=safeValue(allowedMedia,dim(row,2));
    const name=source && medium && source!=='(not set)' && medium!=='(not set)' ? source+' / '+medium : null;
    const current=primary.get(channel);
    if (!current || sessions>current.sessions ||
        (sessions===current.sessions && (name??'').localeCompare(current.name??'','pt-BR')<0)) {
      primary.set(channel,{name,sessions});
    }
  }
  return primary;
}

function weeklyCohorts(start,end) {
  const first=shift(start,(7-new Date(start).getUTCDay())%7);
  const weeks=[];
  for(let day=first;day<=end;day=shift(day,7)) {
    if(shift(day,6)<=end) weeks.push({name:'week'+weeks.length,start:day,end:shift(day,6)});
  }
  return weeks;
}

async function readReports(credentials, dates, inventory, db) {
  const connector=await openGa4Report(credentials);
  const {start,end,previousStart,previousEnd}=dates;
  const reports=new Set();
  const report=async (...args)=>{
    const result=await connector(...args);
    if(result.metadata?.subjectToThresholding || result.metadata?.dataLossFromOtherRow || result.metadata?.samplingMetadatas?.some(
      item=>Number(item.samplesReadCount)<Number(item.samplingSpaceSize))) {
      throw new Error('GA4_REPORT_LIMITED');
    }
    reports.add(result.metadata);
    return result;
  };
  const params=['filter_purpose','filter_type','filter_location','filter_bedrooms'].map(name=>'customEvent:'+name);
  const searchFilter=eventFilter(['property_search']);
  const safeLocations=locationLookup(inventory??[]);
  const search=async ()=>{
    const flag='customEvent:no_results';
    let result, countIndex=4, flagIndex=5;
    try {
      result=await report([...params,'customEvent:results_count',flag],['eventCount'],searchFilter,start,end);
    } catch(error) {
      if(error.status!==400) throw error;
      result=await report([...params,flag],['eventCount'],searchFilter,start,end);
      countIndex=-1;
      flagIndex=4;
    }
    return result.rows.map(row=>{
      const raw=dim(row,countIndex), marker=String(dim(row,flagIndex)??'').toLowerCase();
      const numeric=/^\d+$/.test(raw??'');
      const bool=['true','false','1','0'].includes(marker);
      const location=safeLocations.has(normalize(dim(row,2))) ? normalize(dim(row,2)) : null;
      return {purpose:purpose(dim(row,0)),type:safeValue(types,dim(row,1)),location,
        bedrooms:/^\d{1,2}$/.test(dim(row,3)??'')?dim(row,3):null,
        known:numeric||bool,zero:(numeric&&Number(raw)===0)||['true','1'].includes(marker),count:metric(row)};
    });
  };
  const canonicalPropertyViews=async ()=>{
    const names=['property_view','view_item'];
    const list=await report(['customEvent:property_code','eventName'],['eventCount'],eventFilter(names),start,end);
    const totals=new Map();
    for (const row of list.rows) {
      const property=code(dim(row,0));
      if (!property||!names.includes(dim(row,1))) continue;
      const counts=totals.get(property)??{};
      counts[dim(row,1)]=(counts[dim(row,1)]??0)+metric(row);
      totals.set(property,counts);
    }
    return [...totals].map(([code,counts])=>({code,count:counts.property_view??counts.view_item??0}));
  };
  const propertyClicks=async ()=>{
    const {rows}=await report(['customEvent:property_code'],['eventCount'],eventFilter(['whatsapp_click']),start,end);
    const counts=new Map();
    for(const row of rows) {
      const property=code(dim(row,0));
      if(property) counts.set(property,(counts.get(property)??0)+metric(row));
    }
    return rows.length && !counts.size ? null : [...counts].map(([code,count])=>({code,count}));
  };
  const cohorts=async ()=>{
    const weeks=weeklyCohorts(start,end);
    const mature=weeks.filter(week=>shift(week.end,7)<=end);
    const filled=new Map();
    const sizes=new Map();
    if(mature.length) {
      // A uniform offset would read today for younger cohorts. Query only the groups with the same mature range.
      const groups=new Map();
      for(const week of mature) {
        const offset=Math.min(4,Math.floor((Date.parse(end)-Date.parse(week.end))/(7*86400_000)));
        const group=groups.get(offset)??[];
        group.push(week);
        groups.set(offset,group);
      }
      for (const [offset, group] of groups) {
        const {rows}=await report(['cohort','cohortNthWeek'],['cohortActiveUsers','cohortTotalUsers'],null,null,null,{
          cohortSpec:{cohorts:group.map(week=>({name:week.name,dimension:'firstSessionDate',dateRange:{
            startDate:week.start,endDate:week.end}})),cohortsRange:{granularity:'WEEKLY',startOffset:1,endOffset:offset}}
        });
        for(const row of rows) {
          const cohort=dim(row,0);
          const size=metric(row,1);
          sizes.set(cohort,size);
          filled.set(cohort+'/'+Number(dim(row,1)),fraction(metric(row),size));
        }
      }
    }
    return weeks.map(week=>({start:week.start,end:week.end,size:sizes.get(week.name)??null,retention:ranges.map(offset=>
      shift(week.end,7*offset)>end ? 'Pendente' : filled.get(week.name+'/'+offset)??null)}));
  };
  const articles=async ()=>{
    const {results}=await db.prepare('SELECT id,slug FROM blog_posts WHERE status=? AND publicado_em IS NOT NULL')
      .bind('publicado').all();
    const allowed=new Map(results.filter(row=>Number.isSafeInteger(row.id) && row.id>0 &&
      typeof row.slug==='string' && row.slug.length<=100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)).map(row=>[row.slug,row.id]));
    if (!allowed.size) return [];
    const {rows}=await report(['customEvent:slug','eventName'],['eventCount'],eventFilter(blogEvents),start,end);
    const grouped=new Map();
    for (const row of rows) {
      const id=allowed.get(dim(row,0));
      const event=dim(row,1);
      if (!id || !blogEvents.includes(event)) continue;
      const article=grouped.get(id)??{id,blog_view:0,blog_card_click:0,blog_cta_click:0,blog_share:0};
      article[event]+=metric(row);
      grouped.set(id,article);
    }
    return [...grouped.values()].sort((a,b)=>b.blog_view-a.blog_view||a.id-b.id);
  };
  const ctaOrigins=async ()=>{
    const {rows}=await report(['customEvent:origin'],['eventCount'],eventFilter(['cta_click']),start,end);
    const counts=new Map();
    for (const row of rows) {
      const origin=dim(row,0);
      if (knownCtaOrigins.includes(origin)) counts.set(origin,(counts.get(origin)??0)+metric(row));
    }
    if (rows.length && !counts.size) return null;
    return knownCtaOrigins.map(origin=>({origin,count:counts.get(origin)??0}));
  };
  const eventNames=[...events,'view_item'];
  const both=(from,to)=>report(['eventName'],['eventCount'],eventFilter(eventNames),from,to).then(eventMap);
  const people=(from,to)=>report([],['totalUsers','sessions','newUsers'],null,from,to).then(audience);
  const traffic=(fields,allow)=>report(fields,['sessions','totalUsers'],null,start,end).then(result=>acquisition(result.rows,allow));
  const entries=Object.entries({
    audience:people(start,end),previousAudience:people(previousStart,previousEnd),
    events:both(start,end),previous:both(previousStart,previousEnd),
    channels:traffic(['sessionDefaultChannelGroup'],[allowedChannels]),
    channelSources:report(['sessionDefaultChannelGroup','sessionSource','sessionMedium'],['sessions'],null,start,end)
      .then(result=>primarySourcesByChannel(result.rows)),
    sources:traffic(['sessionSource','sessionMedium'],[allowedSources,allowedMedia]),
    searches:search(),views:canonicalPropertyViews(),propertyClicks:propertyClicks(),cohorts:cohorts(),
    articles:articles(),ctaOrigins:ctaOrigins()
  });
  const results=await Promise.allSettled(entries.map(([,promise])=>promise));
  const {channelSources,...data}=Object.fromEntries(results.map((result,index)=>
    [entries[index][0],result.status==='fulfilled'?result.value:null]));
  if (data.channels) {
    data.channels=data.channels.map(row=>({...row,primarySource:channelSources?.get(row.name)?.name??null}));
  }
  const timeZone=[...reports].map(metadata=>metadata?.timeZone).find(value=>typeof value==='string' && /^[A-Za-z0-9_+/-]{1,64}$/.test(value));
  if(!reports.size) return {data:null,timeZone};
  return {data,timeZone,partial:results.some(result=>result.status==='rejected')};
}

function synthetic(dates) {
  const audience={users:82,sessions:104,newUsers:45};
  const sample=Object.fromEntries(events.map(name=>[name,0]));
  Object.assign(sample,{property_search:28,property_filter:22,property_view:60,whatsapp_click:21,owner_lead:3,lead_error:2,
    property_share:6,blog_view:18,blog_card_click:11,blog_cta_click:4,blog_share:3,faq_toggle:12,cta_click:10,
    how_it_works_step:9,testimonial_view:16,testimonial_nav:8});
  return {status:'válido',mock:true,fetchedAt:new Date().toISOString(),timeZone:zone,data:{
    audience, previousAudience:{users:78,sessions:98,newUsers:48},
    events:sample, previous:{...sample,property_search:21,property_view:48,whatsapp_click:17,lead_error:0},
    channels:[{name:'Organic Search',sessions:66,users:50,leads:null,rate:null,primarySource:'google / organic'},{name:'Direct',sessions:38,users:33,leads:null,rate:null,primarySource:'(direct) / (none)'}],
    sources:[{name:'google / organic',sessions:66,users:50,leads:null,rate:null},{name:'(direct) / (none)',sessions:38,users:33,leads:null,rate:null}],
    articles:[{id:9001,blog_view:12,blog_card_click:7,blog_cta_click:3,blog_share:2},
      {id:9002,blog_view:6,blog_card_click:4,blog_cta_click:1,blog_share:1}],
    ctaOrigins:knownCtaOrigins.map((origin,index)=>({origin,count:[4,2,2,1,1][index]})),
    testimonialDirections:{prev:3,next:5},
    propertyClicks:[{code:'YTI-9001',count:9},{code:'YTI-9002',count:5},{code:'YTI-9003',count:2}],
    views:[{code:'YTI-9001',count:30},{code:'YTI-9002',count:20},{code:'YTI-9003',count:10}],
    searches:[
      {purpose:'Comprar',type:'Casa',location:'penedo',bedrooms:'3',count:7,known:true,zero:true},
      {purpose:'Comprar',type:'Casa',location:'penedo',bedrooms:'3',count:11,known:true,zero:false},
      {purpose:'Alugar',type:'Apartamento',location:'todos',bedrooms:'2',count:10,known:true,zero:false}
    ],
    cohorts:weeklyCohorts(dates.start,dates.end).map(week=>({start:week.start,end:week.end,
      size:20,retention:ranges.map(offset=>shift(week.end,offset*7)>dates.end?'Pendente':.4/offset)}))
  }};
}

async function cachedAnalytics(env, host, environment, dates, refresh, inventory) {
  const unavailable={status:'indisponível',data:null};
  if(environment==='EXP') return env.EXP_GA4_DEMO==='1' ? synthetic(dates) : unavailable;
  if(!environment) return unavailable;
  const credentials=Object.fromEntries(['GA4_PROPERTY_ID','GA4_CLIENT_EMAIL','GA4_PRIVATE_KEY']
    .map(name=>[name,unquote(env[name]??'')]));
  const id=credentials.GA4_PROPERTY_ID.replace(/^properties\//,'').trim();
  if (!/^\d{1,20}$/.test(id)||!credentials.GA4_CLIENT_EMAIL||!credentials.GA4_PRIVATE_KEY) return unavailable;
  credentials.GA4_PROPERTY_ID=id;
  const period=JSON.stringify({environment,host,query:'overview',version:webAnalyticsVersion,contract:6,dates,filters:{}});
  const key=id+'/'+period;
  if(pending.has(key)) return pending.get(key);
  const task=(async ()=>{
    let cached;
    try {
      const row=await env.DB.prepare('SELECT payload,fetched_at FROM analytics_cache WHERE property_id=? AND period_key=?')
        .bind(id,period).first();
      if(row) {
        const value=JSON.parse(row.payload);
        if(value?.data) cached={...value,storedAt:row.fetched_at};
      }
    } catch { /* D1 cache failure leaves GA4 usable */ }
    const now=Date.now();
    const last=Math.max(cached?.storedAt??0,recent.get(key)??0);
    if(cached && ((!refresh && now-cached.storedAt<ttl) || (refresh && now-last<cooldown))) {
      const {storedAt,...result}=cached;
      return now-storedAt<ttl ? result : {...result,status:'desatualizado'};
    }
    if(refresh && now-last<cooldown) return unavailable;
    for(const [entry,time] of recent) if(now-time>=cooldown) recent.delete(entry);
    recent.set(key,now);
    let fetched;
    try { fetched=await readReports(credentials,dates,inventory,env.DB); }
    catch { fetched=null; }
    if(!fetched?.data || (fetched.partial && cached?.status==='válido')) {
      return cached ? {status:'desatualizado',data:cached.data,timeZone:cached.timeZone,fetchedAt:cached.fetchedAt} : unavailable;
    }
    const fetchedAt=new Date().toISOString();
    const result={status:fetched.partial?'parcial':'válido',timeZone:fetched.timeZone,data:fetched.data,fetchedAt};
    try {
      await env.DB.prepare('INSERT INTO analytics_cache(property_id,period_key,payload,fetched_at) VALUES(?,?,?,?) '+
        'ON CONFLICT(property_id,period_key) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at')
        .bind(id,period,JSON.stringify(result),Date.now()).run();
    } catch { /* Fresh GA4 stays available if cache cannot be written */ }
    return result;
  })().finally(()=>pending.delete(key));
  pending.set(key,task);
  return task;
}

export async function crmWebIntelligence(env, request) {
  const url=new URL(request.url);
  const period=url.searchParams.get('period')??'7';
  if(!['7','30','90'].includes(period)) throw new HttpError(400,'Período inválido.');
  const dates=webWindows(Number(period));
  const environment=webEnvironment(url.hostname);
  const {inventory,metrics,fetchedAt,stockFetchedAt}=await crmSnapshot(env.DB,dates);
  const stock=inventory && Object.fromEntries(propertyStatuses.map(status=>[status,inventory.filter(row=>row.status===status).length]));
  const d1Status=metrics&&inventory?'válido':metrics||inventory?'parcial':'indisponível';
  const d1FetchedAt=d1Status==='indisponível'?null:fetchedAt;
  const ga4=await cachedAnalytics(env,url.hostname,environment,dates,url.searchParams.get('refresh')==='1',inventory);
  const demand=webDemand(ga4.data?.searches??null,inventory);
  const performance=webEfficiency(ga4.data?.views??null,metrics?.contacts??null,inventory,{
    clicks:ga4.data?.propertyClicks??null,closedCodes:metrics?.closedCodes??[]
  });
  const {data,...gaStatus}=ga4;
  const hasD1=d1Status!=='indisponível';
  const empty=data?.audience?.sessions===0 && data?.audience?.users===0 && data?.events &&
    Object.values(data.events).every(value=>value===0) && metrics?.leadsAll===0;
  const status=ga4.status==='desatualizado'?'desatualizado':!data&&!hasD1?'indisponível':
    ga4.status!=='válido'||d1Status!=='válido'?'parcial':empty?'vazio':'válido';
  // Keep existing API status labels and expose the precise dashboard state separately.
  const state=d1Status==='indisponível'?'d1_error':!data?'ga4_error':
    ga4.status==='desatualizado'?'expired':status==='parcial'?'partial':empty?'empty':'valid';
  return json({version:webAnalyticsVersion,environment,period:Number(period),dates,zone,status,state,
    ga4:{...gaStatus,audience:data?.audience??null,previousAudience:data?.previousAudience??null,
      events:data?.events??null,previous:data?.previous??null,channels:data?.channels??null,sources:data?.sources??null,
      cohorts:data?.cohorts??null,articles:data?.articles??null,ctaOrigins:data?.ctaOrigins??null,
      testimonials:ga4.mock && environment==='EXP' && data?.events ? {
        views:data.events.testimonial_view,navigation:data.events.testimonial_nav,directions:data.testimonialDirections??null,synthetic:true
      } : null},
    d1:{status:d1Status,fetchedAt:d1FetchedAt,stockFetchedAt:stockFetchedAt??null,stock,metrics},demand,performance
  },200,{'Cache-Control':'no-store'});
}
