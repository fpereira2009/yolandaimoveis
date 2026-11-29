import {addDays, dayFmt} from './common.js';
import {meuDiaConfig} from './meu-dia-config.js';

const alphabetical = new Intl.Collator('pt-BR',{sensitivity:'base'});

export function meuDiaDates(now = new Date()) {
  const today = dayFmt.format(now);
  return {today, yesterday:addDays(today,-1), weekStart:addDays(today,-6)};
}

export function sortMeuDiaQueue(entries) {
  const rank = new Map(meuDiaConfig.levels.map((level,index)=>[level,index]));
  return [...entries].sort((a,b)=>
    (rank.get(a.level)??Infinity)-(rank.get(b.level)??Infinity) ||
    (b.daysLate??0)-(a.daysLate??0) ||
    (b.weeklyConversion??-1)-(a.weeklyConversion??-1) ||
    Date.parse(a.createdAt)-Date.parse(b.createdAt) ||
    alphabetical.compare(a.name,b.name) ||
    a.id.localeCompare(b.id,'en',{numeric:true})
  );
}

export function classifyMeuDia(lead,today,now=new Date()) {
  const due=lead.followupAt;
  const daysLate=due && due<today ? Math.round((Date.parse(today)-Date.parse(due))/86400000) : 0;
  if (!due) return {level:6,reason:'Sem próximo retorno definido',daysLate};
  const delayed='Retorno atrasado há '+daysLate+(daysLate===1?' dia':' dias');
  if (lead.stage==='Visita Agendada' && due && (due===today || (daysLate && !lead.visitResult))) {
    const reason=due===today?'Visita de hoje · Sem horário':'Visita sem resultado registrado desde '+due.split('-').reverse().join('/');
    return {level:1,reason,daysLate};
  }
  if (lead.stage==='Novo Lead' && !lead.firstContactAt) {
    const age=Math.max(0,Math.floor((now-Date.parse(lead.createdAt))/60000));
    const ageLabel=age>=1440?Math.floor(age/1440)+' d':age>=60?Math.floor(age/60)+' h':age+' min';
    return {level:2,reason:'Novo lead há '+ageLabel+' sem primeiro contato',daysLate};
  }
  if (lead.stage==='Proposta Enviada' && due && due<=today) {
    return {level:3,reason:'Proposta enviada · '+(daysLate?delayed:'Retorno para hoje'),daysLate};
  }
  if (daysLate) return {level:4,reason:delayed,daysLate};
  if (due===today) return {level:5,reason:'Retorno marcado para hoje',daysLate};
  return null;
}
