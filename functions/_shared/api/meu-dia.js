import {json,leadCode} from './common.js';
import {analyticsData,unquote} from './analytics.js';
import {webEnvironment,webWindows} from './web-intelligence.js';
import {readMeuDiaConfig} from './meu-dia-config.js';
import {classifyMeuDia,meuDiaDates,sortMeuDiaQueue} from './meu-dia-priority.js';
import {recordMeuDiaAction} from './meu-dia-actions.js';
import {crmFunnelStatus} from './crm-funnel-status.js';
import {listTestimonials} from './testimonials.js';

function testimonialExcerpt(text) {
  const normalized=String(text).replace(/\S+@\S+\.\S+/gu,'[e-mail]')
    .replace(/(?:\+?\d[\d().\s-]{7,}\d|\(\d{2}\)\s*\d[\d\s-]{6,}\d)/gu,'[número]')
    .replace(/\s+/gu,' ').trim();
  const glyphs=[...normalized];
  return glyphs.length>140 ? glyphs.slice(0,137).join('').trimEnd()+'…' : normalized;
}

async function blogCollection(env) {
  const [counts,latest]=await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) FILTER (WHERE status='publicado' AND arquivado_em IS NULL) AS published,
      COUNT(*) FILTER (WHERE status='rascunho') AS drafts,
      COUNT(*) FILTER (WHERE status='publicado' AND arquivado_em IS NOT NULL) AS archived FROM blog_posts`).first(),
    env.DB.prepare('SELECT titulo AS title FROM blog_posts ORDER BY id DESC LIMIT 1').first()
  ]);
  return {...counts,latest:latest?{title:latest.title}:null};
}

async function testimonialCollection(env) {
  const storedQuery=env.DB.prepare("SELECT COUNT(*) AS total FROM clients WHERE deleted_at IS NULL AND trim(depoimento_texto) <> ''");
  const [stored,published]=await Promise.all([storedQuery.first(),listTestimonials(env)]);
  const latest=published[0];
  return {published:published.length,archived:Math.max(0,stored.total-published.length),
    latest:latest?{excerpt:testimonialExcerpt(latest.texto),author:latest.nome_exibicao}:null};
}

async function cachedEditorialViews(env,request,now) {
  const host=new URL(request.url).hostname;
  const environment=webEnvironment(host);
  const propertyId=unquote(env.GA4_PROPERTY_ID??'').replace(/^properties\//,'').trim();
  if(!environment||environment==='EXP'||!/^\d{1,20}$/.test(propertyId))return null;
  const dates=webWindows(7,now);
  const row=await env.DB.prepare(`WITH reports AS (
    SELECT payload,fetched_at,CASE WHEN json_valid(period_key) THEN period_key ELSE '{}' END AS meta
    FROM analytics_cache WHERE property_id=?
  )
  SELECT payload FROM reports WHERE json_extract(meta,'$.query')='overview'
    AND json_extract(meta,'$.host')=? AND json_extract(meta,'$.environment')=?
    AND json_extract(meta,'$.dates.start')=? AND json_extract(meta,'$.dates.end')=?
  ORDER BY fetched_at DESC LIMIT 1`).bind(propertyId,host,environment,dates.start,dates.end).first();
  return row?JSON.parse(row.payload)?.data?.events:null;
}
const viewCount=value=>Number.isSafeInteger(value)&&value>=0?value:0;

export async function getMeuDia(env,request, now=new Date()) {
  const config=readMeuDiaConfig(env.MEU_DIA_CONFIG);
  const {today,yesterday,weekStart}=meuDiaDates(now);
  const [leads,properties,analytics,commercial,blog,testimonials,editorialViews]=await Promise.all([
    env.DB.prepare(`SELECT l.id, l.name, l.phone, l.stage, l.followup_at AS followupAt,
      l.first_contact_at AS firstContactAt, l.visit_result AS visitResult, l.created_at AS createdAt,
      p.code AS propertyCode, p.title AS propertyTitle
      FROM leads l LEFT JOIN properties p ON p.id=l.property_id AND p.deleted_at IS NULL
      WHERE l.deleted_at IS NULL AND l.stage NOT IN ('Fechado','Ganho','Perdido') AND l.close_result IS NULL`).all(),
    env.DB.prepare("SELECT code,title,neighborhood,status FROM properties WHERE deleted_at IS NULL ORDER BY created_at DESC,id DESC").all(),
    analyticsData(env,request,weekStart,today,{cacheOnly:true}),
    crmFunnelStatus(env.DB,weekStart,today),
    blogCollection(env).catch(()=>null),
    testimonialCollection(env).catch(()=>null),
    cachedEditorialViews(env,request,now).catch(()=>null)
  ]);
  const ga=analytics.data;
  const views=new Map(ga?.properties?.map(row=>[row.code,row.count]));
  const contacts=new Map(ga?.propertyContacts?.map(row=>[row.code,row.count]));
  const items=leads.results;
  const fila=sortMeuDiaQueue(items.flatMap(({firstContactAt,visitResult,...lead})=>{
    const priority=classifyMeuDia({...lead,firstContactAt,visitResult},today,now);
    if(!priority)return [];
    const total=views.get(lead.propertyCode);
    return [{...lead,...priority,id:leadCode(lead.id),canRecordVisit:lead.stage==='Visita Agendada'&&!visitResult,
      canReschedule:Boolean(firstContactAt),
      weeklyConversion:total>0&&ga?.propertyContacts ? (contacts.get(lead.propertyCode)??0)/total:null}];
  }));
  const agenda=fila.filter(row=>row.canRecordVisit&&row.followupAt===today);
  const indicators={
    atrasados:items.filter(row=>row.followupAt&&row.followupAt<today).length,
    abertos:items.length,
    novos:items.filter(row=>meuDiaDates(new Date(row.createdAt)).today>=yesterday).length,
    novos24h:items.filter(row=>{
      const age=now-Date.parse(row.createdAt);
      return age>=0&&age<=86_400_000;
    }).length,
    visitas:agenda.length
  };
  const insights=[];
  const neighborhoods=new Set(properties.results.map(row=>row.neighborhood));
  const gap=ga?.noResults?.find(row=>row.count>=config.insights.searches);
  if(gap) insights.push({title:'Oportunidade de captação',text:[
    neighborhoods.has(gap.location)?gap.location:null,gap.type,gap.count+' buscas sem resultado'
  ].filter(Boolean).join(' · '),small:gap.count<config.smallSample.searches});
  const listing=ga?.propertyContacts&&ga?.properties?.find(row=>row.count>=config.insights.views&&
    (contacts.get(row.code)??0)<=config.insights.contacts);
  if(listing) insights.push({title:'Anúncio a revisar',text:listing.code+' · '+listing.count+' views · '+
    (contacts.get(listing.code)??0)+' contato(s)',small:listing.count<config.smallSample.views});
  const estoque={
    disponiveis:properties.results.filter(row=>row.status==='Disponível').length,
    reservados:properties.results.filter(row=>row.status==='Reservado').length
  };
  const {disponiveis,reservados}=estoque;
  if(disponiveis<=config.insights.stock) insights.push({title:'Estoque baixo',
    text:`${disponiveis} ${disponiveis===1?'disponível':'disponíveis'} e ${reservados} ${reservados===1?'reservado':'reservados'}. Pouca oferta para a demanda atual.`});
  const [latest]=properties.results;
  const acervo={
    from:weekStart,to:today,
    properties:{latest:latest?{code:latest.code,title:latest.title}:null,
      published:disponiveis+reservados,
      rented:properties.results.filter(row=>row.status==='Alugado').length,
      sold:properties.results.filter(row=>row.status==='Vendido').length,
      inactive:properties.results.filter(row=>row.status==='Inativo').length,
      views:viewCount(ga?.events?.property_view)},
    blog:blog&&{...blog,views:viewCount(editorialViews?.blog_view??ga?.events?.blog_view)},
    testimonials:testimonials&&{...testimonials,views:viewCount(editorialViews?.testimonial_view??ga?.events?.testimonial_view)}
  };
  return {resumo:{frase:fila.length?indicators.atrasados+' retorno(s) atrasado(s) e '+agenda.length+' visita(s) hoje.':'Tudo em dia na fila de prioridades.',
    ...indicators},proximaAcao:fila[0]??null,fila,insights,estoque,agenda,commercial,acervo,geradoEm:now.toISOString(),today,
    limits:config.queue,followupDays:config.followupDays};
}

export async function respondMeuDia(env,request,action,id,body) {
  if(action) await recordMeuDiaAction(env,id,action,body);
  return json(await getMeuDia(env,request),200,{'Cache-Control':'no-store'});
}
