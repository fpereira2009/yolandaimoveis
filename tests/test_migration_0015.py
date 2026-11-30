import sqlite3
import unittest
from pathlib import Path


MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"


class TestMigration0015(unittest.TestCase):
    def test_incremental_application_preserves_clients_and_relationships(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("CREATE TABLE d1_migrations (name TEXT PRIMARY KEY)")

        def apply_through(version):
            applied = []
            for migration in sorted(MIGRATIONS.glob("*.sql")):
                if int(migration.name[:4]) > version:
                    break
                if db.execute("SELECT 1 FROM d1_migrations WHERE name = ?", (migration.name,)).fetchone():
                    continue
                # Each migration and its registration are committed together.
                name = migration.name.replace("'", "''")
                db.executescript(
                    "BEGIN;\n" + migration.read_text(encoding="utf-8")
                    + f"\nINSERT INTO d1_migrations VALUES ('{name}');\nCOMMIT;"
                )
                applied.append(migration.name)
            return applied

        self.assertEqual(len(apply_through(14)), 14)
        db.execute(
            "INSERT INTO clients (id, name, phone, modality, regions, created_at, updated_at) "
            "VALUES (42, 'Pessoa Sintética', '552400000001', 'Compra', 'Região A', '2026-11-30', '2026-11-30')"
        )
        db.execute(
            "INSERT INTO leads (id, name, phone, modality, stage, temp, client_id, created_at, updated_at) "
            "VALUES (101, 'Pessoa Sintética', '552400000001', 'Compra', 'Novo Lead', 'Morno', 42, '2026-11-30', '2026-11-30')"
        )
        db.commit()
        self.assertEqual(apply_through(15), ["0015_clients_depoimento.sql"])
        self.assertEqual(apply_through(15), [])
        self.assertEqual(db.execute("PRAGMA quick_check").fetchall(), [("ok",)])
        self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertEqual(db.execute("PRAGMA foreign_keys").fetchone(), (1,))
        self.assertEqual(db.execute("SELECT id, client_id FROM leads").fetchone(), (101, 42))
        self.assertEqual(db.execute(
            "SELECT name, regions, depoimento_texto, depoimento_autorizado, depoimento_autorizado_em, "
            "depoimento_atualizado_em, depoimento_origem_autorizacao FROM clients WHERE id = 42"
        ).fetchone(), ("Pessoa Sintética", "Região A", None, 0, None, None, None))
        self.assertEqual(
            [row[2] for row in db.execute("PRAGMA index_info('idx_clients_depoimento')")],
            ["depoimento_autorizado", "depoimento_autorizado_em"],
        )
        self.assertNotIn("neighborhood", [row[1] for row in db.execute("PRAGMA table_info('clients')")])
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("UPDATE clients SET depoimento_autorizado = 2")
