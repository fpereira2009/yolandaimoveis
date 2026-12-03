import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import tailwind from '../tailwind.config.js';

const read = path => readFileSync(new URL('../' + path,import.meta.url),'utf8');
const css = read('public/css/tokens.css');

test('paleta oficial e escalas de Vitrine e CRM alimentam o Tailwind compartilhado',()=>{
  const theme = tailwind.theme.extend;
  assert.equal(theme.colors.sand.DEFAULT,'#F5F2EB');
  assert.equal(theme.colors.sand.border,'#E5DFD3');
  assert.equal(theme.colors.stone,'#E6E0D4');
  assert.equal(theme.colors.moss.soft,'#EBF0EE');
  assert.equal(theme.colors.terracotta.hover,'#B55D42');
  assert.equal(theme.colors.terracotta.soft,'#F9ECE8');
  assert.equal(theme.fontFamily.heading,'var(--font-heading)');
  assert.match(css,/--text-crm-title: 1rem;/);
  assert.match(css,/--text-crm-title: 1.125rem;/);
  assert.match(css,/--text-vitrine-body: .9375rem;/);
  assert.match(css,/--text-vitrine-meta: .75rem;/);
  assert.match(css,/--touch-target-min: 44px;/);
});

test('páginas e SSR carregam os tokens, e os estilos CRM e editorial usam as definições comuns',()=>{
  const pages = ['public/index.html','public/app/index.html','public/privacidade.html','public/termos.html','public/404.html',
    'functions/imoveis/[slug].js','functions/_shared/property-seo.js','functions/_shared/blog-pages.js'];
  for (const path of pages) assert.match(read(path),/href="\/css\/tokens.css\?v=4.13.2"/,path);
  assert.doesNotMatch(read('public/app/index.html'),/cdn.tailwindcss.com|tailwind\.config\s*=/);
  for (const path of ['public/app/hub.css','public/css/editorial.css']) {
    const styles=read(path);
    assert.doesNotMatch(styles,/(?:[:;,\s])(?:#[a-f\d]{3,8}\b|rgba?\()/i,path);
    for (const [,name] of styles.matchAll(/var\((--(?:color|font|text|touch|radius|shadow)-[\w-]+)[),]/g)) {
      assert.ok(css.includes(name+':'),path+' usa '+name);
    }
  }
});
