function leaveHome(){
 homeTicket++
 $('homePanel').hidden=true
 homeField.value=''
 homeReader.box.hidden=true
 $('homeStatus').textContent=''
 homeModel=false
}
function scanLabel(active){
 $('homeScan').setAttribute('aria-pressed',String(active))
 $('homeScan').querySelector('span').textContent=active?'Stop scanning':homeModel?'Scan model':'Scan part'
}
$('homeScan').onclick=()=>{
 if(liveScan?.field===homeField){endReader();return}
 homeTicket++
 homeField.blur()
 $('homeStatus').textContent=window.PartCamera?'':'Camera unavailable. Type the number below.'
 homeReader.begin()
}
function showHome(){
 $('list').hidden=true
 if(!$('homePanel').hidden)return
 $('homePanel').hidden=false
 homeMode(homeModel)
}
function homeMode(model){
 homeModel=model;homeTicket++
 $('homeAuto').setAttribute('aria-pressed',String(!model))
 $('homeModel').setAttribute('aria-pressed',String(model))
 $('modelNotice').hidden=!model
 homeField.placeholder=model?'Enter model number':'Enter part number'
 homeField.setAttribute('aria-label',model?'Model number':'Part number')
 scanLabel(liveScan?.field===homeField)
 $('homeStatus').textContent=''
}
$('homeModel').onclick=()=>homeMode(true)
$('homeAuto').onclick=()=>homeMode(false)
$('homeStock').onclick=()=>$('stock').click()
$('homePast').onclick=()=>$('historyTab').click()
homeField.addEventListener('input',()=>{homeTicket++;$('homeStatus').textContent=''})
homeField.addEventListener('focus',()=>{if(liveScan?.field===homeField)endReader()})
$('homeForm').onsubmit=e=>{e.preventDefault();homeFind()}
function homeLinks(code,model){
 paint('<small>'+ (model?'Model number':'Part number')+'</small><h2>'+esc(code)+'</h2><div id="homeSuppliers"><a id="homeCatalog"></a></div><small>Check the exact number and fit with the supplier. Marcone requires pasting the number into its search.</small>')
 supplierLink($('homeCatalog'),code)
 $('homeCatalog').textContent=model?'Open model on Encompass ↗':'Search Encompass ↗'
 if(model){
  const tip=document.createElement('p')
  tip.textContent='Confirm the exact model on Encompass. If diagrams are available, select a breakdown picture to view its parts.'
  $('homeCatalog').before(tip)
 }
 $('homeCatalogMarconeCopy').textContent='Copy '+(model?'model':'part')+' number · '+code
 if(!marEnabled()&&!linksEnabled())$('homeSuppliers').textContent='Supplier links are off in Settings.'
 if(!model&&data.role==='admin'){
  const next=button(sheet,'Continue to description',()=>{
   paint('<small>'+esc(code)+'</small><h2>What is the part description?</h2><form id="homeDescribe"><input aria-label="Description" maxlength="140" required placeholder="Part description"><small>Saved in Parts history. Inventory stays unchanged.</small><p role="alert"></p><button class="primary">Save part</button></form>')
   const form=$('homeDescribe'),input=form.querySelector('input'),save=form.querySelector('button')
   input.focus()
   form.onsubmit=async e=>{
    e.preventDefault()
    const description=input.value.trim()
    if(save.disabled||!description)return
    save.disabled=true
    try{
     const res=await historyCall({op:'remember',sku:code,description})
     if(!res.ok)throw Error()
     if(form.isConnected&&sheet.open)partView({sku:code,description})
    }catch{save.disabled=false;form.querySelector('p').textContent='Could not confirm the save. Check Parts history or try again.'}
   }
  })
  next.className='primary';next.click()
 }
}
function homePart(part){
 if(data.role==='admin'&&part.description)partView(part)
 else partHistory(part)
}
async function homeFind(){
 const code=homeField.value.trim(),ticket=++homeTicket,status=$('homeStatus')
 if(!navigator.onLine&&shelfReady&&!homeModel){openLibrary(code);return}
 if(!code||code.length>64||code.includes('://')){status.textContent=homeModel?'Enter a model number.':'Enter a part number.';return}
 endReader();homeField.blur();homeReader.box.hidden=true
 const match=x=>x.sku.toUpperCase()===code.toUpperCase()
 function finish(){homeField.value='';status.textContent=''}
 if(homeModel){
 const hits=hqState?.cards.filter(c=>String(c.details.models||'').split(',').some(m=>m.trim().toUpperCase()===code.toUpperCase()))
 status.textContent='';return catalogHQ.lookup(code,()=>!navigator.onLine&&shelfReady?openLibrary(code):repairHQ(code,hits||[]))
 }
 const stocked=data.stock.find(match)
 if(stocked){finish();return homePart(stocked)}
 const known=hqState?.cards.find(match);if(known){finish();return homePart({sku:known.sku,description:known.details.name})}status.textContent='Checking Parts history…'
 let past
 try{past=(await historyCall({op:'read'})).find(match)}
 catch{if(ticket===homeTicket&&shelfReady){openLibrary(code);return}if(ticket===homeTicket)status.textContent='Could not check history. Tap Find to retry or choose Model.';return}
 if(ticket!==homeTicket||tab!=='home'||sheet.open)return
 finish()
 if(past?.description)return homePart(past)
 if(data.role!=='admin'){paint('<h2>'+esc(code)+'</h2><button class="primary" id="supplierPart">Look up part on Encompass</button>');$('supplierPart').onclick=()=>homeLinks(code,false);return}
 paint('<small>'+esc(code)+'</small><h2>'+(past?'Complete this part?':'Add this as a part?')+'</h2><p>Enter the description to save it in Parts history.</p><button class="primary" id="homeYes">Enter description</button><button id="homeNo" class="link">Cancel</button>')
 $('homeYes').onclick=()=>homeLinks(code,false)

 $('homeNo').onclick=closeSheet
}
