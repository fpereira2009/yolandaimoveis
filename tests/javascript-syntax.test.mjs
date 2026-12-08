import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../',import.meta.url));

test('scripts JavaScript versionados passam pelo node --check', (context) => {
  const files = execFileSync('git',['ls-files','-z','--','*.js','*.mjs'],{cwd:root,encoding:'utf8'})
    .split('\0').filter(Boolean);
  assert.ok(files.some(file => file.startsWith('public/app/')));
  assert.ok(files.some(file => file.startsWith('functions/')));
  const failures = [];
  for (const file of files) {
    const result = spawnSync(process.execPath,['--check',file],{cwd:root,encoding:'utf8'});
    if (result.status !== 0) failures.push(file + '\n' + (result.error?.message || result.stderr));
  }
  assert.deepEqual(failures,[]);
  context.diagnostic(files.length + ' arquivos JavaScript verificados.');
});
