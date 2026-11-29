import {json,leadCode} from './common.js';
import {analyticsData} from './analytics.js';
import {readMeuDiaConfig} from './meu-dia-config.js';
import {classifyMeuDia,meuDiaDates,sortMeuDiaQueue} from './meu-dia-priority.js';
import {recordMeuDiaAction} from './meu-dia-actions.js';
import {crmFunnelStatus} from './crm-funnel-status.js';

export async function getMeuDia(env,request, now=new Date()) {
  const config=readMeuDiaConfig(env.MEU_DIA_CONFIG);
  const {today,yesterday,weekStart}=meuDiaDates(now);
  const [leads,properties,analytics,commercial]=await Promise.all([
    env.DB.prepare(`SELECT l.id, l.name, l.phone, l.stage, l.followup_at AS followupAt,
      l.first_contact_at AS firstContactAt, l.visit_result AS visitResult, l.created_at AS createdAt,
      p.code AS propertyCode, p.title AS propertyTitle
      FROM leads l LEFT JOIN properties p ON p.id=l.property_id AND p.deleted_at IS NULL
      WHERE l.deleted_at IS NULL AND l.stage NOT IN ('Fechado','Ganho','Perdido') AND l.close_result IS NULL`).all(),
    env.DB.prepare("SELECT code,neighborhood,status FROM properties WHERE deleted_at IS NULL").all(),
    analyticsData(env,request,weekStart,today,{cacheOnly:true}),
    crmFunnelStatus(env.DB,weekStart,today)
  ]);
  const ga=analytics.data;
  const views=new Map(ga?.properties?.map(row=>[row.code,row.count]));
  const contacts=new Map(ga?.propertyContacts?.map(row=>[row.code,row.count]));
  const items=leads.results;
  const fila=sortMeuDiaQueue(items.flatMap(({firstContactAt,visitResult,...lead})=>{
    const priority=classifyMeuDia({...lead,firstContactAt,visitResult},today,now);
    if(!priority)return [];
    const total=views.get(lead.propertyCode);
    return [{...lead,...priority,id:leadCode(lead.id),
      weeklyConversion:total>0&&ga?.propertyContacts ? (contacts.get(lead.propertyCode)??0)/total:null}];
  }));
  const agenda=fila.filter(row=>row.level===1&&row.followupAt===today);
  const indicators={
    atrasados:items.filter(row=>row.followupAt&&row.followupAt<today).length,
    abertos:items.length,
    novos:items.filter(row=>meuDiaDates(new Date(row.createdAt)).today>=yesterday).length,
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
  return {resumo:{frase:fila.length?indicators.atrasados+' retorno(s) atrasado(s) e '+agenda.length+' visita(s) hoje.':'Tudo em dia na fila de prioridades.',
    ...indicators},proximaAcao:fila[0]??null,fila,insights,estoque,agenda,commercial,geradoEm:now.toISOString(),today,
    limits:config.queue,followupDays:config.followupDays};
}

export async function respondMeuDia(env,request,action,id,body) {
  if(action) await recordMeuDiaAction(env,id,action,body);
  return json(await getMeuDia(env,request),200,{'Cache-Control':'no-store'});
}
