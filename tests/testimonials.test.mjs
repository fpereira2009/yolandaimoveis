import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import vm from 'node:vm';
import {onRequestGet as home} from '../functions/index.js';
import {onRequest as crm} from '../functions/_shared/api/router.js';
import {onRequest as publicApi} from '../functions/api/depoimentos.js';
import {authHeaders, configureTestAuth} from './helpers/access-fixture.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const text = 'Atendimento cuidadoso do começo ao fim.';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const migration of readdirSync(new URL('migrations/', root)).filter(name => name.endsWith('.sql')).sort()) {
    db.exec(read('migrations/' + migration));
  }
  const add = (id, name, quote = null, consent = 0, date = null, removed = null) => db.prepare(`
    INSERT INTO clients (id, name, phone, modality, regions, preferences, created_at, updated_at,
      depoimento_texto, depoimento_autorizado, depoimento_autorizado_em, deleted_at)
    VALUES (?, ?, ?, 'Compra', 'Região reservada', 'Observação privada', '2026-11-01', '2026-11-01', ?, ?, ?, ?)
  `).run(id, name, '552400000' + String(id).padStart(3, '0'), quote, consent, date, removed);
  const env = configureTestAuth({DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      const bind = (...args) => ({
        bind,
        first: async () => statement.get(...args),
        all: async () => ({results: statement.all(...args)}),
        run: async () => ({meta: statement.run(...args)}),
      });
      return bind();
    },
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const results = [];
        for (const stmt of stmts) results.push(await stmt.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  }});
  const privateRequest = (method, body, authenticated = true) => crm({
    request: new Request('http://localhost/api/clients/CRC-0001', {
      method,
      headers: {'Content-Type': 'application/json', ...(authenticated ? authHeaders() : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    params: {route: ['clients', 'CRC-0001']}, env,
  });
  const publicRequest = (method = 'GET', bindings = env) => publicApi({
    request: new Request('http://localhost/api/depoimentos', {method}), env: bindings,
  });
  return {db, env, add, privateRequest, publicRequest};
}

test('CRM valida e normaliza o depoimento, mantém consentimento na edição e limpa na revogação/exclusão', async t => {
  const {db, add, privateRequest, publicRequest} = fixture(t);
  add(1, 'Maria Sintética Teste');
  const patch = body => privateRequest('PATCH', body);
  assert.equal((await privateRequest('PATCH', {depoimento_texto: text}, false)).status, 401);
  for (const body of [
    {depoimento_texto: '👍'.repeat(501)}, {depoimento_texto: {}},
    {depoimento_autorizado: 'true'}, {depoimento_origem_autorizacao: 2},
  ]) assert.equal((await patch(body)).status, 400);
  assert.equal((await patch({depoimento_texto: '👍'.repeat(500)})).status, 200);
  let client = await (await patch({depoimento_texto: '<b>Curto</b> https://example.invalid', depoimento_autorizado: true})).json();
  assert.equal(client.depoimento_texto, 'Curto');
  assert.equal(client.depoimento_autorizado, false);
  assert.equal(client.depoimento_autorizado_em, null);
  const response = await patch({
    depoimento_texto: `&lt;b&gt;${text}&lt;/b&gt;\r\n\n Recomendo. <script>descartar</script> www.example.invalid`,
    depoimento_autorizado: true, depoimento_origem_autorizacao: '  Evidência sintética  ',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  client = await response.json();
  const consentDate = client.depoimento_autorizado_em;
  assert.equal(new Date(consentDate).toISOString(), consentDate);
  assert.equal(client.depoimento_texto, text + '\nRecomendo.');
  assert.equal(client.depoimento_origem_autorizacao, 'Evidência sintética');
  db.exec("UPDATE clients SET depoimento_atualizado_em = '2000-01-01T00:00:00.000Z'");
  client = await (await patch({depoimento_texto: text + ' Recomendo muito.'})).json();
  assert.equal(client.depoimento_autorizado, true);
  assert.equal(client.depoimento_autorizado_em, consentDate);
  assert.ok(client.depoimento_atualizado_em > '2000-01-01T00:00:00.000Z');
  const cleared = await patch({
    depoimento_texto: '', depoimento_autorizado: false,
  });
  assert.equal(cleared.status, 200);
  client = await cleared.json();
  assert.deepEqual(Object.values(db.prepare(`SELECT depoimento_texto, depoimento_autorizado,
    depoimento_autorizado_em, depoimento_origem_autorizacao FROM clients WHERE id=1`).get()), [null, 0, null, null]);
  assert.equal(client.depoimento_texto, null);
  assert.equal(client.depoimento_autorizado, false);
  assert.equal(client.depoimento_autorizado_em, null);
  assert.equal(client.depoimento_origem_autorizacao, null);
  assert.deepEqual(await (await publicRequest()).json(), {items: []});
  await patch({depoimento_texto: text, depoimento_autorizado: true});
  client = await (await patch({depoimento_autorizado: false})).json();
  assert.equal(client.depoimento_texto, text);
  assert.equal(client.depoimento_autorizado_em, null);
  await patch({depoimento_autorizado: true});
  assert.equal((await privateRequest('DELETE')).status, 200);
  assert.ok(db.prepare('SELECT deleted_at FROM clients WHERE id=1').get().deleted_at);
  assert.deepEqual(Object.values(db.prepare(`SELECT depoimento_texto, depoimento_autorizado,
    depoimento_autorizado_em, depoimento_atualizado_em, depoimento_origem_autorizacao FROM clients WHERE id=1`).get()), [null, 0, null, null, null]);
  assert.deepEqual(await (await publicRequest()).json(), {items: []});
});

test('API pública aceita só GET e projeta até 12 depoimentos atuais e autorizados', async t => {
  const {add, publicRequest} = fixture(t);
  for (let id = 1; id <= 14; id++) {
    add(id, id === 14 ? 'Maria Souza Teste' : 'Pessoa', text + ' ' + id, 1, `2026-11-${String(id).padStart(2, '0')}T00:00:00.000Z`);
  }
  add(15, 'Oculta', 'Depoimento privado', 0, '2026-11-25');
  add(16, 'Vazia', '   ', 1, '2026-11-25');
  add(17, 'Excluída', 'Depoimento excluído', 1, '2026-11-25', '2026-11-30');
  const response = await publicRequest();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const {items} = await response.json();
  assert.deepEqual(items.map(item => item.texto), Array.from({length: 12}, (_, i) => text + ' ' + (14 - i)));
  assert.equal(items[0].nome_exibicao, 'Maria S.');
  assert.equal(items[1].nome_exibicao, 'Pessoa');
  for (const item of items) {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'nome_exibicao', 'texto']);
    assert.match(item.id, /^[\da-f]{32}$/);
  }
  assert.equal((await (await publicRequest()).json()).items[0].id, items[0].id);
  for (const method of ['HEAD', 'OPTIONS', 'POST', 'PATCH', 'DELETE']) {
    const invalid = await publicRequest(method);
    assert.equal(invalid.status, 405);
    assert.equal(invalid.headers.get('Allow'), 'GET');
  }
  const failure = await publicRequest('GET', {});
  assert.equal(failure.status, 503);
  assert.deepEqual(await failure.json(), {items: []});
});

test('SSR oculta a prateleira e seus links com dois autorizados sem filtrar a API pública', async t => {
  const {env,add,publicRequest} = fixture(t);
  const addAuthorized = id => add(id,'Pessoa Sintética',text,1,'2026-12-01');
  addAuthorized(1);
  addAuthorized(2);
  const request = new Request('http://localhost/');
  const render = async () => (await home({request,env,next:async() => new Response(read('public/index.html'),{
    headers:{'content-type':'text/html'}})})).text();
  const hidden = await render();
  assert.match(hidden,/id="testimonials-initial-data">\[\]/);
  assert.equal((hidden.match(/data-testimonials-link hidden/g) || []).length,2);
  assert.equal((await (await publicRequest()).json()).items.length,2);
  addAuthorized(3);
  const visible = await render();
  assert.doesNotMatch(visible,/data-testimonials-link hidden/);
  assert.equal(JSON.parse(visible.match(/id="testimonials-initial-data">([^<]+)/)[1]).length,3);
});

test('Controle do depoimento fica no modal e alterna rótulos ao editar e recolher', async () => {
  const app = read('public/app/index.html');
  const modalStart = app.indexOf('id="new-crc-modal"');
  const formEnd = app.indexOf('</form>', modalStart);
  const control = 'id="crc-testimonial-toggle"';
  assert.ok(modalStart >= 0 && formEnd > modalStart);
  assert.equal(app.split(control).length, 2);
  assert.ok(app.slice(modalStart, formEnd).includes(control));
  assert.doesNotMatch(app.slice(0, modalStart), /Incluir depoimento|Mostrar depoimento|Recolher depoimento/);

  const elements = new Map();
  const document = {getElementById(id) {
    if (!elements.has(id)) elements.set(id, {
      value: '', hidden: true, attributes: {}, listeners: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, listener) { this.listeners[name] = listener; },
      setCustomValidity(message) { this.validationMessage = message; },
      reportValidity() { return !this.validationMessage; },
    });
    return elements.get(id);
  }};
  const rules = await import('../public/js/testimonial-text.js');
  const context = vm.createContext({document, rules});
  const source = read('public/js/crm-clients.js').replace(
    "import('./testimonial-text.js?v=4.12.0')", 'Promise.resolve(rules)'
  );
  vm.runInContext(source, context);
  await Promise.resolve();
  const toggle = elements.get('crc-testimonial-toggle');
  const field = elements.get('crc-testimonial');
  for (const [client, label] of [[{}, 'Incluir depoimento'], [{depoimento_texto: 'Texto sintético existente'}, 'Mostrar depoimento']]) {
    context.setCrcTestimonial(client);
    assert.deepEqual([toggle.hidden, field.hidden, toggle.textContent, toggle.attributes['aria-expanded']],
      [false, true, label, 'false']);
    toggle.listeners.click();
    assert.deepEqual([field.hidden, toggle.textContent, toggle.attributes['aria-expanded']],
      [false, 'Recolher depoimento', 'true']);
    toggle.listeners.click();
    assert.deepEqual([field.hidden, toggle.textContent, toggle.attributes['aria-expanded']], [true, label, 'false']);
  }
  let saved;
  context.api = async (path, options) => { saved = {path, ...options}; };
  context.closeModal = () => {};
  context.loadAll = async () => {};
  context.showToast = message => assert.equal(message, 'Cliente atualizado!');
  document.getElementById('crc-edit-id').value = '1';
  context.setCrcTestimonial({
    depoimento_texto: text, depoimento_autorizado: true,
    depoimento_origem_autorizacao: 'Evidência sintética',
  });
  toggle.listeners.click();
  const editor = elements.get('crc-testimonial-text');
  editor.value = '';
  editor.listeners.input();
  await context.handleCreateCrc({preventDefault() {}});
  assert.equal(saved.path, '/clients/1');
  assert.equal(saved.method, 'PATCH');
  assert.equal(saved.body.depoimento_texto, '');
  assert.equal(saved.body.depoimento_autorizado, false);
  assert.equal(Object.hasOwn(saved.body, 'depoimento_origem_autorizacao'), false);

  context.setCrcTestimonial();
  assert.equal(toggle.hidden, true);
  assert.equal(field.hidden, true);
});

test('Analytics envia somente evento e direção permitida e fica bloqueado em EXP', () => {
  function tracker(hostname) {
    const window = {location: {hostname},YTIConsent:{allowsAnalytics:()=>true}};
    vm.runInNewContext(read('public/js/analytics.js'), {window, document: {addEventListener() {}}});
    return window;
  }
  const live = tracker('yolandaimoveis.com.br');
  live.YTIAnalytics.trackTestimonial('testimonial_view', text);
  live.YTIAnalytics.trackTestimonial('testimonial_nav', 'next', text);
  live.YTIAnalytics.trackTestimonial('testimonial_nav', text);
  assert.equal(JSON.stringify(live.dataLayer), '[{"event":"testimonial_view"},{"event":"testimonial_nav","direction":"next"}]');
  const local = tracker('localhost');
  local.YTIAnalytics.trackTestimonial('testimonial_view');
  assert.equal(local.dataLayer, undefined);
  assert.match(read('public/js/crm-core.js'), /cache: 'no-store'/);
  assert.match(read('public/js/testimonials.js'), /cache: 'no-store'/);
  assert.doesNotMatch(read('public/app/sw.js'), /['"]fetch['"]|\bcaches\b/);
});
