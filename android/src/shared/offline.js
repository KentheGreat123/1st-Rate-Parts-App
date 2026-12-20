const shelf=window.PartsShelf
let browsingSaved=false,shelfReady=false,savedRows=[],lastShelf='',disconnected=false
const savedKey=x=>String(x||'').trim().toUpperCase()
function storePage(name,kind,number,title,content,search=''){
 if(!shelfReady||!user)return
 try{
  if(shelf.put(name,JSON.stringify({kind,number:String(number||''),title:String(title||''),search:String(search).slice(0,5000)}),JSON.stringify(content)))return
 }catch{}
 $('shelfWarning').hidden=false
}
function cacheStock(next){
 disconnected=false
 if(!shelf||!user)return
 const id=user.id+'/'+next.role
 if(lastShelf!==id){
  shelfReady=shelf.bind(user.id,next.role)
  if(!shelfReady){$('shelfWarning').hidden=false;return}
  lastShelf=id
 }
 const stock=next.stock.map(({sku,location,description,qty,minimum})=>({sku,location,description,qty,minimum}))
 storePage('inventory','Inventory','','Inventory',{stock})
 storePage('moves','Activity','','Stock activity',{lines:(next.moves||[]).map(m=>[m.sku,m.location,m.delta,m.note,m.who,m.stamp].join(' · '))})
}
function cacheLookup(body,r){
 if(!shelfReady||!user||r.error||body.op==='company')return
 const rows=r.rows||[r]
 if(body.op==='lines')return
 for(const x of rows){
  const kind=body.kind==='jobs'?'Job':body.op==='customers'?'Customer':'Estimate'
  const num=x.number||body.number||''
  const lines=[x.address,x.status,...(x.options||[]).map(o=>'Option '+(o.number||'')+' · '+o.name+' · '+(o.status||''))].filter(Boolean)
  storePage(kind+':'+(x.id||num)+(x.options?':options':''),kind,num,x.name,{lines},lines.join(' '))
 }
}
function cacheUse(sku,rows){
 const lines=rows.map(x=>'Job #'+x.job_number+' · '+[x.model,x.symptom,outcomes[x.outcome]].filter(Boolean).join(' · ')+' · '+x.qty+' '+x.unit+(x.ahs?' · AHS':'')+' · '+new Date(x.stamp).toLocaleString())
 storePage('use:'+savedKey(sku),'History',sku,'Job history',{lines},lines.join(' '))
}
function cachePart(p){
 if(!p?.sku||!p.description)return
 storePage('part:'+savedKey(p.sku),'Part',p.sku,p.description,{lines:[p.description]})
}
function cacheTools(res){
 const lines=res.items.map(x=>[x.tag,x.name,x.serial,x.holder_label||'Available',x.location,x.due,x.inspection&&'Inspection '+x.inspection,x.maintenance&&'Maintenance '+x.maintenance].filter(Boolean).join(' · '))
 storePage('tools','Tools','','Tools and assignments',{lines})
}
function discardShelf(){
 lastShelf='';shelfReady=false;disconnected=false;endReader();if(sheet.open)closeSheet()
 shelf?.clear();savedRows=[];browsingSaved=false
 $('offlineView').hidden=true;$('savedResults').replaceChildren();$('offlineQuery').value=''
 $('offlineLogin').hidden=true
}
function payload(meta){
 try{return JSON.parse(shelf.get(meta.key))}catch{return null}
}
function buildList(){
 const rows=[],catalog=new Map()
 for(const m of JSON.parse(shelf.index())){
  if(['Inventory','Catalog','Tools','Activity'].includes(m.kind)){
   const p=payload(m)
   if(!p)continue
   if(p.lines){
    for(const line of p.lines)rows.push({...m,title:line,body:{lines:[line]}})
   }else for(const x of p.stock||[]){
    const key=savedKey(x.sku)
    let row=catalog.get(key)
    if(!row||m.kind==='Inventory'&&row.kind==='Catalog'){
     row={kind:m.kind,title:x.description||'Part',number:x.sku,time:m.time,body:{lines:[]},search:''};catalog.set(key,row)
    }
    if(x.location){
     row.body.lines.push(x.location+' · '+x.qty+' on hand'+(x.minimum?' · Minimum '+x.minimum:''))
     row.search+=' '+x.location
    }
   }
  }else rows.push(m)
 }
 for(const row of rows){
  if(row.kind!=='Part'||!catalog.has(savedKey(row.number)))continue
  row.duplicate=true
 }
 return [...rows.filter(x=>!x.duplicate),...catalog.values()].sort((a,b)=>b.time-a.time)
}
const savedStamp=m=>new Date(m.time).toLocaleString()
function readSaved(row){
 endReader()
 const p=row.body||payload(row)
 if(!p){msg('This saved copy could not be opened. Reopen it online.');return}
 paint('<small>Saved copy · '+esc(savedStamp(row))+'</small><h2>'+esc([row.kind,row.number].filter(Boolean).join(' '))+'</h2><strong>'+esc(row.title)+'</strong><div id="copyBody"></div><button class="link" id="copyBack">Back to search</button>')
 const box=$('copyBody')
 for(const src of p.images||[]){
  if(!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(src))continue
  const img=document.createElement('img');img.src=src;img.alt='Saved image'
  const frame=document.createElement('div');frame.className='copyPic';frame.append(img);box.append(frame)
  img.onclick=()=>frame.classList.toggle('zoom')
 }
 for(const line of p.lines||[p.text]){
  if(!line||line===row.title)continue
  const el=document.createElement('p');el.textContent=line;box.append(el)
 }
 if(row.number){
  for(const other of savedRows.filter(x=>x!==row&&savedKey(x.number)===savedKey(row.number))){
   button(box,other.kind+' · '+other.title,()=>readSaved(other)).className='item pastRow'
  }
 }
 $('copyBack').onclick=closeSheet
}
let maxSaved=35
function searchSaved(){
 const out=$('savedResults'),q=savedKey($('offlineQuery').value),filter=$('savedType').value
 const hits=savedRows.filter(x=>(!filter||filter===x.kind)&&[x.number,x.title,x.search].some(v=>savedKey(v).includes(q)))
 if(q)hits.sort((x,y)=>Number(savedKey(y.number)===q)-Number(savedKey(x.number)===q))
 out.replaceChildren()
 $('savedCount').textContent=hits.length?hits.length+' saved results':'No saved matches. Open this item online first.'
 for(const m of hits.slice(0,maxSaved)){
  const b=button(out,'',()=>readSaved(m));b.className='savedRow'
  b.innerHTML='<small>'+esc(m.kind)+' · '+esc(savedStamp(m))+'</small><strong>'+esc(m.number)+'</strong> '+esc(m.title)
 }
 if(hits.length>maxSaved)button(out,'Show more',()=>{maxSaved+=35;searchSaved()})
}
function openLibrary(query=''){
 if(!shelf||browsingSaved||sending||saving)return
 try{savedRows=buildList()}catch{msg('Unable to read saved copies.');return}
 if(!savedRows.length){msg('Open Parts online to save your first records.');return}
 browsingSaved=true
 endReader();closeMenu()
 $('app').hidden=$('signin').hidden=$('bar').hidden=true
 $('offlineView').hidden=false
 $('offlineQuery').value=query
 $('savedType').innerHTML='<option value="">All saved items</option>'
 for(const kind of [...new Set(savedRows.map(x=>x.kind))].sort())$('savedType').add(new Option(kind,kind))
 $('returnLive').textContent=user?'Return to live app':'Back to sign in'
 $('user').textContent='Saved copies · Read only'
 $('savedConnection').textContent='Stock, prices and job details may have changed.'
 msg();maxSaved=35;searchSaved()
}
function exitLibrary(){
 if(user&&disconnected){$('savedConnection').textContent='Checking connection…';refresh();return}
 if(sheet.open)closeSheet()
 endReader();shelf?.lock();browsingSaved=false;savedRows=[]
 $('savedResults').replaceChildren();$('offlineQuery').value='';$('offlineView').hidden=true
 $('user').textContent=user?.email||'Sign in to view live records'
 if(user){$('bar').hidden=false;$('app').hidden=!data;refresh()}
 else $('signin').hidden=false
}
const offlineReader=setupReader($('offlineQuery'),$('offlineQuery'),true)
$('offlineScan').hidden=!window.PartCamera
$('offlineScan').onclick=()=>{
 if(liveScan?.field===$('offlineQuery')){endReader();return}
 $('offlineQuery').blur();offlineReader.begin()
}
$('offlineQuery').onfocus=()=>{if(liveScan?.field===$('offlineQuery'))endReader()}
window.openSaved=()=>{if(!user)openLibrary()}
$('returnLive').onclick=exitLibrary
$('offlineLogin').hidden=!shelf?.available()
$('offlineLogin').onclick=()=>shelf?.unlock()
$('savedNav').hidden=!shelf
$('savedNav').onclick=()=>{closeMenu();openLibrary(tab==='home'?homeField.value:tab==='stock'?$('search').value:'')}
$('offlineQuery').oninput=$('savedType').onchange=()=>{maxSaved=35;searchSaved()}
function offlineFallback(e){
 if(!shelf||!user)return false
 const denied=e?.code==='42501'||e?.code==='P0001'||e?.message==='Parts access required'||e?.status===401||e?.status===403||String(e?.code).startsWith('PGRST3')
 if(denied){discardShelf();return false}
 if(!shelfReady||!shelf.available())return false
 $('status').textContent='Offline · Saved copies'
 disconnected=true;$('returnLive').textContent='Reconnect'
 if(sheet.open||$('modal').open||saving||sending)return true
 if(!browsingSaved)openLibrary(tab==='home'?homeField.value:tab==='stock'?$('search').value:'')
 if(browsingSaved){$('returnLive').textContent='Reconnect';$('savedConnection').textContent='Offline · Stock and prices are last saved values.'}
 return browsingSaved
}
