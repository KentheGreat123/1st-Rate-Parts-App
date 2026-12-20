$('csvOpen').onclick=()=>{
 if(!canCreate()||saving)return
 paint('<h2>Import inventory</h2><div id="selectedFile" class="csvSummary" hidden><small>Selected file</small><strong id="csvName" style="overflow-wrap:anywhere"></strong><small id="csvSize"></small><p>Upload this file to review the counts? Inventory stays unchanged until you save.</p><button id="uploadNow" type="button" class="primary">Upload file</button><button id="replaceFile" type="button" class="link">Choose another file</button><p id="uploadError" role="alert"></p></div><div id="pickArea"><p>Choose an Encompass dashboard, truck export or four-column CSV.</p><div class="csvSummary"><strong>Part Number, Description, Location, Quantity</strong><br><small>279838, Dryer element, Truck 1, 3</small></div><p>Up to 2,000 rows · UTF-8 · 2 MB</p><small>Truck exports use itemCode, itemName, truckName, binName and quantity. Keep leading zeros in part numbers. Review counts before saving.</small><button id="csvChoose" type="button" style="width:100%">Choose upload</button><button id="csvAlt" type="button" style="width:100%;margin-top:8px">Browse with another app</button><p id="csvError" role="status"></p><input id="csvFile" type="file" accept=".csv,text/csv" hidden><details style="margin:16px 0"><summary>Paste CSV instead</summary><textarea id="pasteCsv" rows="6" aria-label="CSV with headings" style="width:100%"></textarea><button id="readPaste">Review pasted CSV</button></details></div>')
 const fileInput=$('csvFile'),err=$('csvError'),session=epoch
 const android=/Android/i.test(navigator.userAgent)||!!window.InventoryPicker
 $('csvAlt').hidden=!android
 $('csvChoose').onclick=()=>chooseCsv(false)
 $('csvAlt').onclick=()=>chooseCsv(true)
 function stageFile(name,bytes){
   if(!fileInput.isConnected||session!==epoch||!canCreate())return
   $('pickArea').hidden=true
   $('selectedFile').hidden=false
   $('csvName').textContent=name
   $('csvSize').textContent=bytes.byteLength.toLocaleString()+' bytes'
   $('uploadError').textContent=''
   sheet.scrollTop=0
   $('uploadNow').onclick=()=>{
    if(!fileInput.isConnected||session!==epoch||!canCreate())return
    try{resolveCounts(readInventoryCsv(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))}
    catch(e){$('uploadError').textContent=e.name==='Error'?e.message:'Choose a UTF-8 CSV file.'}
   }
   $('replaceFile').onclick=()=>{
    $('uploadNow').onclick=null
    $('selectedFile').hidden=true
    $('pickArea').hidden=false
    err.textContent=''
    chooseCsv(false)
   }
 }
 function chooseCsv(alternate){
   if(!android){fileInput.click();return}
   const token=crypto.randomUUID()
   const recover=()=>{
    err.textContent='If Files did not open, tap Browse with another app or paste your CSV below.'
    $('pasteCsv').closest('details').open=true
   }
   const receive=(id,value)=>{
    if(id!==token||!fileInput.isConnected||session!==epoch||!canCreate())return
    window.partsUpload=null
    clearTimeout(timer)
    if(value==='error'){recover();return}
    if(value==='cancel'){err.textContent='Selection canceled.';return}
    if(value==='large'){err.textContent='Choose a CSV up to 2 MB.';return}
    if(!value.startsWith('ok:')){err.textContent='Could not read this file. Try another file or paste CSV below.';return}
    try{
      const [,label,content]=value.split(':')
      const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
      stageFile(new TextDecoder().decode(decode(label)),decode(content))
    }catch(e){err.textContent=e.name==='Error'?e.message:'Choose a UTF-8 CSV file.'}
   }
   err.textContent='Opening the file picker…'
   window.partsUpload=receive
   const timer=setTimeout(()=>{
     if(window.partsUpload===receive&&fileInput.isConnected&&session===epoch)recover()
   },5000)
   try{window.InventoryPicker.choose(token,alternate)}
   catch{clearTimeout(timer);recover()}
 }
 $('readPaste').onclick=()=>{
  try{
   const raw=$('pasteCsv').value
   if(raw.length>2097152)throw Error('Use a file up to 2 MB.')
   resolveCounts(readInventoryCsv(raw))
  }catch(e){err.textContent=e.message}
 }

 fileInput.onchange=async()=>{
  const file=fileInput.files[0]
  if(!file)return
  fileInput.value=''
  try{
   if(!/\.csv$/i.test(file.name)||file.size>2097152)throw Error('Choose a CSV file up to 2 MB.')
   stageFile(file.name,new Uint8Array(await file.arrayBuffer()))
  }catch(e){err.textContent=e.name==='Error'?e.message:'Could not read the file. Save as a UTF-8 CSV and try again.'}
 }
}
function reviewCsv(rows){
 const session=epoch
 const stock=new Map(data.stock.map(s=>[JSON.stringify([s.sku,s.location]),s]))
 let fresh=0,matches=0
 const cards=rows.map((r,i)=>{
  const s=stock.get(r.key)
  r.stock=s
  if(s)matches++;else fresh++
  return '<article class="csvCard"><strong>'+esc(r.sku)+' · '+esc(r.location)+'</strong><small>'+esc(s?.description||r.description)+'</small>'+
    (s&&r.description!==s.description?'<small>CSV description · '+esc(r.description)+'<br>Existing description stays.</small>':'')+
    '<b>'+(s?'On hand '+s.qty:'New part or location')+' · CSV '+r.qty+'</b>'+
    '<label>Action<select id="pick'+i+'">'+(s?'<option value="skip">Keep '+s.qty+'</option>'+
    (s.qty!==r.qty?'<option value="set">Replace with '+r.qty+'</option>':'')+
    (r.qty&&r.qty+s.qty<=2147483647?'<option value="add">Add '+r.qty+' → '+(s.qty+r.qty)+'</option>':''):
    '<option value="set">Create with '+r.qty+'</option><option value="skip">Skip</option>')+'</select></label></article>'
 }).join('')
 paint('<h2>Review CSV</h2><div class="csvSummary">'+fresh+' new · '+matches+' existing<br><strong id="csvTotals"></strong></div><small>Existing counts stay unless you choose Replace or Add. Parts outside this file stay unchanged.</small><button id="csvReview" class="primary"></button><div id="csvRows" style="max-height:45vh;overflow:auto">'+cards+'</div><button id="csvBack" class="link">Choose another file</button>')
 const picks=rows.map((_,i)=>$('pick'+i))
 function changes(){
  return rows.flatMap((r,i)=>{
   const how=picks[i].value
   if(how==='skip')return []
   const s=r.stock,before=s?.qty||0
   return [{sku:r.sku,location:r.location,description:s?.description||r.description,delta:how==='add'?r.qty:r.qty-before,version:s?.version||0,before}]
  })
 }
 function totals(){
  const n=changes().length
  $('csvTotals').textContent=n+' selected · '+(rows.length-n)+' unchanged'
  $('csvReview').disabled=!n
  $('csvReview').textContent='Review changes ('+n+')'
 }
 $('csvRows').onchange=totals;totals()
 $('csvBack').onclick=()=>$('csvOpen').click()
 $('csvReview').onclick=()=>{
  const list=changes()
  if(!list.length)return
  const saved=document.createDocumentFragment()
  while(sheet.firstChild)saved.append(sheet.firstChild)
  paint('<h2>Confirm inventory changes</h2><p>Only shared inventory and Activity will change.</p><label>Reason<input id="csvReason" required maxlength="160"></label><div style="max-height:45vh;overflow:auto">'+list.map(x=>'<article class="csvCard"><strong>'+esc(x.sku)+' · '+esc(x.location)+'</strong><small>'+esc(x.description)+'</small><b>'+(x.version?x.before:'New')+' → '+(x.before+x.delta)+'</b></article>').join('')+'</div><p id="csvError" role="alert"></p><button class="primary" id="csvSave">Save '+list.length+' to inventory</button><button class="link" id="csvEdit">Edit choices</button>')
  $('csvEdit').onclick=()=>{sheet.replaceChildren(saved);sheet.scrollTop=0}
  const save=$('csvSave'),err=$('csvError')
  save.onclick=async()=>{
   if(saving||session!==epoch||!canCreate()||save.disabled)return
   if(!$('csvReason').value.trim()){err.textContent='Enter a reason for this import.';return}
   saving=true
   save.disabled=$('csvEdit').disabled=$('done').disabled=true
   save.textContent='Saving…'
   const cancel=sheet.oncancel;sheet.oncancel=e=>e.preventDefault()
   try{
    const p=list.map(({before,...x})=>({...x,reason:$('csvReason').value.trim(),request:crypto.randomUUID()}))
    const {data:res,error}=await sb.rpc('parts_csv_v1',{p}).abortSignal(AbortSignal.timeout(45000))
    if(error)throw error
    if(!res?.ok||res.count!==list.length)throw Error()
    if(epoch!==session)return
    resetFilters()
    if(save.isConnected)closeSheet()
    msg('Imported '+list.length+' inventory changes. See Activity for details.',true)
   }catch(e){
    err.textContent=e.code==='P0001'?'Nothing imported. '+e.message+' Close and review the file again.':'Save not confirmed. Check inventory and Activity before importing again.'
    save.textContent='Check inventory'
   }finally{
    saving=false
    if(save.isConnected){sheet.oncancel=cancel;$('done').disabled=false}
    else if(sheet.oncancel!==cancel&&!sheet.open)sheet.oncancel=cancel
    if(session===epoch)await refresh()
   }
  }
 }
}

function resolveCounts(rows){
 if(rows[0]?.dashboard)return prepareDashboard(rows)
 const groups=new Map()
 for(const r of rows){
  if(!groups.has(r.key))groups.set(r.key,[])
  groups.get(r.key).push(r)
 }
 const conflicts=[...groups.values()].filter(g=>g.length>1)
 if(!conflicts.length)return reviewCsv(rows)
 paint('<h2>Choose counts</h2><p>These rows have the same part and location. Choose one count or combine only if the rows represent separate stock.</p><form id="counts">'+conflicts.map((group,i)=>{
  const r=group[0],sum=group.reduce((t,x)=>t+x.qty,0)
  return '<article class="csvCard"><strong>'+esc(r.sku)+'</strong> · '+esc(r.location)+'<small>'+esc(r.description)+'</small><select aria-label="Count for '+esc(r.sku)+'" id="count'+i+'" required><option value="">Choose quantity</option>'+group.map((x,j)=>'<option value="'+j+'">Row '+x.row+' · '+x.qty+' units</option>').join('')+(sum<=2147483647&&group.every(x=>x.description===r.description)?'<option value="sum">Combine · '+sum+' units</option>':'')+'<option value="skip">Skip this part here</option></select></article>'
 }).join('')+'<p id="countError" role="status"></p><button class="primary">Review inventory</button></form>')
 if(conflicts.length>1){
  const form=$('counts')
  walk(form,[...form.querySelectorAll('article')].map(el=>({field:el.querySelector('select'),nodes:[el]})),[form.querySelector('button.primary')],form,()=>{$('countError').textContent='Counts selected. Continue to review.'})
 }
 $('counts').onsubmit=e=>{
  e.preventDefault()
  if(!e.target.checkValidity())return
  const list=[...groups.values()].filter(g=>g.length===1).map(g=>g[0])
  conflicts.forEach((g,i)=>{
   const choice=$('count'+i).value
   if(choice==='sum')list.push({...g[0],qty:g.reduce((s,x)=>s+x.qty,0)})
   else if(choice!=='skip')list.push(g[Number(choice)])
  })
  if(!list.length){$('countError').textContent='No rows selected.';return}
  reviewCsv(list)
 }
}
