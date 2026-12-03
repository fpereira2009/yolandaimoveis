(() => {
  const send = (event, payload) => window.YTIAnalytics?.trackEditorial(event,payload);
  if (!document.getElementById('blog')) {
    window.toggleMobileMenu = () => document.getElementById('mobile-menu')?.classList.toggle('hidden');
  }
  const article = document.querySelector('[data-blog-article]');
  if (article) send('blog_view',{slug:article.dataset.blogArticle,category:article.dataset.blogCategory});
  document.addEventListener('click',async event => {
    const card = event.target.closest('[data-blog-card]');
    if (card) send('blog_card_click',{slug:card.dataset.blogCard,position:Number(card.dataset.blogPosition),origin:card.dataset.blogOrigin});
    if (!article) return;
    const slug = article.dataset.blogArticle;
    if (event.target.closest('[data-blog-cta]')) send('blog_cta_click',{slug});
    const share = event.target.closest('[data-blog-share]');
    if (!share) return;
    const channel = share.dataset.blogShare;
    if (channel === 'copy_link') {
      const status = article.querySelector('[data-blog-status]');
      try { await navigator.clipboard.writeText(share.dataset.url); status.textContent = 'Link copiado.'; }
      catch { status.textContent = 'Não foi possível copiar o link.'; return; }
    }
    send('blog_share',{slug,channel});
  });

  const section = document.getElementById('blog');
  if (!section) return;
  const track = document.getElementById('blog-track');
  const seed = document.getElementById('blog-initial-data');
  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }
  function render(items) {
    if (!Array.isArray(items)) return;
    const available = items.filter(item => typeof item.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)).slice(0,6);
    if (!available.length) return;
    available.forEach((item,index) => {
      const li = element('li','bg-white rounded-2xl border border-sand-border shadow-card overflow-hidden flex flex-col snap-start');
      const link = element('a','flex flex-1 flex-col min-h-[44px]');
      link.href = '/blog/' + item.slug;
      Object.assign(link.dataset,{blogCard:item.slug,blogPosition:String(index+1),blogOrigin:'home'});
      const cover = element('div','relative aspect-[16/10] bg-sand');
      if (/^\/api\/media\/file\/blog\/[a-z0-9/.-]+$/.test(item.miniatura_url)) {
        const image = element('img','w-full h-full object-cover');
        image.addEventListener('error',()=>image.remove(),{once:true});
        image.alt = item.capa_alt || '';
        image.loading = 'lazy';
        image.src = item.miniatura_url;
        cover.append(image);
      }
      if (item.destaque === 1 || item.destaque === true) {
        cover.append(element('span','absolute top-3 left-3 bg-terracotta text-white text-xs font-semibold px-3 py-1 rounded-full','Destaque'));
      }
      const copy = element('div','p-5 flex-1 flex flex-col');
      const meta = element('div','flex flex-wrap items-center justify-between gap-2');
      meta.append(element('span','text-xs font-bold uppercase tracking-wider text-terracotta',item.categoria));
      if (/^\d{4}-\d{2}-\d{2}/.test(item.publicado_em)) {
        const time = element('time','text-xs text-charcoal/75',item.publicado_em.slice(0,10).split('-').reverse().join('/'));
        time.dateTime = item.publicado_em;
        meta.append(time);
      }
      const footer = element('div','mt-auto pt-4 flex flex-wrap items-center justify-between gap-2');
      footer.append(element('span','font-heading font-semibold text-sm text-moss','Ler artigo →'));
      if (Number.isSafeInteger(item.tempo_leitura_min) && item.tempo_leitura_min>0) {
        footer.append(element('span','text-xs text-charcoal/75',item.tempo_leitura_min+' min'));
      }
      copy.append(meta,element('h3','font-heading font-bold text-moss text-base sm:text-lg leading-snug mt-2 line-clamp-2',item.titulo),
        element('p','text-sm text-charcoal/80 mt-2 line-clamp-3',item.resumo),footer);
      link.append(cover,copy);
      li.append(link);
      track.append(li);
    });
    track.dataset.count = String(available.length);
    section.hidden = false;
    document.querySelectorAll('[data-blog-link]').forEach(link => {link.hidden = false;});
    window.YTIEditorial?.carousel(track);
  }
  if (seed) render(JSON.parse(seed.textContent));
  else fetch('/api/artigos?limit=6',{credentials:'omit'}).then(response => response.ok ? response.json() : null)
    .then(payload => render(payload?.items)).catch(() => {});
})();
