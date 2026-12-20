import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {dispatch} from '../supabase/functions/hq-push/dispatch.mjs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r','')
const db=new PGlite(),exec=q=>db.exec(q),id=()=>crypto.randomUUID()
const [admin,tech,other,invitee]=Array.from({length:4},id)
const value=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0]
const login=uid=>exec("reset role;set app.uid='"+uid+"';set role authenticated")
const batch=async()=>{await exec('reset role;set role service_role');return value('select public.hq_push_batch()')}
const register=()=>value('select public.hq_device($1,$2)',[id(),id()])
const board=p=>value('select public.parts_hq_v1($1)',[JSON.stringify(p)])
async function run(){
 const baseline=read('security/HQ-phase1.sql').split('-- Edge checks')[0].replace(/^-- /gm,'')
 const definition=name=>baseline.match(new RegExp('CREATE OR REPLACE FUNCTION '+name+'[(][^;]+?AS \\$function\\$[\\s\\S]*?\\$function\\$;'))[0]
 await exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema parts_hq;
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 create table auth.users(id uuid,email text,email_confirmed_at timestamp,deleted_at timestamp,is_anonymous boolean);
 create table parts_hq.members(uid uuid primary key,access text,first_name text);
 create table parts_hq.pending_staff(email text,creator uuid,expires timestamptz,access text,first_name text);
 create table parts_hq.preferences(uid uuid primary key,settings jsonb);
 create table parts_hq.rules(settings jsonb);
 create table parts_hq.controls(prefs jsonb);
 create table parts_hq.catalog(sku text,rev int,details jsonb,edited timestamp);
 create table parts_hq.board(id uuid,actor uuid,kind text,details jsonb,stage text,stamp timestamp,changed_by uuid);
 create table parts_hq.stock(location text,qty int,minimum int);
 create table parts_hq.mail(sender uuid,recipient uuid);
 create table parts_hq.team_chat(sender uuid);
 create table parts_hq.tools(tag text,holder uuid,due date);
 create table public.parts_signal(uid uuid primary key,rev int default 0);
 insert into parts_hq.members values ('${admin}','admin','Ken'),('${tech}','technician','Alex'),('${other}','technician','Alex');
 insert into auth.users select uid,uid||'@example.invalid',now(),null,false from parts_hq.members;
 insert into auth.users values ('${invitee}','invite@example.invalid',now(),null,false);
 insert into parts_hq.preferences select uid,'{"push":true}' from parts_hq.members;
 insert into parts_hq.controls values('{}');
 insert into parts_hq.rules values('{}');`)
 for(const name of ['parts_hq.given','public.parts_hq_v1','public.parts_staff_v1'])await exec(definition(name))
 const sql=read('security/HQ-phase4.sql')
 await exec(sql);await exec(sql)
 await exec(`insert into parts_hq.pending_staff values ('invite@example.invalid','${admin}',now()+interval '8 days','technician','Pat')`)
 assert(await value("select expires<=now()+interval '24 hours' from parts_hq.pending_staff"))
 await login(invitee)
 assert(await value('select public.hq_invitation_valid()'))
 const activate=()=>value("select public.parts_staff_v1('{\u0022op\u0022:\u0022activate\u0022}')")
 assert.equal((await activate()).added,true)
 assert.equal((await activate()).added,false)
 assert.equal(await value('select public.hq_invitation_valid()'),false)
 for(const uid of [admin,tech,other]){await login(uid);assert(await register())}
 await assert.rejects(value('select public.hq_push_batch()'),/permission denied/)
 await assert.rejects(value('select * from parts_hq.push_devices'),/permission denied/)
 await login(admin)
 assert.equal((await value('select public.hq_assignees()')).length,4)
 const tid=id()
 await board({op:'create',kind:'Task',id:tid,details:{name:'Check',owner:'Alex',assignee:tech}})
 await login(other);assert.equal((await board({op:'read'})).work.length,0)
 await login(tech);assert.equal((await board({op:'read'})).work[0].id,tid)
 await board({op:'stage',id:tid,from:'Ready',stage:'Done'})
 await exec(`reset role;
 update parts_hq.preferences set settings='{"push":true,"watch":["VAN 2"]}' where uid='${admin}';
 update parts_hq.preferences set settings='{"push":true,"van":"VAN 1","push_chat":false}' where uid='${other}';
 insert into parts_hq.stock values ('VAN 1 · BIN A',3,2),('VAN 1 · BIN B',0,0);
 update parts_hq.stock set qty=1 where qty=3;
 update parts_hq.stock set qty=0 where qty=1;
 insert into parts_hq.mail values ('${admin}','${tech}');
 insert into parts_hq.team_chat values ('${admin}');
 insert into parts_hq.tools values ('TEST','${tech}',(now() at time zone 'America/Chicago')::date);`)
 const rows=await batch()
 assert.deepEqual(rows.filter(e=>e.kind==='assignment').map(e=>e.uid),[tech])
 assert.deepEqual(rows.filter(e=>e.kind==='chat').map(e=>e.uid),[tech,tech])
 assert.deepEqual(rows.filter(e=>e.kind==='low').map(e=>e.uid).sort(),[tech,other].sort())
 assert.equal(rows.filter(e=>e.kind==='tool').length,Number(await value("select (now() at time zone 'America/Chicago')::time>=time '08:00'")))
 assert.deepEqual(await batch(),[])
 const receipts=await dispatch(rows,'fixture','test',async(url,opts)=>{
  const m=JSON.parse(opts.body).message
  assert.deepEqual(Object.keys(m.data).sort(),['kind','uid'])
  return m.data.uid===other?Response.json({error:{details:[{errorCode:'UNREGISTERED'}]}},{status:404}):Response.json({})
 })
 assert.equal(receipts.length,rows.length)
 await value('select public.hq_push_ack($1)',[JSON.stringify(receipts)])
 await exec('reset role')
 assert.equal(await value('select count(*)::int from parts_hq.push_devices'),2)
 await exec(`insert into parts_hq.mail values ('${admin}','${tech}');update parts_hq.members set access='disabled' where uid='${tech}'`)
 assert.deepEqual(await batch(),[])
 const parse=vm.runInNewContext(read('android/src/invites/accept.js').split("$('joinHQ')")[0]+';inviteToken',{URL})
 const token='a'.repeat(64),link='https://1stratehq.com/invite/#token='+token
 assert.equal(parse(link),token)
 for(const bad of [link.replace('.com','.com.invalid'),link.replace('https','http'),link.replace('#','?'),link+'%'])assert.throws(()=>parse(bad))
 const cert=JSON.parse(read('hosting/.well-known/assetlinks.json'))[0].target
 assert.equal(cert.package_name,'com.firstrate.parts.estimates')
 assert.equal(cert.sha256_cert_fingerprints[0].split(':').length,32)
 console.log('PASS invitations, account isolation, four alert sources, preferences, leases, FCM payloads, invalid token removal and App Link validation')
}
try{await run()}catch(e){console.error(e.message,e.where,e.stack.split('\n').slice(-4));process.exitCode=1}finally{await db.close()}
