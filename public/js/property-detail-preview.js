// Galeria e envio de interesse; a página já chega renderizada pelo servidor (SSR).
(() => {
  'use strict';
  window.YTIAnalytics?.track('property_view', window.YTIProperty, 'seo_sidebar');
  const area=document.getElementById('seo-gallery');
  const slides=[...area?.querySelectorAll('[data-slide]') || []];
  const counter=document.getElementById('seo-counter');
  let index = 0;
  let scale = 1;
  let swipeStart;
  let pinch;
  const activeImage = () => slides[index]?.querySelector('img');
  const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  function useOriginal(image) {
    image.parentElement.querySelector('source')?.remove();
    image.removeAttribute('srcset');
  }

  function zoom(value, x, y) {
    const image = activeImage();
    if (!image || image.hidden) return;
    scale = Math.max(1, Math.min(3, value));
    if (scale > 1 && image.hasAttribute('srcset')) useOriginal(image);
    if (x != null && y != null) {
      const bounds = area.getBoundingClientRect();
      image.style.transformOrigin = `${x - bounds.left}px ${y - bounds.top}px`;
    }
    image.style.transform = scale === 1 ? '' : `scale(${scale})`;
  }

  function show(step) {
    if (slides.length < 2) return;
    zoom(1);
    slides[index].classList.add('hidden');
    index = (index + step + slides.length) % slides.length;
    slides[index].classList.remove('hidden');
    scale = 1;
    counter.textContent = `${index + 1} / ${slides.length}`;
  }

  document.getElementById('seo-prev')?.addEventListener('click', () => show(-1));
  document.getElementById('seo-next')?.addEventListener('click', () => show(1));
  area?.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(event.key === 'ArrowLeft' ? -1 : 1);
  });
  area?.addEventListener('dblclick', event => {
    if (event.target !== activeImage()) return;
    zoom(scale > 1 ? 1 : 2, event.clientX, event.clientY);
  });
  area?.addEventListener('touchstart', event => {
    if (event.touches.length === 2) {
      swipeStart = undefined;
      pinch = { distance: distance(event.touches), scale };
    } else if (event.touches.length === 1 && event.target === activeImage()) {
      const {clientX, clientY} = event.touches[0];
      swipeStart = {clientX, clientY};
    }
  }, {passive: true});
  area?.addEventListener('touchmove', event => {
    if (!pinch?.distance || event.touches.length !== 2) return;
    if (event.cancelable) event.preventDefault();
    const [a, b] = event.touches;
    zoom(pinch.scale * distance(event.touches) / pinch.distance,
      (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  }, {passive: false});
  area?.addEventListener('touchend', event => {
    if (swipeStart && event.touches.length === 0 && scale === 1) {
      const {clientX, clientY} = event.changedTouches[0];
      const dx = clientX - swipeStart.clientX;
      const dy = clientY - swipeStart.clientY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? 1 : -1);
    }
    pinch = swipeStart = undefined;
  }, {passive: true});
  area?.addEventListener('touchcancel', () => { pinch = swipeStart = undefined; }, {passive: true});

  function showImageFallback(image) {
    if (image.hasAttribute('srcset') && image.currentSrc !== image.src) {
      useOriginal(image);
      return;
    }
    image.hidden = true;
    if (image.parentElement.tagName === 'PICTURE') image.parentElement.style.display = 'none';
    image.closest('[data-slide]')?.querySelector('.seo-image-fallback')?.classList.remove('hidden');
  }
  area?.addEventListener('error', event => {
    if (event.target.tagName === 'IMG') showImageFallback(event.target);
  }, true);
  for (const slide of slides) {
    const image = slide.querySelector('img');
    if (image.complete && image.currentSrc && !image.naturalWidth) showImageFallback(image);
  }
  document.getElementById('seo-share')?.addEventListener('click',async()=>{
    window.YTIAnalytics?.track('property_share', window.YTIProperty, 'seo_sidebar');
    if(navigator.share) { try {await navigator.share({title:document.title,url:PROPERTY_URL});return;} catch(e){if(e.name==='AbortError')return;} }
    if(navigator.clipboard?.writeText) {try {await navigator.clipboard.writeText(PROPERTY_URL); alert('Link copiado!');return;}catch{}}
    window.prompt('Copie o link do imóvel:',PROPERTY_URL);
  });
  const form=document.getElementById('seo-interest');
  form?.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!form.reportValidity()) return;
    const button=form.querySelector('button[type="submit"]');
    const msg=document.getElementById('seo-form-message');
    button.disabled=true;msg.textContent='Registrando atendimento...';
    // Janela aberta ainda no clique: pop-up não é bloqueado pelo await.
    let tab=null;try {tab=window.open('about:blank','_blank');}catch{}
    try {
      const data=new FormData(form);
      const response=await fetch('/api/public/contact',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'interesse',name:data.get('name'),phone:data.get('phone'),property_code:PROPERTY_CODE,website:data.get('website')||''})});
      if(!response.ok) throw new Error('Não foi possível registrar o atendimento.');
      if(response.status === 201) window.YTIAnalytics?.track('lead_whatsapp', window.YTIProperty, 'seo_form');
      msg.textContent='Atendimento recebido. Abrindo o WhatsApp...';
    } catch(e) { window.YTIAnalytics?.track('lead_error', window.YTIProperty, 'seo_form'); msg.textContent='Não foi possível registrar agora. Você ainda pode falar diretamente pelo WhatsApp.'; }
    finally {window.YTIAnalytics?.track('whatsapp_click', window.YTIProperty, 'seo_form'); button.disabled=false; if(tab)tab.location.href=WA_LINK;else window.location.href=WA_LINK;}
  });
})();
