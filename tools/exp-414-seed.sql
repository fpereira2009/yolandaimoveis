-- Dados sintéticos do dashboard para a instância EXP da sprint.
-- As datas acompanham a janela móvel dos relatórios.
UPDATE leads SET
  created_at=strftime('%Y-%m-%dT15:00:00Z','now','-2 days'),
  first_contact_at=strftime('%Y-%m-%dT15:00:00Z','now','-1 day')
WHERE id=9002 AND name='Cliente Sintético Horizonte';

UPDATE leads SET
  created_at=strftime('%Y-%m-%dT15:00:00Z','now','-3 days')
WHERE id=9004 AND name='Contato Sintético Vale';

UPDATE leads SET
  created_at=strftime('%Y-%m-%dT15:00:00Z','now','-9 days')
WHERE id=9001 AND name='Cliente Sintético Aurora';
