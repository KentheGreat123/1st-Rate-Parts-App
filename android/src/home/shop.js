function shopHQ(){
 const root=hubTitle('Shop')
 tile(root,'Source a part','Stock, replacements & quotes',hqCatalog,'stock');tile(root,'Model diagrams','Browse assemblies',()=>{hubGo('home');homeMode(true)})
 if(canCreate())tile(root,'New catalog part','Save without adding stock',()=>hqEdit())
 tile(root,'Supplier orders','Requests grouped by supplier',()=>hqList('Order'))
 tile(root,'Part runs','Pickup and delivery',()=>hqList('Run'))
 tile(root,'Receiving','Completed orders · Review stock',()=>hqList('Closed'))
 tile(root,'Parts ledger','Receipts, usage and transfers',()=>ledgerHQ())
 if(data.role==='admin')tile(root,'Estimate cart',(cart?.items.length||0)+' items',showCart)
}
function appsHQ(){
 const root=hubTitle('Apps')
 for(const [label,url] of [['Encompass','https://encompass.com/'],['Marcone','https://my.marcone.com/UserLogin']]){
 const a=document.createElement('a');a.href=url;a.className='hubTile';a.textContent='Open '+label+' website ↗';root.append(a)}
 if(data.role==='admin')tile(root,'Housecall Pro','Estimate lookup',()=>hubGo('estimates'))
 tile(root,'Tools','Equipment & assignments',()=>hubGo('tools'))
 tile(root,'Parts history','Jobs, models & symptoms',()=>hubGo('historyTab'))
 if(shelf)tile(root,'Saved offline','Open your saved records',()=>hubGo('savedNav'))
 tile(root,'Settings','Supplier links & floating shortcut',()=>hubGo('settings'))
}
