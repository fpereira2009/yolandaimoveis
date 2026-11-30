import { cpSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const local = resolve(root,'.wrangler','exp-410');
mkdirSync(local,{recursive:true});
for (const path of ['public','functions','migrations']) cpSync(resolve(root,path),resolve(local,path),{recursive:true});
for (const path of ['public/js/crm-export.js','functions/_shared/api/csv.js']) {
  const obsolete = resolve(local,path);
  if (existsSync(obsolete)) unlinkSync(obsolete);
}
writeFileSync(resolve(local,'package.json'),'{"private":true,"type":"module"}\n');
writeFileSync(resolve(local,'wrangler.toml'),`name = "yolanda-exp-410"
compatibility_date = "2025-01-01"
pages_build_output_dir = "public"

[[d1_databases]]
binding = "DB"
database_name = "yolanda-exp-410"
database_id = "00000000-0000-4000-8000-000000000410"
migrations_dir = "migrations"

[[r2_buckets]]
binding = "MEDIA_BUCKET"
bucket_name = "yolanda-exp-410"

[vars]
MEDIA_ENV = "preview"
`);
// Apenas a escolha de demonstração cruza o limite da cópia local, nunca credenciais.
const userVars = resolve(root,'.dev.vars');
const demo = !existsSync(userVars) || !/^\s*EXP_GA4_DEMO\s*=\s*["']?0["']?\s*$/m.test(readFileSync(userVars,'utf8'));
writeFileSync(resolve(local,'.dev.vars'),`EXP_GA4_DEMO=${demo ? 1 : 0}\n`);

// A autenticação de produção permanece na árvore do projeto. O simulador local
// só tem bindings sintéticos e recusa origens diferentes do loopback.
writeFileSync(resolve(local,'functions/_shared/access-auth.js'),`
export async function authenticate(request) {
  const url = new URL(request.url);
  if (url.protocol !== 'http:' || !['localhost','127.0.0.1'].includes(url.hostname)) {
    throw Object.assign(new Error('Acesso restrito ao localhost'), {status: 401});
  }
  return 'demo@example.invalid';
}`);
const middleware = resolve(local,'functions/_middleware.js');
const original = readFileSync(middleware,'utf8');
writeFileSync(middleware,original.replace('const isPreview = ', "const isPreview = ['localhost','127.0.0.1'].includes(url.hostname) || "));

// Usa o compilador Tailwind do projeto no ambiente local, dispensando o CDN.
const appFile = resolve(local,'public/app/index.html');
const app = readFileSync(appFile,'utf8');
const configBlock = /<script>\s*tailwind\.config\s*=\s*([\s\S]*?)<\/script>/;
const config = app.match(configBlock);
if (!config) throw new Error('Configuração visual do CRM não localizada.');
writeFileSync(resolve(local,'tailwind.cjs'), 'module.exports = '+config[1].replace(/\s*;\s*$/,'')+
  '; module.exports.content = ["./public/app/*.html","./public/app/hub.js","./public/js/crm-*.js"];');
writeFileSync(resolve(local,'tailwind.css'),'@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
function run(script, args) {
  const result = spawnSync(process.execPath,[resolve(root,script),...args],{
    cwd:local,stdio:'inherit',env:{...process.env,WRANGLER_SEND_METRICS:'false',XDG_CONFIG_HOME:resolve(local,'config')}
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run('node_modules/tailwindcss/lib/cli.js',['-c','tailwind.cjs','-i','tailwind.css','-o','public/app/local-tailwind.css','--minify']);
writeFileSync(appFile,app.replace(configBlock,'').replace(/<script src="https:\/\/cdn\.tailwindcss\.com\/[^"]+"><\/script>/,
  '<link rel="stylesheet" href="/app/local-tailwind.css">'));

const wrangler = 'node_modules/wrangler/bin/wrangler.js';
run(wrangler,['d1','migrations','apply','DB','--local','--persist-to','state']);
run(wrangler,['d1','execute','DB','--local','--persist-to','state','--file',resolve(root,'tools/exp-410-seed.sql')]);
run(wrangler,['d1','execute','DB','--local','--persist-to','state','--file',resolve(root,'tools/exp-411-seed.sql')]);
run(wrangler,['pages','dev','public','--ip','127.0.0.1','--port','8788','--persist-to','state']);
