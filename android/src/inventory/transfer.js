function transferStock(g){
 if(!canCreate()||saving)return
 const session=epoch
 const all=data.stock.filter(x=>x.sku===g.sku),sources=g.rows.filter(x=>x.qty)
 const places=canCreate()?stockPlaces():all.map(x=>x.location)
 const opt=r=>'<option value="'+esc(r.location)+'">'+esc(r.location)+' ('+r.qty+')</option>'
 paint('<h2>Transfer stock</h2><strong>'+esc(g.sku)+'</strong><small>'+esc(g.description)+'</small><form id="moveForm"><label>From<select id="moveFrom">'+sources.map(opt).join('')+'</select></label><label>To<select id="moveTo" required></select></label><label>New truck or location<input id="moveCustom" maxlength="60" placeholder="TRUCK 1 · BIN A2"></label><label>Quantity to move<input id="moveQty" type="number" min="1" step="1" inputmode="numeric" value="1" required></label><label>Reason<input id="moveReason" required maxlength="160"></label><article id="moveSummary"></article><p id="moveError" role="alert"></p><button id="moveSave" class="primary">Confirm transfer</button></form>')
 const f=$('moveForm'),from=$('moveFrom'),to=$('moveTo'),qty=$('moveQty'),custom=$('moveCustom'),summary=$('moveSummary'),err=$('moveError'),save=$('moveSave')
 const src=()=>sources.find(x=>x.location===from.value)
 const target=()=>to.value==='new'?normal(custom.value):to.value
 const dst=()=>all.find(x=>x.location===target())
 function options(){
  qty.max=src().qty
  to.innerHTML='<option value="">Choose destination</option>'+places.filter(x=>x!==from.value).map(x=>opt(all.find(r=>r.location===x)||{location:x,qty:0})).join('')+(canCreate()?'<option value="new">＋ New location</option>':'')
  custom.disabled=true
  err.textContent=to.options.length===1?'Ask the office to add a second location.':''
 }
 from.onchange=options;options()
 to.onchange=()=>{custom.disabled=to.value!=='new';custom.required=!custom.disabled}
 custom.oninput=()=>custom.setCustomValidity(!target()||target()===from.value?'Choose a different location.':'')
 walk(f,[question(from),question(to),{...question(custom),when:()=>to.value==='new'},question(qty),question($('moveReason'))],[summary,save],f,()=>{
  const n=Number(qty.value),before=dst()?.qty||0
  summary.innerHTML='<strong>Move '+n+' '+(n===1?'unit':'units')+'?</strong><p>'+esc(from.value)+' · '+src().qty+' → '+(src().qty-n)+'</p><p>'+esc(target())+' · '+before+' → '+(before+n)+'</p><small>Total stock stays the same.</small><p>Reason · '+esc($('moveReason').value.trim())+'</p>'
 })
 f.onsubmit=async e=>{
  e.preventDefault()
  if(saving||session!==epoch||!canCreate()||!f.checkValidity()||!target()||target()===from.value)return
  const p={reason:$('moveReason').value.trim(),sku:g.sku,from:from.value,to:target(),qty:Number(qty.value),sourceVersion:src().version,targetVersion:dst()?.version||0}
  saving=true;sheet.oncancel=e=>e.preventDefault()
  sheet.querySelectorAll('button,input,select').forEach(x=>x.disabled=true)
  save.textContent='Transferring…'
  try{
   const {data:res,error}=await sb.rpc('parts_transfer_v1',{p}).abortSignal(AbortSignal.timeout(18000))
   if(error||!res?.ok)throw error||Error()
   if(session!==epoch)return
   if(f.isConnected)closeSheet()
   msg('Transferred '+p.qty+' × '+g.sku+' to '+p.to+'.',true)
  }catch(ex){
   err.textContent=ex.code==='P0001'?'Nothing moved. '+ex.message:'Transfer unconfirmed. Check Activity before trying again.'
   save.hidden=true
  }finally{
   saving=false
   if(session===epoch){
    sheet.oncancel=()=>{sequence++}
    if(f.isConnected)$('done').disabled=false
    await refresh()
   }
  }
 }
}
