const vanScans=(()=>{
 const uid=()=>data?.role==='technician'?user?.id:null
 const rpc=async p=>{
  const {data:reply,error}=await sb.rpc('parts_scan_v1',{p}).abortSignal(AbortSignal.timeout(14000))
  if(error)throw error
  return reply
 }
 const queue=scanQueue(localStorage,rpc,uid)
 const cache=id=>'hq.jobs.v1/'+id
 const pending=()=>uid()?queue.entries(uid()):[]
 const explain=e=>e?.code==='P0001'?e.message:e?.code==='23505'?'Job already assigned.':'Could not verify with HQ. Check the connection and server setup.'
 let account,last=0
 function mount(anchor,id){
  if(!anchor)return
  let b=$(id)
  if(!b){b=document.createElement('button');b.id=id;b.className='primary';b.type='button';b.onclick=open;anchor.before(b)}
  b.hidden=!uid()&&!canCreate()
  b.textContent=uid()?'Scan to job'+(pending().length?' · '+pending().length+' pending':''):'Job assignments & mismatches'
 }
 function tick(){
  mount($('metrics'),'jobScans')
  mount($('savedConnection'),'offlineScans')
  if(!uid()||!navigator.onLine)return
  queue.sync().catch(()=>{})
  if(Date.now()-last>60000||account!==uid()){
   last=Date.now();account=uid()
   load().catch(()=>{})
  }
 }
 async function load(job){
  const id=user.id,session=epoch
  const result=await rpc({op:'list',job})
  if(id!==user?.id||session!==epoch)throw Error()
  if(uid())localStorage.setItem(cache(id),JSON.stringify(result.jobs))
  return result
 }
 function page(title){
  endReader()
  paint('<h2>'+esc(title)+'</h2><p id="scanMsg" role="status"></p><section id="scanPane"></section>')
  return $('scanPane')
 }
 const line=(root,label)=>{const p=document.createElement('p');p.textContent=label;root.append(p)}
 const act=(root,label,fn)=>{
  const b=button(root,label,async()=>{
   if(b.disabled)return
   b.disabled=true
   const session=epoch
   try{await fn()}catch(e){if(session===epoch&&b.isConnected)$('scanMsg').textContent=explain(e)}
   finally{b.disabled=false}
  })
  b.type='button'
  return b
 }
 function reason(event,op){
  const root=page((op==='review'?'Resolve mismatch':'Undo scan')+' · '+event.sku)
  root.innerHTML='<label>Reason<input id="whyScan" maxlength="160" required></label>'
  act(root,'Confirm',async()=>{
   const reason=$('whyScan').value.trim()
   if(!reason)return $('scanMsg').textContent='Enter a reason.'
   await rpc({op,reason,request:event.request,assignment:event.assignment,owner:user.id})
   if(root.isConnected)open()
  }).className='primary'
  act(root,'Back',()=>open())
 }
 function eventCard(root,e){
  const card=document.createElement('article');root.append(card)
  line(card,'#'+e.job+' · '+e.sku+' · '+e.location+' · '+e.first_name+' · '+new Date(e.stamp).toLocaleString())
  if(!e.deducted)line(card,e.reviewed_at?'Mismatch reviewed':'Count mismatch · no deduction')
  if(canCreate()&&!e.deducted&&!e.reviewed_at)act(card,'Mark reviewed',()=>reason(e,'review'))
  if(e.correctable)act(card,'Undo scan',async()=>{
   if(canCreate())return reason(e,'undo')
   await rpc({op:'undo',assignment:e.assignment,request:e.request,owner:user.id})
   if(card.isConnected)open()
  })
 }
 function assign(people){
  const root=page('Assign a job')
  const vans=[...new Set(data.stock.map(s=>s.location.split(' · ')[0]))].filter(v=>!/WAREHOUSE|SHOP|OFFICE|DEPOT|STOREROOM/i.test(v)).sort()
  root.innerHTML='<label>Job number<input id="dispatchNumber" required maxlength="64"></label><label>Technician<select id="dispatchTech"></select></label><label>Van<select id="dispatchVan"></select></label>'
  for(const [field,options] of [[$('dispatchTech'),people.map(x=>[(x.name||'Tech')+' · '+x.uid.slice(0,6),x.uid])],[$('dispatchVan'),vans.map(v=>[v,v])]]){
   field.add(new Option('Choose…',''))
   for(const [label,value] of options)field.add(new Option(label,value))
  }
  act(root,'Confirm van & assign',async()=>{
   const job=$('dispatchNumber').value.trim(),tech=$('dispatchTech').value,van=$('dispatchVan').value
   if(!job||!tech||!van)return $('scanMsg').textContent='Choose a technician, a van and a job number.'
   await rpc({op:'assign',tech,van,job,vehicle:true})
   if(root.isConnected)open()
  }).className='primary'
  act(root,'Back',()=>open())
 }
 function scan(j,symptom,model,message=''){
  const root=page('Job #'+j.job+' · '+j.van)
  $('scanMsg').textContent=message
  root.innerHTML='<div id="scanTarget">Scan one part</div><input style="display:none" readonly id="useBarcode">'
  const field=$('useBarcode')
  const reader=setupReader(field,$('scanTarget'))
  act(root,'Restart camera',()=>{endReader();reader.begin()}).className='link'
  field.addEventListener('input',()=>{
   if(!field.value||!uid())return
   const sku=field.value.trim().toUpperCase()
   try{queue.add({assignment:j.id,sku,symptom,model})}
   catch{$('scanMsg').textContent='Scan not saved. Check phone storage.';return}
   const next=page(sku+' · Job #'+j.job)
   const status=$('scanMsg')
   status.textContent='Queued on this phone · sync pending'
   if(navigator.onLine)queue.sync().then(()=>{
    if(next.isConnected)status.textContent=pending().length?'Pending scans · check job list':'Synced · check job list for mismatches or undo'
   }).catch(()=>{})
   act(next,'Scan another',()=>scan(j,symptom,model)).className='primary'
   act(next,'Jobs & undo',()=>open())
  },{once:true})
  act(root,'Back to jobs',()=>open())
  if(window.PartCamera)reader.begin()
  else $('scanMsg').textContent='Use the Android app with camera permission.'
 }
 function start(j){
  const root=page('Job #'+j.job+' · '+j.van)
  root.innerHTML='<label>Symptom<input id="scanSymptom" required maxlength="120"></label><label>Model (optional)<input id="scanModel" maxlength="64"></label>'
  act(root,'Start scanning',()=>{
   const symptom=$('scanSymptom').value.trim()
   if(!symptom)return $('scanMsg').textContent='Enter the symptom first.'
   scan(j,symptom,$('scanModel').value.trim())
  }).className='primary'
  act(root,'Back',()=>open())
 }
 async function open(job=''){
  if(!uid()&&!canCreate())return
  const root=page(uid()?'Scan to job':'Job inventory')
  const status=$('scanMsg')
  status.textContent='Checking assignments…'
  let result
  try{
   if(!navigator.onLine)throw Error()
   await queue.sync()
   if(!root.isConnected)return
   result=await load(job)
   status.textContent=''
  }catch(e){
   if(!root.isConnected)return
   status.textContent=explain(e)
   if(!uid()||e.code)return
   result={jobs:JSON.parse(localStorage.getItem(cache(uid()))||'[]'),events:[]}
   status.textContent='Saved jobs · scans will sync when connected'
  }
  if(!root.isConnected)return
  const {people,jobs,events}=result
  if(uid()){
   for(const entry of pending())line(root,entry.p.sku+' · '+(entry.error||'Pending sync'))
   if(!jobs.length)line(root,'No assigned jobs. Ask the office to assign your van and job.')
   for(const j of jobs)act(root,'#'+j.job+' · '+j.van,()=>start(j)).className='primary'
   act(root,'Refresh & sync',()=>open())
   line(root,'Recent scans · undo within 10 minutes of sync')
   events.forEach(e=>eventCard(root,e))
  }else{
   act(root,'＋ Assign job',()=>assign(people)).className='primary'
   const query=document.createElement('input');query.placeholder='Job number';query.value=job;root.append(query)
   act(root,'Find scans',()=>open(query.value.trim()))
   if(job){events.filter(e=>e.job===job.toUpperCase()).forEach(e=>eventCard(root,e));act(root,'All jobs',()=>open());return}
   const flags=events.filter(e=>!e.deducted&&!e.reviewed_at)
   line(root,'Count mismatches · '+flags.length)
   flags.forEach(e=>eventCard(root,e))
   line(root,'Active assignments')
   for(const j of jobs)act(root,'Close #'+j.job+' · '+j.van+' · '+(people.find(m=>m.uid===j.tech)?.name||'Tech'),async()=>{
    await rpc({op:'close',assignment:j.id})
    if(root.isConnected)open()
   })
   line(root,'Last 24 hours')
   events.filter(e=>e.deducted||e.reviewed_at).forEach(e=>eventCard(root,e))
  }
 }
 window.addEventListener('online',tick)
 return {tick,mount}
})()
