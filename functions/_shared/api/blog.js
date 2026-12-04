import {HttpError, json} from './common.js';
import {articleText,renderMarkdown} from '../../../public/js/blog-markdown.js';

export const MIN_ARTICLES = 1;
export const blogImageUrl = key => '/api/media/file/' + key;
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const slugify = value => normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
const validSlug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
const text = (value, max, field, min = 0) => {
  if (typeof value !== 'string' || [...value.trim()].length < min || [...value.trim()].length > max) {
    throw new HttpError(400, field + ' inválido.');
  }
  return value.trim();
};
const idOf = value => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, 'Identificador inválido.');
  return id;
};
const publicFields = 'p.slug,p.titulo,p.resumo,p.capa_alt,p.publicado_em,p.atualizado_em,p.tempo_leitura_min,p.destaque,c.nome AS categoria,c.slug AS categoria_slug,i.object_key,i.thumb_key';
const joined = ' FROM blog_posts p JOIN blog_categories c ON c.id=p.categoria_id JOIN blog_post_images i ON i.id=p.capa_image_id AND i.post_id=p.id';
const display = row => {
  const {object_key, thumb_key, ...post} = row;
  return {...post, capa_url:blogImageUrl(object_key), miniatura_url:blogImageUrl(thumb_key)};
};

export async function publicArticles(env, {limit = 9, offset = 0, category = '', featured = false, exclude = ''} = {}) {
  const sql = 'SELECT ' + publicFields + joined + " WHERE p.status='publicado' AND (?='' OR c.slug=?) AND p.slug<>? ORDER BY " +
    (featured ? 'p.destaque DESC,' : '') + 'p.publicado_em DESC,p.id DESC LIMIT ? OFFSET ?';
  const {results} = await env.DB.prepare(sql).bind(category, category, exclude, limit, offset).all();
  return results.map(display);
}

export async function publicArticle(env, slug) {
  if (!validSlug(slug)) return null;
  const row = await env.DB.prepare('SELECT ' + publicFields +
    ',p.corpo_html,p.seo_title,p.seo_description,p.imoveis_relacionados,i.legenda AS capa_legenda' + joined +
    " WHERE p.status='publicado' AND p.slug=?").bind(slug).first();
  return row ? display(row) : null;
}

async function categories(env, publishedOnly = false) {
  const where = publishedOnly ? " AND p.status='publicado'" : '';
  const having = publishedOnly ? ' HAVING COUNT(p.id)>0' : '';
  const {results} = await env.DB.prepare('SELECT c.*,COUNT(p.id) AS artigos FROM blog_categories c LEFT JOIN blog_posts p ON p.categoria_id=c.id' +
    where + ' GROUP BY c.id' + having + ' ORDER BY c.nome_normalizado').all();
  return results;
}
export const publicCategories = env => categories(env, true);

async function uniqueSlug(env, table, name, id = 0) {
  const base = slugify(name);
  if (!base) throw new HttpError(400, 'Informe ao menos uma letra ou número.');
  let slug = base;
  for (let suffix = 2; await env.DB.prepare('SELECT id FROM ' + table + ' WHERE slug=? AND id<>?').bind(slug, id).first(); suffix++) {
    slug = base + '-' + suffix;
  }
  return slug;
}

async function categoryRoute(env, method, id, body, request) {
  if (method === 'GET' && !id) return json({items:await categories(env)});
  if (method === 'POST' && !id) {
    const nome = text(body.nome, 40, 'Nome da categoria', 3);
    const slug = await uniqueSlug(env, 'blog_categories', nome);
    const row = await env.DB.prepare('INSERT INTO blog_categories(nome,nome_normalizado,slug) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM blog_categories)<30 RETURNING *')
      .bind(nome, normalize(nome), slug).first();
    if (!row) throw new HttpError(409, 'Limite de 30 categorias.');
    return json(row, 201);
  }
  if (!id) throw new HttpError(405, 'Método não permitido.');
  if (method === 'PATCH') {
    const nome = text(body.nome, 40, 'Nome da categoria', 3);
    const row = await env.DB.prepare('UPDATE blog_categories SET nome=?,nome_normalizado=? WHERE id=? RETURNING *').bind(nome, normalize(nome), id).first();
    if (!row) throw new HttpError(404, 'Categoria não encontrada.');
    return json(row);
  }
  if (method === 'DELETE') {
    const move = new URL(request.url).searchParams.get('mover_para');
    const statements = [];
    if (move !== null) {
      const target = idOf(move);
      if (target === id || !await env.DB.prepare('SELECT id FROM blog_categories WHERE id=?').bind(target).first()) {
        throw new HttpError(400, 'Selecione outra categoria válida.');
      }
      statements.push(env.DB.prepare('UPDATE blog_posts SET categoria_id=? WHERE categoria_id=?').bind(target, id));
    }
    statements.push(env.DB.prepare('DELETE FROM blog_categories WHERE id=? AND (SELECT COUNT(*) FROM blog_categories)>1 AND NOT EXISTS (SELECT 1 FROM blog_posts WHERE categoria_id=?) RETURNING id').bind(id, id));
    const result = await env.DB.batch(statements);
    if (!result.at(-1).results.length) throw new HttpError(409, 'Mova os artigos antes de excluir. A última categoria deve ser mantida.');
    return json({ok:true});
  }
  throw new HttpError(405, 'Método não permitido.');
}

export async function postImages(env, id) {
  const {results} = await env.DB.prepare('SELECT * FROM blog_post_images WHERE post_id=? ORDER BY position,id').bind(id).all();
  return results.map(row => ({...row, url:blogImageUrl(row.object_key), thumb_url:blogImageUrl(row.thumb_key)}));
}

async function postRoute(env, method, id, body) {
  if (method === 'GET' && !id) {
    const {results} = await env.DB.prepare('SELECT p.*,c.nome AS categoria FROM blog_posts p JOIN blog_categories c ON c.id=p.categoria_id ORDER BY p.atualizado_em DESC,p.id DESC').all();
    return json({items:results});
  }
  const current = id ? await env.DB.prepare('SELECT * FROM blog_posts WHERE id=?').bind(id).first() : null;
  if (id && !current) throw new HttpError(404, 'Artigo não encontrado.');
  if (method === 'GET' && current) return json({...current, images:await postImages(env, id)});
  if (method === 'DELETE' && current) {
    await env.DB.prepare('DELETE FROM blog_posts WHERE id=?').bind(id).run();
    return json({ok:true});
  }
  if (!(method === 'POST' && !id) && !(method === 'PATCH' && id)) throw new HttpError(405, 'Método não permitido.');
  const input = {...current, ...body};
  const titulo = text(input.titulo, 90, 'Título', 10);
  const resumo = text(input.resumo ?? '', 180, 'Resumo');
  const markdown = text(input.corpo_md ?? '', 100000, 'Conteúdo');
  const capaAlt = text(input.capa_alt ?? '', 180, 'Texto alternativo da capa');
  const category = idOf(input.categoria_id);
  if (!await env.DB.prepare('SELECT id FROM blog_categories WHERE id=?').bind(category).first()) throw new HttpError(400, 'Categoria inexistente.');
  const images = id ? await postImages(env, id) : [];
  const cover = input.capa_image_id == null || input.capa_image_id === '' ? null : idOf(input.capa_image_id);
  if (cover && !images.some(image => image.id === cover)) throw new HttpError(400, 'Selecione uma capa deste artigo.');
  const status = input.status ?? 'rascunho';
  if (!['rascunho','publicado'].includes(status)) throw new HttpError(400, 'Status inválido.');
  const html = renderMarkdown(markdown, new Map(images.map(image => [image.url,image])));
  const usefulText = articleText(html);
  if (status === 'publicado' && (!resumo || !cover || !capaAlt || [...usefulText].length < 300)) {
    throw new HttpError(400, 'Preencha resumo, capa com texto alternativo e conteúdo com no mínimo 300 caracteres.');
  }
  const related = typeof input.imoveis_relacionados === 'string' && !Object.hasOwn(body,'imoveis_relacionados')
    ? JSON.parse(input.imoveis_relacionados) : input.imoveis_relacionados ?? [];
  if (!Array.isArray(related) || related.length > 3 || related.some(code => typeof code !== 'string' || !/^YTI-\d{4}$/.test(code))) {
    throw new HttpError(400, 'Informe até três códigos YTI-####.');
  }
  const slug = current?.publicado_em || current?.titulo === titulo ? current.slug : await uniqueSlug(env, 'blog_posts', titulo, id);
  const now = new Date().toISOString();
  const firstPublication = current?.publicado_em ?? (status === 'publicado' ? now : null);
  const values = [slug,titulo,resumo,markdown,html,cover,capaAlt,category,status,Number(input.destaque === true || input.destaque === 1),
    firstPublication,now,text(input.seo_title ?? '',90,'Título SEO'),text(input.seo_description ?? '',180,'Descrição SEO'),
    Math.max(1, Math.ceil(usefulText.split(/\s+/).filter(Boolean).length / 200)),JSON.stringify([...new Set(related)])];
  const columns = ['slug','titulo','resumo','corpo_md','corpo_html','capa_image_id','capa_alt','categoria_id','status','destaque',
    'publicado_em','atualizado_em','seo_title','seo_description','tempo_leitura_min','imoveis_relacionados'];
  const statement = current
    ? env.DB.prepare('UPDATE blog_posts SET ' + columns.map(column => column + '=?').join(',') + ' WHERE id=? AND atualizado_em=? RETURNING *').bind(...values,id,current.atualizado_em)
    : env.DB.prepare('INSERT INTO blog_posts(' + columns.join(',') + ') VALUES(' + columns.map(() => '?').join(',') + ') RETURNING *').bind(...values);
  const row = await statement.first();
  if (!row) throw new HttpError(409, 'Artigo alterado em outra operação. Recarregue e tente novamente.');
  return json(row, current ? 200 : 201);
}

export function respondBlog(env, resource, id, method, body, request) {
  const numeric = id === undefined ? undefined : idOf(id);
  return resource === 'blog-posts' ? postRoute(env, method, numeric, body) : categoryRoute(env, method, numeric, body, request);
}
