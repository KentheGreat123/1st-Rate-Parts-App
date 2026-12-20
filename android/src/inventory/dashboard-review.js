function prepareDashboard(rows){
 const missing=rows.filter(x=>!x.sku),locs=new Map()
 for(const x of rows){
  const truck=x.location.split(' · BIN ')[0]
  locs.set(truck,(locs.get(truck)||0)+1)
 }
 paint('<h2>Encompass inventory</h2><div class="csvSummary"><strong>'+rows.length.toLocaleString()+' rows · '+locs.size+' locations</strong><small>'+[...locs].map(([k,v])=>esc(k)+' · '+v).join('<br>')+'</small></div><p>Check the part numbers and counts before saving. Truck and bin stay together. Prices are unchanged.</p><p id="dashInfo"></p><button class="primary" id="dashNext">Review inventory</button><details><summary>Missing part numbers ('+missing.length+')</summary><small>Enter a number to include a row. Leave blank to skip.</small>'+missing.map((x,i)=>'<article><strong>'+esc(x.description)+'</strong><small>Row '+x.row+' · '+esc(x.location)+' · Qty '+x.qty+'</small><label>Part number<input maxlength="64" id="fixSku'+i+'"></label></article>').join('')+'</details><button class="link" id="dashBack">Choose another file</button>')
 const inputs=missing.map((x,i)=>$('fixSku'+i))
 if(inputs.length>1){
  const nav=document.createElement('div')
  nav.className='row'
  nav.innerHTML='<button type="button" class="link">Back</button><small></small><button type="button" class="link">Next</button>'
  inputs[0].closest('details').append(nav)
  let n=0
  const flip=()=>{
   inputs.forEach((el,i)=>el.closest('article').hidden=i!==n)
   nav.firstChild.disabled=!n;nav.lastChild.disabled=n===inputs.length-1
   nav.children[1].textContent=(n+1)+' of '+inputs.length
  }
  nav.firstChild.onclick=()=>{n--;flip()};nav.lastChild.onclick=()=>{n++;flip()};flip()
 }
 const counts=()=>{
  const skip=inputs.filter(el=>!el.value.trim()).length
  $('dashInfo').textContent=(rows.length-skip).toLocaleString()+' ready · '+skip+' skipped until you enter a part number.'
  $('dashNext').disabled=rows.length===skip
 }
 inputs.forEach(el=>el.oninput=counts);counts()
 $('dashBack').onclick=()=>$('csvOpen').click()
 $('dashNext').onclick=()=>{
  missing.forEach((x,i)=>{x.sku=normal(inputs[i].value);x.key=JSON.stringify([x.sku,x.location])})
  resolveCounts(rows.filter(x=>x.sku).map(x=>({...x,dashboard:false})))
 }
}
