function visibleStock(row){return row.qty>0||row.minimum>0}
function editMinimum(part,row=null){
 if(!canCreate()||saving)return
 const rows=data.stock.filter(x=>x.sku===part.sku)
 if(!row&&rows.length===1)row=rows[0]
 if(!row){
  paint('<small>'+esc(part.sku)+'</small><h2>Which location?</h2><div id="minLocations"></div>')
  for(const x of rows)button($('minLocations'),x.location+' · '+(x.minimum?'Min '+x.minimum:'No minimum'),()=>editMinimum(part,x)).className='item'
  return
 }
 const session=epoch
 paint('<small>'+esc(part.sku)+' · '+esc(row.location)+'</small><h2>How many should we keep here?</h2><form id="minimumForm"><label>Minimum stock<input id="minimumValue" type="number" min="0" step="1" max="2147483647" value="'+(row.minimum||(hqPrefs().defaults?(/^(truck|van)/i.test(row.location)?hqPrefs().vanMin:hqPrefs().shopMin):0)||0)+'" inputmode="numeric" required></label><p>Set to 0 to hide this location when empty. This won’t change the quantity on hand.</p><p role="alert" id="minError"></p><button class="primary" id="minSave">Save minimum</button></form>')
 const form=$('minimumForm'),field=$('minimumValue'),save=$('minSave')
 form.onsubmit=async e=>{
  e.preventDefault()
  if(session!==epoch||saving||!canCreate()||!form.checkValidity())return
  const p={sku:row.sku,location:row.location,version:row.version,minimum:Number(field.value)}
  saving=save.disabled=true;save.textContent='Saving…'
  try{
   const res=await sb.rpc('parts_minimum_v1',{p}).abortSignal(AbortSignal.timeout(15000))
   if(res.error||!res.data?.ok)throw res.error||Error()
   if(epoch!==session)return
   if(form.isConnected)closeSheet()
   msg('Minimum saved for '+row.sku+' at '+row.location+'.',true)
  }catch(ex){
   if(form.isConnected){$('minError').textContent=ex.code==='P0001'?ex.message:'Save not confirmed. Close and refresh.';save.hidden=true}
  }finally{saving=false;if(session===epoch)await refresh()}
 }
}
