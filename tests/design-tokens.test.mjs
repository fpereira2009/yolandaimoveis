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
  assert.match(read('public/app/index.html'),/href="\/css\/tokens\.css\?v=4\.14\.0"/);
  const pages = ['public/index.html','public/privacidade.html','public/termos.html','public/404.html',
    'functions/imoveis/[slug].js','functions/_shared/property-seo.js','functions/_shared/blog-pages.js'];
  for (const path of pages) assert.match(read(path),/href="\/css\/tokens\.css\?v=\d+\.\d+\.\d+"/,path);
  assert.doesNotMatch(read('public/app/index.html'),/cdn.tailwindcss.com|tailwind\.config\s*=/);
  for (const path of ['public/app/hub.css','public/css/editorial.css','public/css/property-features.css','public/css/consent.css']) {
    const styles=read(path);
    assert.doesNotMatch(styles,/(?:[:;,\s])(?:#[a-f\d]{3,8}\b|rgba?\()/i,path);
    for (const [,name] of styles.matchAll(/var\((--(?:color|font|text|touch|radius|shadow)-[\w-]+)[),]/g)) {
      assert.ok(css.includes(name+':'),path+' usa '+name);
    }
  }
});

test('hero, filtros, depoimentos e captação expõem as novas copys sem trocar os vínculos',()=>{
  const home=read('public/index.html');
  for(const text of ['Atendimento personalizado com hora marcada','Confiança em cada etapa','Confiança comprovada','Relatos autorizados de clientes atendidos em Resende e região','Detalhe do imóvel e mensagem para a corretora']) assert.ok(home.includes(text),text);
  assert.match(home,/aria-expanded="false" aria-controls="property-filters"/);
  assert.match(home,/data-contact-origin="floating_button"[\s\S]*?aria-label="Falar com a Iêda no WhatsApp"[\s\S]*?<svg/);
  assert.match(read('public/js/testimonials.js'),/testimonial-attribution/);
});

test('os quatro rótulos de seção usam o mesmo span e as classes de Proprietários',()=>{
  const home=read('public/index.html');
  const expected='text-xs font-bold uppercase tracking-widest text-terracotta';
  for(const label of ['Proprietários','Confiança em cada etapa','Confiança comprovada','Como funciona','Dúvidas frequentes']) {
    assert.ok(home.includes('<span class="'+expected+'">'+label+'</span>'),label);
  }
});

test('hero usa três cards com ícones SVG decorativos e as copys aprovadas',()=>{
  const home=read('public/index.html');
  const grid=home.match(/<ul id="hero-highlights" class="([^"]+)">([\s\S]*?)<\/ul>/);
  assert.match(grid[1],/grid-cols-1 sm:grid-cols-3/);
  const cards=[...grid[2].matchAll(/<li class="([^"]+)">([\s\S]*?)<\/li>/g)];
  const expected=[['badge-check','CRECI-RJ 112406','Atuação regularizada'],['map-pin','4 Cidades','Resende, Itatiaia, Quatis e Porto Real'],['user-check','Atenção Exclusiva','Presencial ou videochamada']];
  assert.equal(cards.length,expected.length);
  cards.forEach(([,classes,body],index)=>{
    const [icon,title,text]=expected[index];
    assert.match(classes,/flex items-center gap-3.5 bg-white rounded-2xl border border-sand-border shadow-card/);
    assert.match(body,/<svg[^>]+aria-hidden="true"[^>]*>/);
    for(const value of ['lucide-'+icon,title,text]) assert.ok(body.includes(value),value);
  });
});

test('FAQ tem card de apoio e CTA final mantém os destinos aprovados',()=>{
 const home=read('public/index.html');
 assert.match(home,/<section id="faq"[\s\S]*?Tirar dúvida no WhatsApp[\s\S]*?<section id="fale-com-a-ieda"[\s\S]*?bg-moss text-white/);
 assert.match(home,/data-cta-origin="cta_final" href="#imoveis"[^>]*bg-white text-moss/);
});

test('catálogo inicia com controles rápidos visíveis e rodapé contém os destinos aprovados',()=>{
 const home=read('public/index.html');
 const compact=home.slice(home.indexOf('data-fin="Todos"'),home.indexOf('id="property-filters" hidden'));
 for(const value of ['Todos os Imóveis','Comprar','Alugar','id="results-counter"','Exibir filtros']) assert.ok(compact.includes(value),value);
 assert.match(css,/--touch-target-floating: 56px;/);
 const floating=home.match(/<a data-contact-origin="floating_button"[\s\S]*?<\/a>/)[0];
 assert.match(floating,/rounded-full[\s\S]*?<svg[^>]*fill="none"[^>]*stroke="currentColor"[^>]*><path d="M7\.4 20\.1 2 22l1\.8-5\.2A9\.5 9\.5 0 1 1 7\.4 20\.1Z"\/><\/svg>\s*<\/a>/);
 assert.doesNotMatch(floating,/<span/);
 const footer=home.match(/<footer[\s\S]*?<\/footer>/)[0];
 for(const value of ['/privacidade','/termos','Área da Corretora','data-cookie-preferences','(24) 99904-0775','Regiões de Atuação','Contato Direto','md:grid-cols-3']) assert.ok(footer.includes(value),value);
});

test('detalhes preservam branco sobre Musgo e blog expõe cabeçalho editorial',()=>{
 const home=read('public/index.html');
 assert.match(home,/Informação para decidir com segurança/);
 const buy=home.match(/data-fin="Comprar"\s+class="([^"]+)"/)[1].split(' ').slice(1);
 const blog=home.match(/data-cta-origin="blog" class="([^"]+)" href="\/blog">Ver todos os artigos →/)[1].split(' ').slice(2);
 assert.deepEqual(blog,buy);
 const icons=track=>[...home.matchAll(new RegExp('aria-controls="'+track+'"[^>]*>(<i[^>]+><\\/i>)','g'))].map(match=>match[1]);
 assert.equal(icons('blog-track').length,2);
 assert.deepEqual(icons('blog-track'),icons('testimonials-track'));
 assert.match(read('public/js/vitrine-app.js'),/id="interest-submit"[^\n]+\n[^\n]+bg-moss[^\n]+text-white/);
 assert.match(read('functions/_shared/property-seo.js'),/data-contact-origin="seo_sidebar"[^\n]+bg-moss[^\n]+text-white[^\n]+Quero mais detalhes/);
});
