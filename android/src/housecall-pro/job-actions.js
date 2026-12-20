function jobActions(order,direct=false){
 const {target,items}=order
 const box=document.createElement('section')
 sheet.append(box)
 box.innerHTML='<small>Saves job history in Parts only. Housecall Pro and stock counts stay unchanged.</small><p role="status"></p>'
 const status=box.querySelector('p')
 for(const m of new Set([target.model_number,target.appliance?.model_number,...items.map(i=>i.model)].filter(v=>typeof v==='string'&&v.trim())))button(box,'Model · '+m,()=>catalogHQ.lookup(m))
 const save=button(box,'Record use in Parts',async()=>{
  if(save.disabled||saving||!save.isConnected)return
  const session=epoch,prior=sheet.oncancel
  sheet.oncancel=e=>e.preventDefault()
  const buttons=[...sheet.querySelectorAll('button:enabled')]
  buttons.forEach(b=>b.disabled=true)
  saving=true;status.textContent='Saving…'
  try{
   const result=await historyCall({op:'record',job_id:target.id,job_number:String(target.number),items:items.map(({sku,description,qty,unit,ahs,symptom,model,outcome,useId})=>({sku,description,qty,unit,ahs,symptom,model,outcome,request:useId}))})
   if(!result.ok)throw Error()
   if(session!==epoch)return
   for(const item of items){cachePart(item);historyCall({op:'detail',sku:item.sku}).catch(()=>{})}
   if(!direct&&cart===order)clearCart()
   paint('<h2>Recorded in Parts</h2><p>Job #'+esc(target.number)+' · '+items.length+' material line(s)</p><small>Housecall Pro and inventory are unchanged.</small>');verified()
  }catch(ex){
   status.textContent=ex?.code==='P0001'?ex.message:'Save unconfirmed. Retry here or check Parts history before starting over.'
   buttons.forEach(b=>b.disabled=false)
  }finally{saving=false;sheet.oncancel=prior}
 })
 save.className='primary';save.id='saveUse'
}
$('modelLookup').onclick=()=>{
 const q=$('search').value.trim()
 paint('<h2>Look up a model</h2><label id="modelLabel">Model number<input id="modelCode" maxlength="64" autocomplete="off" placeholder="Scan or type the model"></label><div id="modelResults"></div>')
 const field=$('modelCode'),results=$('modelResults'),reader=setupReader(field,$('modelLabel'))
 field.value=q.slice(0,64)
 field.oninput=()=>{
  results.replaceChildren()
  const value=field.value.trim()
  if(!value)return
  results.innerHTML='<a id="modelSupplier"></a><small>Confirm the exact model and fit with the supplier.</small>'
  supplierLink($('modelSupplier'),value)
  $('modelSupplierMarconeCopy').textContent='Copy model number · '+value
  if(!linksEnabled()&&!marEnabled())results.replaceChildren();results.prepend(button(results,'Find diagrams & repair history',()=>{endReader();catalogHQ.lookup(value)}))
 }
 field.oninput()
 if(!q&&window.PartCamera)reader.begin();else{field.focus();field.select()}
}
