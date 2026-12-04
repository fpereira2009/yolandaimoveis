import {BLOG_ACTIVE_LIMIT, MIN_ARTICLES, archivedCount, publicArchive, publicArticle, publicArticles, publicCategories} from './api/blog.js';
import {publicProperties} from './api/public.js';
import {escapeHtml as esc,jsonLd} from './property-seo.js';
import {listTestimonials} from './api/testimonials.js';
import {MIN_TESTIMONIALS} from '../../public/js/testimonial-text.js';
import {blogCard} from '../../public/js/blog-card.js';
import {origin} from './property-url.js';

const contact = message => 'https://wa.me/5524999040775?text=' + encodeURIComponent(message);
const articleShareClass = 'property-detail-control gap-2 px-5 py-2.5 rounded-xl bg-moss hover:bg-moss-light text-white font-heading font-bold text-xs';
const articleContactClass = 'inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-terracotta hover:bg-terracotta-hover text-white font-heading font-bold text-sm sm:text-base shadow-md transition-all';
const articleWhatsAppIcon = '<svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="12" fill="var(--color-whatsapp)"/>' +
  '<g transform="translate(4 4) scale(.67)" fill="none" stroke="var(--color-white)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M7.4 20.1 2 22l1.8-5.2A9.5 9.5 0 1 1 7.4 20.1Z"/>' +
  '<path d="m8.5 7-1.2 1.2c-.8.8.2 3.5 2.5 5.8s5 3.3 5.8 2.5l1.2-1.2-2.5-2.1-1.2 1.2c-1.6-.8-2.7-1.9-3.5-3.5l1.2-1.2Z"/>' +
  '</g></svg>';
const linkClass = 'property-detail-control inline-flex min-w-[44px] min-h-[44px] items-center justify-center text-center px-4 py-2.5 rounded-xl font-heading text-sm font-bold leading-tight';
const cache = 'public, max-age=0, must-revalidate';
async function page(env,{title,description,path,content,cover='',schema=[],article=false,status=200,related=[],archiveVariant=false}) {
  // Use the static home template as the source of the shared navigation and footer.
  const [template, testimonials, categories] = await Promise.all([
    env.ASSETS.fetch(origin + '/index.html').then(response => response.text()),
    listTestimonials(env).catch(() => []),
    publicCategories(env).catch(() => []),
  ]);
  const header = template.match(/<header\b[\s\S]*?<\/header>/)[0]
    .replace('<header ', '<header id="public-header" ').replaceAll('href="#', 'href="/#')
    .replaceAll('data-testimonials-link hidden', testimonials.length >= MIN_TESTIMONIALS ? 'data-testimonials-link' : 'data-testimonials-link hidden')
    .replaceAll('data-blog-link hidden', categories.reduce((total, item) => total + item.artigos, 0) >= MIN_ARTICLES ? 'data-blog-link' : 'data-blog-link hidden');
  const floating = template.match(/<[^<>]+data-contact-origin="floating_button"[\s\S]*?<\/a>/)?.[0] || '';
  const modal = related.length ? template.match(/<div id="property-modal"[\s\S]*?(?=\s*<!-- NOTIFICAÇÃO TOAST -->)/)?.[0] || '' : '';
  const footer = template.match(/<footer\b[\s\S]*?<\/footer>/)[0].replace('<footer ', '<footer id="public-footer" ').replaceAll('href="#', 'href="/#');
  const canonical = origin + path;
  const preview = env.MEDIA_ENV !== 'production';
  const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':status === 200 ? cache : 'no-store',
    'X-Content-Type-Options':'nosniff'};
  const robots = preview ? 'noindex, nofollow' : archiveVariant ? 'noindex, follow' : '';
  if (robots) headers['X-Robots-Tag'] = robots;
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><link rel="canonical" href="' + esc(canonical) +
    '"><meta property="og:type" content="' + (article ? 'article' : 'website') + '"><meta property="og:title" content="' + esc(title) +
    '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '">' +
    (cover ? '<meta property="og:image" content="' + esc(origin + cover) + '"><link rel="preload" as="image" href="' + esc(cover) + '">' : '') +
    (robots ? '<meta name="robots" content="' + robots.replace(' ','') + '">' : '') +
    schema.map(value => '<script type="application/ld+json">' + jsonLd(value) + '</script>').join('') +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;display=swap" rel="stylesheet" media="print" onload="this.media=\'all\'">' +
    '<link rel="stylesheet" href="/css/tokens.css?v=4.13.5"><link rel="stylesheet" href="/css/tailwind.min.css"><link rel="stylesheet" href="/css/property-features.css?v=4.13.3"><link rel="stylesheet" href="/css/editorial.css?v=4.13.17"><link rel="stylesheet" href="/css/consent.css?v=4.13.0">' +
    '<script src="/js/consent.js?v=4.13.0" defer></script><script src="/js/analytics.js?v=4.13.14" defer></script><script type="module" src="/js/blog-client.js?v=4.13.15"></script>' +
    '<script src="/js/lucide-vitrine-472.js?v=4.7.2&amp;rev=2" defer></script>' +
    '</head><body class="bg-sand text-charcoal font-sans text-base leading-relaxed public-blog">' + header +
    '<main class="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl ' + (article ? 'py-8 sm:py-12 space-y-10' : 'py-10 sm:py-14 space-y-8') + '">' + content + '</main>' + footer + floating + modal + (modal ? '<script type="application/json" id="blog-property-data">' + jsonLd(related) + '</script>' +
    '<script src="/js/property-description.js?v=4.8.0" defer></script><script src="/js/crm-input-masks.js?v=4.9.0" defer></script><script src="/js/vitrine-app.js?v=4.13.7" defer></script>' : '') + '</body></html>';
  return new Response(html,{status,headers});
}
const dateLabel = date => date.slice(0,10).split('-').reverse().join('/');
function unavailable(env, status = 404) {
  const title = status === 404 ? 'Artigo não encontrado' : 'Blog temporariamente indisponível';
  return page(env,{status,title,description:title,path:'/blog',content:'<h1 class="font-heading text-vitrine-hero font-extrabold text-moss leading-[1.15] tracking-tight">' + title +
    '</h1><a class="' + linkClass + ' text-moss underline" href="/blog">Ver artigos</a><a class="' + linkClass + ' text-moss underline" href="/">Voltar à vitrine</a>'});
}
const grid = (items,compact=false,source='blog',position=0) => '<ul class="grid grid-cols-1 md:grid-cols-2 ' + (compact ? 'gap-5' : 'lg:grid-cols-3 auto-rows-fr gap-6') + '">' + items.map((item,index) => blogCard(item,index+position,source,{heading:compact ? 'h3' : 'h2',showCover:!compact})).join('') + '</ul>';

const archiveKeys = ['arq_q','arq_cat','arq_categoria','arq_de','arq_ate','arq_page'];
async function archiveSection(env,params) {
  const filter = (key,max) => (params.get(key) || '').trim().slice(0,max);
  const date = key => {
    const value = filter(key,10);
    const parsed = new Date(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===value ? value : '';
  };
  const query = filter('arq_q',120);
  const category = filter('arq_cat',100) || filter('arq_categoria',100);
  const from = date('arq_de');
  const to = date('arq_ate');
  const requested = Number(params.get('arq_page') || 1);
  let page = Number.isSafeInteger(requested) && requested>0 ? Math.min(requested,10000) : 1;
  let archive = await publicArchive(env,{query,category,from,to,page});
  const pages = Math.max(1,Math.ceil(archive.count/6));
  if (page>pages) {
    page=pages;
    archive=await publicArchive(env,{query,category,from,to,page});
  }
  const archiveUrl = number => {
    const values = new URLSearchParams();
    for (const [key,value] of Object.entries({arq_q:query,arq_cat:category,arq_de:from,arq_ate:to})) {
      if (value) values.set(key,value);
    }
    if (number>1) values.set('arq_page',number);
    return '/blog/arquivo' + (values.size ? '?' + values : '') + '#arquivo';
  };
  const group = 'block min-w-0 text-sm font-semibold text-moss';
  const input = 'block w-full min-w-0 min-h-[44px] rounded-xl border border-sand-border bg-white px-3 text-charcoal';
  const field = (label,name,type,value) => '<label class="'+group+'">'+label+'<input class="'+input+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+(type==='search'?' maxlength="120"':'')+'></label>';
  const options = archive.options.map(([slug,name])=>'<option value="'+esc(slug)+'"'+(slug===category?' selected':'')+'>'+esc(name)+'</option>').join('');
  const pagination = pages>1 ? '<nav aria-label="Paginação do arquivo" class="flex flex-wrap items-center gap-2">' +
    (page>1?'<a class="'+linkClass+' bg-white border border-sand-border" href="'+esc(archiveUrl(page-1))+'">Anterior</a>':'') +
    (page<pages?'<a class="'+linkClass+' bg-white border border-sand-border" href="'+esc(archiveUrl(page+1))+'">Próxima</a>':'')+'</nav>' : '';
  return '<section id="arquivo" class="editorial-anchor min-w-0 space-y-4 " aria-labelledby="blog-archive-title">'+
    '<p class="text-xs font-bold uppercase tracking-widest text-terracotta">Arquivo</p>'+
    '<h1 id="blog-archive-title" class="font-heading text-vitrine-hero font-extrabold text-moss leading-[1.15] tracking-tight">Arquivo do Blog</h1>'+
    '<p>Consulte artigos publicados anteriormente e filtre por assunto, categoria ou período.</p>'+
    '<form method="get" action="/blog/arquivo" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white rounded-2xl border border-sand-border p-4 shadow-card">'+
    field('Palavra-chave','arq_q','search',query)+
    '<label class="'+group+'">Categoria<select name="arq_cat" class="'+input+'"><option value="">Todas</option>'+options+'</select></label>'+
    field('De','arq_de','date',from)+field('Até','arq_ate','date',to)+
    '<div class="flex flex-wrap gap-2"><button class="'+linkClass+' bg-moss text-white" type="submit">Filtrar</button>'+
    '<a class="'+linkClass+' bg-white border border-sand-border" href="/blog/arquivo">Limpar filtros</a></div></form>'+
    '<div class="flex flex-wrap justify-between gap-2 text-sm" aria-live="polite"><span>Exibindo '+archive.items.length+(archive.items.length===1?' artigo arquivado':' artigos arquivados')+'</span><span>Página '+page+' de '+pages+'</span></div>'+
    (archive.items.length ? grid(archive.items,false,'arquivo',(page-1)*6) : '<p>Nenhum artigo arquivado encontrado.</p>')+pagination+'</section>';
}

export async function archivePage({request,env}) {
  const url = new URL(request.url);
  try {
    if (!await archivedCount(env)) return Response.redirect(new URL('/blog',request.url).toString(),302);
    const archive = await archiveSection(env,url.searchParams);
    return page(env,{title:'Arquivo do Blog | Yolanda Imóveis',description:'Artigos arquivados da Yolanda Imóveis.',
      path:'/blog/arquivo',archiveVariant:archiveKeys.some(key=>url.searchParams.has(key)),
      content:'<header><a class="'+linkClass+' text-moss blog-back-link" href="/blog">← Voltar para artigos recentes</a></header>'+archive});
  } catch { return unavailable(env,503); }
}

export async function listPage({request,env}) {
  const params = new URL(request.url).searchParams;
  if (archiveKeys.some(key=>params.has(key))) {
    const target = new URL('/blog/arquivo#arquivo',request.url);
    for (const key of archiveKeys) if (params.has(key)) target.searchParams.set(key,params.get(key));
    return Response.redirect(target,302);
  }
  const number = Number(params.get('page') ?? 1);
  if (!Number.isSafeInteger(number) || number < 1 || number > 10000) return unavailable(env);
  try {
    const categories = await publicCategories(env);
    const total = categories.reduce((sum,item) => sum + item.artigos,0);
    const selected = categories.find(item => item.slug === params.get('categoria'));
    const category = selected?.slug || '';
    const articles = await publicArticles(env,{category,offset:(number-1)*BLOG_ACTIVE_LIMIT});
    const pageCount = Math.max(1,Math.ceil((selected?.artigos ?? total)/BLOG_ACTIVE_LIMIT));
    if (number > pageCount) return unavailable(env);
    const pageUrl = value => '/blog' + (category || value > 1
      ? '?' + new URLSearchParams({...category && {categoria:category},...value>1 && {page:String(value)}}).toString() : '');
    const navLink = (value,text) => '<a class="' + linkClass + ' bg-white border border-sand-border" href="' + esc(pageUrl(value)) + '">' + text + '</a>';
    const pagination = pageCount > 1 ? '<nav aria-label="Paginação" class="flex flex-wrap gap-2">' +
      (number > 1 ? navLink(number-1,'Anterior') : '') + (number < pageCount ? navLink(number+1,'Próxima') : '') + '</nav>' : '';
    const pill = (href,text,active) => '<a class="fin-pill min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-heading ' +
      (active ? 'font-bold bg-moss text-white' : 'font-semibold bg-sand text-moss hover:bg-moss-soft') + ' transition-all' +
      '" href="' + esc(href) + '"' + (active ? ' aria-current="page"' : '') + '>' + esc(text) + '</a>';
    const filters = categories.length ? '<nav aria-label="Filtrar por categoria" class="blog-category-filters flex gap-2 max-w-full overflow-x-auto scroll-smooth p-1">' +
      pill('/blog','Todas',!category) + categories.map(item => pill('/blog?categoria=' + item.slug,item.nome,category === item.slug)).join('') + '</nav>' : '';
    const count = await archivedCount(env);
    const archiveLink = count ? '<a class="'+linkClass+' text-moss" href="/blog/arquivo">Ver artigos arquivados ('+count+') →</a>' : '';
    return page(env,{title:'Blog | Yolanda Imóveis',description:'Artigos da Iêda Holanda, corretora independente em Resende e região.',path:pageUrl(number),
      content:'<header class="border-b border-sand-border pb-6 space-y-4">' +
      '<div><a href="/" class="inline-flex min-h-[44px] min-w-[44px] items-center font-heading text-sm font-bold text-moss blog-back-link">← Voltar para a página inicial</a>' +
      '<p class="text-xs font-bold uppercase tracking-widest text-terracotta">BLOG YOLANDA</p>' +
      '<h1 class="font-heading font-extrabold text-moss text-vitrine-hero leading-[1.15] tracking-tight mt-1">Artigos e orientações imobiliárias</h1>' +
      '<p class="mt-2 text-charcoal/80 text-base sm:text-lg leading-relaxed max-w-2xl">Conteúdo prático sobre compra, venda, locação, documentação e mercado local em Resende, Itatiaia (incluindo Penedo), Quatis e Porto Real.</p></div>' +
      filters + archiveLink + '</header>' + (articles.length ? grid(articles) : '<p>Em breve novos artigos por aqui</p><a class="' +
        linkClass + ' bg-moss text-white" href="/#imoveis">Voltar para a vitrine de imóveis</a>') + pagination});
  } catch { return unavailable(env,503); }
}

export async function articlePage({env,params}) {
  try {
    const article = await publicArticle(env,params.slug);
    if (!article) return unavailable(env);
    const path = '/blog/' + article.slug;
    const canonical = origin + path;
    const recent = await publicArticles(env,{limit:2,exclude:article.slug});
    const codes = JSON.parse(article.imoveis_relacionados);
    const related = codes.length ? (await (await publicProperties(env)).json()).items
      .filter(item => codes.includes(item.codigo) && item.status === "Disponível").slice(0,3) : [];
    const relatedLinks = related.map(item => '<li class="bg-white rounded-2xl border border-sand-border p-5 space-y-2">' +
      '<h3 class="font-heading text-base text-moss font-bold">' + esc(item.titulo) + '</h3><p class="text-sm">' +
      [item.tipo,item.bairro,item.codigo].filter(Boolean).map(esc).join(' • ') + '</p>' +
      '<div class="flex flex-wrap gap-2"><a class="' + linkClass + ' text-moss underline" href="' + esc(item.url) + '">Ver Detalhes</a>' +
      '<a class="' + linkClass + ' bg-moss text-white" data-contact-origin="card" target="_blank" rel="noopener noreferrer" href="' +
      esc(contact('Olá Iêda Holanda! Tenho interesse no imóvel ' + item.codigo + ' - ' + item.titulo + '. ' + origin + item.url)) + '">Quero mais detalhes</a></div></li>').join('');
    const cta = contact("Olá Iêda Holanda! Li o artigo '" + article.titulo + "' no site e gostaria de conversar.");
    const category = esc(article.categoria);
    const content = '<article data-blog-article="' + esc(article.slug) + '" data-blog-category="' + category + '" class="max-w-3xl mx-auto space-y-8">' +
      '<nav aria-label="Você está aqui" class="blog-breadcrumb text-sm text-moss"><a href="/">Início</a> / <a href="/blog">Blog</a> / ' +
      '<span class="text-terracotta font-semibold" aria-current="page">' + category + '</span></nav>' +
      '<header class="space-y-4"><p class="inline-flex px-3 py-1 rounded-full bg-terracotta-soft text-terracotta text-xs font-heading font-bold uppercase tracking-widest">' +
      category + '</p><h1 class="font-heading font-extrabold text-moss text-2xl sm:text-3xl leading-tight break-words">' + esc(article.titulo) +
      '</h1><p class="text-sm">Iêda Holanda • CRECI-RJ 112406 • <time datetime="' + esc(article.publicado_em) + '">' + dateLabel(article.publicado_em) +
      '</time> • ' + article.tempo_leitura_min + ' min de leitura</p></header>' +
      '<figure class="blog-article-cover"><div class="rounded-3xl overflow-hidden border border-sand-border bg-white shadow-soft aspect-[16/9] max-h-[440px]">' +
      '<img fetchpriority="high" class="w-full h-full object-cover" src="' + esc(article.capa_url) + '" alt="' + esc(article.capa_alt) + '"></div>' +
      (article.capa_legenda ? '<figcaption class="mt-2 text-xs italic text-center">' + esc(article.capa_legenda) + '</figcaption>' : '') + '</figure>' +
      '<div class="blog-prose prose-yolanda">' + article.corpo_html + '</div>' +
      '<div class="space-y-6 pt-4 border-t border-sand-border"><p class="text-sm text-moss"><strong class="font-heading">Iêda Holanda</strong> • Corretora de Imóveis • CRECI-RJ 112406</p><div class="flex flex-wrap items-center gap-2"><p>Compartilhar este artigo:</p>' +
      '<a class="' + articleShareClass + '" data-blog-share="whatsapp" href="' + esc(contact(canonical)) + '" target="_blank" rel="noopener noreferrer">' +
      articleWhatsAppIcon + 'Enviar no WhatsApp</a>' +
      '<button type="button" class="' + articleShareClass + '" data-blog-share="copy_link" data-url="' + esc(canonical) + '">' +
      '<i data-lucide="link" class="w-4 h-4" aria-hidden="true"></i>Copiar link</button></div><p role="status" data-blog-status></p>' +
      '<section class="bg-moss text-sand rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 shadow-soft">' +
      '<div class="space-y-2"><p class="font-heading text-xs font-bold tracking-widest text-terracotta-on-dark">ATENDIMENTO IÊDA HOLANDA</p>' +
      '<h2 class="font-heading text-vitrine-h2 font-extrabold">Ficou com alguma dúvida sobre este assunto?</h2>' +
      '<p>Converse diretamente comigo pelo WhatsApp para avaliar o seu momento.</p></div>' +
      '<a class="' + articleContactClass + ' text-center sm:shrink-0" data-contact-origin="blog" data-blog-cta href="' + esc(cta) +
      '" target="_blank" rel="noopener noreferrer">' + articleWhatsAppIcon + '<span>Conversar sobre este tema</span></a></section></div></article>' +
      (relatedLinks ? '<section class="space-y-3"><p class="font-heading text-xs font-bold tracking-widest text-terracotta">OPORTUNIDADES NA CARTEIRA</p>' +
      '<h2 class="font-heading text-vitrine-h2 font-extrabold text-moss">Imóveis relacionados a este artigo</h2><ul data-related-properties class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">' + relatedLinks + '</ul></section>' : '') +
      (recent.length ? '<section class="space-y-4"><h2 class="font-heading text-vitrine-h2 font-extrabold text-moss">Leia também</h2>' + grid(recent,true) + '</section>' : '');
    return page(env,{title:article.seo_title || article.titulo,description:article.seo_description || article.resumo,
      path,article:true,related,cover:article.capa_url,content,schema:[
        {'@context':'https://schema.org','@type':'BlogPosting',headline:article.titulo,description:article.resumo,
          datePublished:article.publicado_em,dateModified:article.atualizado_em,image:origin + article.capa_url,
          mainEntityOfPage:canonical,author:{'@type':'Person',name:'Iêda Holanda'}},
        {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
          {'@type':'ListItem',position:1,name:'Início',item:origin + '/'},
          {'@type':'ListItem',position:2,name:'Blog',item:origin + '/blog'},
          {'@type':'ListItem',position:3,name:article.titulo,item:canonical},
        ]},
      ]});
  } catch { return unavailable(env,503); }
}
