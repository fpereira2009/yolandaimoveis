import {optimizeImage} from './image-optimizer.js?v=4.13.0';
import {clipboardMarkdown} from './blog-paste.js?v=4.13.0';
import {renderMarkdown} from './blog-markdown.js?v=4.13.0';

const view = document.getElementById('view-blog');
const editor = document.getElementById('blog-editor');
const form = editor.querySelector('form');
const fields = form.elements;
const categoriesDialog = document.getElementById('blog-categories-dialog');
const upload = document.getElementById('blog-upload-dialog');
const uploadForm = upload.querySelector('form');
let posts = [], categories = [], images = [], properties = [], related = [], id, status, customSeo;
const seoFields = {seo_title:'titulo', seo_description:'resumo'};
const editToggle = editor.querySelector('[data-blog-edit]');
function editing(enabled) {
  editor.querySelector('[data-blog-fields]').disabled = !enabled;
  form.querySelectorAll('button[type=submit]').forEach(control => {control.disabled = !enabled;});
  editToggle.setAttribute('aria-pressed',String(enabled));
}
editToggle.addEventListener('click', () => {
  const enabled = editToggle.getAttribute('aria-pressed') === 'false';
  editing(enabled);
  if (enabled) fields.titulo.focus();
});
function updateStatus() {
  const canUpload = id && status === 'rascunho';
  editor.querySelector('[data-blog-upload-open]').disabled = !canUpload;
  editor.querySelector('[data-upload-hint]').textContent = canUpload ? '' : 'Salve como rascunho antes de enviar imagens.';
  editor.querySelector('[data-blog-publish]').textContent = status === 'publicado' ? 'Despublicar' : 'Publicar';
}
function renderAssociations() {
  const name = property => [property.code, property.title, property.neighborhood].filter(Boolean).join(' · ');
  fields.property.replaceChildren(option('', 'Selecione um imóvel'), ...properties
    .filter(property => !related.includes(property.code)).map(property => option(property.code,name(property))));
  fields.property.disabled = related.length >= 3;
  editor.querySelector('[data-blog-properties]').replaceChildren(...related.map(code => {
    const item = document.createElement('li');
    item.className = 'flex flex-wrap items-center justify-between gap-2';
    const property = properties.find(item => item.code === code);
    item.append(property ? name(property) : code, button('Remover ' + code, () => {
      related = related.filter(item => item !== code);
      renderAssociations();
      fields.property.focus();
    }));
    return item;
  }));
}
fields.property.addEventListener('change', () => {
  if (!fields.property.value || related.length >= 3) return;
  related.push(fields.property.value);
  renderAssociations();
});
const button = (label, action) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.title = label;
  element.className = 'min-h-[44px] px-3 rounded-xl border border-sand-border text-moss font-heading font-bold hover:bg-moss hover:text-white';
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
    row.className = 'bg-white rounded-2xl border border-sand-border shadow-card p-4 space-y-2';
    const title = document.createElement('h3');
    title.className = 'font-heading font-bold text-moss break-words';
    title.textContent = post.titulo;
    const meta = document.createElement('p');
    meta.className = 'flex flex-wrap gap-2 text-xs';
    for (const text of [post.categoria, post.status === 'publicado' ? 'Publicado' : 'Rascunho']) {
      const pill = document.createElement('span');
      pill.className = 'rounded-lg bg-sand border border-sand-border px-2 py-1 font-semibold text-moss';
      pill.textContent = text;
      meta.append(pill);
    }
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
  editor.querySelector('[data-blog-library]').replaceChildren(...images.map(image => {
    const item = document.createElement('li');
    item.className = 'flex flex-wrap items-center justify-between gap-2';
    item.append([image.alt,image.legenda].filter(Boolean).join(' · '), button('Usar como capa', () => {
      fields.capa_image_id.value = image.id;
      fields.capa_alt.value = image.alt;
      preview();
    }));
    return item;
  }));
  upload.querySelector('[data-upload-count]').textContent = 'Imagens carregadas: ' + images.length + ' de 20';
  uploadForm.querySelector('button[type=submit]').disabled = images.length >= 20;
}
async function open(postId) {
  if (!categories.length) await load();
  form.reset();
  id = postId;
  const [post, listing] = await Promise.all([id ? api('/blog-posts/' + id) : {}, api('/properties')]);
  properties = listing.items.filter(property => /^YTI-\d{4}$/.test(property.code));
  status = post.status || 'rascunho';
  customSeo = new Set();
  images = post.images || [];
  fields.categoria_id.replaceChildren(option('', 'Selecione a categoria'), ...categories.map(category => option(category.id,category.nome)));
  for (const name of ['titulo','resumo','corpo_md','capa_alt','categoria_id']) {
    fields[name].value = post[name] ?? '';
  }
  fields.destaque.checked = Boolean(post.destaque);
  for (const [seo, source] of Object.entries(seoFields)) {
    fields[seo].value = post[seo] || fields[source].value;
    if (post[seo] && post[seo] !== fields[source].value) customSeo.add(seo);
  }
  related = JSON.parse(post.imoveis_relacionados ?? '[]');
  renderAssociations();
  gallery(post.capa_image_id);
  editing(!id);
  updateStatus();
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
  ['heading-2','H2','\n\n## ','\n\n'],['heading-3','H3','\n\n### ','\n\n'],
  ['bold','Negrito','**','**'],['italic','Itálico','*','*'],
  ['list','Lista com marcadores','\n\n- ','\n\n'],['list-ordered','Lista numerada','\n\n1. ','\n\n'],
  ['quote','Citação','\n\n> ','\n\n'],['link','Link','[','](https://example.com)'],
  ['table','Tabela','\n\n| Coluna | Valor |\n| --- | --- |\n| ',' | Valor |\n\n'],
];
function tool(icon, label, action) {
  const control = button(label,action);
  control.setAttribute('aria-label',label);
  control.classList.add('min-w-[44px]');
  control.innerHTML = '<i data-lucide="' + icon + '" class="w-4 h-4" aria-hidden="true"></i>';
  return control;
}
function insertImage() {
  const image = images.find(item => item.id === Number(fields.library.value));
  if (!image) return showToast('Selecione uma imagem da biblioteca.');
  const alt = image.alt.replace(/[\[\]\r\n]/g,' ').trim();
  const field = fields.corpo_md;
  field.setRangeText('\n\n![' + alt + '](' + image.url + ')\n\n',field.selectionStart,field.selectionEnd,'end');
  field.focus();
  preview();
}
const library = document.createElement('label');
library.className = 'flex flex-col min-w-0 text-xs';
library.textContent = 'Biblioteca de Imagens';
const selection = document.createElement('select');
selection.name = 'library';
selection.className = 'min-h-[44px] w-full max-w-48 rounded-xl border border-sand-border px-2';
library.append(selection);
const insertion = document.createElement('div');
insertion.className = 'flex items-end gap-2 min-w-0';
insertion.append(tool('image','Inserir Imagem',insertImage),library);
editor.querySelector('[data-blog-tools]').append(...tools.map(([icon,label,before,after]) => tool(icon,label,() => wrap(before,after))),insertion);
window.lucide?.createIcons();
fields.corpo_md.addEventListener('paste', event => {
  const html = event.clipboardData?.getData('text/html');
  if (!html) return;
  event.preventDefault();
  const markdown = clipboardMarkdown(html, images, document);
  if (!markdown) return;
  const field = fields.corpo_md;
  const available = field.maxLength - field.value.length + field.selectionEnd - field.selectionStart;
  field.setRangeText(('\n\n' + markdown + '\n\n').slice(0,Math.max(0,available)),field.selectionStart,field.selectionEnd,'end');
  preview();
});
form.addEventListener('input',event => {
  for (const [seo, source] of Object.entries(seoFields)) {
    if (event.target === fields[seo]) {
      if (fields[seo].value) customSeo.add(seo);
      else customSeo.delete(seo);
    } else if (event.target === fields[source] && !customSeo.has(seo)) fields[seo].value = fields[source].value;
  }
  preview();
});
let saving = false;
async function saveArticle(mode) {
  if (!form.reportValidity() || saving || editToggle.getAttribute('aria-pressed') === 'false') return;
  saving = true;
  try {
    const next = mode === 'draft' || (mode === 'publish' && status === 'publicado') ? 'rascunho'
      : mode === 'publish' ? 'publicado' : status;
    const body = Object.fromEntries(['titulo','resumo','corpo_md','capa_alt','seo_title','seo_description'].map(key => [key, fields[key].value]));
    Object.assign(body,{categoria_id:Number(fields.categoria_id.value),capa_image_id:Number(fields.capa_image_id.value) || null,
      destaque:fields.destaque.checked,imoveis_relacionados:related, status:next});
    const saved = await api('/blog-posts' + (id ? '/' + id : ''),{method:id ? 'PATCH' : 'POST',body});
    id = saved.id;
    status = saved.status;
    updateStatus();
    if (mode !== 'draft') editor.close();
    await load();
    showToast(mode === 'draft' ? 'Rascunho salvo.' : 'Artigo salvo.');
  } finally { saving = false; }
}
editor.querySelector('[data-blog-draft]').addEventListener('click',safely(() => saveArticle('draft')));
form.addEventListener('submit',safely(event => {
  event.preventDefault();
  return saveArticle(event.submitter?.value || 'save');
}));
editor.querySelector('[data-blog-upload-open]').addEventListener('click', () => {
  uploadForm.reset();
  upload.showModal();
});
uploadForm.addEventListener('submit',safely(async event => {
  event.preventDefault();
  if (images.length >= 20) return;
  const uploadFields = uploadForm.elements;
  const file = uploadFields.image_file.files[0];
  const alt = uploadFields.image_alt.value.trim();
  if (!file || !alt) return showToast('Selecione uma imagem e informe o texto alternativo.');
  const {full,thumb} = await optimizeImage(file);
  const payload = new FormData();
  const extension = full.blob.type === 'image/webp' ? '.webp' : '.jpg';
  payload.set('main',full.blob,'full'+extension);
  payload.set('thumb',thumb.blob,'thumb'+extension);
  for (const [key,value] of Object.entries({width:full.width,height:full.height,thumbWidth:thumb.width,thumbHeight:thumb.height})) {
    payload.set(key,String(value));
  }
  const params = new URLSearchParams({alt,legenda:uploadFields.image_caption.value});
  const response = await fetch('/api/media/blog/' + id + '/images?' + params,{method:'PUT',credentials:'same-origin',body:payload});
  const payloadResult = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payloadResult.error || 'Falha ao enviar imagem.');
  const cover = fields.capa_image_id.value || payloadResult.item.id;
  images.push(payloadResult.item);
  gallery(cover);
  if (!fields.capa_alt.value) fields.capa_alt.value = alt;
  uploadForm.reset();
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
