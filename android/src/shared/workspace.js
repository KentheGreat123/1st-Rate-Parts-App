const workspaceMemory=(()=>{
 const positions={},views=new Map()
 let loaded=false,restoreY=null,timer,last=''
 const valid=new Set(['home','stock','historyTab','tools','moves','settings','estimates'])
 function capture(){
  if(!user||!data||!loaded||browsingSaved)return
  positions[tab]=window.scrollY
  const current={role:data.role,tab,positions,home:homeField.value,model:homeModel,search:$('search').value,sort:$('sort').value,place:$('place').value,filter:stockFilter,part:openSku,tools:$('toolFind')?.value,toolFilter:$('toolPanel').dataset.filter,history:$('pastSearch')?.value,panels:[...document.querySelectorAll('#settingsHQ details')].map(d=>d.open),drawing:catalogHQ.position()}
  if(!current.panels.length&&views.has('settings'))current.panels=views.get('settings').panels
  const snapshot=JSON.stringify(current)
  if(snapshot!==last&&shelfReady&&shelf?.workspace?.(snapshot))last=snapshot
 }
 function restore(){
  if(loaded||!user||!data)return
  loaded=true
  try{
   const v=JSON.parse(shelfReady&&shelf?.resumeWorkspace?.()||'null')
   if(!v||v.role!==data.role||!valid.has(v.tab)||v.tab==='estimates'&&data.role!=='admin')return
   Object.assign(positions,v.positions)
   startApplied=true;tab=v.tab
   homeField.value=v.home||'';homeMode(!!v.model);$('search').value=v.search||'';$('sort').value=v.sort||'sku'
   if(v.place&&data.stock.some(x=>x.location===v.place))$('place').add(new Option(v.place,v.place,true,true))
   stockFilter=v.filter||'all';openSku=v.part
   views.set('settings',{panels:v.panels||[]})
   views.set('tools',{term:v.tools,filter:v.toolFilter});views.set('historyTab',{term:v.history})
   restoreY=positions[tab]||0
   if(v.drawing)catalogHQ.resume(v.drawing)
  }catch{}
 }
 function enter(){
  const v=views.get(tab)
  if(v&&tab==='settings')document.querySelectorAll('#settingsHQ details').forEach((d,i)=>d.open=!!v.panels[i])
  if(v&&tab==='tools'&&$('toolFind')){$('toolFind').value=v.term||'';$('toolPanel').dataset.filter=v.filter||'All';if(toolState)drawTools()}
  if(v&&tab==='historyTab'&&$('pastSearch'))$('pastSearch').value=v.term||''
  if(v)views.delete(tab)
  const dest=tab,top=restoreY??positions[tab]??0;restoreY=null
  const scroll=()=>{if(dest===tab)document.scrollingElement?.scrollTo?.(0,top)}
  scroll();if(top)requestAnimationFrame(scroll)
 }
 function switchTo(t){
  closeMenu()
  if(t===tab)return
  capture()
  endReader()
  if(tab==='settings')views.set(tab,{panels:[...area.querySelectorAll('details')].map(d=>d.open)})
  if(tab==='estimates'&&company&&area.querySelector('#lookup')&&!area.querySelector('[aria-busy=true]')){
   views.set(tab,{nodes:[...area.childNodes],company})
  }
  $('homePanel').hidden=$('historyPanel').hidden=$('toolPanel').hidden=true
  homeReader.box.hidden=true;homeTicket++;generation++;company=null;area.replaceChildren();area.hidden=true;$('list').hidden=false
  tab=t;msg()
  if(t==='estimates'&&views.get(t)?.nodes&&data.role==='admin'){
   company=views.get(t).company;area.append(...views.get(t).nodes);area.hidden=false
  }
  render();enter();capture()
 }
 function reset(){
  views.clear();last='';loaded=false;restoreY=null;clearTimeout(timer)
  for(const k of Object.keys(positions))delete positions[k]
  catalogHQ.reset()
 }
 function queue(){clearTimeout(timer);timer=setTimeout(capture,300)}
 for(const evt of ['scroll','change','input','toggle','click'])window.addEventListener(evt,queue,true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)capture()})
 window.addEventListener('pagehide',capture)
 return {reset,switchTo,restore,capture,enter,ready:()=>restoreY!==null}
})()
