import {HttpError, addDays, dateOrNull, dayFmt, nowIso, str} from './common.js';
import {closeLead,patchLead} from './leads.js';
import {readMeuDiaConfig} from './meu-dia-config.js';

export async function recordMeuDiaAction(env, id, action, body) {
  const now = nowIso();
  const note = str(body.note, 'observação', {max:800});
  const today=dayFmt.format(new Date(now));
  if (['registrar-retorno','registrar-visita'].includes(action) && body.result === 'desistiu') {
    await closeLead(env,id,{result:'Perdido',note},action==='registrar-visita'?{visitResult:'desistiu'}:{});
    return;
  }
  let setClause, values, eventKind, eventText;
  let visited=false, contacted=false;
  if (action === 'registrar-retorno') {
    const defaults=readMeuDiaConfig(env.MEU_DIA_CONFIG).followupDays;
    if(!Object.hasOwn(defaults,body.result))throw new HttpError(400,'Selecione o resultado do retorno.');
    const date=body.date===undefined?addDays(today,defaults[body.result]):dateOrNull(body.date);
    if(date&&date<today)throw new HttpError(400,'Informe uma data atual ou futura.');
    contacted=body.result!=='sem resposta';
    if(body.result==='agendou visita'){
      if(!date)throw new HttpError(400,'Informe a data da visita.');
      await patchLead(env,id,{stage:'Visita Agendada',followup_at:date},{scheduledVisit:true,note});
      return;
    }
    setClause = 'first_contact_at=COALESCE(first_contact_at,?), followup_at=?';
    values = [contacted?now:null,date];
    eventKind = 'nota';
    eventText = 'Retorno registrado: '+body.result+'.';
  } else if (action === 'reagendar') {
    const date = dateOrNull(body.date);
    if (!date || date < today) throw new HttpError(400,'Informe uma data atual ou futura.');
    setClause = "followup_at=?, visit_result=CASE WHEN stage='Visita Agendada' THEN NULL ELSE visit_result END, "+
      "visit_result_at=CASE WHEN stage='Visita Agendada' THEN NULL ELSE visit_result_at END";
    values = [date];
    eventKind = 'followup';
    eventText = 'Reagendado para '+date+'.';
  } else if(action==='registrar-visita'){
    if(body.result!=='concluida')throw new HttpError(400,'Selecione a conclusão da visita.');
    visited=true;
    setClause='visit_result=?, visit_result_at=?, first_contact_at=COALESCE(first_contact_at,?), followup_at=NULL';
    values=['concluida',now,now];
    eventKind='nota';
    eventText='Visita concluída.';
  } else {
    throw new HttpError(404,'Ação não encontrada.');
  }
  const predicate = "id=? AND deleted_at IS NULL AND stage!='Fechado' AND close_result IS NULL"+
    (visited?" AND stage='Visita Agendada' AND visit_result IS NULL":"")+
    (action==='reagendar'?' AND first_contact_at IS NOT NULL':'');
  const writes = [
    env.DB.prepare(`INSERT INTO lead_events(lead_id,kind,text,created_at)
      SELECT id,?,?,? FROM leads WHERE ${predicate}`).bind(eventKind,eventText+(note?' '+note:''),now,id),
    env.DB.prepare(`UPDATE leads SET ${setClause}, updated_at=? WHERE ${predicate}`).bind(...values,now,id)
  ];
  if (contacted || visited) {
    writes.splice(1,0,env.DB.prepare(`UPDATE clients SET last_contact_at=?
      WHERE id=(SELECT client_id FROM leads WHERE ${predicate}) AND deleted_at IS NULL
      AND (last_contact_at IS NULL OR julianday(last_contact_at)<julianday(?))`).bind(now,id,now));
  }
  const results=await env.DB.batch(writes);
  if (!results[0].meta.changes) throw new HttpError(409,action==='reagendar'
    ? 'Reagendamento indisponível. Confirme que o lead está aberto e tem primeiro contato registrado.'
    : 'O lead não está disponível para esta ação.');
}
