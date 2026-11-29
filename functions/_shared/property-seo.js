// SEO/SSR para Preview e Production; helpers puros (sem dependências Node).
export const SITE_NAME = 'Yolanda Transações Imobiliárias';
export const BROKER_NAME = 'Iêda Holanda';
export const BROKER_PHONE = '5524999040775';
const STATES = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));

export function slugPart(value) {
  return String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'imovel';
}
export function cityAndState(value) {
  const input = String(value || 'Resende - RJ').trim();
  const match = /^(.*)\s+-\s+([A-Z]{2})$/i.exec(input);
  return match && STATES.has(match[2].toUpperCase())
    ? { city: match[1].trim(), state: match[2].toUpperCase() }
    : { city: input || 'Resende', state: 'RJ' };
}
export function codeFor(id) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new Error('Identificador inválido');
  return `YTI-${String(id).padStart(4, '0')}`;
}
export function slugFor(property) {
  const {city, state} = cityAndState(property.city);
  const type = slugPart(property.type);
  const useArea = type === 'comercial' || type === 'terreno';
  const rawArea = Number(property.area_m2);
  // Banco D1: area_m2 é INTEGER >= 0. Não inventamos metragem quando está ausente.
  const size = useArea
    ? (Number.isSafeInteger(rawArea) && rawArea > 0 ? `${rawArea}m2` : 'area-nao-informada')
    : (Number(property.bedrooms) > 0 ? `${Number(property.bedrooms)}-${Number(property.bedrooms) === 1 ? 'quarto' : 'quartos'}` : '');
  return [type, size, slugPart(property.neighborhood), slugPart(city), state.toLowerCase(),
    codeFor(property.id).toLowerCase()].filter(Boolean).join('-');
}
export function slugId(slug) {
  const match = /-yti-(\d{4,})$/.exec(String(slug || ''));
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) && n > 0 && match[1] === String(n).padStart(4, '0') ? n : null;
}
export const propertyPath = slug => `/imoveis/${encodeURIComponent(slug)}`;
export const escapeHtml = value => String(value ?? '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export const jsonLd = value => JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
// Preserva somente marcação rica simples sem atributos (safe allowlist),
// mantendo scripts, handlers HTML e tags desconhecidas escapados.
export function safeDescription(value) {
  const escaped = escapeHtml(value || '');
  return escaped.replace(/&lt;(\/?)(p|strong|b|em|i|u|ul|ol|li|h4|br)&gt;/gi,
    (full, closing, tag) => tag.toLowerCase() === 'br' && closing ? '' : `<${closing}${tag.toLowerCase()}>`);
}
export const currencyBR = number => new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL', maximumFractionDigits:0 }).format(Number(number||0));
export function publicImage(row, propertyId, thumbnail = false) {
  // Nunca aceitar chaves arbitrárias da tabela no HTML; impede path traversal.
  const key = thumbnail ? row?.thumb_key : row?.object_key;
  const suffix = thumbnail ? "-thumb" : "";
  if (!key || !new RegExp(`^properties/${propertyId}/[0-9a-f-]{36}${suffix}\\.(?:webp|jpg)$`, 'i').test(key)) return null;
  return '/api/media/file/' + key.split('/').map(encodeURIComponent).join('/');
}
export function seoResponse(status, body, additional={}) {
  return new Response(body, {status, headers:{
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'private, no-store',
    'X-Robots-Tag':'noindex, nofollow', 'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'strict-origin-when-cross-origin', 'X-Frame-Options':'DENY', ...additional
  }});
}
const featureNumber = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 21 });

function numericFeature(value, integer = false) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.trim();
  // Um separador com três dígitos após um grupo inicial de 1–3 pode indicar milhares.
  if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(text)) return null;
  const pattern = integer ? /^(?:\d+(?:[.,]0+)?|[.,]0+)$/ : /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
  if (!pattern.test(text)) return null;
  const number = Number(text.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

export function propertyFeatures(property) {
  const features = [];
  const area = numericFeature(property.area_m2);
  if (area > 0) {
    features.push({ key: 'area_m2', value: area, label: 'Área', display: featureNumber.format(area) + ' m²' });
  }
  for (const [key, singular, plural, minimum] of [
    ['bedrooms', 'Quarto', 'Quartos', 1],
    ['bathrooms', 'Banheiro', 'Banheiros', 1],
    ['parking', 'Vaga', 'Vagas', 0],
  ]) {
    const value = numericFeature(property[key], true);
    if (Number.isSafeInteger(value) && value >= minimum) {
      features.push({ key, value, label: value === 1 ? singular : plural, display: featureNumber.format(value) });
    }
  }
  return features;
}

// Fonte única para metadados e descrição pública de fallback.
export function propertySeoText(property) {
  const {city,state} = cityAndState(property.city);
  const isRent = property.purpose === 'Alugar';
  const offerVerb = isRent ? 'para alugar' : 'à venda';
  const useArea = ['terreno', 'comercial'].includes(slugPart(property.type));
  const features = propertyFeatures(property);
  const headlineKey = useArea ? 'area_m2' : 'bedrooms';
  const text = ({ key, display, label }) => key === 'area_m2' ? display : display + ' ' + label.toLowerCase();
  const headline = features.find(feature => feature.key === headlineKey);
  const headlineFeature = headline ? text(headline) : '';
  const title = `${[property.type, headlineFeature, offerVerb].filter(Boolean).join(' ')} em ${property.neighborhood}, ${city} ${state} | Yolanda`;
  const price = property.price > 0 ? currencyBR(property.price) : 'Preço sob consulta';
  const attributes = features.filter(feature => feature !== headline)
    .map(feature => text(feature) + (feature.key === 'area_m2' ? ' de área' : ''));
  const description = `${[property.type, headlineFeature, offerVerb].filter(Boolean).join(' ')} em ${property.neighborhood}, ${city} - ${state}. ${attributes.length ? attributes.join(', ') + '. ' : ''}${price}${isRent && property.price > 0 ? ' por mês' : ''}. Consulte Iêda Holanda CRECI-RJ 112406.`.replace(/\s+/g,' ').trim();
  return {isRent,title,price,features,description};
}
export function publicDescription(property) {
  const original = String(property.description ?? '');
  // Use a stripped copy only to detect content. Rendering still sanitizes the original.
  const invisible = /[\p{White_Space}\p{Default_Ignorable_Code_Point}]/gu;
  const visible = original.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?[a-z][a-z0-9:-]*(?=[\s/>])(?:"[^"]*"|'[^']*'|[^'"<>])*>/gi, '')
    .replace(/&nbsp(?:;|(?![a-zA-Z0-9=]))/g, '')
    .replace(/&(?:NonBreakingSpace|Tab|NewLine|ensp|emsp|emsp13|emsp14|numsp|puncsp|thinsp|ThinSpace|hairsp|VeryThinSpace|MediumSpace|ThickSpace|ZeroWidthSpace|NegativeVeryThinSpace|NegativeThinSpace|NegativeMediumSpace|NegativeThickSpace|NoBreak|zwnj|zwj|lrm|rlm);/g, '')
    .replace(/&#(x[\da-f]+|\d+);?/gi, (entity, value) => {
      const hex = value[0].toLowerCase() === 'x';
      const codePoint = Number.parseInt(hex ? value.slice(1) : value, hex ? 16 : 10);
      return codePoint <= 0x10ffff && String.fromCodePoint(codePoint).replace(invisible, '') === '' ? '' : entity;
    })
    .replace(invisible, '');
  return visible ? original : propertySeoText(property).description;
}
export function makeHtml(property, images, requestUrl, isProduction = false) {
  const code = codeFor(property.id), {city,state} = cityAndState(property.city);
  const url = new URL(requestUrl);
  const canonical = (isProduction ? 'https://yolandaimoveis.com.br' : url.origin) + propertyPath(property.slug || slugFor(property));
  const {isRent,title,price,features,description} = propertySeoText(property);
  const { area_m2: area, bedrooms, bathrooms, parking } = Object.fromEntries(features.map(({ key, value }) => [key, value]));
  const sizes = '(min-width: 1280px) 800px, (min-width: 1024px) 64vw, calc(100vw - 34px)';
  const phoneMedia = '(width <= 440px)';
  const validDimension = size => Number.isInteger(size) && size > 0 && size <= 1600;
  const gallery = images.flatMap(row => {
    const path = publicImage(row, property.id);
    if (!path) return [];
    const thumbnail = publicImage(row, property.id, true);
    const {width, height, thumb_width: thumbWidth, thumb_height: thumbHeight} = row;
    const knownDimensions = validDimension(width) && validDimension(height);
    const srcset = knownDimensions && thumbnail && validDimension(thumbWidth) &&
      validDimension(thumbHeight) && thumbWidth < width
      ? escapeHtml(`${thumbnail} ${thumbWidth}w, ${path} ${width}w`) : '';
    // Fotos legadas sem metadados reservam a mesma proporção 16:10 da galeria.
    return [{path, srcset, phonePhoto: srcset && thumbWidth >= 440 ? escapeHtml(thumbnail) : '',
      width: knownDimensions ? width : 1600, height: knownDimensions ? height : 1000}];
  });
  const photos = gallery.map(image => image.path);
  const safeTitle=escapeHtml(property.title), photo=photos[0];
  const mediaTags = photo ? `<meta property="og:image" content="${escapeHtml(url.origin+photo)}"><meta name="twitter:card" content="summary_large_image">` : '';
  const coverSrcset = gallery[0]?.srcset;
  const phoneCover = gallery[0]?.phonePhoto;
  const phonePreload = phoneCover ? `<link rel="preload" as="image" href="${phoneCover}" fetchpriority="high" media="${phoneMedia}">` : '';
  const photoPreload = photo ? `<link rel="preload" as="image" href="${escapeHtml(photo)}" fetchpriority="high"${coverSrcset
    ? ` imagesrcset="${coverSrcset}" imagesizes="${sizes}"` : ''}${phoneCover ? ' media="(width > 440px)"' : ''}>` : '';
  const details = publicDescription(property);
  const jsonSchema = {
    '@context':'https://schema.org','@type':'RealEstateListing',name:property.title,
    url:canonical,description,dateModified:property.updated_at,
    image:photos.map(path=>url.origin+path),

    mainEntity: {
      '@type': ({Casa:'House',Apartamento:'Apartment',Cobertura:'Apartment'})[property.type] || 'Place',
      name: title,
      address: {'@type':'PostalAddress',addressLocality:city,addressRegion:state,addressCountry:'BR'},
      containedInPlace: {'@type':'Place',name:property.neighborhood},
      ...(area !== undefined ? {floorSize:{'@type':'QuantitativeValue',value:area,unitCode:'MTK'}} : {}),
      ...(bedrooms !== undefined ? {numberOfBedrooms:bedrooms} : {}),
      ...(bathrooms !== undefined ? {numberOfBathroomsTotal:bathrooms} : {}),
      ...(parking !== undefined ? {additionalProperty:{'@type':'PropertyValue',name:'Vagas',value:parking}} : {})
    },
    ...(property.price > 0 ? {offers:{'@type':'Offer',price:String(property.price),priceCurrency:'BRL',
      businessFunction:'http://purl.org/goodrelations/v1#'+(isRent?'LeaseOut':'Sell'),url:canonical,
      ...(property.status==='Disponível'?{availability:'https://schema.org/InStock'}:{}),
      ...(isRent?{priceSpecification:{'@type':'UnitPriceSpecification',price:Number(property.price),priceCurrency:'BRL',unitText:'MONTH',unitCode:'MON'}}:{})}} : {})
  };
  const crumbs = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Início',item:new URL('/', canonical).href},
    {'@type':'ListItem',position:2,name:property.title,item:canonical}
  ]};
  const locationText=escapeHtml(`${property.neighborhood} • ${city} - ${state}`);
  const photoSlides = gallery.length ? gallery.map(({path, width, height, srcset, phonePhoto}, i) => {
    const responsive = srcset ? ` srcset="${srcset}" sizes="${sizes}"` : '';
    const image = `<img src="${escapeHtml(path)}" width="${width}" height="${height}"${responsive} alt="Foto ${i+1} do imóvel ${safeTitle}" ${i?'loading="lazy"':'loading="eager" fetchpriority="high"'} decoding="async" draggable="false" class="w-full h-full object-cover">`;
    const slide = !i && phonePhoto ? `<picture class="block h-full"><source media="${phoneMedia}" srcset="${phonePhoto}">${image}</picture>` : image;
    return `<div class="seo-slide ${i?'hidden':''}" data-slide="${i}">${slide}<span class="hidden seo-image-fallback">Imagem não disponível</span></div>`;
  }).join('') : '<div class="flex items-center justify-center aspect-[16/10] text-moss font-heading font-bold bg-moss-soft property-ssr-no-photo">Imagem não disponível</div>';
  const phoneText=`Olá Iêda Holanda! Tenho interesse no imóvel ${code} - ${property.title} (${property.neighborhood}, ${city}) anunciado no site da Yolanda Transações Imobiliárias. ${canonical}`;
  const wa=`https://wa.me/${BROKER_PHONE}?text=${encodeURIComponent(phoneText)}`;
  const featuresHtml = features.length ? `<div data-property-features class="grid grid-cols-${features.length} property-detail-features gap-2 border-y border-sand-border py-5">${features.map(({ key, label, display }) => {
    const value = escapeHtml(display);
    const accessible = key === 'area_m2'
      ? 'Área: ' + escapeHtml(display.replace(/ m²$/, '')) + ' metros quadrados'
      : value + ' ' + escapeHtml(label);
    return `<div class="rounded-xl bg-sand px-3 py-3 text-center"><span class="property-feature-label">${accessible}</span><div title="${accessible}" aria-hidden="true"><svg class="property-feature-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/img/property-features.svg#${escapeHtml(key)}"/></svg><span class="property-feature-value font-heading font-extrabold text-moss">${value.replace(/[.,]/g, '$&<wbr>').replace(/ m²$/, ' <span class="property-feature-unit">m²</span>')}</span></div></div>`;
  }).join('')}</div>` : '';
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${phonePreload}${photoPreload}<!-- Google Tag Manager -->
    <script>
    (function(w,d,s,l,i){w[l]=w[l]||[];
    w[l].push({'gtm.start': new Date().getTime(),event:'gtm.js'});
    var f=d.getElementsByTagName(s)[0],
    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';
    j.async=true;
    j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
    f.parentNode.insertBefore(j,f);
    })(window,document,'script','dataLayer','GTM-PT6FQG5R');
    </script>
    <!-- End Google Tag Manager -->
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(canonical)}">
<meta name="robots" content="${isProduction ? 'index,follow' : 'noindex,nofollow'}"><meta property="og:type" content="article"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">${mediaTags}
<link rel="stylesheet" href="/css/tailwind.min.css"><link rel="stylesheet" href="/css/property-features.css?v=4.9.0&amp;rev=3"><link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<style>body{background:#F5F2EB;color:#232825;font-family:Inter,sans-serif}h1,h2,h3,.font-heading{font-family:'Plus Jakarta Sans',sans-serif}.seo-slide{aspect-ratio:16/10}body img{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-user-drag:none}.seo-slide img{user-select:none;-webkit-user-drag:none;-webkit-touch-callout:none}.seo-slide.hidden{display:none}.property-description{white-space:pre-line;overflow-wrap:anywhere}.property-description p+p{margin-top:.7em}.property-description h4{font-weight:800;color:#2C4A3E;margin:.75em 0 .35em}.property-description ul{list-style:disc;padding-left:1.5em}.property-description ol{list-style:decimal;padding-left:1.5em}</style>
<script type="application/ld+json">${jsonLd(jsonSchema)}</script><script type="application/ld+json">${jsonLd(crumbs)}</script>
</head><body class="overflow-x-hidden antialiased"><!-- Google Tag Manager (noscript) -->
    <noscript>
    <iframe
        src="https://www.googletagmanager.com/ns.html?id=GTM-PT6FQG5R"
        height="0"
        width="0"
        style="display:none;visibility:hidden">
    </iframe>
    </noscript>
<!-- End Google Tag Manager (noscript) -->
<header class="property-site-header bg-sand/95 border-b border-sand-border sticky top-0 z-40 backdrop-blur-md"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex justify-between items-center gap-3"><a href="/" class="flex items-center gap-2.5"><img src="/img/logo-128.webp" width="128" height="128" decoding="async" alt="Logotipo Yolanda Transações Imobiliárias" class="h-10 w-auto max-w-[44px]"><div><strong class="font-heading text-moss font-extrabold">Yolanda</strong><span class="block text-[10px] font-semibold text-moss uppercase tracking-wider">Transações Imobiliárias</span></div></a><nav class="flex items-center gap-4 text-sm font-semibold"><a href="/#imoveis" class="text-moss hover:text-terracotta">Imóveis</a><a data-contact-origin="seo_header" href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="bg-terracotta text-white rounded-xl px-4 py-2.5 hover:bg-terracotta-hover">WhatsApp</a></nav></div></header>
<main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-16"><nav aria-label="Breadcrumb" class="text-sm text-moss mb-5"><a class="underline" href="/">Início</a> / <a class="underline" href="/#imoveis">Imóveis</a> / <span aria-current="page">${escapeHtml(code)}</span></nav>
<div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"><article class="lg:col-span-8 bg-white rounded-3xl border border-sand-border shadow-card overflow-hidden">
<header class="property-detail-header"><div class="flex flex-wrap gap-2 mb-3"><span class="rounded-full bg-moss text-white px-3 py-1 text-xs font-bold">${escapeHtml(property.purpose)}</span><span class="rounded-full bg-sand text-moss px-3 py-1 text-xs font-bold">${escapeHtml(code)}</span></div><p class="text-terracotta font-semibold text-sm mb-2">${escapeHtml(property.type)} • ${locationText}</p><h1 class="text-moss font-heading font-extrabold text-2xl sm:text-3xl leading-tight">${safeTitle}</h1><p class="font-heading font-extrabold text-charcoal text-3xl property-ssr-price">${escapeHtml(price).replace(/\.(?=\d)/g, '$&<wbr>')}${isRent && property.price > 0 ? ' / mês' : ''}</p></header>
<div class="relative bg-moss-soft" id="seo-gallery" data-count="${photos.length}" aria-label="Galeria de imagens do imóvel">${photoSlides}
${photos.length>1?`<button type="button" id="seo-prev" aria-label="Foto anterior" class="absolute top-1/2 left-3 -translate-y-1/2 property-detail-control rounded-full bg-white/95 text-moss font-bold px-3 py-2 shadow-md">‹</button><button type="button" id="seo-next" aria-label="Próxima foto" class="absolute top-1/2 right-3 -translate-y-1/2 property-detail-control rounded-full bg-white/95 text-moss font-bold px-3 py-2 shadow-md">›</button><span id="seo-counter" aria-live="polite" class="absolute bottom-3 right-3 bg-charcoal/80 text-white text-xs rounded-lg px-3 py-1">1 / ${photos.length}</span>`:''}</div>
<div class="property-detail-share"><button id="seo-share" type="button" class="property-detail-control rounded-xl bg-sand text-moss px-5 py-3 text-sm font-semibold">Compartilhar este imóvel</button></div>
<div class="p-5 sm:p-8 property-ssr-details">${featuresHtml}<h2 class="font-heading font-bold text-moss text-xl mt-7 mb-3">Descrição do imóvel</h2><div class="property-description text-charcoal/80 text-sm sm:text-base leading-relaxed">${safeDescription(details)}</div></div></article>
<aside class="lg:col-span-4 space-y-4"><section class="bg-white rounded-3xl border border-sand-border shadow-card p-6"><h2 class="font-heading text-moss text-lg font-extrabold">Atendimento personalizado</h2><p class="text-sm text-charcoal/70 mt-2">Iêda Holanda | Corretora de Imóveis<br>CRECI-RJ 112406</p><a data-contact-origin="seo_sidebar" href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="block text-center mt-5 rounded-xl bg-terracotta hover:bg-terracotta-hover text-white px-5 py-3.5 font-heading font-bold">Tenho Interesse · WhatsApp</a></section>
<section class="bg-white rounded-3xl border border-sand-border shadow-card p-6"><h2 class="font-heading text-moss text-lg font-extrabold mb-3">Solicitar atendimento</h2><form id="seo-interest"><input type="text" name="website" tabindex="-1" aria-hidden="true" class="hidden" autocomplete="off"><label class="block text-sm font-bold mb-1" for="seo-name">Seu nome</label><input id="seo-name" name="name" required minlength="2" maxlength="120" class="w-full mb-3 px-4 py-3 rounded-xl bg-sand/70 border border-sand-border" autocomplete="name"><label class="block text-sm font-bold mb-1" for="seo-phone">WhatsApp com DDD</label><input id="seo-phone" name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="(24) 99999-9999" class="w-full mb-4 px-4 py-3 rounded-xl bg-sand/70 border border-sand-border"><button type="submit" class="w-full rounded-xl bg-moss text-white px-5 py-3 font-heading font-bold">Enviar e chamar no WhatsApp</button><p id="seo-form-message" role="status" aria-live="polite" class="text-xs mt-3 text-moss"></p></form></section></aside></div></main>
<footer class="bg-moss-dark text-sand/85 px-4 sm:px-6 lg:px-8 py-8 text-center text-xs"><p>Yolanda Transações Imobiliárias — Iêda Holanda • CRECI-RJ 112406</p><a href="/privacidade" class="underline mr-4">Política de Privacidade</a><a href="/termos" class="underline">Termos de Serviço</a></footer>
<script>window.YTIProperty=${jsonLd({codigo:code,titulo:property.title,tipo:property.type,cidade:property.city,bairro:property.neighborhood,valor:property.price,finalidade:property.purpose})};const WA_LINK=${jsonLd(wa)},PROPERTY_CODE=${jsonLd(code)},PROPERTY_URL=${jsonLd(canonical)};</script><script src="/js/analytics.js?v=4.7.9" defer></script><script src="/js/property-detail-preview.js?v=4.9.0&amp;rev=2" defer></script></body></html>`;
}
