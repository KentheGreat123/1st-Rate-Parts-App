function chipPref(k,val){
 if(!user)return null
 const key='chip.'+user.id+'.'+k
 try{if(val!==undefined)localStorage.setItem(key,val);return localStorage.getItem(key)}catch{return null}
}
function showChip(){
 const b=$('chipGuide')
 b.hidden=$('app').hidden||!user||!data||chipPref('off')==='1'||browsingSaved
 b.classList.toggle('left',chipPref('side')==='left')
}
function chipHint(place,part,model){
 if(!place||chipPref('off')==='1')return
 const box=document.createElement('div')
 box.className='chipHint'
 const face=button(box,'',()=>{details.hidden=!details.hidden;face.setAttribute('aria-expanded',String(!details.hidden));chipPref('mini',details.hidden?'1':'0')})
 face.type='button';face.setAttribute('aria-label','Chip tips')
 const details=document.createElement('div')
 box.append(details);details.hidden=chipPref('mini')==='1'
 face.setAttribute('aria-expanded',String(!details.hidden))
 if(part){
  const stock=data.stock.filter(x=>x.sku===part.sku&&visibleStock(x)&&x.qty>0).sort((a,b)=>b.qty-a.qty)
  details.textContent=stock.length?'Most on hand · '+stock[0].location+' ('+stock[0].qty+')':'No available stock shown.'
  button(details,'Part history',()=>partHistory(part)).type='button'
 }else{
  details.textContent='Check past repairs for '+model+'.'
  button(details,'Find by symptom',()=>repairHQ(model)).type='button'
 }
 button(details,'Ask Chip',chipGuide).type='button'
 place.after(box)
}
function chipGuide(){
 if(!data||!user)return
 const root=hubTitle('Chip')
 root.innerHTML='<div class="chipHint"><span class="chipFace"></span><strong>What do you need?</strong></div><div class="chipVoice"></div><label>Where do I…<input id="chipSearch" type="search" placeholder="Try bins, chat or a tool"></label><div id="chipLinks"></div>'
 const voice=root.querySelector('.chipVoice')
 for(const model of [false,true])button(voice,model?'Say model number':'Say part number',()=>voiceHQ(model))
 const links=$('chipLinks'),find=$('chipSearch')
 const routes=[
 ['Find a part','scan barcode number lookup',()=>{hubGo('home');homeMode(false)}],
 ['Look up a model','symptoms repair diagrams scan number',()=>{hubGo('home');homeMode(true)}],
 ['Inventory','stock parts count vans bins',()=>hubGo('stock')],
 ['Tools','assign return maintenance inspection',()=>hubGo('tools')],
 ['Parts history','past jobs symptoms repair',()=>hubGo('historyTab')],
 ['Inbox','private messages notifications',inboxHQ],
 ['Shop','orders requests',()=>hqOpen(shopHQ)],
 ['Tasks','work board due dates',()=>hqOpen(()=>hqList('Task'))],
 ['Settings','preferences sounds accounts',()=>hubGo('settings')]]
 if(canAdjust())routes.unshift(['Team chat','group message everyone',teamRoom])
 if(canCreate())routes.push(['Trucks & bins','vans storage locations',placeList],['Admin','employees staff team',adminHQ])
 if(data.role==='admin')routes.push(['Estimates','housecall pro estimate search',()=>hubGo('estimates')])
 function draw(){
  links.replaceChildren()
  const q=find.value.toLowerCase().split(/\W+/).filter(w=>w.length>1&&!['how','where','can','the','do','my','to','is','find','open','get','go','me'].includes(w))
  for(const [label,words,fn] of routes)if(q.every(w=>(label+' '+words).toLowerCase().includes(w)))button(links,label,fn)
  if(!links.children.length)links.textContent='Try a shorter word like stock or chat.'
 }
 find.oninput=draw;draw()
 button(root,'Move Chip to the '+(chipPref('side')==='left'?'right':'left'),()=>{chipPref('side',chipPref('side')==='left'?'right':'left');showChip();closeSheet()}).className='link'
}
let speechTicket=null
function voiceHQ(model){
 if(speechTicket)return
 endReader()
 const root=hubTitle(model?'Say model number':'Say part number',['Chip',chipGuide])
 root.innerHTML='<p role="status">Listening…</p><label>Review number<input maxlength="64" autocapitalize="characters"></label>'
 const input=root.querySelector('input'),note=root.querySelector('p')
 const go=button(root,'Find',()=>{if(!input.value.trim())return;hubGo('home');homeMode(model);homeField.value=input.value.trim();homeFind()})
 go.className='primary';go.disabled=true
 input.oninput=()=>{go.disabled=!input.value.trim()}
 const retry=button(root,'Speak again',()=>voiceHQ(model));retry.disabled=true
 const token=crypto.randomUUID()
 speechTicket={root,input,note,go,retry,token,session:epoch}
 try{if(!window.HQVoice)throw Error();window.HQVoice.listen(token,model)}catch{window.hqSpeech(token,'','unavailable')}
}
window.hqSpeech=(token,raw,status)=>{
 const t=speechTicket
 if(!t||t.token!==token)return
 speechTicket=null
 if(!t.root.isConnected||t.session!==epoch)return
 const digits=['zero','one','two','three','four','five','six','seven','eight','nine']
 const s=String(raw||'').toLowerCase().replace(/\b(?:forward\s+)?slash\b/g,'/').replace(/\b(?:dash|hyphen)\b/g,'-').replace(/\b(?:zero|one|two|three|four|five|six|seven|eight|nine)\b/g,w=>digits.indexOf(w)).replace(/[\s,]+/g,'').toUpperCase()
 t.retry.disabled=false
 if(!t.input.value&&s.length<=64)t.input.value=s
 t.go.disabled=!t.input.value.trim()
 t.note.textContent=status==='unavailable'?'Voice unavailable. Type the number here.':s.length>64?'Too long. Try again or type the number.':s?'Check letters, zeros and slashes before searching.':'No speech captured. Try again or type the number.'
}
$('hubStatus').before($('chipGuide'));$('chipGuide').onclick=chipGuide
new MutationObserver(showChip).observe($('app'),{attributes:true,attributeFilter:['hidden']})
sheet.addEventListener('close',()=>{if(speechTicket&&!speechTicket.root.isConnected)speechTicket=null})
