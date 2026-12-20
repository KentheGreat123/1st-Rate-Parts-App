function adminHQ(){
 if(!canCreate())return
 const root=hubTitle('Admin'),admin=data.role==='admin'
 const work=bubbleGroup(root,'Operations')
 bubbleChoice(work,'Approvals','Orders & runs',()=>hqOpen(()=>hqList('Pending')))
 bubbleChoice(work,'Assign tools','Checkouts & returns',()=>hubGo('tools'))
 const stock=bubbleGroup(root,'Inventory')
 bubbleChoice(stock,'Stock by location','View counts',locationOverview)
 bubbleChoice(stock,'Trucks & bins','Add or rename',placeList)
 bubbleChoice(stock,'Import inventory','Review CSV',()=>{hubGo('stock');$('csvOpen').click()})
 const people=bubbleGroup(root,'Team')
 if(admin){
 bubbleChoice(work,'Service manuals','Upload or link PDF',manualLibrary.publish)
 bubbleChoice(people,'＋ Add employee','Invite by email',()=>addEmployee({},0,adminHQ))
 bubbleChoice(people,'Team members','Names & roles',memberNames)
 }
 bubbleChoice(people,'Team controls','Stock & runs',()=>hqOpen(()=>hqSettings(adminHQ)))
 if(admin)bubbleChoice(people,'Shared rules','Alerts & limits',()=>optionPage('team',adminHQ))
}
function hqAlertView(van=''){
 if(typeof van!=='string')van=''
 const root=hubTitle('Stock alerts',['Work board',hqBoard])
 const groups=new Map()
 for(const x of hqAlerts()){
 const key=x.location?hqBase(x):'No count'
 if(van&&(!x.location||key!==van))continue
 if(!groups.has(key))groups.set(key,[])
 groups.get(key).push(x)
 }
 if(!groups.size){root.textContent='All clear';return}
 for(const [name,rows] of [...groups].sort(([a],[b])=>stockSort.compare(a,b))){
 const d=document.createElement('details');d.className='alertGroup';d.open=groups.size===1
 d.innerHTML='<summary>'+esc(name)+'<b>'+rows.length+'</b></summary>';root.append(d)
 const list=bubbleGroup(d,'')
 for(const x of rows){
 const bin=x.location?.split(' · ').slice(1).join(' · ')
 bubbleChoice(list,x.sku,x.location?(bin?bin+' · ':'')+x.qty+' of '+x.minimum:'No count',()=>hqPart(x))
 }
 }
}

function hubFail(root,retry){
 if(!root.isConnected)return
 root.textContent='Could not load this page. Check your connection.'
 button(root,'Retry',retry)
}
