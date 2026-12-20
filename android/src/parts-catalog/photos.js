function photoControl(sku,slot){
 const state={busy:false}
 slot.innerHTML='<img hidden class="partPic" alt="Part photo"><button type="button" class="link pickPic" hidden>Choose photo</button><button type="button" class="primary storePic" hidden>Save photo</button><small role="status"></small>'
 const [img,pick,save,status]=slot.children
 status.textContent='Checking for a saved photo…'
 const session=epoch
 const live=()=>session===epoch&&slot.isConnected&&slot.closest('dialog')?.open
 let rev=0,selected=null
 const rpc=async p=>{
  const res=await sb.rpc('parts_photo_v1',{p:{...p,sku}}).abortSignal(AbortSignal.timeout(18000))
  if(res.error||!Number.isInteger(res.data?.rev))throw Error()
  return res.data
 }
 function show(jpeg,confirmed=false){
  if(confirmed&&session===epoch)storePage('photo:'+savedKey(sku),'Photo',sku,'Part photo',{images:['data:image/jpeg;base64,'+jpeg]})
  img.src='data:image/jpeg;base64,'+jpeg;img.hidden=false
 }
 rpc({op:'read'}).then(result=>{
  if(!live())return
  rev=result.rev;status.textContent=''
  if(result.jpeg){
   show(result.jpeg,true)
   pick.textContent='Replace photo'
   const heading=sheet.contains(slot)&&sheet.querySelector('h2')
   if(heading)heading.after(img.cloneNode())
  }
  pick.hidden=!canCreate()
 }).catch(()=>{if(live())status.textContent='Photo unavailable. You can continue without it.'})
 pick.onclick=()=>{
  const token=crypto.randomUUID()
  status.textContent='Select a photo from your device.'
  window.partsPhoto=(id,value)=>{
   if(id!==token||!live())return
   window.partsPhoto=null
   if(!value.startsWith('ok:')){status.textContent=value==='cancel'?'Selection canceled.':'Choose a smaller image.';return}
   selected=value.slice(3);show(selected);save.hidden=false
   status.textContent='Save to share this photo with your team, or continue to discard.'
  }
  try{window.InventoryPicker.photo(token)}catch{status.textContent='Photo picker unavailable.'}
 }
 save.onclick=async()=>{
  if(!live()||!selected||state.busy)return
  state.busy=save.disabled=pick.disabled=true
  status.textContent='Saving photo…'
  try{
   const result=await rpc({op:'save',rev,jpeg:selected})
   if(!live())return
   rev=result.rev;save.hidden=true;show(selected,true);selected=null
   status.textContent='Photo saved in Parts.'
   pick.textContent='Replace photo'
   if(!sheet.contains(slot))return
   sheet.querySelector('h2 + img.partPic')?.remove()
   sheet.querySelector('h2')?.after(img.cloneNode())
  }catch{status.textContent='Photo save unconfirmed. Reopen the part to check.'}
  finally{state.busy=save.disabled=pick.disabled=false}
 }
 return state
}
