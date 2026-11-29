-- Ajusta somente os registros sintéticos, uma vez, ao criar a nova amostra.
INSERT OR IGNORE INTO leads(id,name,phone,modality,stage,temp,followup_at,created_at,updated_at)
VALUES(9010,'Lead Sintético Novo','550000000010','Compra','Novo Lead','Quente',
  date('now','-3 hours'),strftime('%Y-%m-%dT%H:%M:%SZ','now'),strftime('%Y-%m-%dT%H:%M:%SZ','now'));
UPDATE leads SET followup_at=CASE id
  WHEN 9001 THEN date('now','-3 hours','-5 days')
  WHEN 9002 THEN date('now','-3 hours','-1 day')
  WHEN 9003 THEN date('now','-3 hours','-2 days')
  WHEN 9004 THEN date('now','-3 hours') END,
  stage=CASE WHEN id=9003 THEN 'Qualificação' ELSE stage END,
  first_contact_at=created_at
WHERE id BETWEEN 9001 AND 9004 AND first_contact_at IS NULL AND name LIKE '%Sintético%';
