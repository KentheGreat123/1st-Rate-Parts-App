function deviceAction(cmd){
 if(window.PartsShortcut&&['enable','disable','state','test'].includes(cmd)){
  try{window.PartsShortcut.command(cmd);return 'pending'}catch{return 'error'}
 }
 if(!/Android/i.test(navigator.userAgent))return 'unavailable'
 try{return window.prompt('parts-device',cmd)||'error'}catch{return 'error'}
}
window.bubbleState=state=>{
 if(!$('jumperToggle'))return
 const on=state==='on'
 $('tryBubble').hidden=!on
 $('tryBubble').onclick=()=>deviceAction('test')
 $('jumperToggle').disabled=state==='starting'
 $('jumperToggle').textContent=on?'Turn off bubble':'Enable floating bubble'
 $('jumperToggle').onclick=()=>{
  const result=deviceAction(on?'disable':'enable')
  if(result==='error'||result==='unavailable')$('jumperHint').textContent='Open the Android app and check Appear on top permission.'
  else $('jumperHint').textContent=on?'Turning off…':'Select 1st Rate HQ, allow Appear on top, then return here.'
 }
 $('jumperHint').textContent=({on:'On · Tap Test bubble to leave Parts. Drag the 1st bubble to move it or tap to come back.',starting:'Starting shortcut…',permission:'Permission needed. Choose 1st Rate HQ in Appear on top and turn it on. Return to Parts.',error:'Unable to start. Check Settings → Apps → Special access → Appear on top → 1st Rate HQ, then try again.',pending:'Checking shortcut…'})[state]||'Off · When prompted, select 1st Rate HQ and turn on Appear on top.'
}
function checkScanned(value){
  paint('<h2>Check scanned number</h2><label>Model or part number<input id="readCode" maxlength="64" autocomplete="off"></label><small>Make sure this is the model or part number. A UPC or serial number can be different.</small><button id="findScanned" class="primary">Search inventory</button><button id="findModel" style="width:100%">Look up model or part</button><div id="scanLinks"></div><button id="scanAgain" class="link">Scan again</button>')
  const field=$('readCode')
  field.value=value
  field.oninput=()=>{$('scanLinks').replaceChildren();$('findModel').disabled=$('findScanned').disabled=!field.value.trim()}
  $('findScanned').onclick=()=>{closeSheet();resetFilters();$('search').value=field.value.trim();render()}
  $('findModel').onclick=()=>{
   $('scanLinks').innerHTML='<a id="scanCatalog"></a><small>Check the exact model and fit on the supplier site.</small>'
   supplierLink($('scanCatalog'),field.value)
   if(!marEnabled()&&!linksEnabled())$('scanLinks').textContent='Supplier links are disabled in Settings.'
  }
  $('scanAgain').onclick=()=>{closeSheet();$('search').value='';$('search').focus()}
}
