function attachBook(part){
 if(data?.role!=='admin')return
 const f=$('addLine'),panel=document.createElement('article')
 panel.id='bookPanel'
 panel.innerHTML='<small>Housecall Pro Price Book</small><div id="bookInfo" role="status"></div>'
 $('rates').after(panel)
 const info=$('bookInfo')
 let seq=0,ready=false,busy=false
 function reset(){seq++;ready=false;info.replaceChildren()}
 for(const id of ['type','measure','unitCost','unitPrice'])$(id).addEventListener(id.startsWith('unit')?'input':'change',reset)
 function allow(){
  ready=true
  f.querySelector('.nextQ').hidden=false
 }
 function error(text,retry=true){
  info.textContent=text
  if(retry){
   const b=button(info,'Check again',()=>panel.start())
   b.type='button';b.className='link'
  }
 }
 panel.allowed=()=>ready
 panel.start=async()=>{
  if(busy||ready||$('type').value!=='standard')return
  f.querySelector('.nextQ').hidden=true
  const cost=centsOf($('unitCost').value),price=centsOf($('unitPrice').value),unit=$('measure').value
  if(cost===null||price===null||cost+price===0)return error('Go back to enter standard prices, or choose American Home Shield for a warranty part.',false)
  const request={sku:part.sku,name:part.description,cost,price,unit,ahs:false}
  const check=++seq
  info.textContent='Checking '+part.sku+'…'
  const current=()=>check===seq&&panel.isConnected
  try{
   const {data:r,error:failure}=await sb.functions.invoke('parts-pilot',{body:{...request,op:'priceReview'}})
   if(!current())return
   if(failure||!r)throw Error()
   if(r.error)return error(r.error)
   const known=r.same?request:r.current
  if(known)storePage('book:'+savedKey(part.sku),'Price Book',part.sku,part.description,{lines:[known.unit,Number.isSafeInteger(known.cost)?'Cost '+dollars(known.cost):'',Number.isSafeInteger(known.price)?'Retail '+dollars(known.price):''].filter(Boolean)})
  if(r.same){info.textContent='Already in the Price Book. Unit, cost and retail match.';allow();return}
   if(!r.ticket)throw Error()
   const old=r.current
   const amount=v=>Number.isSafeInteger(v)?dollars(v):'Not set'
   const show=(label,prior,next)=>'<p>'+label+' · '+(old?esc(prior)+' → ':'')+'<b>'+esc(next)+'</b></p>'
   info.innerHTML='<h3>'+(old?'Update this material?':'Where should we add it?')+'</h3><strong>'+esc(old?.name||r.newName||part.description)+'</strong><small>'+esc(part.sku)+(old?' · '+esc(old.category):'')+'</small>'+
     show('Unit',old?.unit||'Unspecified',unit)+show('Cost',amount(old?.cost),amount(cost))+show('Retail',amount(old?.price),amount(price))
   function commit(label,cat){
    const b=button(info,label,async()=>{
     if(!current()||busy||ready||!b.isConnected||panel.classList.contains('offStep'))return
     if($('type').value!=='standard'||unit!==$('measure').value||cost!==centsOf($('unitCost').value)||price!==centsOf($('unitPrice').value))return
     busy=true
     const cancel=sheet.oncancel
     sheet.oncancel=e=>e.preventDefault()
     const active=[...sheet.querySelectorAll('input,select,button')].filter(el=>!el.disabled)
     active.forEach(el=>el.disabled=true)
     b.textContent='Saving and verifying…'
     try{
      const result=await sb.functions.invoke('parts-pilot',{body:{...request,op:'priceSave',category:cat,ticket:r.ticket,confirmed:true}})
      if(!current())return
      if(result.error||!result.data)throw Error()
      if(!result.data.verified)return error(result.data.error||'Check the Price Book before trying again.')
      storePage('book:'+savedKey(part.sku),'Price Book',part.sku,part.description,{lines:[unit,'Cost '+dollars(cost),'Retail '+dollars(price)]})
      verified('Verified');info.textContent=old?'Verified in Housecall Pro · Prices updated.':'Verified in Housecall Pro · Material created.'
      allow()
     }catch{if(current())error('Save unconfirmed. Check the Price Book before continuing.')}
     finally{
      busy=false
      if(panel.isConnected){sheet.oncancel=cancel;active.forEach(el=>el.disabled=false)}
     }
    })
    b.type='button';b.className='primary'
   }
   if(old){
    commit('Update Price Book')
    if(!old.unit||['Unspecified',unit,...(unit==='foot'?['ft','feet']:['ea'])].map(x=>x.toLowerCase()).includes(old.unit.toLowerCase())){
     const skip=button(info,'Keep current prices',()=>{
      if(busy)return
      info.textContent='Price Book unchanged. This line uses the prices you entered.'
      allow()
     })
     skip.type='button';skip.className='link'
    }else info.insertAdjacentHTML('beforeend','<small>To keep the existing unit, go back and select it for this line.</small>')
   }else{
    if(!Array.isArray(r.cats)||!r.cats.length)return error('No Price Book category is available.')
    info.insertAdjacentHTML('beforeend','<small>Choose a category below to create this material in the shared Price Book.</small>')
    for(const cat of r.cats)commit('Create in '+cat.name,cat.id)
   }
  }catch{if(current())error('Could not check the Price Book. No changes made.')}
 }
}
