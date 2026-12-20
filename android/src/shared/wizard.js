// Keep the original form controls and submit handlers so answers survive Back.
function walk(form,pages,finish,anchor=form,summary=null){
 form.walkController?.abort()
 form.walkController=new AbortController()
 const listen={capture:true,signal:form.walkController.signal}
 const bar=document.createElement('div'),nav=document.createElement('div')
 bar.className='stepCount';bar.setAttribute('aria-live','polite')
 nav.className='walkNav'
 nav.innerHTML='<button type="button" class="link prevQ">Back</button><button type="button" class="primary nextQ">Next</button>'
 const prev=nav.firstChild,next=nav.lastChild
 anchor.prepend(bar);anchor.append(nav)
 let page=0
 const available=()=>pages.filter(p=>!p.when||p.when())
 function render(focus=true){
  const steps=available(),p=steps[page]
  for(const step of pages)for(const el of step.nodes)el.classList.toggle('offStep',step!==p)
  for(const el of finish)el.classList.toggle('offStep',!!p)
  bar.textContent=p?'Step '+(page+1)+' of '+(steps.length+1):'Review'
  prev.hidden=page===0
  next.hidden=!p
  next.textContent=p?.next||'Next'
  if(!p&&summary)summary()
  form.closest('dialog').scrollTop=0
  p?.start?.()
  const input=p?.field
  if(input)input.setAttribute('enterkeyhint','next')
  if(!p)document.activeElement?.blur?.()
  if(focus&&!p?.noFocus&&input&&liveScan?.field!==input&&!input.readOnly&&input.type!=='checkbox')input.focus()
 }
 function advance(){
  const p=available()[page]
  if(!p)return
  if(p.field){
   const f=p.field;if(f.name==='person'&&!f.value){$('toolError').textContent='Choose a team member.';return}
   if(f.required&&f.type==='text')f.value=f.value.trim()
   if(!f.reportValidity())return
  }
  if(p.go&&p.go()===false)return
  page++;render()
 }
 next.onclick=advance
 prev.onclick=()=>{if(page>0){page--;render()}}
 form.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'&&available()[page]){
   e.preventDefault();advance()
  }
 },listen)
 form.addEventListener('submit',e=>{
  if(available()[page]){e.preventDefault();e.stopImmediatePropagation();advance()}
 },listen)
 render(false)
 return {render}
}
function question(field){return {field,nodes:[field.closest('label')]}}
function simpleWalk(form){
 const fields=[...form.querySelectorAll('label input,label select')]
 if(fields.length<2)return
 const summary=document.createElement('article')
 const save=form.querySelector('button:not([type]),button[type=submit]')
 save.before(summary)
 walk(form,fields.map(question),[summary,save],form,()=>{
  summary.innerHTML=fields.map(f=>'<small>'+esc(f.closest('label').firstChild.textContent)+'</small><b>'+esc(f.selectedOptions?.[0]?.textContent||f.value||'—')+'</b>').join('')
 })
}
