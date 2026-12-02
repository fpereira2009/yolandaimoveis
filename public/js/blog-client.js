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
  function render(items) {
    if (!Array.isArray(items) || items.length < 3) return;
    items.slice(0,6).forEach((item,index) => {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)) return;
      const li = document.createElement('li');
      li.className = 'bg-white rounded-2xl border border-sand-border shadow-soft overflow-hidden';
      const link = document.createElement('a');
      link.href = '/blog/' + item.slug;
      link.className = 'block min-h-[44px]';
      Object.assign(link.dataset,{blogCard:item.slug,blogPosition:String(index+1),blogOrigin:'home'});
      const image = document.createElement('img');
      if (/^\/api\/media\/file\/blog\/[a-z0-9/.-]+$/.test(item.miniatura_url)) image.src = item.miniatura_url;
      image.alt = item.capa_alt || '';
      image.loading = 'lazy';
      image.className = 'w-full aspect-video object-cover';
      const copy = document.createElement('div');
      copy.className = 'p-4';
      for (const [tag,value,classes] of [['p',item.categoria,'text-xs text-moss font-bold'],
        ['h3',item.titulo,'font-heading font-bold text-moss text-lg'],['p',item.resumo,'mt-2']]) {
        const element = document.createElement(tag);
        element.className = classes;
        element.textContent = value;
        copy.append(element);
      }
      link.append(image,copy);
      li.append(link);
      track.append(li);
    });
    if (track.children.length < 3) return;
    section.hidden = false;
    document.querySelectorAll('[data-blog-link]').forEach(link => {link.hidden = false;});
    window.YTIEditorial?.carousel(track);
  }
  if (seed) render(JSON.parse(seed.textContent));
  else fetch('/api/artigos?limit=6',{credentials:'omit'}).then(response => response.ok ? response.json() : null)
    .then(payload => render(payload?.items)).catch(() => {});
})();
