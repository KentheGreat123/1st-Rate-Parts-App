const catalogHQ=(()=>{
 const norm=x=>String(x||'').trim().toUpperCase().replace(/\s+/g,'')
 const adapters=[{name:'Whirlpool',lookup:key=>[whirlpoolHQ].filter(c=>key.length>=5&&c.model.number.startsWith(key))}]
 const selected=new Map()
 let current=null,book=null,position=null,ticket=0
 const errors={401:'Sign in again to access this catalog.',403:'This account has no catalog access.',429:'The provider is busy. Try again later.'}
 function reset(){ticket++;book?.dispose();book=null;current=null;position=null;selected.clear()}
 function root(title,back){
  const r=hubTitle(title,back);r.className='catalogHQ'
  return r
 }
 async function lookup(raw,otherwise=()=>repairHQ(raw),page){
  const key=norm(raw),n=++ticket
  if(!key||key.length>64)return otherwise()
  const results=[],warnings=[]
  for(const provider of adapters){
   try{results.push(...await provider.lookup(key))}catch(e){warnings.push(errors[e.status]||provider.name+' unavailable.')}
  }
  if(ticket!==n||!data)return
  const exact=results.filter(c=>norm(c.model.number)===key)
  if(exact.length===1){
   if(current!==exact[0]){reset();current=exact[0]}
   if(page&&current.diagrams.some(d=>d.page===page))return view(current.diagrams.find(d=>d.page===page))
   return grid()
  }
  if(!results.length&&!warnings.length){
   await otherwise()
   if($('repairForm'))$('repairForm').insertAdjacentHTML('beforebegin','<small>No verified breakdown for this exact model. Search repair history below.</small>')
   return
  }
  const r=root('Confirm the model')
  r.textContent=warnings.join(' ')||'Choose the exact number printed on the appliance.'
  for(const c of exact.length?exact:results)tile(r,c.model.number,c.model.brand+' · '+c.model.type,()=>{reset();current=c;grid()})
  hqBtn('Search repair history',otherwise)
 }
 function grid(){
  const {model,diagrams,images}=current
  position={number:model.number}
  const r=root(model.number);chipHint(sheet.querySelector("h2"),null,model.number);const previous=sheet.querySelector('.row strong');const history=button(sheet,'Repair history',()=>repairHQ(model.number));history.className='link';previous.replaceWith(history)
  r.innerHTML='<small>'+esc(model.brand+' · '+model.type)+'</small><div class="assemblyGrid"></div>'
  for(const d of diagrams){
   const pic=book?.images.get(d.id)||images.get(d.id)
   const b=button(r.lastChild,'',()=>view(d))
   b.innerHTML=(pic?.thumb?'<img alt="" src="'+esc(pic.thumb)+'">':'<span class="pageRef">PDF · '+d.page+'<small>Image unavailable</small></span>')+'<strong>'+esc(d.name)+'</strong>'
  }
 }
 function attach(container,d){
  const input=document.createElement('input');input.type='file';input.accept='application/pdf';input.hidden=true
  const status=document.createElement('small');status.setAttribute('role','status')
  status.textContent='Open an authorized copy of W10832209 Rev. A on this device. The PDF stays in memory until sign-out or restart.'
  container.append(status,input)
  const choose=button(container,'Open Whirlpool PDF',()=>input.click())
  input.onchange=async()=>{
   if(!input.files.length)return
   const n=++ticket;choose.disabled=true;status.textContent='Checking model and assembly pages…'
   try{
    if(!window.readServiceBook)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='diagram-pdf.js';script.onload=resolve;script.onerror=reject;document.head.append(script)})
    const next=await window.readServiceBook(input.files[0],current)
    if(n!==ticket||!container.isConnected){next.dispose();return}
    book?.dispose();book=next;view(d)
   }catch(e){status.textContent=/^(Choose|Use the|Page |PDF reader)/.test(e.message)?e.message:'Cannot verify this file. Choose an unlocked original Whirlpool PDF with searchable text.'}
   finally{input.value='';choose.disabled=false}
  }
 }
 function transform(stage,layer){
  const points=new Map()
  let scale=1,x=0,y=0
  function draw(){
   const bound=(v,size)=>Math.min(size*(scale-1)/2,Math.max(-size*(scale-1)/2,v))
   x=bound(x,stage.clientWidth);y=bound(y,stage.clientHeight)
   layer.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
  }
  function zoom(f,cx=0,cy=0){
   const next=Math.max(1,Math.min(8,scale*f))
   x=cx+(x-cx)*next/scale;y=cy+(y-cy)*next/scale;scale=next;draw()
  }
  stage.onpointerdown=e=>{if(e.target.closest('button'))return;stage.setPointerCapture(e.pointerId);points.set(e.pointerId,e)}
  stage.onpointermove=e=>{
   const prev=points.get(e.pointerId);if(!prev)return
   const other=[...points.values()].find(p=>p!==prev)
   if(other){
    const dist=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY)),rect=stage.getBoundingClientRect()
    zoom(dist(e)/dist(prev),other.clientX-rect.left-rect.width/2,other.clientY-rect.top-rect.height/2)
   }else{x+=e.clientX-prev.clientX;y+=e.clientY-prev.clientY;draw()}
   points.set(e.pointerId,e)
  }
  stage.onpointercancel=stage.onlostpointercapture=stage.onpointerup=e=>points.delete(e.pointerId)
  stage.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.8:1.25)}
  stage.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();x+=({ArrowLeft:50,ArrowRight:-50})[e.key]||0;y+=({ArrowUp:50,ArrowDown:-50})[e.key]||0;draw()}
  return zoom
 }
 function view(d){
  const {model,parts}=current
  position={number:model.number,page:d.page}
  const r=root(d.name,['Diagrams',grid])
  r.innerHTML='<small>'+esc(model.number+' · '+model.source.id+' · p. '+d.page)+'</small><div class="drawingSplit"><div><div class="drawingStage" tabindex="0"><div class="paper"></div></div><div class="drawingBar"></div></div><details class="refList" open><summary>Assembly parts</summary><input type="search" aria-label="Find a reference or part" placeholder="Reference, part number or name"><div class="refRows"></div></details></div>'
  const stage=r.querySelector('.drawingStage'),layer=stage.firstChild,bar=r.querySelector('.drawingBar'),list=r.querySelector('.refRows'),query=r.querySelector('input'),details=r.querySelector('details')
  const review=button(r,'',()=>basket(d));review.className='primary'
  const refresh=()=>{review.hidden=!selected.size;review.textContent='Review selected ('+selected.size+')'}
  refresh()
  const image=book?.images.get(d.id)||current.images.get(d.id)
  const refs=d.verified?d.refs.filter(row=>parts.has(row.sku)):[]
  const pins=[]
  function highlight(ref){
   for(const el of [...list.children,...pins])el.classList.toggle('marked',el.dataset.ref===ref)
  }
  function filter(){
   list.replaceChildren()
   const q=norm(query.value)
   for(const row of refs){
    const p=parts.get(row.sku)
    if(q&&!(row.ref===q||(!/^\d{1,3}$/.test(q)&&norm(p.sku+' '+p.description).includes(q))))continue
    const b=button(list,'',()=>{
     if(selected.has(p.sku))selected.delete(p.sku);else selected.set(p.sku,p)
     b.setAttribute('aria-pressed',String(selected.has(p.sku)));highlight(row.ref);refresh()
    })
    b.dataset.ref=row.ref;b.setAttribute('aria-pressed',String(selected.has(p.sku)))
    b.innerHTML='<b>'+esc(row.ref)+'</b><span>'+esc(p.description)+'<small>'+esc(p.sku)+'</small></span>'
   }
   if(!list.children.length)list.textContent=refs.length?'No matching reference.':'No verified parts list for this diagram.'
  }
  query.oninput=filter;filter()
  const fail=()=>{stage.replaceChildren();stage.classList.add('noDrawing');bar.replaceChildren();attach(stage,d)}
  if(!image)return fail()
  details.open=innerWidth>=760
  const zoom=transform(stage,layer)
  for(const [text,f] of [['−',.75],['Fit',.01],['+',1.5]])button(bar,text,()=>zoom(f))
  const full=button(bar,'Full screen',()=>{const on=r.classList.toggle('wideDrawing');full.textContent=on?'Exit':'Full screen';if(on)details.open=false;sheet.scrollTop=0})
  image.render(2600).then(canvas=>{
   if(!layer.isConnected)return
   layer.append(canvas);layer.style.aspectRatio=canvas.width+'/'+canvas.height
   for(const row of refs){
    if(![row.x,row.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))continue
    const pin=button(layer,row.ref,()=>{details.open=true;query.value=row.ref;filter();highlight(row.ref);list.scrollTop=0})
    pin.className='refPin';pin.dataset.ref=row.ref;pin.style.left=row.x*100+'%';pin.style.top=row.y*100+'%';pins.push(pin)
   }
  }).catch(fail)
 }
 function basket(d){
  const r=root('Selected parts',['Assembly',()=>view(d)])
  r.innerHTML='<small>Original service numbers. Confirm current replacements and availability before ordering.</small>'
  for(const p of selected.values()){
   const group=document.createElement('article');r.append(group)
   group.innerHTML='<strong>'+esc(p.description)+'</strong><small>'+esc(p.sku)+'</small>'
   if(p.image?.startsWith('data:image/')){const img=document.createElement('img');img.src=p.image;img.alt=p.description;group.append(img)}
   const links=current.replacements.get(p.sku)
   if(links)for(const link of links){const text=document.createElement('small');text.textContent=link.type+' · '+link.sku;group.append(text)}
   if(p.discontinued)group.insertAdjacentHTML('beforeend','<small>Discontinued</small>')
   const actions=bubbleGroup(group,'')
   bubbleChoice(actions,'Part details','History & stock',()=>partHistory(p))
   bubbleChoice(actions,'Suppliers','Prices & stock',()=>offers(d,p))
   if(canAdjust()&&!p.discontinued)bubbleChoice(actions,'Parts request','Review order',()=>hqOpen(()=>hqCreate('Order',{...p,model:current.model.number})))
   if(data.role==='admin'&&!p.discontinued)bubbleChoice(actions,'Add to cart','Set cost & retail',()=>partView({...p,model:current.model.number}))
   bubbleChoice(actions,'Add to job','Live writes off',()=>{const page=root('Add to job',['Selected parts',()=>basket(d)]);page.textContent='Job submissions are disabled. Only estimate 1614 is enabled for live material additions.';if(data.role==='admin')hqBtn('Prepare material',()=>partView({...p,model:current.model.number}))})
   button(group,'Remove',()=>{selected.delete(p.sku);if(selected.size)basket(d);else view(d)}).className='link'
  }
 }
 function offers(d,p){
  const r=root(p.sku,['Selected parts',()=>basket(d)])
  const rows=(current.offers.get(p.sku)||[]).filter(x=>Date.parse(x.expires)>Date.now())
  r.textContent=rows.length?'Supplier pricing & availability':'No verified prices or availability. Supplier checks are manual.'
  for(const x of rows)tile(r,x.supplier,[x.availability||'Unknown',x.cost!=null?'Cost '+dollars(x.cost):'',x.list!=null?'List '+dollars(x.list):'',x.checkedAt].filter(Boolean).join(' '),()=>partHistory(p))
  if(linksEnabled()||marEnabled())hqBtn('Check supplier websites ↗',()=>homeLinks(p.sku,false))
 }
 return {lookup,reset,norm,register:a=>adapters.push(a),position:()=>$('hubBody')?.classList.contains('catalogHQ')&&sheet.open?position:null,resume:v=>lookup(v.number,()=>{},v.page),back:()=>{if(!$('hubBody')?.classList.contains('catalogHQ')||!sheet.open)return false;const b=sheet.querySelector('.assemblyGrid')?null:sheet.querySelector('.row .link');if(b)b.click();else closeSheet();return true}}
})()
