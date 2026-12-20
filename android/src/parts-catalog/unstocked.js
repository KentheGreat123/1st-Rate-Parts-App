for(const t of ['home','stock','historyTab','tools','moves','members','estimates','settings'])$(t).onclick=()=>workspaceMemory.switchTo(t);
$('search').oninput=render;$('add').onclick=()=>{
paint('<h2>Unstocked part</h2><form id="manual"><label>Part number<input id="sku" maxlength="64" required></label><label>Description<input id="descr" maxlength="140" required></label><button class="primary">Continue</button></form>')
$('sku').value=$('search').value.trim().slice(0,64);
const manual=$('manual'),first=$('sku'),second=$('descr'),next=manual.querySelector('button')
const scanEntry=setupReader(first,first.closest('label'))
manual.noValidate=true
const back=document.createElement('button')
back.type='button';back.className='link';back.textContent='Back';manual.append(back)
function step(two){
 endReader();scanEntry.box.hidden=true;first.closest('label').hidden=two;second.closest('label').hidden=!two;back.hidden=!two
 next.textContent=two?'Continue':'Next'
 const input=two?second:first
 input.setAttribute('enterkeyhint','next');if(!two){document.activeElement?.blur();scanEntry.begin();sheet.scrollTop=0}else input.focus()
}
back.onclick=()=>step(false)
step(false)
manual.addEventListener('submit',e=>{
 const f=back.hidden?first:second
 f.value=f.value.trim()
 if(!f.reportValidity()||back.hidden){
  e.preventDefault();e.stopImmediatePropagation()
  if(f.value&&f.validity.valid)step(true)
 }
},true)
$('manual').onsubmit=e=>{e.preventDefault();const sku=$('sku').value.trim(),description=$('descr').value.trim();if(sku&&description){rememberPart(sku,description);partView({sku,description})}}
};$('cancel').onclick=()=>$('modal').close();
