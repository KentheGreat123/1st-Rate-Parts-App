let liveScan=null,resumeField=null
function endReader(){
 const old=liveScan
 if(!old)return
 liveScan=null
 clearTimeout(old.timer)
 try{window.PartCamera.stop(old.id)}catch{}
 if(old.field.id==='homeCode')scanLabel(false)
 if(old.field.id==='offlineQuery')$('offlineScan').textContent='Scan barcode'
 old.box.hidden=true
 old.box.querySelector('img').removeAttribute('src')
}
function setupReader(field,anchor,search=false){
 const partEntry=field.id==='sku'||field.name==='sku'
 if(partEntry){
  field.placeholder='Tap to type'
  field.addEventListener('focus',()=>{
   if(document.activeElement!==field)return
   if(liveScan?.field===field)endReader()
   box.hidden=true
  })
 }
 const manualStart=field.id==='homeCode'||field.id==='offlineQuery'
 const box=document.createElement('div')
 box.className='reader';box.hidden=true
 box.innerHTML='<div><img alt=""><i></i></div><small role="status"></small>'
 anchor.before(box)
 const note=box.lastChild
 function begin(){
  if(partEntry&&document.activeElement===field)return
  if(field.id==='homeCode'&&(sheet.open||$('modal').open))return
  if((!data&&field.id!=='offlineQuery')||!field.isConnected||(field.closest('dialog')&&!field.closest('dialog').open)||!window.PartCamera||document.hidden||(!manualStart&&field.value.trim())||field.closest('[hidden],.offStep'))return
  if(liveScan?.field===field)return
  endReader()
  const id=crypto.randomUUID()
  liveScan={id,field,box,search,session:epoch}
  if(field.id==='homeCode')scanLabel(true)
  if(field.id==='offlineQuery')$('offlineScan').textContent='Stop scanning'
  box.hidden=false;box.firstChild.hidden=false
  note.textContent='Starting camera…'
  liveScan.timer=setTimeout(()=>window.liveFrame(id,'error','',0),12000)
  try{window.PartCamera.start(id)}catch{window.liveFrame(id,'error','',0)}
 }
 field.addEventListener('input',()=>{
  if(liveScan?.field===field)endReader()
  box.hidden=true
  if(!manualStart&&!field.value)begin()
 })
 if(!manualStart){field.addEventListener('focus',begin);field.addEventListener('click',begin)}
 const dialog=field.closest('dialog')
 if(dialog)dialog.addEventListener('close',()=>{if(liveScan?.field===field&&!dialog.open)endReader()},{once:true})
 else field.addEventListener('blur',()=>{if(!manualStart&&liveScan?.field===field)endReader()})
 return {box,begin}
}
window.liveFrame=(id,kind,value,angle)=>{
 const current=liveScan
 if(!current||id!==current.id)return
 const {field,box,session,search}=current
 if((!data&&field.id!=='offlineQuery')||session!==epoch||!field.isConnected||field.closest('[hidden],.offStep')||(field.id!=='homeCode'&&field.id!=='offlineQuery'&&field.value.trim())||(!search&&!field.closest('dialog')?.open)){endReader();return}
 clearTimeout(current.timer)
 const img=box.querySelector('img'),note=box.lastChild
 if(kind==='view'){
  img.style.transform='translate(-50%,-50%) rotate('+angle+'deg)'
  img.style.width=angle%180?'50%':'100%'
  img.src='data:image/jpeg;base64,'+value
  note.textContent=field.id==='homeCode'?(homeModel?'Center the model barcode or type below.':'Center the part barcode or type below.'):field.id==='modelCode'?'Center the model barcode or type below.':search?'Center a barcode or type to search.':'Align the barcode inside the frame.'
  return
 }
 endReader()
 if(kind!=='code'||!value||value.length>64||value.includes('//')||!/^[A-Za-z0-9][A-Za-z0-9 ._+/#-]*$/.test(value)){
  note.textContent=field.id==='useBarcode'?'Check the label and camera permission, then restart the camera.':'Camera unavailable. Type the number below.'
 }else{
  if(field.id==='offlineQuery'){
   field.value=value;box.hidden=true;field.oninput();return
  }
  if(field.id==='homeCode'){
   field.value=value;box.hidden=true;homeFind();return
  }
  if(search)resetFilters()
  field.value=value
  field.dispatchEvent(new Event('input',{bubbles:true}))
  note.textContent=field.id==='modelCode'?'Check the scanned model.':search?'Scanned · Check the number.':'Check the part number before tapping Next.'
  if(search){
   const link=document.createElement('button')
   link.type='button';link.className='link';link.textContent='Model or part lookup'
   link.onclick=()=>checkScanned(value)
   note.append(link)
  }
 }
 box.firstChild.hidden=true;box.hidden=false
}
setupReader($('search'),$('search').closest('.scanrow'),true)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){resumeField=liveScan?.field;endReader()}
 else if(resumeField){
  const field=resumeField;resumeField=null
  if(field.isConnected&&(field.closest('dialog')?.open||field===document.activeElement))field.dispatchEvent(new Event('focus'))
 }
})
