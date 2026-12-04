(() => {
  function carousel(track, report) {
    const controls = track.closest('section').querySelector('.editorial-controls');
    const [prev,next] = controls.querySelectorAll('button');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const step = () => track.children[1].offsetLeft - track.children[0].offsetLeft;
    function update() {
      const end = track.scrollWidth - track.clientWidth;
      controls.hidden = end <= 1;
      prev.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
      next.setAttribute('aria-disabled', String(track.scrollLeft >= end - 1));
      if (!report) {
        prev.disabled = track.scrollLeft <= 1;
        next.disabled = track.scrollLeft >= end - 1;
      }
    }
    function navigate(direction) {
      const button = direction < 0 ? prev : next;
      if (controls.hidden || button.getAttribute('aria-disabled') === 'true') return;
      const behavior = reduced.matches ? 'instant' : 'smooth';
      if (!report) {
        track.scrollBy({left:direction * step(), behavior});
        return;
      }
      const left = track.scrollLeft;
      const start = track.firstElementChild.offsetLeft;
      const offsets = Array.from(track.children, card => card.offsetLeft - start);
      const target = direction > 0 ? offsets.find(offset => offset > left + 1)
        : offsets.findLast(offset => offset < left - 1);
      if (target !== undefined) track.scrollTo({left:target, behavior});
    }
    track.toggleAttribute('data-three',track.children.length === 3);
    prev.addEventListener('click', () => navigate(-1));
    next.addEventListener('click', () => navigate(1));
    track.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      navigate(event.key === 'ArrowLeft' ? -1 : 1);
    });
    track.addEventListener('scroll',update,{passive:true});
    new ResizeObserver(update).observe(track);
    if (report) window.YTIAnalytics?.observeHorizontalNavigation(track, direction => {
      const left = track.scrollLeft;
      const right = left + track.clientWidth;
      const full = Array.from(track.children).map((card,index) => ({index, left:card.offsetLeft-track.firstElementChild.offsetLeft, right:card.offsetLeft-track.firstElementChild.offsetLeft+card.offsetWidth})).filter(card => card.left >= left - 2 && card.right <= right + 2);
      const edge = direction === 'next' ? full.at(-1) : full[0];
      report(1 + (edge?.index ?? Math.round(left / step())), direction);
    });
    update();
  }
  window.YTIEditorial = {carousel};
  const how = document.getElementById('how-track');
  if (how) carousel(how,(step_number,direction) =>
    window.YTIAnalytics?.trackEditorial('how_it_works_step',{step_number,direction}));
  const filtersToggle = document.getElementById('property-filters-toggle');
  if (filtersToggle) {
    const filters = document.getElementById(filtersToggle.getAttribute('aria-controls'));
    filtersToggle.hidden = false;
    filtersToggle.addEventListener('click', () => {
      filters.hidden = !filters.hidden;
      filtersToggle.setAttribute('aria-expanded',String(!filters.hidden));
      filtersToggle.textContent = filters.hidden ? 'Exibir filtros' : 'Ocultar filtros';
    });
  }
  let current;
  document.addEventListener('click', event => {
    const faq = event.target.closest('[data-faq]');
    const cta = event.target.closest('[data-cta-origin]');
    if (cta) window.YTIAnalytics?.trackEditorial('cta_click',{origin:cta.dataset.ctaOrigin});
    if (!faq) return;
    const toggle = (button, open) => {
      button.setAttribute('aria-expanded', String(open));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    };
    const opening = current !== faq;
    if (current) toggle(current,false);
    current = opening ? faq : null;
    if (current) {
      toggle(current,true);
      window.YTIAnalytics?.trackEditorial('faq_toggle',{faq_id:current.dataset.faq});
    }
  });
})();
