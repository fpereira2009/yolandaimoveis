// A galeria R2 segue a mesma regra em Preview e Production.
// Exigir um ambiente explícito e ambos os bindings evita operações de mídia sem configuração.
// O isolamento de dados é feito pelos bindings DB / MEDIA_BUCKET definidos no wrangler.toml.
export const mediaEnabled = (env) =>
  ['preview', 'production'].includes(env?.MEDIA_ENV) && !!env?.MEDIA_BUCKET && !!env?.DB;
// Acesso somente via Pages Functions; um domínio R2 público contornaria
// a autorização adicional de fotos de imóveis inativos/vendidos/excluídos.
export const mediaPath = (key, env) => `/api/media/file/${key}`;
export const parsePropertyCode = (value) => {
  const s = String(value || '');
  const match = /^YTI-(\d{4,})$/.exec(s);
  const id = match ? Number(match[1]) : NaN;
  if (!Number.isSafeInteger(id) || id < 1) return null;
  return id;
};
export function serializeImage(row, env) {
  return {
    id: row.id, url: mediaPath(row.object_key, env),
    cover: !!row.is_cover, position: row.position,
    mimeType: row.content_type, sizeBytes: row.size_bytes,
    // Campos nulos em fotos legadas: mantêm a URL original sem quebrar o catálogo.
    thumbUrl: row.thumb_key ? mediaPath(row.thumb_key, env) : null,
    width: row.width || null, height: row.height || null,
    thumbWidth: row.thumb_width || null, thumbHeight: row.thumb_height || null,
  };
}
export async function propertyImageRows(env, propertyId) {
  if (!mediaEnabled(env)) return [];
  return (await env.DB.prepare(
    'SELECT * FROM property_images WHERE property_id = ? ORDER BY is_cover DESC, position ASC, id ASC'
  ).bind(propertyId).all()).results;
}
export async function propertyImageMap(env) {
  const result = new Map();
  if (!mediaEnabled(env)) return result;
  const rows = (await env.DB.prepare(
    'SELECT * FROM property_images ORDER BY property_id, is_cover DESC, position ASC, id ASC'
  ).all()).results;
  for (const row of rows) {
    if (!result.has(row.property_id)) result.set(row.property_id, []);
    result.get(row.property_id).push(serializeImage(row, env));
  }
  return result;
}
export function withGallery(property, list = [], env) {
  const images = list.map((r) => r && r.url ? r : serializeImage(r, env));
  // Sem galeria R2, nunca renderizar a URL legada nem uma imagem genérica.
  const coverUrl = images.length ? images[0].url : '';
  return {
    ...property,
    ...(Object.hasOwn(property, 'foto_url') ? { foto_url: coverUrl } : { photo_url: coverUrl }),
    images,
    coverImageId: images.length ? images[0].id : null,
  };
}
// Executar após desativar ou remover o registro proprietário. Metadados dos
// demais registros e URLs ainda referenciadas protegem ambos os tamanhos da imagem.
export async function deletePhysicalImages(env, rows) {
  const keys = new Set(rows.flatMap(row => [row.thumb_key, row.object_key]).filter(Boolean));
  const retained = new Set();
  if (!keys.size) return retained;
  if (!mediaEnabled(env)) throw new Error('Armazenamento de mídia indisponível.');
  const reference = env.DB.prepare(`
    SELECT 1 FROM property_images i JOIN properties p ON p.id=i.property_id
    WHERE p.deleted_at IS NULL AND (i.object_key=?1 OR i.thumb_key=?1)
    UNION ALL
    SELECT 1 FROM image_url_aliases a JOIN property_images i ON i.id=a.image_id
      JOIN properties p ON p.id=i.property_id WHERE p.deleted_at IS NULL AND a.old_key=?1
    UNION ALL
    SELECT 1 FROM properties WHERE deleted_at IS NULL AND instr(photo_url,?1)>0
    UNION ALL
    SELECT 1 FROM blog_post_images i JOIN blog_posts p ON p.id=i.post_id WHERE i.object_key=?1 OR i.thumb_key=?1
    UNION ALL
    SELECT 1 FROM blog_posts WHERE instr(corpo_md,?1)>0 OR instr(corpo_html,?1)>0
    LIMIT 1
  `);
  for (const key of keys) {
    if (await reference.bind(key).first()) retained.add(key);
    else await env.MEDIA_BUCKET.delete(key);
  }
  return retained;
}
