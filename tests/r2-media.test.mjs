// Integração local (sem Cloudflare remota): D1 SQLite real + mock de R2 + Functions.
// node --experimental-sqlite tests/r2-media.test.mjs
import { configureTestAuth, authHeaders } from './helpers/access-fixture.mjs';
import { crmScript, vitrineScript, crmComposite, vitrineComposite, crmHtml, vitrineHtml } from './helpers/source-fixture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { onRequest as main } from '../functions/api/[[route]].js';
import { onRequest as media } from '../functions/api/media/[[path]].js';
import { onRequestGet as propertyPage } from '../functions/imoveis/[slug].js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(':memory:');
for (const name of fs.readdirSync(path.join(root, 'migrations')).filter(n => n.endsWith('.sql')).sort()) {
  db.exec(fs.readFileSync(path.join(root, 'migrations', name), 'utf8'));
}
db.exec('PRAGMA foreign_keys = ON');
class Query {
  constructor(sql, params = []) { this.sql = sql; this.params = params; }
  bind(...params) { return new Query(this.sql, params); }
  async first() { return db.prepare(this.sql).get(...this.params) || null; }
  async all() { return { results: db.prepare(this.sql).all(...this.params) }; }
  async run() { const r = db.prepare(this.sql).run(...this.params); return { meta:{changes:r.changes} }; }
}
const DB = {
  prepare(sql) { return new Query(sql); },
  async batch(queries) {
    const out = [];
    db.exec('BEGIN');
    try {
      for (const q of queries) {
        const stmt = db.prepare(q.sql);
        if (stmt.columns().length) out.push({ results:stmt.all(...q.params) });
        else { const x = stmt.run(...q.params); out.push({results:[], meta:{changes:x.changes}}); }
      }
      db.exec('COMMIT'); return out;
    } catch (err) { db.exec('ROLLBACK'); throw err; }
  },
};
const bucket = new Map();
const R2 = {
  async put(key, bytes, opts) {
    bucket.set(key, { body:bytes, httpMetadata:opts.httpMetadata, httpEtag:'"test-etag"' });
  },
  async get(key) { return bucket.get(key) || null; },
  async delete(key) { bucket.delete(key); },
};
const env = configureTestAuth({DB, MEDIA_BUCKET:R2, MEDIA_ENV:'preview'});
let tests = 0;
const check = (test, message) => { assert.ok(test, message); tests++; };
async function call(handler, method, pathname, data = null, expected = 200, opts = {}) {
  const body = opts.binary ? data : data == null ? undefined : JSON.stringify(data);
  const headers = (body || (handler === main && method !== 'GET')) ? { 'Content-Type':opts.binary ? 'image/webp' : 'application/json', ...(opts.headers || {}) } : (opts.headers || {});
  const request = new Request(`https://preview.example.test/api/${pathname}`, {method, body, headers:{ ...(!opts.unauthenticated ? authHeaders() : {}), ...headers }});
  const params = handler === main ? {route:pathname.split('?')[0].split('/')} : {path:pathname.replace(/^media\//,'').split('/')};
  const response = await handler({request, env:opts.env || env, params});
  const result = (response.headers.get('content-type') || '').includes('json') ? await response.json() : response;
  assert.equal(response.status, expected, `${method} ${pathname}: ${JSON.stringify(result)}`);
  tests++;
  return result;
}
await call(main,'POST','properties',{title:'Apartamento proibido',purpose:'Comprar',neighborhood:'Centro',photo_url:'https://example.org/photo.jpg'},400);
const p = await call(main,'POST','properties',{title:'Apartamento de teste R2', purpose:'Comprar', neighborhood:'Manejo', price:490000,
  description:'## Diferenciais\n\n**Ambientes amplos**\n\n- 3 quartos\n- Varanda'},201);
check(p.code === 'YTI-0001','código imóvel');
check(p.photo_url === '', 'preview não aceita URL de imagem externa');
check(!('legacy_photo_url' in p), 'API preview não expõe campo legado');
check(p.description.includes('**Ambientes amplos**'), 'descrição formatada preservada');
check(p.images.length === 0,'sem fotos inicialmente');
const tinyWebp = Uint8Array.from(Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAgA0JaQAA3AA/vuUAAA=', 'base64'));
const created = [];
for (let i=0;i<10;i++) {
  const r = await call(media,'PUT',`media/properties/${p.code}/images`,tinyWebp,201,{binary:true});
  check(r.images.length === i+1, 'contagem galeria após upload');
  created.push(r.item);
  check(r.item.url.startsWith('/api/media/file/properties/1/'),'URL relativa');
  check(r.item.mimeType === 'image/webp','MIME controlado');
}
check(created[0].cover === true,'primeira imagem capa padrão');
check(created.slice(1).every(i=>!i.cover),'demais sem capa');
check(bucket.size === 10,'dez objetos armazenados');
check(db.prepare('SELECT count(*) AS n FROM property_images').get().n === 10,'dez metadados no D1');
await call(media,'PUT',`media/properties/${p.code}/images`,tinyWebp,409,{binary:true});
check(bucket.size === 10,'limite também protege R2');
await call(media,'PUT',`media/properties/${p.code}/images`,Uint8Array.from([1,2,3]),409,{binary:true});
const mg = await call(media,'GET',`media/properties/${p.code}/images`);
check(mg.images.length === 10, 'listagem autenticada');
await call(media,'PATCH',`media/properties/${p.code}/images/${created[3].id}`,{cover:true});
check(db.prepare('SELECT count(*) AS n FROM property_images WHERE is_cover=1').get().n === 1,'uma capa por imóvel');
check(db.prepare('SELECT id FROM property_images WHERE is_cover=1').get().id === created[3].id,'capa escolhida');
const all = await call(main,'GET','properties');
check(all.items[0].photo_url === created[3].url,'API interna aponta capa R2');
check(!('legacy_photo_url' in all.items[0]), 'sem campo legado no preview');
check(all.items[0].images.length === 10,'API CRM retorna galeria');
const pub = await call(main,'GET','public/properties');
check(pub.items[0].foto_url === created[3].url,'API vitrine aponta capa R2');
check(pub.items[0].images[0].id === created[3].id,'galeria pública tem capa primeiro');
const orderRoute = 'crm/properties/' + p.code + '/images/order';
const order = [created[3], ...created.filter((_, index) => index !== 3)].map(image => image.id);
const newOrder = [order[0], ...order.slice(1).reverse()];
await call(main,'PATCH',orderRoute,{image_ids:[]},400);
await call(main,'PATCH',orderRoute,{image_ids:[order[0],order[0]]},400);
await call(main,'PATCH',orderRoute,{image_ids:order.slice(1)},409);
await call(main,'PATCH',orderRoute,{image_ids:[...order.slice(0,-1),9999]},409);
await call(main,'PATCH',orderRoute,{image_ids:order},401,{unauthenticated:true});
assert.deepEqual((await call(media,'GET',`media/properties/${p.code}/images`)).images.map(image => image.id), order);
const galleryWrite = await call(main,'PATCH',orderRoute,{image_ids:newOrder});
assert.deepEqual(galleryWrite.images.map(({id,position,cover}) => [id,position,cover]),
  newOrder.map((id,index) => [id,index+1,index===0]));
assert.equal(bucket.size,10,'reordenação preserva os objetos no R2');
const editedOrder = await call(main,'PUT','crm/properties/'+p.code,{price:491000,image_ids:order});
assert.equal(editedOrder.price,491000);
assert.deepEqual(editedOrder.images.map(image => image.id),order);
await call(main,'PUT','crm/properties/'+p.code,{price:494000,image_ids:order.slice(1)},409);
assert.equal(db.prepare('SELECT price FROM properties WHERE id=1').get().price,491000);
const publicOrder = (await call(main,'GET','public/properties')).items[0];
assert.deepEqual(publicOrder.images.map(image => image.id),order);
assert.equal(publicOrder.foto_url,created[3].url);
const slug = db.prepare('SELECT slug FROM properties WHERE id=1').get().slug;
const details = await propertyPage({env,params:{slug},request:new Request('https://preview.example.test/imoveis/'+slug)});
assert.equal(details.status,200);
const detailsHtml = await details.text();
assert.equal(detailsHtml.match(/<meta property="og:image" content="([^"]+)"/)?.[1], 'https://preview.example.test'+created[3].url);
const slideImages = [...detailsHtml.matchAll(/data-slide="\d+">(?:<picture[^>]*><source[^>]*>)?<img src="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(slideImages, order.map(id => created.find(image => image.id === id).url));
const file = await call(media,'GET',created[3].url.replace('/api/',''));
check((await file.arrayBuffer()).byteLength === tinyWebp.byteLength,'stream arquivo público');
check(file.headers.get('cache-control').includes('public'),'cache estático');
check(file.headers.get('cache-control')==='public, max-age=31536000, immutable','cache R2 público com URL UUID');

// 4.4.0: fotos de imóveis fora da vitrine exigem autenticação real.
await call(main,'PATCH',`properties/${p.code}`,{status:'Inativo'});
const deniedPrivate = await call(media,'GET',created[3].url.replace('/api/',''),null,404,{unauthenticated:true});
check(!!deniedPrivate.error,'foto de imóvel inativo não fica pública');
const privateFile = await call(media,'GET',created[3].url.replace('/api/',''));
check(privateFile.headers.get('cache-control').includes('no-store'),'foto interna sem cache público');
await call(main,'PATCH',`properties/${p.code}`,{status:'Disponível'});
// Rejeitar extensões enganosas, MIME incorreto e falsos containers WEBP.
const malformedWebp = Uint8Array.from(tinyWebp); malformedWebp[4] ^= 1;
await call(media,'PUT',`media/properties/${p.code}/images`,malformedWebp,409,{binary:true}); // galeria cheia não aceita mais de 10

await call(media,'DELETE',`media/properties/${p.code}/images/${created[3].id}`);
check(bucket.size === 9,'objeto R2 excluído');
check(db.prepare('SELECT count(*) AS n FROM property_images').get().n === 9,'registro D1 excluído');
check(db.prepare('SELECT count(*) AS n FROM property_images WHERE is_cover=1').get().n === 1,'capa realocada');
assert.deepEqual(db.prepare('SELECT position FROM property_images ORDER BY position').all().map(row => row.position),
  Array.from({length:9}, (_,index) => index+1));
await call(media,'GET',created[3].url.replace('/api/',''),null,404);
await call(media,'PUT',`media/properties/${p.code}/images`,Uint8Array.from([1,2,3]),415,{binary:true});

const forgedWebp = Uint8Array.from(tinyWebp); forgedWebp[4] ^= 1;
await call(media,'PUT',`media/properties/${p.code}/images`,forgedWebp,415,{binary:true});
await call(media,'PUT',`media/properties/${p.code}/images`,tinyWebp,403,{binary:true,headers:{'Sec-Fetch-Site':'cross-site'}});

check(bucket.size === 9,'upload inválido não armazenado');
const wrongOrigin = await call(media,'PATCH',`media/properties/${p.code}/images/${created[4].id}`,{cover:true},403,{headers:{Origin:'https://evil.example'}});
check(!!wrongOrigin.error,'origem externa bloqueada');
await call(media,'GET',`media/properties/${p.code}/images`,null,401,{unauthenticated:true});
const prodGallery = await call(media,'GET',`media/properties/${p.code}/images`,null,200,{env:{...env,MEDIA_ENV:'production'}});
check(prodGallery.images.length===9,'produção consulta mesma galeria R2 via binding');
await call(media,'GET',`media/properties/${p.code}/images`,null,503,{env:{...env,MEDIA_ENV:undefined}});
check(db.prepare('PRAGMA foreign_key_check').all().length===0,'FK íntegra');
// Atualização de valor/status não apaga galeria.
const patch = await call(main,'PATCH',`properties/${p.code}`,{price:420000});
check(patch.images.length===9,'PATCH existente preserva imagens');
check(patch.price===420000,'PATCH mantém dados do imóvel');
// Exclui o imóvel por operação existente: soft-delete + metadados D1 + objetos R2.
const removed = await call(main,'DELETE',`properties/${p.code}`);
check(removed.imagesRemoved===9,'exclusão limpa imagens vinculadas');
check(bucket.size===0,'R2 sem imagens órfãs após exclusão');
check(db.prepare('SELECT count(*) AS n FROM property_images').get().n===0,'D1 sem metadados órfãos');
check(!!db.prepare('SELECT deleted_at FROM properties WHERE id=1').get().deleted_at,'exclusão lógica preservada');
check((await call(main,'GET','public/properties')).items.length===0,'imóvel excluído fora da vitrine');
// URLs de fotos legadas não são usadas em nenhum ambiente.
const legacy = await call(main,'POST','properties',{title:'Casa de teste legada',purpose:'Comprar',neighborhood:'Centro'},201);
db.prepare('UPDATE properties SET photo_url=? WHERE id=?').run('https://x.example.org/a.jpg',2);
const previewPublic = await call(main,'GET','public/properties');
check(previewPublic.items[0].foto_url==='', 'preview não utiliza links legados');
check(previewPublic.items[0].images.length===0, 'sem galeria nova');
const prodPublic = await call(main,'GET','public/properties',null,200,{env:{...env,MEDIA_ENV:'production'}});
check(prodPublic.items[0].foto_url==='', 'produção também oculta URLs antigas');
check(prodPublic.items[0].images.length===0, 'produção sem R2 não inventa foto');
await call(main,'PATCH',`properties/${legacy.code}`,{photo_url:'https://x.example.org/alterada.jpg'},400,{env:{...env,MEDIA_ENV:'production'}});
await call(main,'PATCH',`properties/${legacy.code}`,{photo_url:'https://x.example.org/alterada.jpg'},400);
await call(main,'POST','properties/import',{rows:[]},404);
await call(main,'GET','export/leads',null,404);
check(legacy.code==='YTI-0002','sequência códigos');
// Falha temporária R2: exclusão marca imóvel removido, preserva dados para retry e limpa depois.
const tmp = await call(main,'POST','properties',{title:'Imóvel falha transitória',purpose:'Comprar',neighborhood:'Centro'},201);
const tmpPhoto = await call(media,'PUT',`media/properties/${tmp.code}/images`,tinyWebp,201,{binary:true});
const oldDelete = R2.delete;
let failing = true;
R2.delete = async key => { if (failing) throw Error('Falha R2 simulada'); return oldDelete(key); };
await call(main,'DELETE',`properties/${tmp.code}`,null,503);
check(!!db.prepare('SELECT deleted_at FROM properties WHERE id=?').get(3).deleted_at,'falha R2 mantém soft delete');
check(db.prepare('SELECT count(*) AS n FROM property_images WHERE property_id=?').get(3).n===1,'metadado preservado para retry');
check(bucket.size===1,'objeto existe até retry');
failing = false;
await call(main,'DELETE',`properties/${tmp.code}`);
check(bucket.size===0,'retry apaga objeto');
check(db.prepare('SELECT count(*) AS n FROM property_images WHERE property_id=?').get(3).n===0,'retry apaga metadado');
R2.delete = oldDelete;
// Corrida de upload com exclusão: INSERT condicional evita objeto órfão.
const race = await call(main,'POST','properties',{title:'Imóvel disputa upload',purpose:'Comprar',neighborhood:'Centro'},201);
const originalPut = R2.put;
R2.put = async (...args) => {
  await originalPut(...args);
  db.prepare('UPDATE properties SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(),4);
};
await call(media,'PUT',`media/properties/${race.code}/images`,tinyWebp,409,{binary:true});
check(bucket.size===0,'compensação R2 em corrida de exclusão');
check(db.prepare('SELECT count(*) AS n FROM property_images WHERE property_id=4').get().n===0,'sem metadado após corrida');
R2.put = originalPut;
// Guardião do banco (independente da API) impede a 11ª foto.
const now=new Date().toISOString();
for(let i=0;i<10;i++) db.prepare('INSERT INTO property_images (property_id,object_key,content_type,size_bytes,position,is_cover,created_at) VALUES (?,?,?,?,?,?,?)').run(2,`test-${String(i).padStart(10,'0')}`,'image/jpeg',100,i,i===0?1:0,now);
assert.throws(()=>db.prepare('INSERT INTO property_images (property_id,object_key,content_type,size_bytes,position,created_at) VALUES (?,?,?,?,?,?)').run(2,'test-999999999','image/jpeg',100,10,now),/Limite de 10 fotos/);
tests++;
// Cada HTML permanece com handlers e os controles novos.
const crm=crmComposite;
const site=vitrineComposite;
for(const token of ['id="prop-files"','id="prop-gallery-editor"','selectPropertyPhotos(event)','optimizePropertyPhoto(file)','sendPropertyImage(code, optimized)','data-photo-action="cover"','removePropertyImage(id)','onsubmit="handleSaveProperty(event)"']) check(crm.includes(token),`CRM mantém ${token}`);
for(const token of ['window.movePropertyGallery = movePropertyGallery','id="property-gallery-swipe"','function movePropertyGallery(step)','property-gallery-counter','touchstart','touchend','movePropertyGallery(-1)','movePropertyGallery(1)']) check(site.includes(token),`vitrine mantém ${token}`);
check(!crm.includes('id="prop-photo"'), 'entrada URL removida do CRM');
check(!crm.includes('previewPropPhoto()'), 'pré-visualização legada removida');
check(!crm.includes("photo_url: g('prop-photo')"), 'payload CRM usa somente R2');
check(!crm.includes("col(r, ['foto_url', 'foto', 'imagem'])"), 'importação CSV sem URL');
for(const token of ['id="prop-description-editor"','pastePropertyDescription(event)','formatPropertyDescription(command)','syncPropertyDescription()']) check(crm.includes(token),`Editor: ${token}`);
for(const token of ['function togglePropertyZoom(clientX, clientY)', 'function attachPropertyImageGestures(area)', 'resetPropertyZoom()', 'YolandaDescription.toHtml(prop.descricao, {legacyHtml:true})', 'touchmove']) check(site.includes(token),`Site 4.3.1: ${token}`);
const moduleText = fs.readFileSync(path.join(root,'public/js/property-description.js'),'utf8');
const context = {globalThis:{}};
vm.runInNewContext(moduleText, context);
const render = context.globalThis.YolandaDescription.toHtml;
const good = render('## Destaques\n\n**Piscina**\n\n- Jardim\n- Varanda\n\n1. Visite\n2. Negocie');
check(good.includes('<h4>Destaques</h4>'),'título renderizado');
check(good.includes('<strong>Piscina</strong>'),'negrito renderizado');
check(good.includes('<ul><li>Jardim</li><li>Varanda</li></ul>'),'lista com marcadores');
check(good.includes('<ol><li>Visite</li><li>Negocie</li></ol>'),'lista numerada');
check(render('<script>alert(1)</script>').includes('&lt;script&gt;'),'HTML ativo escapado');
check(!render('<img src=x>').includes('<img'), 'tags img não são interpretadas');

for (const file of [crm, site]) {
  // Extrai os scripts inline do HTML.
  // Ignora scripts externos e dados estruturados Schema.org.
  const executableScripts = [
    ...file.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)
  ]
    .filter(([, attributes]) => {
      // Scripts externos possuem arquivo próprio.
      if (/\bsrc\s*=/.test(attributes)) return false;

      // JSON-LD não é JavaScript executável.
      if (/\btype\s*=\s*["']?application\/ld\+json\b/i.test(attributes)) {
        return false;
      }

      return true;
    })
    .map(([, , content]) => content);

  // Valida somente a sintaxe dos scripts JavaScript.
  for (const code of executableScripts) {
    new vm.Script(code);
  }
}
console.log(`PASSOU: ${tests} verificações de mídia R2/galeria, CRUD, limite 10, auth, preview/produção e compatibilidade.`);

const categories = await call(main,'GET','blog-categories');
assert.equal(categories.items.length,6);
await call(main,'GET','blog-posts',null,401,{unauthenticated:true});
await call(main,'POST','blog-categories',{nome:'DOCUMENTAÇAO'},409);
const category = await call(main,'POST','blog-categories',{nome:'Guias locais'},201);
const rename = await call(main,'PATCH','blog-categories/'+category.id,{nome:'Guias de imóveis'});
assert.equal(rename.slug,category.slug);
const draft = await call(main,'POST','blog-posts',{titulo:'Guia sintético de compra',categoria_id:category.id},201);
const body = new FormData();
body.set('main',new Blob([tinyWebp],{type:'image/webp'}),'full.webp');
body.set('thumb',new Blob([tinyWebp],{type:'image/webp'}),'thumb.webp');
for (const key of ['width','height','thumbWidth','thumbHeight']) body.set(key,'1');
const uploaded = await media({env,params:{path:['blog',String(draft.id),'images']},request:new Request(
  'https://preview.example.test/api/media/blog/'+draft.id+'/images?alt=Imagem+sint%C3%A9tica&legenda=Legenda',
  {method:'PUT',headers:authHeaders(),body})});
const upload = await uploaded.json();
assert.equal(uploaded.status,201, JSON.stringify(upload));
assert.match(upload.item.url,/^\/api\/media\/file\/blog\/\d+\/[a-f0-9-]+\.webp$/);
const delivery = authenticated => media({env,params:{path:upload.item.url.split('/').slice(3)},request:new Request(
  'https://preview.example.test'+upload.item.url,{headers:authenticated ? authHeaders() : {}})});
assert.equal((await delivery(false)).status,404);
assert.match((await delivery(true)).headers.get('cache-control'),/private/);
env.ASSETS = {fetch: async () => new Response(fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8'))};
const {articlePage,archivePage,listPage} = await import('../functions/_shared/blog-pages.js');
const {onRequestGet: articles} = await import('../functions/api/artigos.js');
const {onRequestGet: sitemap} = await import('../functions/sitemap.xml.js');
assert.equal((await articlePage({env,params:{slug:draft.slug}})).status,404);
await call(main,'PATCH','blog-posts/'+draft.id,{status:'publicado'},400);
await call(main,'PATCH','blog-posts/'+draft.id,{status:'publicado',resumo:'Resumo sintético',capa_image_id:upload.item.id,capa_alt:'Capa sintética',corpo_md:'[Texto](/'+ 'a'.repeat(320)+')'},400);
const markdown = '## Guia local\n\nTexto sintético. '.repeat(24) +
  '\n\n<script>inofensivo</script> [inválido](javascript:alert) ![externa](https://example.invalid/a.jpg)\n\n![Imagem]('+upload.item.url+')';
const published = await call(main,'PATCH','blog-posts/'+draft.id,{status:'publicado',resumo:'Resumo sintético',
  capa_image_id:upload.item.id,capa_alt:'Capa sintética',corpo_md:markdown});
assert.match(published.corpo_html,/&lt;script&gt;/);
assert.doesNotMatch(published.corpo_html,/<script|href="javascript:|src="https:/);
assert.match(published.corpo_html, /<figure><img/);
assert.match((await delivery(false)).headers.get('cache-control'),/immutable/);
const article = await articlePage({env,params:{slug:draft.slug}});
assert.equal(article.status,200);
const articleHtml = await article.text();
const shareHref = articleHtml.match(/data-blog-share="whatsapp" href="([^"]+)"/)?.[1];
const contactHref = articleHtml.match(/data-blog-cta href="([^"]+)"/)?.[1];
const canonicalUrl = 'https://yolandaimoveis.com.br/blog/' + draft.slug;
const shareMessage = `Olha este artigo do blog da Yolanda Imóveis: "${draft.titulo}" — ${canonicalUrl}`;
assert.equal(shareHref, 'https://api.whatsapp.com/send?text=' + encodeURIComponent(shareMessage));
assert.doesNotMatch(shareHref, /5524999040775/);
assert.match(contactHref, /^https:\/\/wa\.me\/5524999040775\?text=/);
assert.match(articleHtml, /BlogPosting/);
assert.match(articleHtml, /<h1 class="[^"]*font-heading[^"]*text-2xl sm:text-3xl/);
assert.match(articleHtml, /class="blog-prose prose-yolanda"/);
assert.match(article.headers.get('x-robots-tag'),/noindex/);
const listHtml = await (await listPage({env,request:new Request('http://localhost/blog')})).text();
assert.match(listHtml, /Guia sintético de compra/);
assert.doesNotMatch(listHtml,/href="\/blog\/arquivo"/);
const emptyArchive = await archivePage({env,request:new Request('http://localhost/blog/arquivo')});
assert.equal(emptyArchive.status,302);
assert.equal(emptyArchive.headers.get('location'),'http://localhost/blog');
for (const html of [listHtml,articleHtml]) {
  assert.match(html, /Inter:wght@400;500;600;700&amp;family=Plus\+Jakarta\+Sans:wght@600;700;800/);
  assert.match(html, /<body class="bg-sand text-charcoal font-sans text-base leading-relaxed public-blog"/);
  assert.match(html, /<main class="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl/);
  assert.match(html, /<link rel="canonical"/);
}
assert.match(listHtml, /<h1 class="[^"]*font-heading[^"]*text-vitrine-hero/);
assert.equal((await (await articles({env,request:new Request('http://localhost/api/artigos?limit=6')})).json()).items.length,1);
await call(main,'GET','blog',null,401,{unauthenticated:true});
assert.deepEqual((await call(main,'GET','blog')).items.map(item=>item.id),[draft.id]);
assert.deepEqual((await call(main,'GET','public/blog?limit=6',null,200,{unauthenticated:true})).items.map(item=>item.slug),[draft.slug]);
const production = {...env,MEDIA_ENV:'production'};
assert.match(await (await sitemap({env:production})).text(), new RegExp('/blog/'+draft.slug));
await call(main,'DELETE','blog-categories/'+category.id,null,409);
await call(main,'DELETE','blog-categories/'+category.id+'?mover_para=1',null,200);
const imagePath = ['blog',String(draft.id),'images',String(upload.item.id)];
const changeImage = (method, body) => {
  const headers = new Headers(authHeaders());
  if (body) headers.set('Content-Type','application/json');
  return media({env,params:{path:imagePath},request:new Request('https://preview.example.test/api/media/'+imagePath.join('/'),{method,headers,body:body ? JSON.stringify(body) : undefined})});
};
const renamedImage = await changeImage('PATCH',{alt:'Nome atualizado da foto',legenda:'Legenda atualizada'});
assert.equal(renamedImage.status,200);
const editedArticle = await (await articlePage({env,params:{slug:draft.slug}})).text();
assert.match(editedArticle,/alt="Nome atualizado da foto"/);
assert.match(editedArticle,/<figcaption[^>]*>Legenda atualizada/);
const removedImage = await changeImage('DELETE');
assert.equal(removedImage.status,200);
assert.equal((await removedImage.json()).status,'rascunho');
const detached = db.prepare('SELECT capa_image_id,capa_alt,corpo_md,corpo_html FROM blog_posts WHERE id=?').get(draft.id);
assert.equal(detached.capa_image_id,null);
assert.equal(detached.capa_alt,'');
assert.ok(!detached.corpo_md.includes(upload.item.url) && !detached.corpo_html.includes(upload.item.url));
assert.equal((await changeImage('DELETE')).status,404);
assert.equal((await articlePage({env,params:{slug:draft.slug}})).status,404);
assert.doesNotMatch(await (await sitemap({env:production})).text(), new RegExp('/blog/'+draft.slug));
const sharedBlogKey=upload.item.url.slice('/api/media/file/'.length);
db.prepare('UPDATE properties SET photo_url=? WHERE id=2').run(upload.item.url);
const keysBefore = bucket.size;
await call(main,'DELETE','blog-posts/'+draft.id);
assert.equal(bucket.size,keysBefore-1);
assert.ok(bucket.has(sharedBlogKey),'referência de imóvel ativo preservada');
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blog_orphan_images').get().n,1);
await call(media,'DELETE','media/blog-orphans',null,404);
db.prepare("UPDATE properties SET photo_url='' WHERE id=2").run();
R2.delete=async()=>{throw new Error('Falha sintética no R2');};
await call(main,'DELETE','blog-posts/'+draft.id,null,503);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blog_orphan_images').get().n,1);
R2.delete=oldDelete;
await call(main,'DELETE','blog-posts/'+draft.id);
assert.equal(bucket.size,keysBefore-2);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blog_orphan_images').get().n,0);

const attached=await call(main,'POST','blog-posts',{titulo:'Artigo sintético com mídia anexada',categoria_id:1},201);
const attachedUpload=await media({env,params:{path:['blog',String(attached.id),'images']},request:new Request(
  'https://preview.example.test/api/media/blog/'+attached.id+'/images?alt=Imagem+sint%C3%A9tica',
  {method:'PUT',headers:authHeaders(),body})});
assert.equal(attachedUpload.status,201);
const attachedImage=(await attachedUpload.json()).item;
const attachedKey=attachedImage.url.slice('/api/media/file/'.length);
const attachedThumb=attachedImage.thumb_url.slice('/api/media/file/'.length);
assert.ok(bucket.has(attachedKey)&&bucket.has(attachedThumb));
await call(main,'DELETE','blog-posts/'+attached.id);
assert.ok(!bucket.has(attachedKey)&&!bucket.has(attachedThumb));
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blog_orphan_images').get().n,0);

const owned=await call(main,'POST','properties',{title:'Imóvel com mídia reutilizada',purpose:'Comprar',neighborhood:'Centro'},201);
const ownedImage=await call(media,'PUT','media/properties/'+owned.code+'/images',tinyWebp,201,{binary:true});
const ownedUrl=ownedImage.images[0].url;
db.prepare('UPDATE properties SET photo_url=? WHERE id=2').run(ownedUrl);
await call(main,'DELETE','properties/'+owned.code);
assert.ok(bucket.has(ownedUrl.slice('/api/media/file/'.length)),'a referência ao objeto por outro imóvel o protegeu');
assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);


// Synthetic publication queue and archive. No real media operations are required.
const queueInsert = db.prepare("INSERT INTO blog_posts (slug,titulo,resumo,corpo_md,corpo_html,capa_alt,categoria_id,status,destaque,publicado_em,fila_em,atualizado_em) VALUES (?,?,?,?,?,'Capa sintética',1,?,?,?,?,?) RETURNING id");
const imageInsert = db.prepare("INSERT INTO blog_post_images (post_id,object_key,thumb_key,content_type,size_bytes,position,width,height,thumb_width,thumb_height,alt) VALUES (?,?,?,'image/webp',100,0,640,480,480,360,'Capa sintética') RETURNING id");
const initialDate = '2026-01-01T00:00:00.000Z';
function queueSeed(index,state) {
  const date = state==='publicado' ? initialDate : null;
  const {id} = queueInsert.get('fila-'+index,'Avaliação sintética '+index,'Resumo de operação sintética',published.corpo_md,published.corpo_html,state,1,date,date,initialDate);
  const {id:cover} = imageInsert.get(id,'blog/'+id+'/test.webp','blog/'+id+'/test-thumb.webp');
  db.prepare('UPDATE blog_posts SET capa_image_id=? WHERE id=?').run(cover,id);
  return id;
}
const activeIds = Array.from({length:9},(_,i)=>queueSeed(i+1,'publicado'));
const tenth = queueSeed(10,'rascunho');
const overflow = await call(main,'PATCH','blog-posts/'+tenth,{status:'publicado'});
assert.deepEqual(overflow.arquivados_automaticamente.map(item=>item.id),[activeIds[0]]);
const firstArchived = (await call(main,'GET','blog-posts/'+activeIds[0]));
assert.equal(firstArchived.arquivado_motivo,'automatico');
assert.equal(firstArchived.atualizado_em,initialDate);
assert.equal((await articlePage({env,params:{slug:firstArchived.slug}})).status,200);
assert.match(await (await sitemap({env:production})).text(),/\/blog\/fila-1</);
assert.ok(!(await call(main,'GET','public/blog')).items.some(item=>item.slug==='fila-1'));
const archivedVariant = await archivePage({env:production,request:new Request('https://preview.example.test/blog/arquivo?arq_q=avaliacao&arq_cat=compra&arq_de=2026-01-01&arq_ate=2026-01-01')});
assert.equal(archivedVariant.headers.get('x-robots-tag'),'noindex, follow');
const archivedHtml = await archivedVariant.text();
const activeListing = await (await listPage({env,request:new Request('http://localhost/blog')})).text();
assert.match(activeListing,/href="\/blog\/arquivo">Ver artigos arquivados \(1\)/);
assert.doesNotMatch(activeListing,/id="arquivo"|href="\/blog\/fila-1"/);
const oldFilter = await listPage({env,request:new Request('http://localhost/blog?arq_q=avaliacao')});
assert.equal(oldFilter.status,302);
assert.match(oldFilter.headers.get('location'),/\/blog\/arquivo\?arq_q=avaliacao#arquivo$/);
assert.match(archivedHtml,/<link rel="canonical" href="https:\/\/yolandaimoveis\.com\.br\/blog\/arquivo">/);
assert.match(archivedHtml,/<a[^>]*href="\/blog\/fila-1"[^>]*data-blog-origin="arquivo"/);
assert.equal((await listPage({env,request:new Request('http://localhost/blog?page=2')})).status,404);
const editedArchived = await call(main,'PATCH','blog-posts/'+activeIds[0],{resumo:'Resumo revisado'});
assert.equal(editedArchived.arquivado_em,firstArchived.arquivado_em);
const requeued = await call(main,'PATCH','blog-posts/'+activeIds[0],{acao:'republicar'});
assert.equal(requeued.arquivado_em,null);
assert.equal(requeued.publicado_em,initialDate);
assert.equal(requeued.atualizado_em,editedArchived.atualizado_em);
assert.deepEqual(requeued.arquivados_automaticamente.map(item=>item.id),[activeIds[1]]);
assert.equal((await call(main,'GET','public/blog')).items[0].slug,'fila-1');
const manual = await call(main,'PATCH','blog-posts/'+tenth,{acao:'arquivar'});
assert.equal(manual.arquivado_motivo,'manual');
const draftAgain = await call(main,'PATCH','blog-posts/'+tenth,{status:'rascunho'});
assert.equal(draftAgain.arquivado_em,null);
assert.equal((await articlePage({env,params:{slug:manual.slug}})).status,404);
await call(main,'PATCH','blog-posts/'+tenth,{status:'publicado'});
const allActive = db.prepare("SELECT id FROM blog_posts WHERE status='publicado' AND arquivado_em IS NULL ORDER BY id").all();
for (const {id} of allActive.slice(0,-1)) await call(main,'PATCH','blog-posts/'+id,{acao:'arquivar'});
const last = await call(main,'PATCH','blog-posts/'+allActive.at(-1).id,{acao:'arquivar'},409);
assert.equal(last.error,'Mantenha ao menos um artigo ativo.');
const archiveTwo = await (await archivePage({env,request:new Request('http://localhost/blog/arquivo?arq_q=avaliação&arq_page=2')})).text();
assert.match(archiveTwo,/Página 2 de 2/);
assert.ok((archiveTwo.match(/data-blog-origin="arquivo"/g)||[]).length<6);
assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
