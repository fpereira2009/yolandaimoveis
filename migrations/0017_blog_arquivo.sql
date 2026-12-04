ALTER TABLE blog_posts ADD COLUMN arquivado_em TEXT;
ALTER TABLE blog_posts ADD COLUMN arquivado_motivo TEXT CHECK(arquivado_motivo IN ('manual','automatico'));
ALTER TABLE blog_posts ADD COLUMN fila_em TEXT;

UPDATE blog_posts SET fila_em = publicado_em WHERE publicado_em IS NOT NULL;

UPDATE blog_posts
   SET arquivado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'), arquivado_motivo = 'automatico'
 WHERE id IN (
   SELECT id FROM blog_posts
    WHERE status = 'publicado' AND arquivado_em IS NULL
    ORDER BY fila_em DESC, id DESC LIMIT -1 OFFSET 9
 );

CREATE INDEX blog_posts_fila ON blog_posts(status, arquivado_em, fila_em DESC, id DESC);
