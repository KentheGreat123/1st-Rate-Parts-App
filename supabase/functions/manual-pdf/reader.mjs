// Only office-configured, trusted public HTTPS origins. Never forward HQ credentials.
export async function manualPdf(req, config, send=fetch) {
  const headers = {
    'Access-Control-Allow-Origin':'https://parts.invalid',
    'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
    'Access-Control-Allow-Methods':'POST,OPTIONS',
    'Cache-Control':'no-store'
  }
  const error = message => Response.json({error:message},{headers})
  if(req.method==='OPTIONS') return new Response(null,{headers})
  const auth=req.headers.get('Authorization')
  if(req.method!=='POST'||!/^Bearer \S+$/i.test(auth||'')) return error('Sign in required.')
  try {
    const {model,id,preview}=await req.json()
    async function rpc(name,p) {
      const response=await send(config.url+'/rest/v1/rpc/'+name,{
        method:'POST',headers:{apikey:config.key,Authorization:auth,'Content-Type':'application/json'},
        body:JSON.stringify({p}),redirect:'error',signal:AbortSignal.timeout(8000)
      })
      if(!response.ok) throw Error()
      return response.json()
    }
    let link
    if(preview){
      if((await rpc('parts_live',{op:'read'})).role!=='admin')return error('Administrator required.')
      link=preview
    }else{
      const rows=await rpc('hq_manuals',{op:'search',model})
      link=rows.find(row=>row.id===id)?.link
    }
    if(typeof link!=='string'||!/^https:\/\/[a-zA-Z0-9.-]+\/[^\s?#]+$/.test(link))return error('Use a direct HTTPS link without sign-in or tracking details.')
    const url=new URL(link)
    if(!config.origins.split(',').map(s=>s.trim()).includes(url.origin) ||
       !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) || url.hostname.endsWith('.local'))
      return error('This source is not approved. Upload the PDF instead.')
    const res=await send(url.href,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(18000)})
    if(!res.ok||res.headers.get('content-type')?.split(';')[0]!=='application/pdf'||Number(res.headers.get('content-length'))>25000000)
      return error('Use a direct PDF up to 25 MB.')
    const reader=res.body.getReader(), chunks=[]
    let size=0
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      size+=value.length
      if(size>25000000){await reader.cancel();return error('PDF exceeds 25 MB.')}
      chunks.push(value)
    }
    const blob=new Blob(chunks)
    if(await blob.slice(0,5).text()!=='%PDF-')return error('Invalid PDF.')
    return new Response(blob,{headers:{...headers,'Content-Type':'application/octet-stream'}})
  }catch{return error('Unable to retrieve the manual. Check access and connection.')}
}
