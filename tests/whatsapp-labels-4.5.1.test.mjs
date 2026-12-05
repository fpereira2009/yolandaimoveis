import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
let checks = 0;
const check = (v, label) => { assert.ok(v, label); checks++; };
const vitrine = read('public/js/vitrine-app.js');
const home = read('public/index.html');
const crm = read('public/app/index.html');
const clients = read('public/js/crm-clients.js');
const funnel = read('public/js/crm-funnel.js');
const detail = read('public/js/crm-lead-detail.js');
// Restoration of original visible labels.
check(home.includes('<span class="hidden lg:inline">Falar com a Iêda no WhatsApp</span>'), 'header text');
check(home.includes('<span>Falar diretamente no WhatsApp</span>'), 'profile text');
check(home.includes('<span>Enviar pelo WhatsApp</span>'), 'owner submission text');
check(/data-contact-origin="floating_button"[\s\S]*?aria-label="Falar com a Iêda no WhatsApp"[\s\S]*?<svg/.test(home), 'floating accessible icon');
check(vitrine.includes("'<span>Quero mais detalhes</span>'"), 'property card interest text');
check(vitrine.includes("'<span>Quero mais detalhes</span>'"), 'property detail submission text');
for (const source of [clients,funnel,detail]) {
 check(!/<span>(?:Chamar no WhatsApp|WhatsApp|Ligar)<\/span>/.test(source), 'CRM contact actions use icons only');
 check(source.includes('title="Abrir conversa no WhatsApp"') && !source.includes('title="Ligar para o contato"'), 'CRM contact titles');
}
// Retain all functionality from prior release.
check(vitrine.includes('openCardInterestWhatsApp(event,'), 'card direct WhatsApp handler');
check(vitrine.includes('event.preventDefault()') && vitrine.includes('event.stopPropagation()'), 'prevent opening the property modal');
check(vitrine.includes('propertyDeepLink(prop)'), 'shareable property deep link');
check(vitrine.includes('property_code: codigo'), 'lead-to-property association');
for (const [name,code] of [['clients',clients],['funnel',funnel],['detail',detail]]) {
 check(!code.includes('href="tel:+${esc(normPhone('), `${name} no mobile phone link`);
 check(code.includes('aria-label='), `${name} accessible WhatsApp action`);
}
check(home.includes('crm-input-masks.js?v=4.9.0') && /crm-input-masks\.js\?v=\d+\.\d+\.\d+/.test(crm), 'cache-busting release version');
check(JSON.parse(read('package.json')).version === JSON.parse(read('package-lock.json')).packages[''].version, 'package version');
check(JSON.parse(read('package-lock.json')).version === JSON.parse(read('package.json')).version, 'lockfile version');
check(read('functions/_shared/access-auth.js').includes("redirect: 'manual'"), 'JWT JWKS fix retained');
const wrangler = read('wrangler.toml');
check(wrangler.includes('database_name = "yolanda-crm-dev"') && wrangler.includes('database_name = "yolanda-crm"'), 'D1 environments separate');
check(wrangler.includes('bucket_name = "yolanda-imoveis-dev"') && wrangler.includes('bucket_name = "yolanda-imoveis-prod"'), 'R2 environments separate');
check(read('CHANGELOG.md').includes('## [4.5.1]'), 'changelog updated');
console.log(`PASSOU: ${checks} verificações específicas de restauração dos botões WhatsApp na 4.5.1.`);
