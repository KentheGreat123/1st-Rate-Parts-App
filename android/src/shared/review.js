function hqReview(title,fields,d,make,after=hqBoard,i=0){
 const [key,label,opts,req]=fields[i]||[]
 if(key==='due')return taskCalendar(d,()=>hqReview(title,fields,d,make,after,i-1),()=>hqReview(title,fields,d,make,after,i+1))
 paint('<small>'+esc(title)+' · '+(key?'Step '+(i+1)+' of '+fields.length:'Review')+'</small><h2>'+esc(label||title)+'</h2><form id="hqForm">'+(key?(Array.isArray(opts)?'<select id="hqValue">'+opts.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>':'<input id="hqValue" maxlength="'+(key==='sku'?64:240)+'" '+(opts==='qty'?'type="number" min="1" max="99999" step="1"':'')+'>'):'<article>'+fields.map(([k,l])=>d[k]?'<small>'+esc(l)+'</small><strong>'+esc(d[k])+'</strong>':'').join('')+'</article><p>Shared in HQ. No supplier order, stock change or Housecall Pro update.</p>')+'<p id="hqError" role="alert"></p><button class="primary" id="hqNext">'+(key?'Next':'Save in HQ')+'</button></form>')
 const input=$('hqValue'),step=n=>hqReview(title,fields,d,make,after,n)
 if(key){input.setAttribute('aria-label',label);if(d[key]!=null)input.value=d[key];input.required=!!req;input.focus()}
 if(i)hqBtn('Back',()=>{if(input)d[key]=input.value;step(i-1)}).className='link'
 $('hqForm').onsubmit=e=>{e.preventDefault();if(!key)return hqSave(make(d),after)
 d[key]=input.value.trim()
 if(req&&!d[key]){$('hqError').textContent='Enter a value to continue.';return}
 if(key==='sku')d[key]=d[key].toUpperCase()
 step(i+1)}
}
async function hqSave(p,after=hqBoard){
 const seq=sequence,buttons=sheet.querySelectorAll('button:not(#done)')
 buttons.forEach(b=>b.disabled=true)
 let saved=false
 try{
 saved=(await hqRpc(p))?.saved===true
 if(seq!==sequence||!sheet.open)return
 if(!saved||!await hqSync(true))throw Error()
 if(seq===sequence&&sheet.open){after();verified()}
 }catch(e){
 if(seq!==sequence||!sheet.open)return
 if(!saved&&e.code==='P0001'&&$('hqError')){buttons.forEach(b=>b.disabled=false);$('hqError').textContent=e.message;return}
 paint('<h2>'+(saved?'Saved':'Check HQ before retrying')+'</h2><p>Refresh to see current records and permissions.</p>')
 hqBtn('Refresh HQ',()=>hqOpen())
 }
}
