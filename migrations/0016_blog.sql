CREATE TABLE blog_categories (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL CHECK(length(nome) BETWEEN 3 AND 40),
  nome_normalizado TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE blog_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL CHECK(length(titulo) BETWEEN 10 AND 90),
  resumo TEXT NOT NULL DEFAULT '' CHECK(length(resumo) <= 180),
  corpo_md TEXT NOT NULL DEFAULT '',
  corpo_html TEXT NOT NULL DEFAULT '',
  capa_image_id INTEGER REFERENCES blog_post_images(id) ON DELETE SET NULL,
  capa_alt TEXT NOT NULL DEFAULT '',
  categoria_id INTEGER NOT NULL REFERENCES blog_categories(id),
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK(status IN ('rascunho','publicado')),
  destaque INTEGER NOT NULL DEFAULT 0 CHECK(destaque IN (0,1)),
  publicado_em TEXT,
  atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  tempo_leitura_min INTEGER NOT NULL DEFAULT 1,
  imoveis_relacionados TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE blog_post_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL CHECK(content_type IN ('image/jpeg','image/webp')),
  size_bytes INTEGER NOT NULL,
  position INTEGER NOT NULL,
  thumb_key TEXT NOT NULL UNIQUE,
  width INTEGER NOT NULL, height INTEGER NOT NULL,
  thumb_width INTEGER NOT NULL, thumb_height INTEGER NOT NULL,
  alt TEXT NOT NULL, legenda TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE blog_orphan_images (
  object_key TEXT PRIMARY KEY,
  thumb_key TEXT NOT NULL,
  orphaned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX blog_posts_status_date ON blog_posts(status, publicado_em DESC, id DESC);
CREATE INDEX blog_posts_category ON blog_posts(categoria_id);
CREATE INDEX blog_images_post ON blog_post_images(post_id, position);
CREATE TRIGGER blog_category_slug_fixed BEFORE UPDATE OF slug ON blog_categories
WHEN NEW.slug <> OLD.slug BEGIN SELECT RAISE(ABORT, 'Slug de categoria imutável'); END;
CREATE TRIGGER blog_category_keep_last BEFORE DELETE ON blog_categories
WHEN (SELECT COUNT(*) FROM blog_categories) <= 1 BEGIN SELECT RAISE(ABORT, 'Última categoria'); END;
CREATE TRIGGER blog_category_limit BEFORE INSERT ON blog_categories
WHEN (SELECT COUNT(*) FROM blog_categories) >= 30 BEGIN SELECT RAISE(ABORT, 'Limite de categorias'); END;
CREATE TRIGGER blog_post_slug_fixed BEFORE UPDATE OF slug ON blog_posts
WHEN OLD.publicado_em IS NOT NULL AND NEW.slug <> OLD.slug BEGIN SELECT RAISE(ABORT, 'Slug publicado imutável'); END;
CREATE TRIGGER blog_post_keep_images BEFORE DELETE ON blog_posts BEGIN
  INSERT INTO blog_orphan_images(object_key, thumb_key)
    SELECT object_key, thumb_key FROM blog_post_images WHERE post_id = OLD.id;
END;
INSERT INTO blog_categories(nome,nome_normalizado,slug) VALUES
 ('Compra','compra','compra'),('Venda','venda','venda'),('Locação','locacao','locacao'),
 ('Financiamento','financiamento','financiamento'),('Documentação','documentacao','documentacao'),
 ('Mercado local','mercado local','mercado-local');
