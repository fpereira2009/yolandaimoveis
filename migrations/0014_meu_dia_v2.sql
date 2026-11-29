-- O histórico anterior permanece sem inferência de contato ou de visita.
ALTER TABLE leads ADD COLUMN first_contact_at TEXT;
ALTER TABLE leads ADD COLUMN visit_result TEXT;
ALTER TABLE leads ADD COLUMN visit_result_at TEXT;
