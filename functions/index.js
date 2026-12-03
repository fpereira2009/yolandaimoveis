import {publicArticles, MIN_ARTICLES} from './_shared/api/blog.js';
import {faqMarkup} from './_shared/home-faq.js';
import {publicProperties} from './_shared/api/public.js';
import {MIN_TESTIMONIALS} from '../public/js/testimonial-text.js';
import {listTestimonials} from './_shared/api/testimonials.js';
import {BROKER_PHONE, escapeHtml, jsonLd} from './_shared/property-seo.js';

const fallback = '<p>Catálogo temporariamente indisponível.</p>';
const catalogMarker = '<!-- catalog-fallback -->';
const seedMarker = '<!-- catalog-seed -->';

function renderCatalogLinks(items, origin) {
  if (!items.length) return '<p>Nenhum imóvel disponível no momento.</p>';
  return '<ul class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">' + items.map(item => {
    const url = new URL(item.url, origin);
    const message = 'Olá Iêda Holanda! Tenho interesse no imóvel ' + item.codigo + ' - ' + item.titulo + '. ' + url.href;
    const whatsapp = 'https://wa.me/' + BROKER_PHONE + '?text=' + encodeURIComponent(message);
    return '<li class="bg-white rounded-3xl border border-sand-border p-5 space-y-3">' +
      '<h3 class="font-heading font-bold text-moss">' + escapeHtml(item.titulo) + '</h3>' +
      '<p>' + escapeHtml(item.tipo) + ' • ' + escapeHtml(item.bairro) + ' • ' + escapeHtml(item.codigo) + '</p>' +
      '<a class="text-moss underline" href="' + escapeHtml(url.pathname + url.search) + '">Ver Detalhes</a> · ' +
      '<a class="text-moss underline" data-contact-origin="card" href="' + escapeHtml(whatsapp) + '">Quero mais detalhes</a></li>';
  }).join('') + '</ul>';
}

export async function onRequestGet(context) {
  const response = await context.next();
  if (!response.ok || !context.env?.DB || !response.headers.get('content-type')?.includes('text/html')) return response;
  const template = await response.text();
  let catalog = fallback;
  let seed = '';
  let resultsCounter = '';
  const blogRequest = publicArticles(context.env, {limit:6,featured:true}).catch(() => null);
  const testimonialsRequest = listTestimonials(context.env).catch(() => null);
  try {
    const {items} = await (await publicProperties(context.env)).json();
    catalog = renderCatalogLinks(items, new URL(context.request.url).origin);
    resultsCounter = items.length === 1 ? 'Exibindo 1 imóvel' : 'Exibindo ' + items.length + ' imóveis';
    seed = '<script type="application/json" id="catalog-initial-data">' + jsonLd(items) + '</script>';
  } catch {
    // A home continua disponível e o cliente pode tentar a API ou usar o catálogo local.
  }
  const testimonials = await testimonialsRequest;
  const testimonialSeed = testimonials
    ? '<script type="application/json" id="testimonials-initial-data">' + jsonLd(testimonials.length >= MIN_TESTIMONIALS ? testimonials : []) + '</script>'
    : '';
  const articles = await blogRequest;
  const blogSeed = articles ? '<script type="application/json" id="blog-initial-data">' + jsonLd(articles.length >= MIN_ARTICLES ? articles : []) + '</script>' : '';
  const body = template.replace(catalogMarker, () => catalog).replace(seedMarker, () => seed)
    .replace('<!-- faq-content -->', () => faqMarkup())
    .replace('<!-- blog-seed -->', () => blogSeed)
    .replaceAll('data-blog-link hidden', articles?.length >= MIN_ARTICLES ? 'data-blog-link' : 'data-blog-link hidden')
    .replace('<!-- results-counter -->', resultsCounter)
    .replace('<!-- testimonials-seed -->', () => testimonialSeed)
    .replaceAll('data-testimonials-link hidden', testimonials?.length >= MIN_TESTIMONIALS ? 'data-testimonials-link' : 'data-testimonials-link hidden');
  const headers = new Headers(response.headers);
  for (const name of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(name);
  headers.set('Cache-Control', 'no-store');
  return new Response(body, {status: response.status, headers});
}
