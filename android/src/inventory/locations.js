function locationOverview(){
 if(!canCreate())return
 paint('<section id="locHQ"><h2>Locations</h2><input type="search" id="locSearch" placeholder="Find a van, shop or bin" aria-label="Find a van, shop or bin"><div id="locResults"></div></section>')
 const back=button(sheet,'‹ Admin',adminHQ)
 back.className='link'
 sheet.querySelector('.row strong').replaceWith(back)
 const counts=new Map(),groups=new Map(),root=$('locResults'),search=$('locSearch')
 for(const x of data.stock.filter(visibleStock))counts.set(x.location,(counts.get(x.location)||0)+x.qty)
 for(const loc of [...counts.keys()].sort(stockSort.compare)){
  const [name,...parts]=loc.split(' · ')
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push({loc,bin:parts.join(' · '),qty:counts.get(loc)})
 }
 const units=n=>n.toLocaleString()+(n===1?' unit':' units')
 function openStock(loc){
  hubGo('stock');resetFilters();drawStock();$('place').value=loc;drawStock()
 }
 const expanded=new Set()
 function render(){
  root.replaceChildren()
  const q=search.value.trim().toLowerCase()
  for(const [name,rows] of groups){
   const matches=rows.filter(r=>r.loc.toLowerCase().includes(q))
   if(!matches.length)continue
   const card=document.createElement('div');card.className='locCard';root.append(card)
   const direct=rows.length===1&&!rows[0].bin
   const head=button(card,'',()=>direct?openStock(rows[0].loc):toggle(body.hidden))
   head.className='locHead'
   const total=rows.reduce((sum,x)=>sum+x.qty,0),bins=rows.filter(r=>r.bin).length
   head.innerHTML='<span>'+esc(name)+(direct?'':'<small>'+bins+(bins===1?' bin':' bins')+'</small>')+'</span><b>'+units(total)+'</b><i aria-hidden="true">›</i>'
   if(direct)continue
   const body=document.createElement('div');body.className='locBins';card.append(body)
   function toggle(open){
    body.hidden=!open;head.setAttribute('aria-expanded',String(open))
    if(!q){if(open)expanded.add(name);else expanded.delete(name)}
   }
   toggle(!!q||expanded.has(name))
   for(const r of matches){
    const btn=button(body,'',()=>openStock(r.loc))
    btn.innerHTML='<span>'+esc(r.bin||'No bin')+'</span><b>'+units(r.qty)+'</b><i aria-hidden="true">›</i>'
    btn.setAttribute('aria-label',r.loc+' · '+units(r.qty))
   }
  }
  if(!root.childElementCount)root.textContent=q?'No matching locations.':'No stock locations yet.'
 }
 search.oninput=render;render()
}
