let toolTicket=0, toolState=null
function resetTools(){
 toolTicket++;toolState=null;$('toolPanel').dataset.busy=''
 $('toolPanel').hidden=true
 $('toolPanel').replaceChildren()
}
async function toolsCall(p){
 const {data:result,error}=await sb.rpc('parts_tools_v2',{p}).abortSignal(AbortSignal.timeout(16000))
 if(error)throw error
 return result
}
const toolManager=()=>['admin','office'].includes(data?.role)
const toolDate=x=>new Date(x+'T12:00:00').toLocaleDateString()
function toolStatus(t){
 if(!t.holder_label)return 'Available'
 return t.due&&new Date(t.due+'T23:59:59.999')<new Date()?'Overdue':'Assigned'
}
async function showTools(){
 const panel=$('toolPanel')
 $('list').hidden=true
 panel.hidden=false
 if(!$('toolFind')){
 panel.innerHTML='<div class="row"><h2>Tools</h2>'+(toolManager()?'<button id="newTool">+ Add tool</button>':'')+'</div><input id="toolFind" type="search" aria-label="Search tools" placeholder="Name, tag, serial, person or truck"><div id="toolFilters"></div><small role="status" id="toolMsg">Loading tools…</small><div id="toolCards"></div>'
 panel.dataset.filter='All'
 $('toolFind').oninput=drawTools
 if($('newTool'))$('newTool').onclick=()=>toolForm('add')
 }
 if(panel.dataset.busy==='yes')return
 panel.dataset.busy='yes'
 const n=++toolTicket
 try{
  const res=await toolsCall({op:'read'})
  if(n!==toolTicket)return
  cacheTools(res)
  if(JSON.stringify(res)!==JSON.stringify(toolState)){
   toolState=res;drawTools()
  }
  $('toolMsg').textContent=toolManager()?'':'View only · Ask the office to assign or return a tool.'
 }catch{
  if(n===toolTicket){toolState=null;$('toolCards').replaceChildren();$('toolFilters').replaceChildren();$('toolMsg').textContent='Tools unavailable. Tap Refresh to reconnect.'}
 }finally{if(n===toolTicket)panel.dataset.busy=''}
}
function drawTools(){
 if(!toolState)return
 const q=$('toolFind').value.trim().toLowerCase(),filter=$('toolPanel').dataset.filter
 const items=toolState.items.filter(t=>[t.tag,t.name,t.serial,t.location,t.holder_label].join(' ').toLowerCase().includes(q))
 const match=(x,t)=>x==='Service'?serviceText(t).includes('serviceDue'):x==='All'||(x==='Assigned'?!!t.holder_label:toolStatus(t)===x)
 $('toolFilters').innerHTML=['All','Available','Assigned','Overdue','Service'].map(x=>'<button aria-pressed="'+(x===filter)+'" data-state="'+x+'">'+items.filter(t=>match(x,t)).length+' · '+x+'</button>').join('')
 for(const b of $('toolFilters').children)b.onclick=()=>{$('toolPanel').dataset.filter=b.dataset.state;drawTools()}
 const cards=$('toolCards')
 cards.replaceChildren()
 for(const t of items.filter(t=>match(filter,t))){
  const card=document.createElement('article'),state=toolStatus(t)
  card.innerHTML='<div class="row"><b>'+esc(t.tag)+'</b><span class="toolBadge '+state+'">'+state+'</span></div><strong>'+esc(t.name)+'</strong>'+(t.serial?'<small>Serial · '+esc(t.serial)+'</small>':'')+
  (t.holder_label?'<div>'+esc(t.holder_label)+'</div><small>Assigned '+new Date(t.changed).toLocaleDateString()+(t.due?' · Due '+toolDate(t.due):'')+'</small>':'')+
  (t.location?'<div>⌖ '+esc(t.location)+'</div>':'')+'<div class="row"><button class="toolHistory">History</button>'+(toolManager()?'<button class="toolChange">'+(t.holder_label?'Return':'Assign')+'</button>':'')+'</div>'
  card.querySelector('.row:last-child').insertAdjacentHTML('beforebegin',serviceText(t))
  if(toolManager())button(card.querySelector('.row:last-child'),'Service dates',()=>toolForm('schedule',t))
  card.querySelector('.toolHistory').onclick=()=>toolHistory(t)
  if(toolManager())card.querySelector('.toolChange').onclick=()=>toolForm(t.holder_label?'return':'assign',t)
  cards.append(card)
 }
 if(!cards.children.length)cards.textContent=toolState.items.length?'No matching tools.':'No tools yet.'+(toolManager()?' Tap + Add tool to register the first one.':'')
}
async function toolHistory(t){
 paint('<h2>'+esc(t.name)+'</h2><small>'+esc(t.tag)+'</small><div id="toolLog">Loading history…</div>')
 const log=$('toolLog')
 try{
  const rows=await toolsCall({op:'history',tag:t.tag})
  log.innerHTML=rows.map(e=>'<article><b>'+({add:'Registered',assign:'Assigned to '+esc(e.person),return:'Returned',schedule:'Service dates updated'})[e.action]+'</b>'+serviceText(e)+(e.location?'<div>'+esc(e.location)+'</div>':'')+(e.due?'<div>Due '+toolDate(e.due)+'</div>':'')+'<small>'+new Date(e.stamp).toLocaleString()+' · '+esc(e.staff)+'</small></article>').join('')
 }catch{log.textContent='Could not load history. Try again.'}
}
function toolForm(op,t={}){
 if(!toolManager()||!toolState)return
 const title={add:'Add tool',assign:'Assign tool',return:'Return tool',schedule:'Service dates'}[op]
 paint('<h2>'+title+'</h2><form id="toolForm">'+(op==='add'?'<label>Tool name<input name="name" required maxlength="100" placeholder="Digital multimeter"></label><label>Unique asset tag<input required name="tag" maxlength="40" placeholder="T-001"></label><label>Serial number (optional)<input name="serial" maxlength="80"></label>':'<b>'+esc(t.tag)+' · '+esc(t.name)+'</b>')+
 (op==='assign'?'<label>Team member<select required name="person"><option value="">Choose a team member</option>'+toolState.team.map(m=>'<option value="'+esc(m.id)+'">'+esc(givenLabel(m,toolState.team))+'</option>').join('')+'</select></label><label>Due back (optional)<input type="date" name="due"></label>':'')+
 (op==='return'?'<p>Returning from '+esc(t.holder_label)+'</p>':'')+'<label>Truck or location (optional)<input name="location" maxlength="80" placeholder="Truck 1 or shop"></label><div role="alert" id="toolError"></div><button id="saveTool">'+title+'</button></form>')
 const f=$('toolForm'),err=$('toolError'),save=$('saveTool'),session=epoch
 if(op==='schedule')f.elements.location.closest('label').remove()
 if(op==='schedule'||op==='add'){
 for(const key of ['inspection','maintenance']){
 const label=document.createElement('label')
 label.textContent=(key==='inspection'?'Next inspection':'Next maintenance')+' (optional)'
 const date=document.createElement('input');date.type='date';date.name=key;date.value=t[key]||'';label.append(date);err.before(label)
 }
 if(op==='schedule')save.textContent='Save dates'
 }
 if(op==='assign'){
 const sel=f.elements.person
 sel.hidden=true
 sel.closest('label').className='personField'
 }
 simpleWalk(f)
 if(op==='assign')choosePerson(f)
 f.onsubmit=async e=>{
  e.preventDefault()
  if(save.disabled||!toolManager())return
  const p={op,tag:t.tag,version:t.version,...Object.fromEntries(new FormData(f))}
  save.disabled=true;err.textContent='Saving…'
  try{
   if(!(await toolsCall(p))?.ok)throw Error()
   if(session!==epoch)return
   if(f.isConnected)closeSheet()
   if($('toolFind')){$('toolFind').value='';$('toolPanel').dataset.filter='All';$('toolPanel').dataset.busy='';showTools()}
   msg('Tool '+({add:'registered',assign:'assigned',schedule:'dates saved',return:'returned'})[op]+'.',true)
  }catch(ex){
   err.textContent=ex.code==='23505'?'That asset tag is already registered.':ex.message==='Tool changed'?'Another person changed this tool. Close and refresh.':ex.code==='P0001'?ex.message:'Save unconfirmed. Refresh and check history before trying again.'
   save.disabled=false
  }
 }
}
