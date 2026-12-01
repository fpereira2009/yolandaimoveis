import {optimizeImage} from './image-optimizer.js?v=4.13.0';
import {renderMarkdown} from './blog-markdown.js?v=4.13.0';

const view = document.getElementById('view-blog');
const editor = document.getElementById('blog-editor');
const form = editor.querySelector('form');
const fields = form.elements;
const categoriesDialog = document.getElementById('blog-categories-dialog');
let posts = [], categories = [], images = [], id;
const button = (label, action) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.title = label;
  element.className = 'min-h-[44px] px-3 rounded-xl border border-sand-border text-moss font-bold';
  element.addEventListener('click', action);
  return element;
};
const option = (value,label) => new Option(label,String(value));
function safely(work) {
  return async event => {
    const control = event?.currentTarget;
    if (control?.disabled) return;
    if (control && 'disabled' in control) control.disabled = true;
    try { await work(event); }
    catch (error) { showToast(error.message); }
    finally { if (control && 'disabled' in control) control.disabled = false; }
  };
}
function renderList() {
  const list = view.querySelector('[data-blog-post-list]');
  const filter = view.querySelector('#blog-status').value;
  const rows = posts.filter(post => !filter || filter === post.status);
  list.replaceChildren();
  if (!rows.length) list.textContent = 'Nenhum artigo encontrado.';
  rows.forEach(post => {
    const row = document.createElement('article');
    row.className = 'bg-white rounded-2xl border border-sand-border p-4 space-y-2';
    const title = document.createElement('h3');
    title.className = 'font-heading font-bold text-moss break-words';
    title.textContent = post.titulo;
    const meta = document.createElement('p');
    meta.textContent = post.categoria + ' · ' + post.status;
    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap gap-2';
    const publishing = post.status !== 'publicado';
    actions.append(button('Editar',safely(() => open(post.id))),
      button(publishing ? 'Publicar' : 'Despublicar',safely(async () => {
        await api('/blog-posts/' + post.id,{method:'PATCH',body:{status:publishing ? 'publicado' : 'rascunho'}});
        await load();
      })),button('Excluir',safely(async () => {
        if (!confirm('Excluir artigo? As imagens ficam registradas para remoção manual.')) return;
        await api('/blog-posts/' + post.id,{method:'DELETE'});
        await load();
      })));
    row.append(title,meta,actions);
    list.append(row);
  });
}
async function load() {
  const [articles, groups] = await Promise.all([api('/blog-posts'),api('/blog-categories')]);
  posts = articles.items;
  categories = groups.items;
  renderList();
}
function preview() {
  editor.querySelector('[data-blog-summary-count]').textContent = [...fields.resumo.value].length + ' / 180';
  const container = editor.querySelector('[data-blog-preview]');
  const heading = document.createElement('h3');
  heading.className = 'font-heading text-3xl font-extrabold text-moss';
  heading.textContent = fields.titulo.value;
  const prose = document.createElement('div');
  prose.innerHTML = renderMarkdown(fields.corpo_md.value,new Map(images.map(image => [image.url,image])));
  const cover = images.find(image => image.id === Number(fields.capa_image_id.value));
  container.replaceChildren(heading);
  if (cover) {
    const image = document.createElement('img');
    image.src = cover.url;
    image.alt = fields.capa_alt.value || cover.alt;
    image.className = 'w-full rounded-2xl';
    container.append(image);
  }
  container.append(prose);
}
function gallery(cover) {
  fields.capa_image_id.replaceChildren(option('', 'Selecione a capa'), ...images.map(image => option(image.id,image.alt)));
  fields.capa_image_id.value = cover ?? '';
  fields.library.replaceChildren(option('', 'Selecione uma imagem'), ...images.map(image => option(image.id,image.alt)));
}
async function open(postId) {
  if (!categories.length) await load();
  form.reset();
  id = postId;
  const post = id ? await api('/blog-posts/' + id) : {};
  images = post.images || [];
  fields.categoria_id.replaceChildren(option('', 'Selecione a categoria'), ...categories.map(category => option(category.id,category.nome)));
  for (const name of ['titulo','resumo','corpo_md','capa_alt','categoria_id','seo_title','seo_description','status']) {
    fields[name].value = post[name] ?? (name === 'status' ? 'rascunho' : '');
  }
  fields.destaque.checked = Boolean(post.destaque);
  fields.imoveis_relacionados.value = JSON.parse(post.imoveis_relacionados ?? '[]').join(', ');
  gallery(post.capa_image_id);
  editor.querySelector('[data-upload-hint]').textContent = id && post.status === 'rascunho'
    ? 'Selecione uma imagem JPEG, PNG, WebP ou HEIC.' : 'Salve como rascunho antes de enviar imagens.';
  editor.querySelector('[data-blog-upload]').disabled = !id || post.status !== 'rascunho';
  editor.querySelector('[data-blog-editor-title]').textContent = id ? 'Editar artigo' : 'Novo artigo';
  preview();
  if (!editor.open) editor.showModal();
}
const wrap = (before, after = '', fallback = 'Texto') => {
  const field = fields.corpo_md;
  const chosen = field.value.slice(field.selectionStart,field.selectionEnd) || fallback;
  field.setRangeText(before + chosen + after,field.selectionStart,field.selectionEnd,'end');
  field.focus();
  preview();
};
const tools = [
  ['H2','\n\n## ','\n\n'],['H3','\n\n### ','\n\n'],['Negrito','**','**'],['Itálico','*','*'],
  ['Lista','\n\n- ','\n\n'],['Lista numerada','\n\n1. ','\n\n'],['Citação','\n\n> ','\n\n'],
  ['Link','[','](https://example.com)'],['Tabela','\n\n| Coluna | Valor |\n| --- | --- |\n| ',' | Valor |\n\n'],
];
editor.querySelector('[data-blog-tools]').append(...tools.map(([label,before,after]) => button(label,() => wrap(before,after))),
  button('Inserir imagem',() => {
    const image = images.find(item => item.id === Number(fields.library.value));
    if (!image) return showToast('Selecione uma imagem da biblioteca.');
    const alt = image.alt.replace(/[\[\]\r\n]/g,' ').trim();
    const field = fields.corpo_md;
    field.setRangeText('\n\n![' + alt + '](' + image.url + ')\n\n',field.selectionStart,field.selectionEnd,'end');
    field.focus();
    preview();
  }));
form.addEventListener('input',preview);
form.addEventListener('submit',event => event.preventDefault());
form.addEventListener('submit',safely(async () => {
  const body = Object.fromEntries(['titulo','resumo','corpo_md','capa_alt','seo_title','seo_description','status'].map(key => [key, fields[key].value]));
  Object.assign(body,{categoria_id:Number(fields.categoria_id.value),capa_image_id:Number(fields.capa_image_id.value) || null,
    destaque:fields.destaque.checked,imoveis_relacionados:fields.imoveis_relacionados.value.split(/[\s,]+/).filter(Boolean)});
  await api('/blog-posts' + (id ? '/' + id : ''),{method:id ? 'PATCH' : 'POST',body});
  editor.close();
  await load();
  showToast('Artigo salvo.');
}));
editor.querySelector('[data-blog-upload]').addEventListener('click',safely(async () => {
  const file = fields.image_file.files[0];
  const alt = fields.image_alt.value.trim();
  if (!file || !alt) return showToast('Selecione uma imagem e informe o texto alternativo.');
  const {full,thumb} = await optimizeImage(file);
  const payload = new FormData();
  const extension = full.blob.type === 'image/webp' ? '.webp' : '.jpg';
  payload.set('main',full.blob,'full'+extension);
  payload.set('thumb',thumb.blob,'thumb'+extension);
  for (const [key,value] of Object.entries({width:full.width,height:full.height,thumbWidth:thumb.width,thumbHeight:thumb.height})) {
    payload.set(key,String(value));
  }
  const params = new URLSearchParams({alt,legenda:fields.image_caption.value});
  const response = await fetch('/api/media/blog/' + id + '/images?' + params,{method:'PUT',credentials:'same-origin',body:payload});
  const payloadResult = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payloadResult.error || 'Falha ao enviar imagem.');
  const cover = fields.capa_image_id.value || payloadResult.item.id;
  images.push(payloadResult.item);
  gallery(cover);
  if (!fields.capa_alt.value) fields.capa_alt.value = alt;
  fields.image_file.value = fields.image_alt.value = fields.image_caption.value = '';
  preview();
  showToast('Imagem enviada. Salve para definir a capa.');
}));

function renderCategories() {
  const wrapper = categoriesDialog.querySelector('[data-blog-category-list]');
  wrapper.replaceChildren();
  categories.forEach(category => {
    const row = document.createElement('div');
    row.className = 'border-b border-sand-border py-3 space-y-2';
    const name = document.createElement('input');
    name.value = category.nome;
    name.title = 'Nome da categoria';
    name.setAttribute('aria-label',name.title);
    name.className = 'min-h-[44px] border border-sand-border rounded-xl px-3 w-full';
    const move = document.createElement('select');
    move.title = 'Mover artigos para outra categoria';
    move.setAttribute('aria-label',move.title);
    move.className = name.className;
    move.append(option('', 'Mover artigos para…'),...categories.filter(item => item.id !== category.id).map(item => option(item.id,item.nome)));
    const count = document.createElement('p');
    count.textContent = category.artigos + ' artigo(s)';
    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap gap-2';
    const refresh = async () => {await load();renderCategories();};
    actions.append(button('Salvar nome',safely(async () => {
      await api('/blog-categories/' + category.id,{method:'PATCH',body:{nome:name.value}});
      await refresh();
    })),button('Excluir categoria',safely(async () => {
      if (!confirm('Excluir esta categoria?')) return;
      await api('/blog-categories/' + category.id + (move.value ? '?mover_para=' + move.value : ''),{method:'DELETE'});
      await refresh();
    })));
    row.append(name,count);
    if (category.artigos) row.append(move);
    row.append(actions);
    wrapper.append(row);
  });
}
categoriesDialog.querySelector('form').addEventListener('submit', event => event.preventDefault());
categoriesDialog.querySelector('form').addEventListener('submit',safely(async event => {
  const input = event.target.elements.nome;
  await api('/blog-categories',{method:'POST',body:{nome:input.value}});
  input.value = '';
  await load();
  renderCategories();
}));
view.querySelector('[data-blog-orphans]').closest('details').addEventListener('toggle', safely(async function refresh() {
  const list = view.querySelector('[data-blog-orphans]');
  if (!list.closest('details').open) return;
  const {items} = await api('/media/blog-orphans');
  list.replaceChildren();
  if (!items.length) list.textContent = 'Nenhuma imagem órfã.';
  for (const image of items) {
    const row = document.createElement('div');
    row.className = 'flex flex-wrap items-center gap-2 border-b border-sand-border py-2';
    const label = document.createElement('span');
    label.className = 'break-all';
    label.textContent = image.object_key;
    row.append(label,button('Remover do armazenamento',safely(async () => {
      if (!confirm('Remover permanentemente a imagem órfã do armazenamento?')) return;
      await api('/media/blog-orphans?key=' + encodeURIComponent(image.object_key),{method:'DELETE'});
      await refresh();
    })));
    list.append(row);
  }
}));
view.querySelector('#blog-status').addEventListener('change',renderList);
view.querySelector('[data-blog-categories]').addEventListener('click',safely(async () => {
  await load();renderCategories();categoriesDialog.showModal();
}));
document.querySelectorAll('[data-blog-dialog-close]').forEach(control => control.addEventListener('click',() => control.closest('dialog').close()));
window.loadCrmBlog = safely(load);
window.openNewBlog = safely(() => open());
