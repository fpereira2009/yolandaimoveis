import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {recordMeuDiaAction} from '../functions/_shared/api/meu-dia-actions.js';
import {classifyMeuDia,meuDiaDates,sortMeuDiaQueue} from '../functions/_shared/api/meu-dia-priority.js';
import {getMeuDia} from '../functions/_shared/api/meu-dia.js';
import {webWindows} from '../functions/_shared/api/web-intelligence.js';

test('Meu dia usa fuso BRT e desempates determinísticos',()=>{
  assert.deepEqual(meuDiaDates(new Date('2026-11-30T02:59:00Z')),
    {today:'2026-11-29',yesterday:'2026-11-28',weekStart:'2026-11-23'});
  assert.deepEqual(meuDiaDates(new Date('2026-11-30T03:01:00Z')),
    {today:'2026-11-30',yesterday:'2026-11-29',weekStart:'2026-11-24'});
  const row=(id,name,options={})=>({id,name,level:4,daysLate:1,weeklyConversion:null,createdAt:'2026-11-20T12:00Z',...options});
  const rows=[
    row('LD-3','Aurora'),row('LD-2','Horizonte',{level:1}),row('LD-1','Aurora'),
    row('LD-4','Bétula',{weeklyConversion:.1}),row('LD-5','Bétula',{daysLate:2}),
    row('LD-6','Aurora',{createdAt:'2026-11-21T12:00Z'})
  ];
  assert.deepEqual(sortMeuDiaQueue(rows).map(entry=>entry.id),['LD-2','LD-5','LD-4','LD-1','LD-3','LD-6']);
  assert.deepEqual(sortMeuDiaQueue([]),[]);
  const now=new Date('2026-11-30T15:00:00Z');
  const lead={createdAt:'2026-11-30T12:00:00Z',followupAt:'2026-11-30'};
  assert.equal(classifyMeuDia({...lead,stage:'Visita Agendada'},'2026-11-30',now).level,5);
  assert.equal(classifyMeuDia({...lead,stage:'Novo Lead',followupAt:null},'2026-11-30',now).level,2);
  assert.equal(classifyMeuDia({...lead,stage:'Visita Agendada',followupAt:'2026-11-29'},'2026-11-30',now).level,1);
  assert.equal(classifyMeuDia({...lead,stage:'Proposta Enviada'},'2026-11-30',now).level,5);
});

test('0014 é incremental e as ações preservam rollback e integridade',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const migrations=new URL('../migrations/',import.meta.url);
  for(const name of readdirSync(migrations).filter(name=>/^00(?:0\d|1[0-3])_.*\.sql$/.test(name)).sort()){
    db.exec(readFileSync(new URL(name,migrations),'utf8'));
  }
  db.exec(readFileSync(new URL('../tools/exp-410-seed.sql',import.meta.url),'utf8'));
  const before=db.prepare('SELECT id, name, stage FROM leads ORDER BY id').all();
  db.exec(readFileSync(new URL('0014_meu_dia_v2.sql',migrations),'utf8'));
  assert.deepEqual(db.prepare('SELECT id, name, stage FROM leads ORDER BY id').all(),before);
  const row=id=>db.prepare('SELECT * FROM leads WHERE id=?').get(id);
  assert.equal(row(9001).first_contact_at,null);
  assert.equal(row(9002).visit_result,null);
  const DB={
    prepare(sql){
      function bound(args=[]){
        return {
          bind(...params){return bound(params);},
          first:async()=>db.prepare(sql).get(...args),
          all:async()=>({results:db.prepare(sql).all(...args)}),
          write:()=>({meta:db.prepare(sql).run(...args)})
        };
      }
      return bound();
    },
    async batch(statements){
      db.exec('BEGIN');
      try{
        const results=statements.map(stmt=>stmt.write());
        db.exec('COMMIT');
        return results;
      }catch(error){
        db.exec('ROLLBACK');
        throw error;
      }
    }
  };
  const env={DB,EXP_GA4_DEMO:'1'};
  const request=new Request('http://localhost:8788/api/crm/meu-dia');
  db.exec(readFileSync(new URL('../tools/exp-411-seed.sql',import.meta.url),'utf8'));
  const initial=await getMeuDia(env,request);
  const stockInsight=panel=>panel.insights.find(row=>row.title==='Estoque baixo')?.text;
  assert.deepEqual(initial.estoque,{disponiveis:2,reservados:1});
  assert.match(stockInsight(initial),/^2 disponíveis e 1 reservado\./);
  db.exec("UPDATE properties SET status='Reservado' WHERE id=9003");
  const reserved=await getMeuDia(env,request);
  assert.deepEqual(reserved.estoque,{disponiveis:1,reservados:2});
  assert.match(stockInsight(reserved),/^1 disponível e 2 reservados\./);
  db.exec("UPDATE properties SET status='Disponível' WHERE id=9003");
  assert.equal(stockInsight(await getMeuDia(env,request)),stockInsight(initial));
  const withoutInsight=await getMeuDia({...env,MEU_DIA_CONFIG:'{"insights":{"stock":1}}'},request);
  assert.deepEqual(withoutInsight.estoque,initial.estoque);
  assert.equal(stockInsight(withoutInsight),undefined);
  assert.deepEqual(initial.fila.map(row=>row.level),[1,2,4,4,5]);
  assert.deepEqual(initial.fila.map(row=>row.id),['LD-9102','LD-9110','LD-9101','LD-9103','LD-9104']);
  assert.equal(initial.fila[1].propertyCode,null);
  assert.equal(initial.fila.find(row=>row.id==='LD-9102').canReschedule,true);
  assert.equal(initial.fila.find(row=>row.id==='LD-9110').canReschedule,false);
  const pendingFollowup=row(9010).followup_at;
  const pendingHistory=()=>db.prepare('SELECT count(*) AS n FROM lead_events WHERE lead_id=9010').get().n;
  const beforeRejectedReschedule=pendingHistory();
  await assert.rejects(recordMeuDiaAction(env,9010,'reagendar',{date:meuDiaDates().today}),/primeiro contato/);
  assert.equal(row(9010).followup_at,pendingFollowup);
  assert.equal(pendingHistory(),beforeRejectedReschedule);
  assert.ok(initial.fila.every(row=>row.reason));
  assert.deepEqual((await getMeuDia(env,request)).fila.map(row=>row.id),initial.fila.map(row=>row.id));
  assert.equal(initial.acervo.blog,null);
  assert.equal(initial.acervo.testimonials,null);
  for(const name of readdirSync(migrations).filter(name=>/^001[5-7]_.*\.sql$/.test(name)).sort()){
    db.exec(readFileSync(new URL(name,migrations),'utf8'));
  }
  db.exec(`INSERT INTO blog_posts(slug,titulo,categoria_id,status,arquivado_em) VALUES
    ('artigo-ativo','Artigo ativo sintético',(SELECT min(id) FROM blog_categories),'publicado',NULL),
    ('artigo-guardado','Artigo em arquivo',(SELECT min(id) FROM blog_categories),'publicado','2026-11-20'),
    ('artigo-criado','Artigo mais recente',(SELECT min(id) FROM blog_categories),'rascunho',NULL);
    UPDATE clients SET depoimento_autorizado=1,depoimento_texto='Ótimo atendimento. contato@example.invalid, telefone (00) 12345-6789.',
      depoimento_autorizado_em='2026-11-22' WHERE id=9001;
    UPDATE clients SET depoimento_texto='Relato reservado não autorizado para publicação.' WHERE id=9002;
    UPDATE properties SET status='Vendido' WHERE id=9003;`);
  const {acervo}=await getMeuDia(env,request);
  assert.deepEqual(acervo.properties,{latest:{code:'YTI-9003',title:'Terreno Vista Alegre'},published:2,rented:0,sold:1,inactive:0,views:60});
  assert.deepEqual(acervo.blog,{latest:{title:'Artigo mais recente'},published:1,drafts:1,archived:1,views:0});
  assert.equal(acervo.testimonials.published,1);
  assert.equal(acervo.testimonials.archived,1);
  assert.equal(acervo.testimonials.latest.author,'Cliente S.');
  const metricDay=new Date('2099-12-04T18:00:00.000Z');
  const firstCreated=row(9001).created_at, secondCreated=row(9002).created_at;
  const reviseDate=db.prepare('UPDATE leads SET created_at=? WHERE id=?');
  reviseDate.run('2099-12-03T17:59:59.999Z',9001);
  reviseDate.run('2099-12-03T18:00:00.000Z',9002);
  const {resumo}=await getMeuDia(env,request,metricDay);
  reviseDate.run(firstCreated,9001);
  reviseDate.run(secondCreated,9002);
  assert.equal(resumo.novos24h,1);
  assert.equal(resumo.novos,2);
  const now=new Date();
  const host='dev.yolanda-site.pages.dev';
  const dates=webWindows(7,now);
  const cache=db.prepare('INSERT INTO analytics_cache(property_id,period_key,payload,fetched_at) VALUES(?,?,?,?)');
  const metadata={query:'overview',environment:'DEV',host,dates};
  const metrics=(blog_view,testimonial_view)=>JSON.stringify({data:{events:{blog_view,testimonial_view}}});
  cache.run('123',JSON.stringify(metadata),metrics(31,18),now.getTime());
  cache.run('123',JSON.stringify({...metadata,host:'teste.yolanda-site.pages.dev',environment:'TESTE'}),metrics(90,90),now.getTime()+1);
  const cached=(await getMeuDia({...env,GA4_PROPERTY_ID:'123'},new Request('https://'+host),now)).acervo;
  assert.deepEqual([cached.blog.views,cached.testimonials.views],[31,18]);
  assert.doesNotMatch(JSON.stringify(acervo.testimonials),/example\.invalid|12345-6789|Relato reservado/);
  db.exec("UPDATE properties SET status='Disponível' WHERE id=9003");
  assert.deepEqual((await getMeuDia({...env,MEU_DIA_CONFIG:'{"insights":{"searches":999}}'},request)).insights.map(row=>row.title),
    ['Anúncio a revisar','Estoque baixo']);
  await recordMeuDiaAction({DB},9001,'registrar-retorno',{result:'falou com o cliente'});
  assert.ok(row(9001).first_contact_at);
  const returned=await getMeuDia(env,request);
  assert.equal(returned.resumo.atrasados,initial.resumo.atrasados-1);
  assert.ok(!returned.fila.some(row=>row.id==='LD-9101'));
  const date=meuDiaDates().today;
  await recordMeuDiaAction({DB},9001,'reagendar',{date});
  assert.equal(row(9001).followup_at,date);
  const history=()=>db.prepare('SELECT count(*) AS n FROM lead_events WHERE lead_id=9001').get().n;
  const count=history();
  db.exec("CREATE TRIGGER reject_test BEFORE UPDATE ON leads BEGIN SELECT RAISE(ABORT,'falha simulada'); END");
  await assert.rejects(recordMeuDiaAction({DB},9001,'registrar-retorno',{result:'sem resposta'}),/falha simulada/);
  assert.equal(row(9001).followup_at,date);
  assert.equal(history(),count);
  db.exec('DROP TRIGGER reject_test');
  await recordMeuDiaAction({DB},9002,'reagendar',{date});
  const withVisit=await getMeuDia(env,request);
  assert.match(withVisit.agenda[0].reason,/Sem horário/);
  await assert.rejects(recordMeuDiaAction({DB},9002,'registrar-visita',{result:'desistiu'}),/observação/i);
  await recordMeuDiaAction({DB},9002,'registrar-visita',{result:'desistiu',note:'Desistência sintética'});
  assert.equal(row(9002).close_result,'Perdido');
  assert.equal(row(9002).visit_result,'desistiu');
  assert.ok(!(await getMeuDia(env,request)).fila.some(row=>row.id==='LD-9102'));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  db.exec("UPDATE leads SET stage='Fechado' WHERE deleted_at IS NULL");
  assert.match((await getMeuDia({DB},request)).resumo.frase,/Tudo em dia/);
});
