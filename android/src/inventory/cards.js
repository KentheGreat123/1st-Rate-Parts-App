const pinIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>'
let openSku=null,showEmpty=false
function stockCard(g,index){
 const card=document.createElement('article')
 card.className='stockcard'+(g.qty?'':' emptyQty')
 const top=button(card,'',()=>data.role==='admin'?partView(g.rows[0]):stockLocations(g.rows[0]))
 top.className='item'
 top.innerHTML=boxIcon+'<span class="partTitle"><strong>'+esc(g.sku)+'</strong><span class="name">'+esc(g.description)+'</span></span><span class="qtyTag">'+(g.qty?g.qty+' in stock':'Out of stock')+'</span>'
 const full=g.rows.filter(x=>x.qty>0),empty=g.rows.filter(x=>!x.qty)
 const toggle=button(card,'',()=>setOpen(openSku!==g.sku))
 toggle.className='binToggle'
 toggle.innerHTML=pinIcon+'<span>'+(full.length?full.length+' stocked location'+(full.length===1?'':'s'):empty.length+' empty location'+(empty.length===1?'':'s'))+'</span><i></i>'
 const shell=document.createElement('div')
 shell.className='binShell';shell.id='stockBins'+index
 toggle.setAttribute('aria-controls',shell.id)
 toggle.setAttribute('aria-expanded','false')
 shell.inert=true
 card.append(shell)
 function fill(){
  const inner=document.createElement('div')
  shell.append(inner)
  const grid=document.createElement('div')
  grid.className='binGrid'
  inner.append(grid)
  grid.innerHTML='<div class="binLine labels"><span>Location</span><span>Bin</span><span>Qty</span></div>'
  const rows=[]
  for(const row of [...full,...empty]){
   const cut=row.location.toUpperCase().indexOf(' · BIN ')
   const place=cut===-1?row.location:row.location.slice(0,cut)
   const bin=cut===-1?'—':row.location.slice(cut+7)
   const cell=canCreate()?button(grid,'',()=>stockForm(row)):document.createElement('div')
   cell.className='binLine'+(row.qty?'':' zeroRow')
   cell.innerHTML='<span>'+esc(place)+'</span><span>'+esc(bin)+(row.minimum?' · Min '+row.minimum:'')+'</span><b>'+row.qty+'</b>'
   if(canCreate())cell.setAttribute('aria-label','Adjust '+row.location+', '+row.qty+' on hand')
   else grid.append(cell)
   if(!row.qty)rows.push(cell)
  }
  if(empty.length&&full.length){
   const hide=button(grid,'',()=>{showEmpty=!showEmpty;update()})
   hide.className='emptyToggle'
   function update(){
    rows.forEach(el=>el.hidden=!showEmpty)
    hide.textContent=(showEmpty?'Hide':'Show')+' empty locations ('+empty.length+')'
    hide.setAttribute('aria-expanded',String(showEmpty))
   }
   update()
  }
  if(canCreate()){
   const actions=document.createElement('div')
   actions.className='binActions'
   inner.append(actions)
   button(actions,'Adjust stock',()=>g.rows.length===1?stockForm(g.rows[0]):stockLocations(g.rows[0]))
   if(full.length)button(actions,'Transfer stock',()=>transferStock(g))
   if(canCreate())button(inner,'Set minimum',()=>editMinimum(g)).className='link';}
  if(canAdjust()){button(inner,'Catalog & requests',()=>hqOpen(()=>hqPart(g.rows[0])))
  }
 }
 function setOpen(on,restore=false){
  if(on){
   if(!restore){
    $('list').querySelector('.binToggle[aria-expanded="true"]')?.click()
    showEmpty=false
   }
   openSku=g.sku
   if(!shell.children.length)fill()
   else if(shell.querySelector('.emptyToggle')){shell.replaceChildren();fill()}
  }else{openSku=null;showEmpty=false}
  shell.inert=!on
  toggle.setAttribute('aria-expanded',String(on))
  card.classList.toggle('unfold',on)
 }
 if(openSku===g.sku)setOpen(true,true)
 return card
}
