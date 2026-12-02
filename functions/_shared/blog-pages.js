import {MIN_ARTICLES, publicArticle, publicArticles, publicCategories} from './api/blog.js';
import {publicProperties} from './api/public.js';
import {escapeHtml as esc,jsonLd} from './property-seo.js';
import {listTestimonials} from './api/testimonials.js';
import {MIN_TESTIMONIALS} from '../../public/js/testimonial-text.js';
import {origin} from './property-url.js';

const contact = message => 'https://wa.me/5524999040775?text=' + encodeURIComponent(message);
const linkClass = 'inline-flex min-h-[44px] items-center justify-center px-4 py-3 rounded-xl font-bold';
const cache = 'public, max-age=0, must-revalidate';
async function page(env,{title,description,path,content,cover='',schema=[],article=false,status=200}) {
  // Use the static home template as the source of the shared navigation and footer.
  const [template, testimonials, categories] = await Promise.all([
    env.ASSETS.fetch(origin + '/index.html').then(response => response.text()),
    listTestimonials(env).catch(() => []),
    publicCategories(env).catch(() => []),
  ]);
  const header = template.match(/<header\b[\s\S]*?<\/header>/)[0]
    .replaceAll('href="#', 'href="/#')
    .replaceAll('data-testimonials-link hidden', testimonials.length >= MIN_TESTIMONIALS ? 'data-testimonials-link' : 'data-testimonials-link hidden')
    .replaceAll('data-blog-link hidden', categories.reduce((total, item) => total + item.artigos, 0) >= MIN_ARTICLES ? 'data-blog-link' : 'data-blog-link hidden');
  const footer = template.match(/<footer\b[\s\S]*?<\/footer>/)[0].replaceAll('href="#', 'href="/#');
  const canonical = origin + path;
  const preview = env.MEDIA_ENV !== 'production';
  const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':status === 200 ? cache : 'no-store',
    'X-Content-Type-Options':'nosniff'};
  if (preview) headers['X-Robots-Tag'] = 'noindex, nofollow';
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><link rel="canonical" href="' + esc(canonical) +
    '"><meta property="og:type" content="' + (article ? 'article' : 'website') + '"><meta property="og:title" content="' + esc(title) +
    '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '">' +
    (cover ? '<meta property="og:image" content="' + esc(origin + cover) + '"><link rel="preload" as="image" href="' + esc(cover) + '">' : '') +
    (preview ? '<meta name="robots" content="noindex,nofollow">' : '') +
    schema.map(value => '<script type="application/ld+json">' + jsonLd(value) + '</script>').join('') +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap">' +
    '<link rel="stylesheet" href="/css/tailwind.min.css"><link rel="stylesheet" href="/css/property-features.css?v=4.9.0&amp;rev=4"><link rel="stylesheet" href="/css/editorial.css?v=4.13.0"><link rel="stylesheet" href="/css/consent.css?v=4.13.0">' +
    '<script src="/js/consent.js?v=4.13.0" defer></script><script src="/js/analytics.js?v=4.13.0" defer></script><script src="/js/blog-client.js?v=4.13.0&amp;rev=2" defer></script>' +
    '<script src="/js/lucide-vitrine-472.js?v=4.7.2" defer></script>' +
    '</head><body class="bg-sand text-charcoal font-sans text-[15px]">' + header +
    '<main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">' + content + '</main>' + footer + '</body></html>';
  return new Response(html,{status,headers});
}
function card(item,index) {
  return '<li class="min-w-0 bg-white rounded-2xl border border-sand-border shadow-soft overflow-hidden"><a class="block min-h-[44px]" href="/blog/' + esc(item.slug) +
    '" data-blog-card="' + esc(item.slug) + '" data-blog-origin="blog" data-blog-position="' + (index+1) + '">' +
    '<img class="w-full aspect-video object-cover" loading="lazy" src="' + esc(item.miniatura_url) + '" alt="' + esc(item.capa_alt) + '">' +
    '<div class="p-4"><p class="text-xs text-moss font-bold">' + esc(item.categoria) + '</p><h2 class="font-heading font-bold text-moss text-lg">' + esc(item.titulo) +
    '</h2><p class="mt-2 break-words">' + esc(item.resumo) + '</p></div></a></li>';
}
function unavailable(env, status = 404) {
  const title = status === 404 ? 'Artigo não encontrado' : 'Blog temporariamente indisponível';
  return page(env,{status,title,description:title,path:'/blog',content:'<h1 class="text-3xl font-bold text-moss">' + title +
    '</h1><a class="' + linkClass + ' text-moss underline" href="/blog">Ver artigos</a><a class="' + linkClass + ' text-moss underline" href="/">Voltar à vitrine</a>'});
}
const grid = items => '<ul class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">' + items.map(card).join('') + '</ul>';

export async function listPage({request,env}) {
  const params = new URL(request.url).searchParams;
  const number = Number(params.get('page') ?? 1);
  if (!Number.isSafeInteger(number) || number < 1 || number > 10000) return unavailable(env);
  try {
    const categories = await publicCategories(env);
    const total = categories.reduce((sum,item) => sum + item.artigos,0);
    const selected = total > 12 ? categories.find(item => item.slug === params.get('categoria')) : null;
    const category = selected?.slug || '';
    const articles = await publicArticles(env,{category,offset:(number-1)*9});
    const pageCount = Math.max(1,Math.ceil((selected?.artigos ?? total)/9));
    if (number > pageCount) return unavailable(env);
    const pageUrl = value => '/blog' + (category || value > 1
      ? '?' + new URLSearchParams({...category && {categoria:category},...value>1 && {page:String(value)}}).toString() : '');
    const navLink = (value,text) => '<a class="' + linkClass + ' bg-white border border-sand-border" href="' + esc(pageUrl(value)) + '">' + text + '</a>';
    const pagination = pageCount > 1 ? '<nav aria-label="Paginação" class="flex flex-wrap gap-2">' +
      (number > 1 ? navLink(number-1,'Anterior') : '') + (number < pageCount ? navLink(number+1,'Próxima') : '') + '</nav>' : '';
    const filters = total > 12 ? '<nav aria-label="Filtrar por categoria" class="flex flex-wrap gap-2"><a class="' + linkClass +
      ' bg-white border border-sand-border" href="/blog">Todas</a>' + categories.map(item => '<a class="' + linkClass +
      ' bg-white border border-sand-border" href="/blog?categoria=' + esc(item.slug) + '"' +
      (category === item.slug ? ' aria-current="page"' : '') + '>' + esc(item.nome) + '</a>').join('') + '</nav>' : '';
    return page(env,{title:'Blog | Yolanda Imóveis',description:'Artigos da Iêda Holanda, corretora independente em Resende e região.',path:pageUrl(number),
      content:'<h1 class="font-heading text-3xl font-extrabold text-moss">Blog</h1><p>Que bom ter você aqui! Preparei estes artigos para esclarecer suas dúvidas e ajudar você a decidir com segurança. Aproveite a leitura. — Iêda Holanda</p>' + filters +
      (articles.length ? grid(articles) : '<p>Ainda não há artigos publicados.</p><a class="' + linkClass + ' underline text-moss" href="/">Voltar à vitrine</a>') + pagination});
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
    const currency = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
    const relatedLinks = related.map(item => '<li><a class="' + linkClass + ' underline text-moss" href="' + esc(item.url) + '">' + esc(item.titulo) + ' · ' + esc(item.codigo) + ' · ' + esc(item.bairro) + ' · ' + esc(item.valor > 0 ? currency.format(item.valor) : 'Sob consulta') + '</a></li>').join('');
    const date = article.publicado_em.slice(0,10).split('-').reverse().join('/');
    const cta = contact("Olá Iêda Holanda! Li o artigo '" + article.titulo + "' no site e gostaria de conversar.");
    const articleAttr = ' data-blog-article="' + esc(article.slug) + '"';
    const content = '<article' + articleAttr + ' data-blog-category="' + esc(article.categoria) + '" class="max-w-4xl mx-auto space-y-6">' +
      '<p class="font-heading font-bold text-moss text-lg">Categoria do Artigo: ' + esc(article.categoria) + '</p><h1 class="font-heading text-3xl font-extrabold text-moss break-words">' + esc(article.titulo) +
      '</h1><div class="flex justify-between items-center gap-2"><p>Iêda Holanda • CRECI-RJ 112406</p>' + '<a class="' + linkClass + ' bg-white text-moss min-w-[44px]" aria-label="Compartilhar no WhatsApp" title="Compartilhar no WhatsApp" data-blog-share="whatsapp" href="' + esc(contact(canonical)) + '" target="_blank" rel="noopener noreferrer"><i data-lucide="message-circle" class="w-5 h-5" aria-hidden="true"></i></a>' + '</div><p><time datetime="' + esc(article.publicado_em) + '">' + date + '</time> · ' + article.tempo_leitura_min + ' min de leitura</p>' +
      '<img fetchpriority="high" class="w-full rounded-2xl" src="' + esc(article.capa_url) + '" alt="' + esc(article.capa_alt) + '">' +
      '<div class="blog-prose">' + article.corpo_html + '</div><div class="flex flex-wrap gap-2">' +
      '<a class="' + linkClass + ' bg-moss text-white" data-contact-origin="blog" data-blog-cta href="' + esc(cta) + '" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a>' +
      '<button type="button" class="' + linkClass + ' bg-white text-moss" data-blog-share="copy_link" data-url="' + esc(canonical) + '">Copiar link</button></div><p role="status" data-blog-status></p>' +
      (relatedLinks ? '<section><h2 class="font-heading text-xl font-bold text-moss">Imóveis relacionados</h2><ul>' + relatedLinks + '</ul></section>' : '') +
      '</article>' + (recent.length ? '<section class="space-y-4 bg-white rounded-2xl border border-sand-border shadow-soft p-4"><h2 class="font-heading text-xl font-bold text-moss">Leia também:</h2>' + grid(recent) + '</section>' : '');
    return page(env,{title:article.seo_title || article.titulo,description:article.seo_description || article.resumo,
      path,article:true,cover:article.capa_url,content,schema:[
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
