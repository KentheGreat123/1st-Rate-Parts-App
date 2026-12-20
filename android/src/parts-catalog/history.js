async function historyCall(p){
 const owner=epoch
 const {data:out,error}=await sb.rpc('parts_history_v2',{p}).abortSignal(AbortSignal.timeout(16000))
 if(error||!out)throw error||Error()
 if(owner===epoch){
  if(p.op==='read')storePage('catalog','Catalog','','Parts history',{stock:out})
  if(p.op==='detail')cacheUse(p.sku,out)
  if(p.op==='remember')cachePart(p)
 }
 return out
}
function rememberPart(sku,description){
 const session=epoch
 historyCall({op:'remember',sku,description}).catch(()=>{if(epoch===session)msg('Could not save this number to Parts history.')})
}
function resetHistory(){
 const panel=$('historyPanel')
 panel.hidden=true;panel.replaceChildren()
}
async function showHistory(){
 $('list').hidden=true
 const root=$('historyPanel')
 if(root.hidden){
  root.hidden=false
  root.innerHTML='<h2>Parts history</h2><input id="pastSearch" type="search" placeholder="Part number or description" aria-label="Search parts history"><small id="pastCount" role="status">Loading…</small><div id="pastList"></div>'
 }
 const field=$('pastSearch'),list=$('pastList')
 if(field.busy)return
 field.busy=true
 try{
  const parts=await historyCall({op:'read'})
  if(!field.isConnected)return
  const map=new Map(parts.map(x=>[x.sku,x]))
  for(const x of data.stock){
   const key=x.sku.toUpperCase(),prior=map.get(key)
   map.set(key,{...prior,sku:x.sku,description:x.description})
  }
  const stamp=JSON.stringify([...map.values()])
  if(list.stamp===stamp)return
  list.stamp=stamp
  let limit=40
  function draw(){
   const q=field.value.trim().toLowerCase()
   const found=[...map.values()].filter(x=>(x.sku+' '+x.description).toLowerCase().includes(q))
   $('pastCount').textContent=found.length+' parts · Select a part for jobs and symptoms'
   list.replaceChildren()
   for(const x of found.slice(0,limit)){
    const b=button(list,'',()=>partHistory(x))
    b.className='item pastRow'
    b.innerHTML='<strong>'+esc(x.sku)+'</strong> '+esc(x.description)+'<small>'+(x.jobs?x.jobs+(x.jobs===1?' job':' jobs')+' · '+new Date(x.latest).toLocaleDateString():'No recorded jobs')+'</small>'
   }
   if(found.length>limit)button(list,'Show more',()=>{limit+=40;draw()})
  }
  field.oninput=()=>{limit=40;draw()};draw()
 }catch{if(field.isConnected){list.stamp=null;$('pastCount').textContent='History unavailable. Retrying…'}}
 finally{field.busy=false}
}
async function partHistory(part){
 paint('<small>'+esc(part.sku)+'</small><h2>'+esc(part.description||'Parts history')+'</h2><div id="pastActions"></div><h3>Job history</h3><div id="uses">Loading…</div>')
 const actions=$('pastActions'),uses=$('uses')
 if(data.role==='admin'&&part.description)button(actions,'Use part',()=>partView(part)).className='primary'
 if(data.stock.some(x=>x.sku===part.sku)){
  if(canCreate())button(actions,'Adjust stock',()=>stockLocations(part,true)).className='link'
  if(canCreate())button(actions,'Set minimum',()=>editMinimum(part)).className='link'
 }else if(canCreate())button(actions,'Add to inventory',()=>{closeSheet();stockForm(null,part.sku,part.description)}).className='link'
 try{
  const rows=await historyCall({op:'detail',sku:part.sku})
  uses.innerHTML=rows.map(x=>'<article><strong>Job #'+esc(x.job_number)+'</strong><small>'+esc(x.model||'Model unknown')+'</small><p>'+esc(x.symptom)+' · '+esc(outcomes[x.outcome])+'</p><small>'+x.qty+' '+(x.unit==='foot'?'ft':'each')+(x.ahs?' · American Home Shield':'')+' · '+new Date(x.stamp).toLocaleString()+'</small></article>').join('')||'No jobs recorded yet.';rows.forEach((x,i)=>{if(x.model)button(uses.children[i],'Model breakdown',()=>catalogHQ.lookup(x.model))});if(canCreate())rows.forEach((x,i)=>button(uses.children[i],'Edit model or result',()=>reviseHQ(part,x)))
 }catch{uses.textContent='Could not load job history. Reopen this part to retry.'}
}
const outcomes={fixed:'Confirmed fix',failed:'Did not fix',unknown:'Not confirmed'}
function askModelHQ(item,done,back){
 paint('<small>'+esc(item.sku)+'</small><h2>Appliance model?</h2><form id="modelJob"><label>Model number<input maxlength="64" placeholder="e.g. DV350AEP/XAA" autocapitalize="characters"></label><button class="primary">Next</button></form>')
 const f=$('modelJob'),input=f.querySelector('input');input.value=item.model||''
 f.onsubmit=e=>{e.preventDefault();item.model=normal(input.value);done()}
 hqBtn('Model unknown',()=>{item.model='';done()}).className='link'
 hqBtn('Back',back)
}
function resultHQ(item,done,back,editing=false){
 paint('<small>'+esc(item.sku+' · '+(item.model||'Model unknown'))+'</small><h2>Did this part fix the symptom?</h2><p>'+esc(item.symptom)+'</p><div class="nameBubbles" id="resultsHQ"></div><small id="resultNote"></small>')
 let choice=item.outcome||'unknown'
 for(const [key,label] of Object.entries({fixed:'Yes',failed:'No',unknown:'Not sure'})){
 const b=button($('resultsHQ'),label,()=>{choice=key;for(const el of $('resultsHQ').children)el.setAttribute('aria-pressed',String(el===b))})
 b.setAttribute('aria-pressed',String(choice===key))}
 const save=hqBtn(editing?'Save result':'Next',async()=>{
 item.outcome=choice
 if(!editing){done();return}
 save.disabled=true
 const note=$('resultNote')
 try{
 const v=await historyCall({op:'result',request:item.request,revision:item.revision,model:item.model,outcome:choice})
 if(!v?.ok)throw Error()
 if(note.isConnected){done();verified()}
 }catch{note.textContent='Could not verify. Reopen part history before trying again.'}
 })
 save.id='resultNext';save.className='primary'
 hqBtn('Back',back)
}
function reviseHQ(part,x){
 const item={...x,sku:part.sku},back=()=>partHistory(part)
 function start(){askModelHQ(item,()=>resultHQ(item,back,start,true),back)}
 start()
}
