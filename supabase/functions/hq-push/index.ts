import { GoogleAuth } from 'npm:google-auth-library@9.15.1'
import { dispatch } from './dispatch.mjs'
const env=(key:string)=>Deno.env.get(key)||''
const headers={'Access-Control-Allow-Origin':'https://parts.invalid','Access-Control-Allow-Methods':'POST,OPTIONS',
 'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Cache-Control':'no-store'}
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers})
async function rpc(name:string,body:unknown,auth?:string){
 const key=env(auth?'SUPABASE_ANON_KEY':'SUPABASE_SERVICE_ROLE_KEY')
 const res=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/'+name,{method:'POST',
 headers:{apikey:key,Authorization:auth||'Bearer '+key,'Content-Type':'application/json'},
 body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!res.ok)throw Error('RPC failed')
 return res
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST')return reply({},405)
 try{
  const {op}=await req.json()
  const projectId=env('HQ_FIREBASE_PROJECT')
  if(op==='config'){
   const auth=req.headers.get('Authorization')
   if(!auth||!/^Bearer \S+$/i.test(auth))return reply({},401)
   const member=await (await rpc('parts_live',{p:{op:'read'}},auth)).json()
   if(!['admin','office','technician','viewer'].includes(member.role))return reply({},403)
   const config={projectId,appId:env('HQ_FIREBASE_APP_ID'),sender:env('HQ_FIREBASE_SENDER'),key:env('HQ_FIREBASE_ANDROID_KEY')}
   return Object.values(config).every(Boolean)?reply(config):reply({},503)
  }
  if(op!=='dispatch'||!env('HQ_DISPATCH_SECRET')||req.headers.get('x-hq-dispatch')!==env('HQ_DISPATCH_SECRET'))return reply({},403)
  const credentials=JSON.parse(env('HQ_FCM_SERVICE_ACCOUNT'))
  if(!projectId||credentials.project_id!==projectId||credentials.type!=='service_account')return reply({},503)
  const batch=await (await rpc('hq_push_batch',{})).json()
  if(!batch.length)return reply({accepted:0})
  const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/firebase.messaging']})
  const receipts=await dispatch(batch,projectId,await auth.getAccessToken())
  if(receipts.length)await rpc('hq_push_ack',{receipts})
  return reply({accepted:receipts.filter((r:{status:string})=>r.status==='sent').length,attempted:batch.length})
 }catch{return reply({error:'Push service unavailable'},503)}
})
