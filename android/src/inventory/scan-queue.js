// One durable entry per physical scan. A lost response reuses the same request UUID.
function scanQueue(storage,send,current){
 const prefix=uid=>'hq.scan.v1/'+uid+'/'
 const entries=uid=>Object.keys(storage).filter(k=>k.startsWith(prefix(uid))).map(k=>JSON.parse(storage.getItem(k))).sort((a,b)=>a.time-b.time)
 let running
 function add(p){
  const owner=current()
  if(!owner)throw Error('Sign in again')
  const request=crypto.randomUUID()
  storage.setItem(prefix(owner)+request,JSON.stringify({time:Date.now(),p:{...p,op:'scan',owner,request}}))
  return request
 }
 async function drain(uid){
  if(!uid)return
  for(const entry of entries(uid)){
   if(uid!==current())return
   if(entry.error)continue
   const key=prefix(uid)+entry.p.request
   try{
    const reply=await send(entry.p)
    if(!reply?.ok)return
    storage.removeItem(key)
   }catch(e){
    if(!['P0001','23505','23514','42501','22001'].includes(e?.code))return
    entry.error=e.code==='P0001'?e.message:'Office review needed'
    storage.setItem(key,JSON.stringify(entry))
   }
  }
 }
 function sync(){
  if(!running)running=drain(current()).finally(()=>{running=null})
  return running
 }
 return {add,entries,sync}
}
