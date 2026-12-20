const manualLibrary=(()=>{
 const bucket='hq-service-manuals'
 let loading
 async function reader(file,catalog){
  if(!window.readServiceBook){
   if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='diagram-pdf.js';script.onload=resolve;script.onerror=reject
    document.head.append(script)
   }).finally(()=>{loading=null})
   await loading
  }
  return window.readServiceBook(file,catalog)
 }
 async function rpc(p){
  const session=epoch
  const result=await sb.rpc('hq_manuals',{p}).abortSignal(AbortSignal.timeout(12000))
  if(result.error||epoch!==session||!data)throw Error('Manual library unavailable. Check your connection and access.')
  return result.data
 }
 async function fileFor(row){
  const result=row.object_path
   ?await sb.storage.from(bucket).download(row.object_path)
   :await sb.functions.invoke('manual-pdf',{body:{id:row.id,model:row.model,preview:row.preview}})
  if(result.error||!(result.data instanceof Blob))throw Error(result.data?.error||'Could not download the PDF. Check your connection and access.')
  return result.data
 }
 function publish(){
  if(data?.role!=='admin')return
  const session=epoch
  const root=hubTitle('Add service manual',['Admin',adminHQ])
  root.innerHTML='<form><label>Brand<input name="brand" maxlength="60" required></label><label>Model number<input name="model" maxlength="64" required></label><label>Manual title or revision<input name="title" maxlength="120" required></label><label>Source<select name="source"><option value="upload">Upload PDF</option><option value="link">Link to PDF</option></select></label><label>Choose a PDF up to 25 MB<input type="file" name="pdf" accept="application/pdf" required></label><label hidden>Approved HTTPS PDF link<input type="url" name="link" maxlength="1500" disabled></label><button class="primary">Save manual</button><p role="status"></p></form>'
  const form=root.firstChild,fields=form.elements,status=form.querySelector('p'),save=form.querySelector('button')
  fields.source.onchange=()=>{
   for(const input of [fields.pdf,fields.link]){
    const active=(fields.source.value==='upload')===(input===fields.pdf)
    input.disabled=input.parentNode.hidden=!active;input.required=active
   }
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled||session!==epoch||data?.role!=='admin')return
   const p={op:'publish',brand:fields.brand.value.trim(),model:fields.model.value.trim(),title:fields.title.value.trim()}
   if(!p.brand||!p.model||!p.title){status.textContent='Enter a brand, model and title.';return}
   const link=fields.source.value==='link'?fields.link.value.trim():null
   const local=fields.pdf.files[0]
   save.disabled=true;status.textContent='Checking PDF…'
   try{
    const file=link?await fileFor({preview:link}):local
    const pdf=await reader(file)
    try{await pdf.render(1,440)}finally{await pdf.dispose()}
    if(session!==epoch||!root.isConnected)return
    status.textContent='Saving manual…'
    if(link)p.link=link
    else{
     p.object_path=crypto.randomUUID()+'.pdf'
     const result=await sb.storage.from(bucket).upload(p.object_path,file,{contentType:'application/pdf',upsert:false})
     if(result.error)throw Error('PDF upload failed. Check your connection and admin access.')
    }
    if(session!==epoch)return
    await rpc(p)
    if(!root.isConnected)return
    root.textContent='Saved '+p.brand+' · '+p.model
    button(root,'View manuals',()=>catalogHQ.lookup(p.model))
    verified('Manual saved')
   }catch(error){
    status.textContent=/^(Choose |PDF |Use a |This source|Manual library|Could not)/.test(error.message)?error.message:'Unable to verify this PDF. Use an unlocked file and check your connection.'
    save.disabled=false
   }
  }
 }
 return {publish,reader,fileFor,search:model=>rpc({op:'search',model})}
})()
