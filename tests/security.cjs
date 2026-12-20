// Disposable in-memory PostgreSQL. No connection to Supabase.
const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const sql=require('fs').readFileSync(__dirname+'/../security/HQ-phase1.sql','utf8').replaceAll('\r','')
async function run(){
 const db=new PGlite()
 const exec=q=>db.exec(q)
 const value=async(q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0]
 await exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create schema parts_hq;
 grant usage on schema auth to public;
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 create table auth.users(id uuid,email text,email_confirmed_at timestamptz, deleted_at timestamptz,is_anonymous boolean);
 create table parts_hq.members(uid uuid primary key,access text,first_name text);
 create table public.parts_signal(uid uuid primary key, rev int default 0);
 create table parts_hq.mail(id uuid,sender uuid,recipient uuid,body text,sent timestamp default now(),seen timestamp);
 create table parts_hq.moves(request uuid,actor uuid,sku text,location text,delta int,balance int,note text,stamp timestamp default now());
 create table parts_hq.stock(sku text,location text,description text,qty int,version int,minimum int, primary key(sku,location));
 create table parts_hq.catalog(sku text,rev int,details jsonb,edited timestamp);
 create table parts_hq.controls(id int,rev int,prefs jsonb);
 insert into parts_hq.stock values ('A','VAN','Part',4,1,0);`)
 const tables=Array.from(sql.matchAll(/^ALTER TABLE ([\w.]+) ENABLE/gm),m=>m[1])
 assert.equal(tables.length,22)
 for(const t of tables)if(t!=='parts_hq.android_release')await exec('create table if not exists '+t+'(stub text)')
 const defs=sql.split('-- Edge checks')[0].replace(/^-- /gm,'').match(/CREATE OR REPLACE FUNCTION [^;]*?AS \$function\$[\s\S]*?\$function\$;/g)
 assert.equal(defs.length,19)
 for(const def of defs)await exec(def.replace("if r not in ('admin','office') then raise exception 'Office or administrator required';","if r='viewer' then raise exception 'Read only';").replace("if coalesce(snapshot->>'role','') not in ('admin','office')","if coalesce(snapshot->>'role','') not in ('admin','office','technician')"))
 await exec(sql)
 await exec(sql)
 const id=i=>'00000000-0000-4000-8000-00000000000'+i
 const roles=['admin','office','technician','viewer','disabled']
 for(const [i,r] of roles.entries())await exec("insert into parts_hq.members values ('"+id(i)+"','"+r+"','Person');insert into auth.users values ('"+id(i)+"','"+i+"@example.invalid',now(),null,false)")
 await exec("insert into parts_hq.mail values(gen_random_uuid(),'"+id(0)+"','"+id(1)+"','other'); insert into parts_hq.android_release values(true,39,'1.38','https://drive.google.com/file/d/example/view',false)")
 const call=(name,p)=>value('select public.parts_'+name+'($1::jsonb)',[JSON.stringify(p)])
 const change={op:'change',sku:'A',location:'VAN',description:'Part',delta:1,version:1,request:id(6),note:'count'}
 const ids=await Promise.all(tables.map(t=>value("select $1::regclass::oid",[t])))
 await exec('set role anon')
 await assert.rejects(call('live',{op:'read'}),/permission denied/)
 await assert.rejects(value('select public.parts_release_v1()'),/permission denied/)
 await exec("reset role; insert into public.parts_signal(uid) select uid from parts_hq.members")
 await assert.rejects(exec("update parts_hq.android_release set download_url='https://invalid.example/fake.apk'"),/check constraint/)
 for(const i of [2,3,4,1,0]){
  await exec("reset role;set app.uid='"+id(i)+"';set role authenticated")
  assert.equal(await value("select uid from public.parts_signal"),id(i))
  assert.equal(await value("select count(*)::int from public.parts_signal"),1)
  for(const [index,t] of ids.entries()){
   assert.equal(await value("select has_table_privilege($1::oid,'SELECT')",[t]),tables[index]==='public.parts_signal')
   for(const perm of ['INSERT','UPDATE','DELETE','TRUNCATE'])assert.equal(await value("select has_table_privilege($1::oid,$2)",[t,perm]),false)
  }
  assert.equal((await value("select public.parts_release_v1()"))?.version_code,i===4?undefined:39)
  if(i===4){await assert.rejects(call('live',{op:'read'}),/Parts access/);continue}
  if(i===2||i===3){
   await assert.rejects(exec('select * from parts_hq.mail'),/permission denied/)
   await assert.rejects(exec('update parts_hq.stock set qty=0'),/permission denied/)
   await assert.rejects(call('live',change),/Office or administrator/)
   await assert.rejects(call('transfer_v1',{sku:'A',from:'VAN',to:'SHOP',qty:1}),/Stock access/)
   await assert.rejects(call('csv_v1',[change]),/Office or administrator/)
   await assert.rejects(call('hq_v1',{op:'card',details:{name:'Part',sku:'A',price:'9'},rev:0}),/Access denied/)
   for(const op of ['invite','cancel','list'])await assert.rejects(call('staff_v1',{op}),/Admin required/)
   await assert.rejects(call('live',{op:'assign',access:'office'}),/Administrator required/)
   for(const gate of ['price_gate','pilot_gate'])await assert.rejects(call(gate,{actor:id(0)}),/permission denied/)
   for(const hub of ['hub_v1','hub_v2'])assert.deepEqual(await call(hub,{op:'thread',peer:id(0)}),[])
  }else{
   assert.equal((await call('hub_v2',{op:'thread',peer:id(1-i)}))[0].body,'other')
   assert.equal((await call('live',{...change,version:2-i,request:id(i+6)})).ok,true)
  }
 }
 await exec('reset role')
 assert.equal(await value('select qty from parts_hq.stock'),6)
 await require('./stock.cjs')({exec,value,call,id,change})
 await require('./scans.cjs')({exec,value,call,id,change})
 await db.close()
 console.log('Passed migration twice, 22 table ACLs, stock, catalog, gates, invitations, roles, private threads and releases')
}
run().catch(e=>{console.error(e.message,e.detail,e.where,e.stack.split('\n').slice(-2));process.exitCode=1})
