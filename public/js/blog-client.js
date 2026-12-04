import {blogCard} from './blog-card.js?v=4.13.15';

(() => {
  const send = (event, payload) => window.YTIAnalytics?.trackEditorial(event,payload);
  if (!document.getElementById('blog')) {
    window.toggleMobileMenu = () => document.getElementById('mobile-menu')?.classList.toggle('hidden');
  }
  document.addEventListener('error', event => {
    if (event.target.matches?.('[data-blog-cover] img')) event.target.remove();
  }, true);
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
    if (!Array.isArray(items)) return;
    const available = items.filter(item => typeof item.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)).slice(0,6);
    if (!available.length) return;
    track.innerHTML = available.map((item,index) => blogCard(item,index,'home')).join('');
    track.dataset.count = String(available.length);
    section.hidden = false;
    document.querySelectorAll('[data-blog-link]').forEach(link => {link.hidden = false;});
    window.YTIEditorial?.carousel(track);
  }
  if (seed) render(JSON.parse(seed.textContent));
  else fetch('/api/artigos?limit=6',{credentials:'omit'}).then(response => response.ok ? response.json() : null)
    .then(payload => render(payload?.items)).catch(() => {});
})();
