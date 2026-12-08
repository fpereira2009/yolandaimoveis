import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find(path => path && existsSync(path));

test('Imóveis mantém status, Salvar Card e Editar na mesma fileira em 390 e 1280 px', t => {
  const nodes = {};
  vm.runInNewContext(read('public/js/crm-properties.js') + `
    crmProps = [{code:'YTI-9001', title:'Imóvel sintético', status:'Disponível'}];
    renderProps();
  `, {
    document: { getElementById(id) { return nodes[id] ??= { value:'' }; } },
    window: {}, leads: [], esc: value => value ?? '', formatBRL: () => '',
    syncPropertyDatalist() {}, updateCrmPropertyMenuCount() {}
  });
  const markup = nodes['prop-grid'].innerHTML;
  const css = read('public/app/hub.css');
  const tokens = read('public/css/tokens.css');
  assert.match(css, /\.crm-property-actions\s*\{[^}]*flex-wrap:nowrap/);
  if (!chrome) return t.diagnostic('Chrome indisponível. Validação executada apenas sobre a regra CSS.');

  for (const [viewport, card] of [[390,358],[1280,288]]) {
    // Test the production markup and stylesheet inside representative mobile and desktop card widths.
    const html = `<!doctype html><meta charset="utf-8"><style>
      *,::before,::after{box-sizing:border-box}
      body{margin:0}.p-3{padding:12px}.w-4,.w-3\\.5{width:16px}
      #card{width:${card}px}
      ${tokens}
      ${css}
      </style><main id="card">${markup}</main><pre id="result"></pre><script>
      const bar=document.querySelector('.crm-property-actions');
      const boxes=Array.from(bar.children,element=>element.getBoundingClientRect());
      const status=bar.firstElementChild;
      const style=getComputedStyle(status);
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.font=style.font;
      document.querySelector('#result').textContent=JSON.stringify({
        wrap:getComputedStyle(bar).flexWrap, top:boxes.map(box=>box.top),
        heights:boxes.map(box=>box.height), fits:bar.scrollWidth===bar.clientWidth,
        labelFits:status.clientWidth>ctx.measureText(status.selectedOptions[0].text).width+30
      });
      </script>`;
    const profile = mkdtempSync(join(tmpdir(), 'yolanda-crm-footer-'));
    try {
      const fixture = join(profile, 'fixture.html');
      writeFileSync(fixture, html);
      const dom = execFileSync(chrome, [
        '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
        '--no-sandbox', '--no-zygote', '--window-size='+viewport+',800',
        '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND',
        '--user-data-dir='+profile, '--dump-dom', pathToFileURL(fixture).href
      ], { encoding:'utf8', timeout:45000, windowsHide:true, stdio:['ignore','pipe','ignore'] });
      const result = JSON.parse(dom.match(/<pre id="result">([^<]+)<\/pre>/)?.[1] ?? '{}');
      assert.equal(result.wrap, 'nowrap', viewport+' px');
      assert.equal(new Set(result.top).size, 1, viewport+' px');
      assert.deepEqual(result.heights, [44,44,44], viewport+' px');
      assert.ok(result.fits && result.labelFits, viewport+' px');
    } finally {
      rmSync(profile, { recursive:true, force:true, maxRetries:5, retryDelay:100 });
    }
  }
});

test('Salvar Card define o canvas 9:16, o selo e a exportação JPEG', () => {
  assert.match(read('public/app/index.html'), /crm-social-card\.js\?v=4\.15\.1/);
  const generator = read('public/js/crm-social-card.js');
  assert.match(generator, /const W = 1080;\s*const H = 1920;\s*const canvas = .*?;\s*canvas\.width = W;\s*canvas\.height = H;/);
  assert.match(generator, /YolandaDescription\.toHtml\(p\.description/);
  assert.match(generator, /wrapSocialText\(ctx, description\.content\.textContent, contentWidth, 6\)/);
  assert.match(generator, /const stickerText = 'Mais detalhes';/);
  assert.match(generator, /lucide\.createElement\(lucide\.Send\)/);
  assert.match(generator, /canvas\.toDataURL\('image\/jpeg', 0\.95\)/);
});
