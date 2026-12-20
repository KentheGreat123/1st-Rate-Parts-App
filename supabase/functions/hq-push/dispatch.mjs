export async function dispatch(batch,project,access,send=fetch){
 if(!/^[a-z0-9-]+$/.test(project)||!access)throw Error('Missing Firebase configuration')
 const endpoint='https://fcm.googleapis.com/v1/projects/'+project+'/messages:send'
 const receipts=[]
 for(let offset=0;offset<batch.length;offset+=10){
  await Promise.all(batch.slice(offset,offset+10).map(async ({kind,uid,token,lease})=>{
   if(!['low','chat','assignment','tool'].includes(kind))return
   try{
    const result=await send(endpoint,{
     method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
     signal:AbortSignal.timeout(10000),redirect:'error',
     body:JSON.stringify({message:{token,data:{kind,uid},android:{priority:'high',ttl:'3600s',collapse_key:kind}}})
    })
    if(result.ok)receipts.push({lease,status:'sent'})
    else if(result.status===404&&(await result.json()).error?.details?.some(d=>d.errorCode==='UNREGISTERED'))
     receipts.push({lease,status:'gone',token})
   }catch{ /* An expired lease permits a bounded retry. */ }
  }))
 }
 return receipts
}
