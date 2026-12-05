import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

export function webFixture() {
  const db=new DatabaseSync(':memory:');
  const migrations=new URL('../../migrations/',import.meta.url);
  for(const file of readdirSync(migrations).filter(name=>/^\d{4}.*\.sql$/.test(name)).sort()) {
    db.exec(readFileSync(new URL(file,migrations),'utf8'));
  }
  db.exec(readFileSync(new URL('../../tools/exp-410-seed.sql',import.meta.url),'utf8'));
  const env={EXP_GA4_DEMO:'1',DB:{
    prepare(sql) {
      const statement=db.prepare(sql);
      function bind(...values) {
        return {bind,first:async()=>statement.get(...values),all:async()=>({results:statement.all(...values)}),
          run:async()=>statement.run(...values)};
      }
      return bind();
    },
    batch:statements=>Promise.all(statements.map(statement=>statement.all()))
  }};
  return {db,env};
}
