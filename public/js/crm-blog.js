import {optimizeImage} from './image-optimizer.js?v=4.13.0';
import {visualEditor} from './blog-visual.js?v=4.13.12';
import {articleText,renderMarkdown} from './blog-markdown.js?v=4.13.12';

const view = document.getElementById('view-blog');
const editor = document.getElementById('blog-editor');
const form = editor.querySelector('form');
const fields = form.elements;
const articlesPanel = document.getElementById('blog-articles-panel');
const categoriesDialog = document.getElementById('blog-categories-dialog');
const upload = document.getElementById('blog-upload-dialog');
const uploadForm = upload.querySelector('form');
const draftDialog = document.getElementById('blog-image-draft-dialog');
const imageFile = uploadForm.elements.image_file;
const uploadPreview = upload.querySelector('[data-upload-preview]');
const uploadFeedback = upload.querySelector('[data-upload-feedback]');
let preparation, previewUrl, savedContent;
const imageTrigger = editor.querySelector('[data-blog-upload-open]');
const coverField = fields.capa_image_id;
const coverPreview = editor.querySelector('[data-blog-cover-preview]');
const picker = document.getElementById('blog-image-picker');
const selectedCover = () => images.find(image => String(image.id) === coverField.value);
let uploading = false;
let posts = [], categories = [], images = [], properties = [], related = [], id, status, customSeo;
const seoFields = {seo_title:'titulo', seo_description:'resumo'};
const visualBody = editor.querySelector('#blog-visual-body');
const visual = visualEditor(visualBody,() => images,markdown => {
  fields.corpo_md.value = markdown;
  preview();
});
const bodyHtml = () => renderMarkdown(fields.corpo_md.value,new Map(images.map(image => [image.url,image])));
const deleteButton = editor.querySelector('[data-blog-delete]');
const editToggle = editor.querySelector('[data-blog-edit]');
function editing(enabled) {
  editor.querySelector('[data-blog-fields]').disabled = !enabled;
  visualBody.contentEditable = String(enabled);
  visualBody.setAttribute('aria-readonly',String(!enabled));
  form.querySelectorAll('button[type=submit], [data-blog-draft]').forEach(control => {control.disabled = !enabled;});
  editToggle.setAttribute('aria-pressed',String(enabled));
}
editToggle.addEventListener('click', () => {
  const enabled = editToggle.getAttribute('aria-pressed') === 'false';
  editing(enabled);
  if (enabled) fields.titulo.focus();
});
function updateStatus() {
  deleteButton.hidden = !id;
  const canUpload = id && status === 'rascunho';
  upload.querySelector('[data-upload-fields]').disabled = !canUpload || uploading || images.length >= 20;
  upload.querySelector('[data-upload-hint]').textContent = canUpload ? '' : 'Salve como rascunho antes de enviar imagens.';
  editor.querySelector('[data-blog-publish]').textContent = status === 'publicado' ? 'Despublicar' : 'Validar e Publicar no Site';
}
function renderAssociations() {
  const name = property => [property.code, property.title, property.neighborhood].filter(Boolean).join(' · ');
  fields.property.replaceChildren(option('', 'Selecione um imóvel'), ...properties
    .filter(property => ['Disponível','Reservado'].includes(property.status) && !related.includes(property.code)).map(property => option(property.code,name(property))));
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
const activePosts = () => posts.filter(post => post.status === 'publicado' && !post.arquivado_em)
  .sort((a,b)=>String(b.fila_em || '').localeCompare(String(a.fila_em || '')) || b.id-a.id);
let activeLimit = 9;
function confirmQueueEntry() {
  const active = activePosts();
  return active.length < activeLimit || confirm('A fila está cheia. “'+active.at(-1).titulo+'” será arquivado automaticamente. Continuar?');
}
function announceOverflow(result) {
  if (result.arquivados_automaticamente?.length) {
    showToast('Arquivado automaticamente: '+result.arquivados_automaticamente.map(post=>post.titulo).join(', ')+'.');
    return true;
  }
  return false;
}
function renderList() {
  const list = view.querySelector('[data-blog-post-list]');
  const filter = view.querySelector('#blog-status').value;
  const active = activePosts();
  const rows = posts.filter(post => !filter || filter === (post.arquivado_em ? 'arquivado' : post.status));
  list.replaceChildren();
  view.querySelector('[data-blog-empty]').hidden = Boolean(rows.length);
  rows.forEach(post => {
    const row = document.createElement('tr');
    const title = document.createElement('h3');
    title.className = 'font-heading font-bold text-moss break-words';
    title.textContent = post.titulo;
    const slug = document.createElement(post.status === 'publicado' ? 'a' : 'span');
    slug.textContent = '/blog/' + post.slug;
    slug.className = 'text-xs block break-all';
    if (slug.tagName === 'A') {slug.href = '/blog/' + post.slug; slug.classList.add('underline');}
    const badge = document.createElement('span');
    badge.className = 'rounded-full px-2 py-1 text-xs font-heading font-bold ' +
      (post.status === 'publicado' ? 'bg-moss-soft text-moss' : 'bg-amber-100 text-amber-900');
    badge.textContent = post.arquivado_em ? 'Arquivado' : post.status === 'publicado' ? 'Publicado' : 'Rascunho';
    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap gap-2';
    const publishing = post.status !== 'publicado';
    actions.append(button('Editar',safely(() => open(post.id))),
      button(publishing ? 'Publicar' : 'Despublicar',safely(async () => {
        if (publishing && !confirmQueueEntry()) return;
        const result = await api('/blog-posts/' + post.id,{method:'PATCH',body:{status:publishing ? 'publicado' : 'rascunho'}});
        if (post.id === id) { status = result.status;updateStatus(); }
        await load();
        announceOverflow(result);
      })));
    if (!publishing) {
      const queue = (label,acao) => button(label,safely(async () => {
        if (acao === 'republicar' && post.arquivado_em && !confirmQueueEntry()) return;
        const result = await api('/blog-posts/'+post.id,{method:'PATCH',body:{acao}});
        await load();
        if (!announceOverflow(result)) showToast(acao === 'arquivar' ? 'Artigo arquivado.' : 'Artigo republicado.');
      }));
      if (!post.arquivado_em) actions.append(queue('Arquivar','arquivar'));
      actions.append(queue('Republicar','republicar'));
    }
    const statusLabels = document.createElement('div');
    statusLabels.className = 'flex flex-col items-start gap-1';
    statusLabels.append(badge);
    if (!publishing && (post.arquivado_em || post.fila_em)) {
      const detail = document.createElement('span');
      detail.className = 'text-xs';
      detail.textContent = post.arquivado_em ? (post.arquivado_motivo === 'automatico' ? 'Automático' : 'Manual') :
        (active.findIndex(item=>item.id===post.id)+1)+'º de '+activeLimit;
      statusLabels.append(detail);
    }
    if (post.destaque) {
      const featured = document.createElement('span');
      featured.className = 'rounded-full px-2 py-1 text-xs font-heading font-bold bg-terracotta-soft text-terracotta';
      featured.textContent = 'Destaque';
      statusLabels.append(featured);
    }
    const date = post.publicado_em ? post.publicado_em.slice(0,10).split('-').reverse().join('/') : 'Sem publicação';
    const cells = [['Título / Slug',title,slug],['Categoria',post.categoria],['Status',statusLabels],
      ['Data / Leitura',date + ' · ' + post.tempo_leitura_min + ' min'],['Ações',actions]];
    for (const [label,...content] of cells) {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.append(...content);
      row.append(cell);
    }
    list.append(row);
  });
}
async function load() {
  const articlesRequest = api('/blog-posts').catch(error => {
    updateCrmBlogMenuCount(0, true);
    throw error;
  });
  const [articles, groups] = await Promise.all([articlesRequest,api('/blog-categories')]);
  posts = Array.isArray(articles?.items) ? articles.items : [];
  activeLimit = articles?.active_limit || 9;
  categories = groups.items;
  const published = activePosts().length;
  updateCrmBlogMenuCount(published, true);
  view.querySelector('[data-blog-total]').textContent = published;
  renderList();
}
function setTab(tab) {
  articlesPanel.hidden = tab !== 'articles';
  categoriesDialog.hidden = tab !== 'categories';
  view.querySelectorAll('[data-blog-tab]').forEach(control =>
    control.setAttribute('aria-pressed',String(control.dataset.blogTab === tab)));
  if (tab === 'categories') renderCategories();
}
function preview() {
  editor.querySelector('[data-blog-title-count]').textContent = [...fields.titulo.value].length + '/90';
  editor.querySelector('[data-blog-summary-count]').textContent = [...fields.resumo.value].length + '/180';
  const html = bodyHtml();
  const text = articleText(html);
  editor.querySelector('[data-blog-body-count]').textContent = [...text].length + ' caracteres';
  const words = text.split(/\s+/).filter(Boolean).length;
  editor.querySelector('[data-blog-reading]').textContent = Math.max(1, Math.ceil(words / 200)) + ' min de leitura';
  const container = editor.querySelector('[data-blog-preview]');
  const heading = document.createElement('h3');
  heading.className = 'font-heading font-extrabold text-moss';
  heading.textContent = fields.titulo.value;
  const prose = document.createElement('div');
  prose.innerHTML = html;
  const cover = selectedCover();
  const badge = document.createElement('p');
  badge.className = 'font-heading text-xs font-bold uppercase tracking-widest mt-3';
  badge.style.color = '#C86D51';
  badge.textContent = categories.find(group => String(group.id) === fields.categoria_id.value)?.nome || '';
  const summary = document.createElement('p');
  summary.textContent = fields.resumo.value;
  container.replaceChildren();
  if (cover) {
    const image = document.createElement('img');
    image.src = cover.url;
    image.alt = cover.alt;
    image.className = 'w-full rounded-2xl';
    container.append(image);
  }
  container.append(badge,heading,summary,prose);
  if (fields.seo_title.value || fields.seo_description.value) {
    const seo = document.createElement('section');
    seo.className = 'border-t border-sand-border mt-3 pt-3';
    seo.setAttribute('aria-label','Prévia SEO');
    const label = document.createElement('strong');
    label.textContent = 'Prévia SEO';
    const title = document.createElement('p');
    title.textContent = fields.seo_title.value;
    const description = document.createElement('p');
    description.textContent = fields.seo_description.value;
    seo.append(label,title,description);
    container.append(seo);
  }
}
function imageReferences(markdown, image, replacement) {
  return markdown.replace(/!\[[^\]\r\n]*\]\(([^)\r\n]+)\)/g,(match,url) => url === image.url ? replacement : match);
}
function thumbnailFor(image) {
  const thumbnail = document.createElement('img');
  thumbnail.src = image.thumb_url || image.url;
  thumbnail.alt = image.alt;
  thumbnail.className = 'w-20 h-14 object-cover rounded-xl';
  return thumbnail;
}
async function changeImage(image, method, body) {
  const postId = id;
  const path = '/media/blog/' + postId + '/images/' + image.id;
  const result = await api(path,{method,body});
  if (id !== postId) return false;
  const cover = coverField.value;
  const saved = JSON.parse(savedContent);
  if (method === 'DELETE') {
    images = images.filter(item => item.id !== image.id);
    fields.corpo_md.value = imageReferences(fields.corpo_md.value,image,'');
    saved.corpo_md = imageReferences(saved.corpo_md,image,'');
    if (saved.capa_image_id === image.id) { saved.capa_image_id = null; saved.capa_alt = ''; }
  } else {
    images = images.map(item => item.id === image.id ? result.item : item);
    if (saved.capa_image_id === image.id) saved.capa_alt = result.item.alt;
  }
  savedContent = JSON.stringify(saved);
  const statusChanged = status !== result.status;
  status = result.status;
  gallery(cover);
  visual.load(fields.corpo_md.value);
  preview();
  if (statusChanged) await load();
  return true;
}
function refreshImages() {
  const cover = selectedCover();
  imageTrigger.querySelector('[data-blog-image-count]').textContent = images.length ? ' (' + images.length + (cover ? ' · capa definida' : '') + ')' : '';
  coverPreview.hidden = !cover;
  if (cover) { coverPreview.src = cover.thumb_url || cover.url; coverPreview.alt = cover.alt; }
  else coverPreview.removeAttribute('src');
  upload.querySelector('[data-blog-library]').replaceChildren(...images.map(image => {
    const item = document.createElement('li');
    item.className = 'flex flex-wrap items-center gap-2 border-b border-sand-border py-2';
    const label = document.createElement('span');
    label.textContent = [image.alt,image.legenda].filter(Boolean).join(' · ');
    const edit = button('Editar', () => {
      const imageForm = document.createElement('form');
      imageForm.className = 'w-full space-y-2';
      const inputs = [['Nome da imagem',image.alt],['Legenda',image.legenda]].map(([title,value]) => {
        const label = document.createElement('label');
        label.textContent = title;
        const input = document.createElement('input');
        input.title = title;
        input.value = value || '';
        input.maxLength = 180;
        input.className = 'block w-full min-h-[44px] rounded-xl border border-sand-border px-3';
        label.append(input);
        imageForm.append(label);
        return input;
      });
      inputs[0].required = true;
      const save = button('Salvar foto', () => {});
      save.type = 'submit';
      imageForm.append(save,button('Cancelar', () => { imageForm.remove();edit.disabled = false;edit.focus(); }));
      imageForm.addEventListener('submit',async event => {
        event.preventDefault();
        if (save.disabled) return;
        save.disabled = true;
        try {
          if (await changeImage(image,'PATCH',{alt:inputs[0].value,legenda:inputs[1].value})) upload.querySelector('[data-blog-library] button')?.focus();
          uploadFeedback.textContent = 'Foto atualizada.';
        } catch (error) { uploadFeedback.textContent = error.message; }
        finally { save.disabled = false; }
      });
      item.append(imageForm);
      edit.disabled = true;
      inputs[0].focus();
    });
    const remove = button('Excluir',async () => {
      const publishedCover = status === 'publicado' && JSON.parse(savedContent).capa_image_id === image.id;
      if (!confirm(publishedCover ? 'Excluir a capa? O artigo voltará para rascunho.' : 'Excluir esta foto do artigo?')) return;
      remove.disabled = true;
      try {
        if (await changeImage(image,'DELETE')) upload.querySelector('[data-blog-library] button, footer button')?.focus();
        uploadFeedback.textContent = 'Foto excluída.';
      } catch (error) { uploadFeedback.textContent = error.message; }
      finally { remove.disabled = false; }
    });
    item.append(thumbnailFor(image),label,edit,remove);
    return item;
  }));
  updateStatus();
}
function gallery(cover) {
  coverField.replaceChildren(option('', 'Sem capa'), ...images.map(image => option(image.id,image.alt)));
  coverField.value = images.some(image => String(image.id) === String(cover)) ? cover : '';
  refreshImages();
}
coverField.addEventListener('change', () => { refreshImages(); preview(); });
let editorRequest = 0;
function closeEditor(focus = true) {
  editorRequest++;
  editor.hidden = true;
  savedContent = undefined;
  if (focus) view.querySelector('[data-blog-new]').focus();
}
async function open(postId) {
  if (saving) return;
  const request = ++editorRequest;
  if (!categories.length) await load();
  const [post, listing] = await Promise.all([postId ? api('/blog-posts/' + postId) : {}, api('/properties')]);
  if (request !== editorRequest) return;
  form.reset();
  resetUpload();
  uploadFeedback.textContent = '';
  id = postId;
  properties = listing.items.filter(property => /^YTI-\d{4}$/.test(property.code));
  status = post.status || 'rascunho';
  customSeo = new Set();
  images = post.images || [];
  fields.categoria_id.replaceChildren(option('', 'Selecione a categoria'), ...categories.map(category => option(category.id,category.nome)));
  for (const name of ['titulo','resumo','corpo_md','categoria_id']) {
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
  visual.load(fields.corpo_md.value);
  savedContent = JSON.stringify(articleContent());
  editing(true);
  updateStatus();
  editor.querySelector('[data-blog-editor-title]').textContent = id ? 'Editar artigo' : 'Novo artigo';
  preview();
  validationErrors([]);
  setTab('articles');
  editor.hidden = false;
  editor.scrollIntoView({block:'start'});
  (id ? editToggle : fields.titulo).focus({preventScroll:true});
}
const tools = [
  ['heading-2','H2',() => visual.block('h2')],['heading-3','H3',() => visual.block('h3')],
  ['bold','Negrito',() => visual.execute('bold')],['italic','Itálico',() => visual.execute('italic')],
  ['list','Lista com marcadores',() => visual.execute('insertUnorderedList')],['list-ordered','Lista numerada',() => visual.execute('insertOrderedList')],
  ['quote','Citação',() => visual.block('blockquote')],['link','Link',() => { try { visual.link(); } catch (error) { showToast(error.message); } }],
  ['table','Tabela',visual.table],
];
function tool(icon, label, action) {
  const control = button(label,action);
  control.setAttribute('aria-label',label);
  control.addEventListener('pointerdown',event => { visual.remember();event.preventDefault(); });
  control.className = 'shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-xl border border-sand-border text-moss hover:bg-moss hover:text-white';
  control.innerHTML = '<i data-lucide="' + icon + '" class="w-4 h-4" aria-hidden="true"></i>';
  return control;
}
function insertImage(image) {
  picker.close();
  visual.insertImage(image);
}
const pickImage = tool('image','Inserir imagem', () => {
  visual.remember();
  picker.querySelector('[data-blog-picker-empty]').hidden = Boolean(images.length);
  picker.querySelector('[data-blog-image-options]').replaceChildren(...images.map(image => {
    const item = document.createElement('li');
    const select = button(image.alt, () => insertImage(image));
    select.classList.add('flex','items-center','gap-2');
    select.prepend(thumbnailFor(image));
    item.append(select);
    return item;
  }));
  picker.showModal();
});
pickImage.setAttribute('aria-haspopup','dialog');
pickImage.setAttribute('aria-controls',picker.id);
editor.querySelector('[data-blog-tools]').append(...tools.map(([icon,label,action]) => tool(icon,label,action)),pickImage);
window.lucide?.createIcons();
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
function validationErrors(messages) {
  const panel = editor.querySelector('[data-blog-errors]');
  panel.hidden = !messages.length;
  const list = document.createElement('ul');
  for (const message of messages) {
    const item = document.createElement('li');
    item.textContent = message;
    list.append(item);
  }
  panel.replaceChildren(list);
}
function articleContent() {
  const body = Object.fromEntries(['titulo','resumo','corpo_md','seo_title','seo_description'].map(key => [key, fields[key].value]));
  return Object.assign(body,{capa_alt:selectedCover()?.alt || '',categoria_id:Number(fields.categoria_id.value),capa_image_id:Number(coverField.value) || null,
    destaque:fields.destaque.checked,imoveis_relacionados:[...related]});
}
async function saveArticle(mode, {keepOpen = false} = {}) {
  if (saving || editToggle.getAttribute('aria-pressed') === 'false') return;
  saving = true;
  const request = editorRequest;
  try {
    const next = mode === 'draft' || (mode === 'publish' && status === 'publicado') ? 'rascunho'
      : mode === 'publish' ? 'publicado' : status;
    const messages = [];
    const titleLength = [...fields.titulo.value.trim()].length;
    if (titleLength < 10 || titleLength > 90) messages.push('Informe um título com 10 a 90 caracteres.');
    if (!fields.categoria_id.value) messages.push('Selecione uma categoria.');
    if (related.some(code => !properties.some(property => property.code === code))) messages.push('Remova os códigos de imóveis que já não estão cadastrados.');
    if (next === 'publicado') {
      if (!fields.resumo.value.trim()) messages.push('Preencha o resumo.');
      if (!selectedCover()) messages.push('Selecione a capa e informe o texto alternativo.');
      if ([...articleText(bodyHtml())].length < 300) messages.push('Escreva ao menos 300 caracteres no corpo do artigo.');
    }
    validationErrors(messages);
    if (messages.length) return;
    if (next === 'publicado' && status !== 'publicado' && !confirmQueueEntry()) return;
    const content = articleContent();
    const body = {...content,status:next};
    const saved = await api('/blog-posts' + (id ? '/' + id : ''),{method:id ? 'PATCH' : 'POST',body});
    id = saved.id;
    status = saved.status;
    savedContent = JSON.stringify(content);
    updateStatus();
    editor.querySelector('[data-blog-editor-title]').textContent = 'Editar artigo';
    const current = request === editorRequest;
    if (current && !keepOpen) closeEditor();
    if (!announceOverflow(saved)) {
      const message = mode === 'publish'
        ? (next === 'publicado' ? 'Artigo publicado.' : 'Artigo despublicado.')
        : (mode === 'draft' ? 'Rascunho salvo.' : 'Artigo salvo.');
      showToast(message);
    }
    await load();
    return !keepOpen || request === editorRequest;
  } finally { saving = false; }
}
deleteButton.addEventListener('click',safely(async () => {
  if (!id || saving || !confirm('Excluir artigo? As imagens ficam registradas para remoção manual.')) return;
  const deletingId = id;
  saving = true;
  try {
    await api('/blog-posts/' + deletingId,{method:'DELETE'});
    if (id === deletingId) {
      id = undefined;
      editor.hidden = true;
      view.querySelector('[data-blog-new]').focus();
    }
    await load();
    showToast('Artigo excluído.');
  } finally { saving = false; }
}));
editor.querySelector('[data-blog-draft]').addEventListener('click',safely(() => saveArticle('draft')));
form.addEventListener('submit',safely(event => {
  event.preventDefault();
  return saveArticle(event.submitter?.value || 'save');
}));
function showImages() {
  refreshImages();
  upload.showModal();
}
imageTrigger.addEventListener('click', () => {
  if (saving) return;
  if (!id || JSON.stringify(articleContent()) !== savedContent) {
    draftDialog.querySelector('[data-blog-image-draft-warning]').hidden = status !== 'publicado';
    draftDialog.showModal();
  } else showImages();
});
const declineDraft = () => {
  draftDialog.close();
  visualBody.focus();
};
draftDialog.querySelector('[data-blog-image-draft-no]').addEventListener('click',declineDraft);
draftDialog.addEventListener('cancel',event => {
  event.preventDefault();
  declineDraft();
});
draftDialog.querySelector('[data-blog-image-draft-yes]').addEventListener('click',safely(async () => {
  draftDialog.close();
  if (await saveArticle('draft', {keepOpen:true})) showImages();
  else if (editor.hidden) return;
  else if ([...fields.titulo.value.trim()].length < 10) fields.titulo.focus();
  else if (!fields.categoria_id.value) fields.categoria_id.focus();
  else visualBody.focus();
}));
function clearUploadPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  uploadPreview.removeAttribute('src');
  uploadPreview.hidden = true;
}
function resetUpload() {
  uploadForm.reset();
  preparation = undefined;
  clearUploadPreview();
}
function prepareImage(file) {
  clearUploadPreview();
  if (!file) { preparation = undefined; return; }
  const current = {file,promise:optimizeImage(file).then(result=>({result}),error=>({error}))};
  preparation = current;
  uploadFeedback.textContent = 'Preparando miniatura…';
  current.promise.then(({result,error}) => {
    if (preparation !== current) return;
    if (error) { uploadFeedback.textContent = error.message; return; }
    previewUrl = URL.createObjectURL(result.thumb.blob);
    uploadPreview.src = previewUrl;
    uploadPreview.hidden = false;
    if (!uploading) uploadFeedback.textContent = 'Miniatura pronta.';
  });
}
imageFile.addEventListener('change',() => prepareImage(imageFile.files[0]));
upload.addEventListener('close', () => imageTrigger.focus());
upload.addEventListener('click', event => {
  if (event.target !== upload) return;
  const bounds = upload.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) upload.close();
});
uploadForm.addEventListener('submit',async event => {
  event.preventDefault();
  if (uploading || !id || status !== 'rascunho' || images.length >= 20) return;
  const uploadFields = uploadForm.elements;
  const file = imageFile.files[0];
  const alt = uploadFields.image_alt.value.trim();
  const feedback = uploadFeedback;
  if (!file || !alt) {
    feedback.textContent = 'Selecione uma imagem e informe o texto alternativo.';
    return;
  }
  const postId = id;
  const caption = uploadFields.image_caption.value;
  if (preparation?.file !== file) prepareImage(file);
  const prepared = preparation;
  uploading = true;
  updateStatus();
  feedback.textContent = 'Enviando imagem…';
  try {
    const {result,error} = await prepared.promise;
    if (error) throw error;
    const {full,thumb} = result;
    const payload = new FormData();
    const extension = full.blob.type === 'image/webp' ? '.webp' : '.jpg';
    payload.set('main',full.blob,'full'+extension);
    payload.set('thumb',thumb.blob,'thumb'+extension);
    for (const [key,value] of Object.entries({width:full.width,height:full.height,thumbWidth:thumb.width,thumbHeight:thumb.height})) {
      payload.set(key,String(value));
    }
    const params = new URLSearchParams({alt,legenda:caption});
    const response = await fetch('/api/media/blog/' + postId + '/images?' + params,{method:'PUT',credentials:'same-origin',body:payload});
    const payloadResult = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payloadResult.error || 'Falha ao enviar imagem.');
    if (id !== postId) return;
    const cover = coverField.value || payloadResult.item.id;
    images.push(payloadResult.item);
    gallery(cover);
    resetUpload();
    preview();
    feedback.textContent = 'Imagem enviada. Salve o artigo para confirmar a capa.';
  } catch (error) {
    if (id === postId) feedback.textContent = error.message;
  } finally {
    uploading = false;
    updateStatus();
  }
});

function renderCategories() {
  const wrapper = categoriesDialog.querySelector('[data-blog-category-list]');
  wrapper.replaceChildren();
  categories.forEach(category => {
    const row = document.createElement('div');
    row.className = 'border-b border-sand-border py-3 grid grid-cols-1 md:grid-cols-4 items-center gap-3';
    const name = document.createElement('input');
    name.value = category.nome;
    name.title = 'Nome da categoria';
    name.setAttribute('aria-label',name.title);
    name.className = 'min-h-[44px] border border-sand-border rounded-xl px-3 w-full';
    const slug = document.createElement('p');
    slug.textContent = 'Slug (Fixo): ' + category.slug;
    const count = document.createElement('p');
    count.textContent = 'Artigos Vinculados: ' + category.artigos;
    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap gap-2';
    const refresh = async () => {await load();renderCategories();};
    const remove = button('Excluir',safely(async () => {
      if (!confirm('Excluir esta categoria?')) return;
      await api('/blog-categories/' + category.id,{method:'DELETE'});
      await refresh();
    }));
    remove.disabled = category.artigos > 0 || categories.length === 1;
    remove.classList.add('disabled:cursor-not-allowed','disabled:opacity-50');
    actions.append(button('Salvar nome',safely(async () => {
      await api('/blog-categories/' + category.id,{method:'PATCH',body:{nome:name.value}});
      await refresh();
    })),remove);
    row.append(name,slug,count);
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
view.querySelectorAll('[data-blog-tab]').forEach(control =>
  control.addEventListener('click',() => setTab(control.dataset.blogTab)));
view.querySelector('[data-blog-new]').addEventListener('click',safely(() => open()));
document.querySelectorAll('[data-blog-dialog-close]').forEach(control => control.addEventListener('click',() => {
  const dialog = control.closest('dialog');
  if (dialog) dialog.close();
  else closeEditor();
}));
window.loadCrmBlog = safely(async () => {
  closeEditor(false);
  await load();
  const {items} = await api('/clients');
  view.querySelector('[data-blog-testimonials]').textContent = items.filter(client => client.depoimento_autorizado).length;
});
window.openNewBlog = safely(() => open());
