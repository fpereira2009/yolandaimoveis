-- Somente para o D1 descartável de homologação local.
INSERT OR IGNORE INTO properties(id,title,purpose,type,neighborhood,city,price,area_m2,bedrooms,bathrooms,parking,status,description,created_at,updated_at)
VALUES
 (9001,'Casa Jardim da Serra','Comprar','Casa','Jardim da Serra','Resende - RJ',720000,160,3,2,2,'Disponível','Casa de demonstração com varanda e jardim.',strftime('%Y-%m-%dT%H:%M:%SZ','now'),strftime('%Y-%m-%dT%H:%M:%SZ','now')),
 (9002,'Apartamento Estação','Alugar','Apartamento','Estação','Resende - RJ',2450,75,2,2,1,'Reservado','Apartamento de demonstração próximo a serviços.',strftime('%Y-%m-%dT%H:%M:%SZ','now'),strftime('%Y-%m-%dT%H:%M:%SZ','now')),
 (9003,'Terreno Vista Alegre','Comprar','Terreno','Vista Alegre','Itatiaia - RJ',195000,420,0,0,0,'Disponível','Terreno sintético para teste de filtros.',strftime('%Y-%m-%dT%H:%M:%SZ','now'),strftime('%Y-%m-%dT%H:%M:%SZ','now'));

INSERT OR IGNORE INTO clients(id,name,phone,modality,regions,created_at,updated_at)
VALUES
 (9001,'Cliente Sintético Aurora','550000000001','Compra','Jardim da Serra',datetime('now'),datetime('now')),
 (9002,'Cliente Sintético Horizonte','550000000002','Aluguel','Estação',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leads(id,name,phone,modality,stage,temp,client_id,property_id,created_at,updated_at)
VALUES
 (9001,'Cliente Sintético Aurora','550000000001','Compra','Novo Lead','Morno',9001,9001,strftime('%Y-%m-%dT%H:%M:%SZ','now'),strftime('%Y-%m-%dT%H:%M:%SZ','now')),
 (9002,'Cliente Sintético Horizonte','550000000002','Aluguel','Visita Agendada','Quente',9002,9002,strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 days'),strftime('%Y-%m-%dT%H:%M:%SZ','now')),
 (9003,'Contato Sintético Serra','550000000003','Compra','Proposta Enviada','Quente',NULL,9003,strftime('%Y-%m-%dT%H:%M:%SZ','now','-12 days'),strftime('%Y-%m-%dT%H:%M:%SZ','now')),
 (9004,'Contato Sintético Vale','550000000004','Compra','Qualificação','Morno',NULL,NULL,strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 days'),strftime('%Y-%m-%dT%H:%M:%SZ','now'));

INSERT OR IGNORE INTO clients(id,name,phone,modality,regions,created_at,updated_at)
VALUES (9004,'Proprietário Sintético Vale','550000000004','Venda','Vista Alegre',datetime('now'),datetime('now'));

UPDATE leads SET followup_at=date('now','-3 hours','-1 day')
WHERE id=9001 AND name='Cliente Sintético Aurora' AND followup_at IS NULL;
UPDATE leads SET followup_at=date('now','-3 hours')
WHERE id=9002 AND name='Cliente Sintético Horizonte' AND followup_at IS NULL;
UPDATE leads SET category='Captação',client_id=9004,followup_at=date('now','-3 hours')
WHERE id=9004 AND name='Contato Sintético Vale' AND client_id IS NULL;

UPDATE leads SET source='Site'
WHERE (id=9001 AND name='Cliente Sintético Aurora')
   OR (id=9002 AND name='Cliente Sintético Horizonte')
   OR (id=9004 AND name='Contato Sintético Vale');
INSERT INTO lead_events(lead_id,kind,text,created_at)
SELECT id,'nota','Retorno sintético registrado.',strftime('%Y-%m-%dT%H:%M:%SZ',created_at,'+45 minutes')
FROM leads AS l WHERE id=9002 AND name='Cliente Sintético Horizonte'
  AND NOT EXISTS (SELECT 1 FROM lead_events WHERE lead_id=l.id AND kind='nota');
