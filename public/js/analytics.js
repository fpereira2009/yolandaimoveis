// 4.7.8 — only explicitly selected public property fields enter dataLayer.
(() => {
  const events = new Set(['property_view','whatsapp_click','lead_whatsapp','owner_lead','property_share','phone_click','property_search','property_filter','lead_error','property_nav']);
  const fields = {property_code:'codigo',property_name:'titulo',property_type:'tipo',property_city:'cidade',property_neighborhood:'bairro',property_price:'valor',property_purpose:'finalidade'};
  const origins = new Set(['card','modal','header','hero','services','broker','footer','floating_button','seo_header','seo_sidebar','seo_form','interest_form','owner_form','filters']);
  const navigationHosts = new Set(['yolandaimoveis.com.br', 'www.yolandaimoveis.com.br', 'dev.yolanda-site.pages.dev', 'teste.yolanda-site.pages.dev']);
  const directions = new Set(['prev', 'next']);
  function track(event, property, origin, filters) {
    if (!events.has(event)) return;
    const navigation = event === 'property_nav';
    if (navigation && (!navigationHosts.has(window.location?.hostname) || !directions.has(filters?.direction))) return;
    const payload = {event, contact_origin: !navigation && origins.has(origin) ? origin : null};
    if (navigation) payload.direction = filters.direction;
    // Explicit nulls clear previous property context in GTM data model.
    for (const [key, field] of Object.entries(fields)) {
      const value = navigation ? null : property?.[field];
      payload[key] = key === 'property_price' ? (value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null) : (typeof value === 'string' ? value : null);
    }
    const discovery = event === 'property_search' || event === 'property_filter';
    const allowed = (v, values) => values.includes(v) ? v : null;
    const count = discovery && Number.isSafeInteger(filters?.count) && filters.count >= 0 ? filters.count : null;
    const priceBound = value => Number.isSafeInteger(value) && value >= 0 && value <= 9999999999 ? value : null;
    Object.assign(payload, {
      filter_purpose: discovery ? allowed(filters?.purpose, ['Todos','Comprar','Alugar']) : null,
      filter_type: discovery ? allowed(filters?.type, ['Todos','Apartamento','Casa','Kitnet','Terreno','Comercial','Chácara/Sítio']) : null,
      filter_location: discovery && typeof filters?.location === 'string' && filters.location.length <= 80 && /^[\p{L}\p{M} .'-]+$/u.test(filters.location) ? filters.location : null,
      filter_bedrooms: discovery ? allowed(filters?.bedrooms, [0,1,2,3,4]) : null,
      filter_price_min: event === 'property_filter' ? priceBound(filters?.priceMin) : null,
      filter_price_max: event === 'property_filter' ? priceBound(filters?.priceMax) : null,
      search_used: discovery ? Boolean(filters?.searchUsed) : null,
      results_count: count,
      no_results: count === null ? null : count === 0
    });
    (window.dataLayer = window.dataLayer || []).push(payload);
  }
  function trackTestimonial(event, direction) {
    if (!navigationHosts.has(window.location?.hostname)) return;
    const payload = {event};
    if (event === 'testimonial_nav' && directions.has(direction)) payload.direction = direction;
    else if (event !== 'testimonial_view') return;
    (window.dataLayer = window.dataLayer || []).push(payload);
  }
  // Report the net displacement after scroll snap or momentum settles.
  function observeHorizontalNavigation(track, onNavigate) {
    const position = () => Math.max(0, Math.min(track.scrollLeft, track.scrollWidth - track.clientWidth));
    let previous = position();
    let width = track.clientWidth;
    let touching = false;
    let timer;
    function settle() {
      if (!track.isConnected || touching || track.hasAttribute('data-dragging')) return;
      const current = position();
      const delta = current - previous;
      previous = current;
      const resized = width !== track.clientWidth;
      width = track.clientWidth;
      if (!resized && Math.abs(delta) >= 8) onNavigate(delta > 0 ? 'next' : 'prev');
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(settle, 180);
    }
    function updateTouch(event) {
      touching = event.touches.length > 0;
      if (!touching) schedule();
    }
    track.addEventListener('scroll', schedule, {passive: true});
    for (const event of ['touchstart', 'touchend', 'touchcancel']) {
      track.addEventListener(event, updateTouch, {passive: true});
    }
    return schedule;
  }

  window.YTIAnalytics = {track, trackTestimonial, observeHorizontalNavigation};
  document.addEventListener('click', e => {
    const link = e.target?.closest?.('a[data-contact-origin]');
    if (link) track(link.getAttribute('href')?.startsWith('tel:') ? 'phone_click' : 'whatsapp_click', window.YTIProperty || null, link.dataset.contactOrigin);
  });
})();
