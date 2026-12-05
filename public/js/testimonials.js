import {MIN_TESTIMONIALS} from './testimonial-text.js?v=4.13.0';

(() => {
  const section = document.getElementById('depoimentos');
  const track = document.getElementById('testimonials-track');
  const controls = section.querySelector('.testimonial-nav');
  const [prev, next] = controls.querySelectorAll('button');
  const links = document.querySelectorAll('[data-testimonials-link]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function textElement(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
  }

  function card(item) {
    const element = document.createElement('li');
    element.className = 'testimonial-card';
    const quote = textElement('span', '“');
    quote.className = 'testimonial-quote';
    quote.setAttribute('aria-hidden', 'true');
    const attribution = document.createElement('div');
    attribution.className = 'testimonial-attribution';
    attribution.append(textElement('strong', item.nome_exibicao));
    element.append(quote, textElement('blockquote', item.texto), attribution);
    if (typeof item.bairro === 'string' && item.bairro.trim()) {
      attribution.append(textElement('span', item.bairro.trim()));
    }
    return element;
  }

  function updateControls() {
    const overflow = track.scrollWidth - track.clientWidth;
    controls.hidden = overflow <= 1;
    track.tabIndex = controls.hidden ? -1 : 0;
    prev.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= overflow - 1;
  }

  function step() {
    return track.children[1].offsetLeft - track.children[0].offsetLeft;
  }

  function navigate(direction) {
    const button = direction === 'prev' ? prev : next;
    if (controls.hidden || button.disabled) return;
    const distance = step();
    const index = track.scrollLeft / distance;
    const target = direction === 'prev' ? Math.ceil(index - 0.02) - 1 : Math.floor(index + 0.02) + 1;
    track.scrollTo({left: target * distance, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }

  function observeView() {
    const key = 'yti:testimonials-viewed';
    try { if (sessionStorage.getItem(key)) return; } catch {}
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      try { sessionStorage.setItem(key, '1'); } catch {}
      window.YTIAnalytics?.trackTestimonial('testimonial_view');
    });
    observer.observe(section);
  }

  let scheduleNavigation;
  function render(items) {
    const visible = Array.isArray(items) && items.length >= MIN_TESTIMONIALS;
    links.forEach(link => { link.hidden = !visible; });
    if (!visible) return;
    track.toggleAttribute('data-partial-next', items.length > 3);
    track.replaceChildren(...items.map(card));
    section.hidden = false;
    updateControls();
    scheduleNavigation = window.YTIAnalytics?.observeHorizontalNavigation?.(track, direction => {
      window.YTIAnalytics?.trackTestimonial('testimonial_nav', direction);
    });
    new ResizeObserver(updateControls).observe(track);
    observeView();
  }

  prev.addEventListener('click', () => navigate('prev'));
  next.addEventListener('click', () => navigate('next'));
  track.addEventListener('scroll', updateControls, {passive: true});
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    navigate(event.key === 'ArrowLeft' ? 'prev' : 'next');
  });

  let drag;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || controls.hidden) return;
    drag = {id: event.pointerId, x: event.clientX, left: track.scrollLeft};
  });
  track.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const delta = drag.x - event.clientX;
    if (!track.hasPointerCapture(drag.id)) {
      if (Math.abs(delta) < 8) return;
      track.setPointerCapture(drag.id);
      track.setAttribute('data-dragging', '');
    }
    track.scrollLeft = drag.left + delta;
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    track.removeAttribute('data-dragging');
    scheduleNavigation?.();
  }
  track.addEventListener('lostpointercapture', finishDrag);
  track.addEventListener('pointercancel', finishDrag);
  window.addEventListener('pointerup', finishDrag);

  const seed = document.getElementById('testimonials-initial-data');
  if (seed) {
    render(JSON.parse(seed.textContent));
    seed.remove();
  } else {
    fetch('/api/depoimentos', {cache: 'no-store', credentials: 'omit'})
      .then(response => response.ok ? response.json() : null)
      .then(data => render(data?.items))
      .catch(() => render([]));
  }
})();
