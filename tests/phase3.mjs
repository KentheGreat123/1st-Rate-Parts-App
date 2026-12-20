import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { pilot } from '../supabase/functions/parts-pilot/pilot.mjs'
import { read } from '../supabase/functions/parts-estimates/handler.mjs'
import { manualPdf } from '../supabase/functions/manual-pdf/reader.mjs'
const db=new PGlite()
const admin=crypto.randomUUID(),tech=crypto.randomUUID(),path=crypto.randomUUID()+'.pdf'
const exec=q=>db.exec(q)
const call=async(name,p)=>(await db.query('select public.'+name+'($1::jsonb) as v',[JSON.stringify(p)])).rows[0].v
const login=id=>exec("reset role;set app.uid='"+id+"';set role authenticated")
const json=body=>Response.json(body)
const request=body=>new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify(body)})
async function test(){
 await exec(`create role anon;create role authenticated;create role service_role;
 create schema auth;create schema parts_hq;create schema storage;
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 create table parts_hq.members(uid uuid,access text);
 insert into parts_hq.members values ('${admin}','admin'),('${tech}','technician');
 create table parts_hq.material_pilot(company text, estimate text,state text);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(name text,bucket_id text,metadata jsonb);
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated;
 grant select,insert on storage.objects to authenticated;`)
 const migration=readFileSync(new URL('../security/HQ-phase3.sql',import.meta.url),'utf8')
 await exec(migration);await exec(migration)
 const publish={op:'publish',brand:'Brand',model:'DV350AEP/XAA',title:'Reference',object_path:path}
 const insert="insert into storage.objects values ('"+path+"','hq-service-manuals','{\"mimetype\":\"application/pdf\",\"size\":500}')"
 await login(tech)
 await assert.rejects(call('parts_pilot_gate',{}),/permission denied/)
 await assert.rejects(call('hq_manuals',publish),/permissions/)
 await assert.rejects(exec(insert),/row-level security/)
 await login(admin)
 await assert.rejects(call('hq_manuals',publish),/Missing PDF/)
 await exec(insert)
 await call('hq_manuals',publish)
 const link='https://approved.invalid/book.pdf'
 const doc=await call('hq_manuals',{...publish,object_path:null,link})
 await login(tech)
 assert.equal((await call('hq_manuals',{op:'search',model:'dv350aep /xaa'})).length,2)
 assert.equal((await db.query('select * from storage.objects')).rows.length,1)
 const config={url:'https://service.invalid',key:'fixture',origins:'https://approved.invalid'}
 const proxy=async(url,options)=>{
  if(url.startsWith(config.url))return json(await call('hq_manuals',JSON.parse(options.body).p))
  assert.equal(url,link);assert.equal(options.headers,undefined);assert.equal(options.redirect,'error')
  return new Response('%PDF-fixture',{headers:{'content-type':'application/pdf'}})
 }
 const payload={id:doc.id,model:publish.model}
 assert.equal(await (await manualPdf(request(payload),config,proxy)).text(),'%PDF-fixture')
 assert.match(await (await manualPdf(request(payload),{...config,origins:''},proxy)).text(),/not approved/)
 await exec('reset role;set role service_role')
 const gate=p=>call('parts_pilot_gate',{actor:admin,...p})
 const lock={op:'review',company:'company',estimate:'one',number:'902',option:'a',fingerprint:'f'}
 const {ticket}=await gate(lock)
 assert.equal((await gate({...lock,op:'reserve',ticket,number:'903'})).ok,false)
 assert.equal((await gate({...lock,op:'reserve',ticket})).ok,true)
 assert.equal((await gate({...lock,op:'reserve',ticket})).ok,false)
 assert.equal((await gate(lock)).ok,false)
 await gate({op:'finish',state:'uncertain',ticket})
 assert.equal((await gate(lock)).ok,false)
 const lookup={op:'lookup',company:'company',kind:'estimates',number:'7845'}
 const get=async url=>{
  if(url.pathname==='/company')return json({id:'company',name:'Fixture'})
  const page=Number(url.searchParams.get('page'))
  return json({page,total_pages:4,estimates:page===4?[{company_id:'company',id:'other',estimate_number:7845}]:[]})
 }
 await assert.rejects(read(lookup,'fixture',async()=>{throw Error('offline')}),/Network unavailable/)
 const first=await read(lookup,'fixture',get)
 assert.equal(first.nextPage,4)
 assert.equal((await read({...lookup,page:first.nextPage},'fixture',get)).rows[0].id,'other')
 const body={...lookup,op:'review',id:'other',option:'b',optionName:'Repair',items:[{sku:'001',description:'Fuse',qty:1,ahs:true,taxable:false,unitCost:0,unitPrice:0}]}
 let writes=0,lines=[],fail=0
 const send=async(url,opts)=>{
  if(url.endsWith('/auth/v1/user'))return json({id:admin})
  if(url.endsWith('/parts_live'))return json({role:'admin'})
  if(url.endsWith('/parts_pilot_gate'))return json(await gate(JSON.parse(opts.body).p))
  if(fail)return new Response(null,{status:fail})
  if(url.endsWith('/company'))return json({id:'company',name:'Fixture'})
  if(url.endsWith('/estimates/other'))return json({id:'other',company_id:'company',estimate_number:'7845',work_status:'open',customer:{id:'another'},options:[{id:'b',name:'Repair',status:'open',total_amount:0}]})
  if(url.includes('/line_items?'))return json({page:1,line_items:lines,total_items:lines.length})
  if(url.endsWith('/bulk_update')&&opts.method==='PUT'){
   writes++;lines=JSON.parse(opts.body).line_items.map(x=>({...x,id:'line1'}));return json({})
  }
  throw Error('Unexpected request')
 }
 const invoke=async p=>(await pilot(request(p),{...config,admin,pub:'fixture',service:'fixture'},send)).json()
 for(const [status,msg] of [[404,/not found/],[403,/No access/]]){fail=status;assert.match((await invoke(body)).error,msg)}
 fail=0
 assert.match((await invoke({...body,number:'999'})).error,/changed/)
 const review=await invoke(body)
 assert.ok(review.ticket,review.error)
 const submit={...body,op:'submit',ticket:review.ticket}
 assert.match((await invoke(submit)).error,/confirm/)
 assert.ok((await invoke({...submit,confirmed:true,items:[{...body.items[0],qty:2}]})).error)
 assert.equal(writes,0)
 const receipt=await invoke({...submit,confirmed:true})
 assert.equal(receipt.verified,true,receipt.error)
 await invoke({...submit,confirmed:true})
 assert.equal(writes,1)
 console.log('PASS private manual uploads and search, link limits, estimate paging, locks, confirmation and one verified mock submission')
}
try{await test()}catch(e){console.error(e.message,e.where,e.stack.split('\n').slice(-3));process.exitCode=1}finally{await db.close()}
