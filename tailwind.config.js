import {readFileSync} from 'node:fs';

const css = readFileSync(new URL('./public/css/tokens.css',import.meta.url),'utf8');
const colors = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[a-f\d]{6});/gi)].map(([,name,value])=>[name,value]));
function color(name) {
  if (!Object.hasOwn(colors,name)) throw new Error('Token de cor ausente: ' + name);
  return colors[name];
}

export default {
  content: ['./public/**/*.{html,js}', './functions/**/*.js'],
  safelist: ['hidden', 'block', 'flex', 'grid', 'opacity-0', 'opacity-100'],
  theme: {
    extend: {
      colors: {
        sand: {DEFAULT:color('sand'), warm:color('sand-warm'), dark:color('sand-dark'), border:color('sand-border')},
        stone:color('stone'),
        moss: {DEFAULT:color('moss'), light:color('moss-hover'), dark:color('moss-dark'), soft:color('moss-soft')},
        terracotta: {DEFAULT:color('terracotta'), hover:color('terracotta-hover'), soft:color('terracotta-soft')},
        charcoal:color('charcoal'), whatsapp:color('whatsapp'), white:color('white'),
      },
      fontFamily: {heading:'var(--font-heading)', sans:'var(--font-body)', handwriting:'var(--font-handwriting)'},
      fontSize: {'vitrine-hero':'var(--text-vitrine-hero)', 'vitrine-h2':'var(--text-vitrine-h2)'},
      borderRadius: {'2xl':'var(--radius-card)', full:'var(--radius-pill)'},
      boxShadow: {card:'var(--shadow-card)', soft:'var(--shadow-soft)', float:'var(--shadow-float)', nav:'var(--shadow-nav)'},
    },
  },
};
