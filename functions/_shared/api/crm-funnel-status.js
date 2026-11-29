export function crmFunnelStatus(db,start,end) {
  return db.prepare(`WITH first_note AS (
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
      COUNT(first_at) AS responseSample FROM first_note`).bind(start,end).first();
}
