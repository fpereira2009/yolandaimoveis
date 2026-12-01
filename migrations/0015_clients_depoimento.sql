ALTER TABLE clients ADD COLUMN depoimento_texto TEXT;
ALTER TABLE clients ADD COLUMN depoimento_autorizado INTEGER NOT NULL DEFAULT 0
  CHECK (depoimento_autorizado IN (0, 1));
ALTER TABLE clients ADD COLUMN depoimento_autorizado_em TEXT;
ALTER TABLE clients ADD COLUMN depoimento_atualizado_em TEXT;
ALTER TABLE clients ADD COLUMN depoimento_origem_autorizacao TEXT;
CREATE INDEX idx_clients_depoimento ON clients (depoimento_autorizado, depoimento_autorizado_em);
