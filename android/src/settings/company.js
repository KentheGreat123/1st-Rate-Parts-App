function hqSettings(origin){
 const p=hqPrefs(),edit=data.role==='admin'
 paint('<h2>HQ settings</h2><label>My van or location<select id="myVan"><option value="">Choose location</option>'+[...new Set(stockPlaces().map(x=>x.split(' · ')[0]))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label><small>Saved on this phone</small><h3>Team controls</h3><div id="hqChecks"></div><p id="hqError"></p>')
 if(origin===adminHQ){const back=button(sheet,'‹ Admin',adminHQ);back.className='link';sheet.querySelector('.row strong').replaceWith(back)}
 $('myVan').value=hqVan();$('myVan').onchange=e=>localStorage.setItem('hq.place.'+user.id,e.target.value)
 const rev=hqState.policy.rev
 for(const [key,label] of Object.entries(hqLabels)){
 const el=document.createElement('label');el.className='toggle';el.innerHTML='<input type="checkbox">'+esc(label)
 el.firstChild.checked=!!p[key];el.firstChild.disabled=!edit;el.firstChild.onchange=e=>p[key]=e.target.checked;$('hqChecks').append(el)}
 for(const [k,label] of Object.entries({vanMin:'Van default minimum',shopMin:'Shop default minimum',zips:'Run ZIP codes, comma separated',runner:'Default runner'})){
 const el=document.createElement('label');el.textContent=label;const input=document.createElement('input');el.append(input);input.value=p[k]||'';input.disabled=!edit;input.maxLength=240
 input.oninput=()=>{p[k]=input.value.trim();if(!p[k])delete p[k]};$('hqChecks').append(el)}
 if(edit)hqBtn('Save team settings',()=>hqSave({op:'prefs',rev,details:p})).className='primary'
 hqBtn('Work board',hqBoard)
}
