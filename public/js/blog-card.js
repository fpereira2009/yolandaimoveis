const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);

export function blogCard(item, index, origin, {heading = 'h3', showCover = true} = {}) {
  if (!item || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug ?? '')) return '';
  const imageClass = 'absolute inset-0 w-full h-full object-cover object-center';
  const image = /^\/api\/media\/file\/blog\/[a-z0-9/.-]+$/.test(item.miniatura_url)
    ? '<img class="' + imageClass + '" loading="lazy" src="' + escape(item.miniatura_url) + '" alt="' + escape(item.capa_alt) + '">' : '';
  const featured = item.destaque === 1 || item.destaque === true
    ? '<span class="absolute top-3 left-3 bg-terracotta text-white text-xs font-semibold px-3 py-1 rounded-full">Destaque</span>' : '';
  const date = /^\d{4}-\d{2}-\d{2}/.test(item.publicado_em)
    ? '<time class="text-xs text-charcoal/75" datetime="' + escape(item.publicado_em) + '">' + item.publicado_em.slice(0,10).split('-').reverse().join('/') + '</time>' : '';
  const duration = Number.isSafeInteger(item.tempo_leitura_min) && item.tempo_leitura_min > 0
    ? '<span class="text-xs text-charcoal/75">' + item.tempo_leitura_min + ' min</span>' : '';
  const tag = heading === 'h2' ? 'h2' : 'h3';
  return '<li class="bg-white rounded-2xl border border-sand-border shadow-card overflow-hidden flex flex-col snap-start">' +
    '<a class="flex flex-1 flex-col min-h-[44px]" href="/blog/' + escape(item.slug) + '" data-blog-card="' + escape(item.slug) +
    '" data-blog-position="' + (index+1) + '" data-blog-origin="' + escape(origin) + '">' +
    (showCover ? '<div class="relative w-full aspect-video overflow-hidden shrink-0 bg-sand" data-blog-cover>' + image + featured + '</div>' : '') +
    '<div class="p-5 flex-1 flex flex-col"><div class="flex flex-wrap items-center justify-between gap-2">' +
    '<span class="text-xs font-bold uppercase tracking-wider text-terracotta">' + escape(item.categoria) + '</span>' + date + '</div>' +
    '<' + tag + ' class="font-heading font-bold text-moss text-base sm:text-lg leading-snug mt-2 line-clamp-2">' + escape(item.titulo) + '</' + tag + '>' +
    '<p class="text-sm text-charcoal/80 mt-2 line-clamp-3">' + escape(item.resumo) + '</p>' +
    '<div class="mt-auto pt-4 flex flex-wrap items-center justify-between gap-2">' +
    '<span class="font-heading font-semibold text-sm text-moss">Ler artigo →</span>' + duration + '</div></div></a></li>';
}
