const stockPlaces=()=>[...new Set([...extraPlaces,...data.stock.map(x=>x.location)])].sort(stockSort.compare)
function resetFilters(){
 stockFilter='all';$('place').value='';$('search').value='';$('sort').value='sku';lastStock=''
}
function drawStock(){
 $('csvOpen').hidden=$('newPart').hidden=!canCreate()
 $('stockActions').hidden=data.role!=='admin'
 const k=JSON.stringify([data.stock,data.role,$('search').value,$('sort').value,$('place').value,stockFilter])
 if(k===lastStock)return
 lastStock=k
 const list=$('list'),place=$('place'),prev=place.value
 const places=[...new Set(data.stock.filter(visibleStock).map(x=>x.location))].sort(stockSort.compare)
 place.innerHTML='<option value="">All locations</option>'+places.map(x=>'<option>'+esc(x)+'</option>').join('')
 if(places.includes(prev))place.value=prev
 const q=$('search').value.trim().toLowerCase()
 const groups=new Map()
 for(const x of data.stock){
  if(!visibleStock(x))continue
  if(place.value&&x.location!==place.value)continue
  if(!groups.has(x.sku))groups.set(x.sku,{sku:x.sku,description:x.description,rows:[],qty:0})
  const g=groups.get(x.sku);g.rows.push(x);g.qty+=x.qty
 }
 const all=Array.from(groups.values())
 const count=all.filter(g=>g.qty>0).length
 $('metrics').innerHTML=[['all','All parts',all.length],['in','In stock',count],['zero','Out of stock',all.length-count]].map(([key,title,n])=>'<button class="'+key+'" data-filter="'+key+'" aria-pressed="'+(stockFilter===key)+'"><small>'+title+'</small><b>'+n+'</b></button>').join('')
 $('metrics').querySelectorAll('button').forEach(b=>b.onclick=()=>{stockFilter=b.dataset.filter;drawStock()})
 const filtered=all.filter(g=>(stockFilter==='all'||(stockFilter==='in')===(g.qty>0))&&g.rows.some(x=>[x.sku,x.description,x.location,hqCard(x.sku)?.details.models,hqCard(x.sku)?.details.replacement].join(' ').toLowerCase().includes(q)))
 const order=$('sort').value
 filtered.sort((a,b)=>(order==='low'?a.qty-b.qty:order==='high'?b.qty-a.qty:order==='name'?stockSort.compare(a.description,b.description):0)||stockSort.compare(a.sku,b.sku))
 $('clearFilter').hidden=!q&&!place.value&&stockFilter==='all'&&order==='sku'
 $('matchesCount').textContent=filtered.length+(filtered.length===1?' part number · ':' part numbers · ')+filtered.reduce((n,g)=>n+g.qty,0)+' units'
 list.replaceChildren()
 if(!filtered.length){
  list.innerHTML='<section>'+boxIcon+'<h2>'+(data.stock.length?'No matching parts':'Stock your first part')+'</h2><p>'+(data.stock.length?'Try another part number or clear your filters.':canCreate()?'Enter a part number, description and location. Use the number of units physically on hand.':'Your team has no recorded stock yet.')+'</p></section>'
  button(list.firstChild,'Search Parts history',()=>{const query=$('search').value;$('historyTab').click();$('pastSearch').value=query}).className='link'
  if(canCreate())button(list.firstChild,'＋ Add part',()=>stockForm(null,$('search').value.trim())).className='primary'
  return
 }
 filtered.forEach((g,i)=>list.append(stockCard(g,i)))
}
function stockLocations(part,all=false){
 const same=data.stock.filter(x=>x.sku===part.sku&&(all||visibleStock(x)))
 paint('<h2>'+esc(part.sku)+'</h2><p>'+esc(part.description)+'</p><div id="locations"></div>')
 for(const x of same){
  const b=button($('locations'),'',()=>{closeSheet();stockForm(x)})
  b.innerHTML=esc(x.location)+'<b>'+x.qty+' on hand</b>';b.disabled=!canCreate()
 }
 if(canCreate())button($('locations'),'＋ Add location',()=>{closeSheet();stockForm(null,part.sku,part.description)}).className='primary'
}
$('place').onchange=$('sort').onchange=()=>drawStock()
$('clearFilter').onclick=()=>{resetFilters();drawStock()}
$('newPart').onclick=()=>stockForm(null,$('search').value.trim())
$('modal').oncancel=e=>{if(saving)e.preventDefault()}
function stockForm(row=null,sku='',desc=''){
 if(saving||!(row?canCreate():canCreate()))return
 const form=$('edit'),modal=$('modal')
 $('err').textContent=''
 $('save').disabled=false
 $('fields').innerHTML=(row?
 '<h2>Adjust stock</h2><strong>'+esc(row.sku)+'</strong><p>'+esc(row.description)+' · '+esc(row.location)+'</p><label>Action<select name="direction"><option value="1">Receive stock</option><option value="-1">Use or remove stock</option></select></label>':
 '<h2>Add to inventory</h2><label>Part number<input name="sku" required maxlength="64" value="'+esc(sku.slice(0,64))+'" autocapitalize="characters"></label><label>Description<input name="description" required maxlength="140" value="'+esc(desc)+'"></label><label>Location<input name="location" required maxlength="60" list="placeOptions" placeholder="Truck 1, Shop, Shelf A…"></label><datalist id="placeOptions">'+stockPlaces().map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>')+
 '<label for="stockUnits" id="unitLabel">Quantity</label><div class="step"><button type="button" id="minus" aria-label="Decrease quantity">−</button><input id="stockUnits" name="qty" required type="number" step="1" min="0" max="2147483647" inputmode="numeric" value="1"><button id="plus" type="button" aria-label="Increase quantity">＋</button></div><label>Reason<input name="note" required maxlength="160"></label><div class="preview" id="balance" role="status"></div><small>Updates shared inventory and Activity only.</small>'
 const fields=form.elements,qty=fields.qty
 if(!row)fields.location.value=$('place').value
 let previousReason='',draft,confirmed=false
 function preview(){
  const sku=row?.sku||normal(fields.sku.value),location=row?.location||normal(fields.location.value)
  const match=row||data.stock.find(x=>x.sku===sku&&x.location===location)
  const description=match?.description||fields.description.value.trim()
  if(!row){
   fields.description.readOnly=!!match
   if(match)fields.description.value=match.description
  }
  const before=match?.qty??0, delta=Number(qty.value)*(row?Number(fields.direction.value):1)
  qty.min=match?'1':'0'
  const after=before+delta
  const reason=!match?'Opening count':delta<0?'Used on job':'Stock received'
  if(fields.note.value===previousReason)fields.note.value=reason
  previousReason=reason
  $('unitLabel').textContent=!match?'Opening quantity':delta<0?'Units to remove':'Units to receive'
  $('balance').innerHTML=(match&&!row?'Already stocked here. Adding to the existing count.<br>':'')+'On hand · <strong>'+before+' → '+(Number.isInteger(after)&&qty.value?after:'—')+'</strong>'
  $('save').textContent=!match?'Add to inventory':delta<0?'Remove units':'Receive units'
  qty.setCustomValidity(after<0?'Cannot remove more than you have.':after>2147483647?'Quantity too high.':'')
  draft={sku,location,description,delta,note:fields.note.value.trim(),version:match?.version||0}
 }
 form.oninput=form.onchange=()=>{if(!saving&&!confirmed)preview()}
 for(const [id,n] of [['minus',-1],['plus',1]])$(id).onclick=()=>{qty.value=Math.max(Number(qty.min),Number(qty.value)+n);preview()}
 preview()
 if(!row){
  document.activeElement?.blur()
  const title=$('fields').querySelector('h2')
  title.tabIndex=-1
  title.setAttribute('autofocus','')
 }
 modal.showModal()
 stockSteps(form,row)
 modal.scrollTop=0
 form.onsubmit=async e=>{
  e.preventDefault()
  if(saving||confirmed||!data||!canCreate())return
  const old=draft
  preview()
  if(old.version!==draft.version){$('err').textContent='Count changed. Review the updated balance and save again.';return}
  if(!draft.sku||!draft.location||!draft.description||!draft.note||!form.checkValidity()){$('err').textContent='Check all fields.';return}
  const ticket=epoch,p={op:'change',...draft,request:crypto.randomUUID()}
  saving=true;$('save').disabled=$('cancel').disabled=true
  $('err').textContent='';$('save').textContent='Saving…'
  try{
   const result=await call(p)
   if(!result?.ok)throw Error()
   if(ticket!==epoch)return
   const reviewBook=!row&&$('stockBook')?.checked
   modal.close();resetFilters();$('search').value=p.sku
   msg('Saved '+p.sku+' at '+p.location+' to shared inventory.',true)
   await refresh()
   if(reviewBook&&ticket===epoch&&data?.role==='admin'){partView({sku:p.sku,description:p.description})}
  }catch(err){
   if(ticket!==epoch)return
   confirmed=true
   $('err').textContent=err.code==='P0001'?err.message+' Close and reopen to check the new count.':'Save not confirmed. Check Activity before entering another adjustment.'
   $('save').textContent='Check inventory'
   await refresh()
  }finally{
   saving=false;$('cancel').disabled=false;$('save').disabled=confirmed
  }
 }
}
