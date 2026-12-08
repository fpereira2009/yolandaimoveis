(() => {
  const key = 'yti:cookie-preferences:v1';
  const lifetime = 183 * 24 * 60 * 60 * 1000;
  let choice;
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (stored && Number.isFinite(stored.at) && stored.at <= Date.now() &&
        Date.now() - stored.at < lifetime && typeof stored.analytics === 'boolean' &&
        typeof stored.campaigns === 'boolean') choice = stored;
  } catch {}
  let loaded = false;
  function consentCommand() { (window.dataLayer = window.dataLayer || []).push(arguments); }
  const allowed = () => Boolean(choice?.analytics || choice?.campaigns);
  window.YTIConsent = Object.freeze({allowsAnalytics:allowed});
  function removeCookies() {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!/^_ga(?:_[A-Za-z0-9_]+)?$/.test(name)) continue;
      for (const domain of ['', '; Domain=' + location.hostname, '; Domain=yolandaimoveis.com.br']) {
        document.cookie = name + '=; Max-Age=0; Path=/' + domain;
      }
    }
  }
  const consentFields = () => ({analytics_storage:choice.analytics ? 'granted' : 'denied',
    ad_storage:choice.campaigns ? 'granted' : 'denied',ad_user_data:'denied',ad_personalization:'denied'});
  function activate() {
    if (loaded || !allowed() || !['yolandaimoveis.com.br','www.yolandaimoveis.com.br',
      'dev.yolanda-site.pages.dev','teste.yolanda-site.pages.dev'].includes(location.hostname)) return;
    const queue = window.dataLayer = window.dataLayer || [];
    consentCommand('consent','default',consentFields());
    queue.push({'gtm.start':Date.now(),event:'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PT6FQG5R';
    document.head.append(script);
    loaded = true;
  }
  activate();

  const banner = document.createElement('aside');
  banner.className = 'cookie-banner';
  banner.setAttribute('role','region');
  banner.setAttribute('aria-label','Aviso de cookies');
  banner.hidden = Boolean(choice);
  banner.innerHTML = '<div class="cookie-inner"><p>Utilizamos cookies para melhorar sua experiência, analisar o tráfego do site e medir a eficácia de nossas campanhas. Ao continuar navegando, você concorda com o uso de cookies conforme nossa <a href="/privacidade">Política de Privacidade</a>.</p><div class="cookie-actions"><button type="button" data-cookie-accept>Aceitar</button><button type="button" data-cookie-preferences>Configurar</button></div></div>';
  const dialog = document.createElement('dialog');
  dialog.className = 'cookie-dialog';
  dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-labelledby','cookie-options-title');
  dialog.innerHTML = '<form><h2 id="cookie-options-title">Preferências de cookies</h2><p><label><input type="checkbox" checked disabled> Necessários</label></p><p><label><input type="checkbox" name="analytics"> Análise de tráfego</label></p><p><label><input type="checkbox" name="campaigns"> Medição de campanhas</label></p><div class="cookie-actions"><button type="submit">Salvar preferências</button><button type="button" data-cookie-accept>Aceitar todos</button><button type="button" data-cookie-refuse>Recusar opcionais</button></div></form>';
  document.body.append(banner, dialog);
  const form = dialog.querySelector('form');
  let opener;
  function resize() {
    document.documentElement.style.setProperty('--cookie-banner-height', banner.hidden ? '0px' : banner.offsetHeight + 'px');
  }
  new ResizeObserver(resize).observe(banner);
  resize();
  function save(analytics, campaigns) {
    const reload = loaded && (choice.analytics !== analytics || choice.campaigns !== campaigns);
    choice = {at:Date.now(),analytics,campaigns};
    let persisted = false;
    try { localStorage.setItem(key, JSON.stringify(choice)); persisted = true; } catch {}
    if (!analytics) {
      if (loaded) for (const id of ['G-Q8ZJSFV11B','G-SB28DGYHPK']) window['ga-disable-' + id] = true;
      removeCookies();
    }
    if (reload) {
      consentCommand('consent','update',consentFields());
      if (persisted) { location.reload(); return; }
    }
    banner.hidden = true;
    if (dialog.open) dialog.close();
    resize();
    activate();
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-cookie-preferences],[data-cookie-accept],[data-cookie-refuse]');
    if (!button) return;
    if (button.hasAttribute('data-cookie-accept')) return save(true,true);
    if (button.hasAttribute('data-cookie-refuse')) return save(false,false);
    opener = button;
    form.elements.analytics.checked = Boolean(choice?.analytics);
    form.elements.campaigns.checked = Boolean(choice?.campaigns);
    dialog.showModal();
    form.elements.analytics.focus();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    save(form.elements.analytics.checked,form.elements.campaigns.checked);
  });
  dialog.addEventListener('close', () => {
    if (opener && !opener.closest('[hidden]')) opener.focus();
    else document.querySelector('footer [data-cookie-preferences]')?.focus();
  });
})();
