let unreadHQ=0
async function hubCall(p){
 const who=user?.id,session=epoch
 const result=await sb.rpc('parts_hub_v2',{p}).abortSignal(AbortSignal.timeout(13000))
 if(!who||who!==user?.id||session!==epoch||!data||result.error)throw Error('Connection unavailable')
 return result.data
}
function hubGo(id){closeSheet();$(id).click()}
function hubTitle(title,back){
 closeMenu();endReader()
 paint('<h2>'+esc(title)+'</h2><div id="hubBody"></div>')
 if(back){const b=button(sheet,'‹ '+back[0],back[1]);b.className='link';sheet.querySelector('.row strong').replaceWith(b)}
 return $('hubBody')
}
function tile(root,label,detail,fn,icon){
 const b=button(root,'',fn);b.className='hubTile'
 if(icon){const source=$(icon)?.querySelector('svg');if(source)b.append(source.cloneNode(true))}
 const words=document.createElement('span');words.innerHTML='<strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small>';b.append(words)
 return b
}
function hubMenu(){
 const m=$('hubMenu');m.replaceChildren()
 for(const [label,fn] of [['Shop',()=>hqOpen(shopHQ)],['Inbox',inboxHQ],['Apps',appsHQ],['Parts ledger',()=>ledgerHQ()],['Customize Home',customHQ]]){
 button(m,label,fn)}
 if(canCreate())button(m,'Admin',adminHQ)
}
function homeTiles(edit=false){
 const root=edit?$('hubBody'):$('hubTiles')
 if(!root||!data)return
 const work=(hqState?.work||[]).filter(hqActive),count=k=>work.filter(x=>x.kind===k).length
 const choices=[
 ['Shop','Catalog & orders',()=>hqOpen(shopHQ),'stock'],
 ['Inbox',unreadHQ?unreadHQ+' unread':'Team & alerts',inboxHQ,'historyTab'],
 ['Apps','Suppliers & tools',appsHQ,'moreSections'],
 ...(canCreate()?[['Admin',work.filter(x=>x.stage==='Pending').length+' pending',adminHQ,'settings']]:[]),
 ['Tasks',count('Task')+' open',()=>hqOpen(()=>hqList('Task')),'moves'],
 ['Parts ledger','Stock changes',()=>ledgerHQ(),'moves'],
 ['Stock alerts',(hqState?hqAlerts().length:0)+' flagged',()=>hqOpen(hqAlertView),'stock'],
 ['Part runs',count('Run')+' open',()=>hqOpen(()=>hqList('Run')),'stock'],
 ['Tools','Equipment',()=>hubGo('tools'),'tools'],['Notifications','My reminders',myAlerts,'historyTab'],['Inventory','Parts & locations',()=>hubGo('stock'),'stock'],['Orders','Supplier requests',()=>hqOpen(()=>hqList('Order')),'stock'],['Work board','Team activity',()=>hqOpen(),'moves'],
 ...(data.role==='admin'?[['Cart',(cart?.items.length||0)+' items',showCart,'stock']]:[])]
 const key='hqHome.'+user.id
 let selected
 try{selected=JSON.parse(localStorage.getItem(key))}catch{}
 if(!Array.isArray(selected))selected=choices.slice(0,6).map(x=>x[0])
 const wideKey='hqWide.'+user.id,wide=JSON.parse(localStorage.getItem(wideKey)||'[]')
 const rank=l=>selected.includes(l)?selected.indexOf(l):999
 choices.sort((a,b)=>rank(a[0])-rank(b[0]))
 const refresh=()=>{localStorage.setItem(key,JSON.stringify(selected));localStorage.setItem(wideKey,JSON.stringify(wide));homeTiles(true);homeTiles()}
 const snapshot=JSON.stringify([wide,choices.map(([l,d])=>[l,d]),selected])
 if(!edit&&root.dataset.view===snapshot)return
 root.dataset.view=snapshot;root.replaceChildren()
 for(const [label,detail,fn,icon] of choices){
 if(edit){
 const el=document.createElement('label');el.className='toggle'
 const input=document.createElement('input');input.type='checkbox';input.checked=selected.includes(label)
 input.onchange=()=>{selected=selected.filter(x=>x!==label);if(input.checked)selected.push(label);refresh()}
 el.append(input,document.createTextNode(' '+label));root.append(el)
 if(input.checked){
 const row=document.createElement('div');row.className='row';root.append(row)
 const i=selected.indexOf(label)
 for(const [dir,text] of [[-1,'↑'],[1,'↓']]){
 const j=i+dir,b=button(row,text,()=>{[selected[i],selected[j]]=[selected[j],selected[i]];refresh()})
 b.setAttribute('aria-label','Move '+label+(dir===1?' down':' up'));b.disabled=j<0||j>=selected.length}
 button(row,wide.includes(label)?'Compact':'Full width',()=>{if(wide.includes(label))wide.splice(wide.indexOf(label),1);else wide.push(label);refresh()})
 }
 }else if(selected.includes(label))tile(root,label,detail,fn,icon).classList.toggle('wideTile',wide.includes(label))
 }
}
function customHQ(){hubTitle('Home shortcuts');homeTiles(true);hqBtn('Reset layout',()=>{for(const k of ['hqHome.','hqWide.'])localStorage.removeItem(k+user.id);homeTiles(true);homeTiles()});hqBtn('Done',closeSheet)}
$('editHub').onclick=customHQ
