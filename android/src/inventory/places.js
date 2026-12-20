let extraPlaces=[]
async function placesCall(p){
 const n=epoch
 const x=await sb.rpc('parts_places_v1',{p}).abortSignal(AbortSignal.timeout(12000))
 if(n!==epoch||!data||x.error)throw x.error||Error()
 return x.data
}
async function placesSync(){
 const v=await placesCall({op:'read'})
 if(Array.isArray(v))extraPlaces=v
}
async function placeList(){
 const root=hubTitle('Trucks & bins',['Admin',adminHQ])
 try{await placesSync()}catch{return hubFail(root,placeList)}
 if(!root.isConnected)return
 tile(root,'＋ Add truck or shop','Create an empty location',()=>placeEdit('','',true))
 const names=stockPlaces()
 const trucks=bubbleGroup(root,'Locations')
 for(const base of new Set(names.map(n=>n.split(' · ')[0]))){
 const loc=names.filter(n=>n.split(' · ')[0]===base)
 bubbleChoice(trucks,base,loc.filter(n=>n.includes(' · ')).length+' bins · '+data.stock.filter(x=>loc.includes(x.location)).reduce((s,x)=>s+x.qty,0)+' units',()=>{
 function openTruck(){const box=hubTitle(base,['Trucks & bins',placeList])
 tile(box,'＋ Add bin','Create a bin in '+base,()=>placeEdit('',base,false))
 tile(box,'Rename location','Includes all bins',()=>placeEdit(base,'',true))
 if(loc.length>6)filterChoices(box,'Find a bin')
 const bins=bubbleGroup(box,'Bins')
 for(const name of loc)bubbleChoice(bins,name===base?'No bin':name.slice(base.length+3),data.stock.filter(x=>x.location===name).reduce((total,x)=>total+x.qty,0)+' on hand',()=>{
 const view=hubTitle(name,[base,openTruck])
 if(name!==base)tile(view,'Rename bin','Review before saving',()=>placeEdit(name,base,false))
 tile(view,'Add stock','Enter a part number',()=>{hubGo('stock');stockForm();const input=$('edit').elements.location;input.value=name;input.dispatchEvent(new Event('input',{bubbles:true}))})
 const rows=data.stock.filter(x=>x.location===name);if(rows.length>6)filterChoices(view,'Find a part');const parts=bubbleGroup(view,'Parts');for(const row of rows)bubbleChoice(parts,row.sku+' · '+row.qty,row.description,()=>{closeSheet();stockForm(row)})
 })}
 openTruck()
 })
 }
}
function placeEdit(old,base,whole){
 const root=hubTitle((old?'Rename ':'Add ')+(whole?'location':'bin'),['Trucks & bins',placeList])
 root.innerHTML='<form><label>'+(whole?'Truck or shop name':'Bin in '+esc(base))+'<input required maxlength="60"></label><button class="primary">Review</button></form>'
 const input=root.querySelector('input')
 input.value=whole?old:old.split(' · BIN ')[1]||''
 root.firstChild.onsubmit=e=>{
 e.preventDefault()
 const val=normal(input.value).replace(whole?/^$/:/^BIN +/,'')
 const location=whole?val:base+' · BIN '+val
 if(!val||val.includes(' · ')||location.length>60||old===location){input.setCustomValidity('Choose a different, shorter name.');input.oninput=()=>input.setCustomValidity('');input.reportValidity();return}
 const names=stockPlaces().filter(x=>x===old||(whole&&x.split(' · ')[0]===old)).sort()
 const rows=data.stock.filter(x=>names.includes(x.location)).map(x=>[x.sku,x.location,x.version])
 const review=hubTitle('Confirm location',['Edit',()=>placeEdit(old,base,whole)])
 review.innerHTML='<strong>'+esc((old?old+' → ':'')+location)+'</strong><p>'+rows.length+' stock records · Quantities stay the same. Past ledger entries keep the original name.</p><details><summary>Review affected records</summary>'+rows.map(x=>'<small>'+esc(x[0]+' · '+x[1])+'</small>').join('')+'</details><p role="alert"></p>'
 const save=button(review,'Save location',async()=>{
 save.disabled=true
 try{
 const result=await placesCall({op:'save',old,location,whole:whole?'yes':'no',names,rows})
 if(!result?.saved)throw Error()
 if(whole&&old&&hqVan()===old)localStorage.setItem('hq.place.'+user.id,location)
 await refresh()
 if(review.isConnected){placeList();verified()}
 }catch(err){review.querySelector('[role=alert]').textContent=err.code==='P0001'?err.message:'Check locations before retrying.'}
 })
 save.className='primary'
 }
}
