function jobSymptom(item,target,done,back){
 const model=()=>askModelHQ(item,symptom,back||(()=>item.direct?askNumber(item,'jobs'):choose(item)))
 const symptom=()=>symptomStep(item,target,()=>resultHQ(item,done,symptom),model)
 model()
}
const symptomKey=x=>String(x).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
function rankedHQ(rows,terms){
 const groups=new Map()
 for(const x of rows){
 const key=symptomKey(x.symptom)
 if(!terms.some(t=>(' '+key+' ').includes(' '+t+' ')))continue
 if(!groups.has(x.sku))groups.set(x.sku,{sku:x.sku,name:x.description,jobs:new Map(),hits:new Set()})
 const g=groups.get(x.sku)
 if(!g.jobs.has(x.job_id))g.jobs.set(x.job_id,[])
 g.jobs.get(x.job_id).push(x)
 if(x.outcome==='fixed')for(const t of terms)if((' '+key+' ').includes(' '+t+' '))g.hits.add(t)
 }
 const out=[...groups.values()]
 for(const g of out){
 g.fixed=0;g.failed=0
 for(const job of g.jobs.values()){
 if(job.some(x=>x.outcome==='fixed'))g.fixed++
 else if(job.some(x=>x.outcome==='failed'))g.failed++
 }
 g.score=g.fixed?g.fixed/(g.fixed+g.failed+2):0
 }
 return out.sort((a,b)=>b.hits.size-a.hits.size||b.score-a.score||b.fixed-a.fixed||a.failed-b.failed||a.sku.localeCompare(b.sku))
}
async function repairHQ(code,hits=[],prefill=''){
 const root=hubTitle(code)
 chipHint(sheet.querySelector('h2'),null,code)
 const area=document.createElement('div');root.append(area)
 area.textContent='Checking repair history…'
 if(linksEnabled())hqBtn('Encompass website · diagrams ↗',()=>homeLinks(code,true))
 if(hits.length)hqBtn('Catalog matches · '+hits.length,()=>{hubTitle(code,['Symptoms',()=>repairHQ(code,hits)]);for(const c of hits)hqBtn(c.sku+' · '+c.details.name,()=>homePart({sku:c.sku,description:c.details.name}))})
 let rows
 try{rows=await historyCall({op:'model',model:code});if(!Array.isArray(rows))throw Error()}
 catch{hubFail(area,()=>repairHQ(code,hits));return}
 if(!root.isConnected)return
 area.innerHTML='<form id="repairForm"><label>What are the symptoms?<input maxlength="240" id="repairInput" placeholder="No heat, loud noise"></label><small>Choose one or more, or separate with commas.</small><div id="repairChoices" class="nameBubbles"></div><button class="primary">Find likely parts</button></form><div id="ranked"></div>'
 const input=$('repairInput'),box=$('ranked'),choices=$('repairChoices')
 input.value=prefill
 const terms=()=>[...new Set(input.value.split(/[,;]+/).map(symptomKey).filter(Boolean))]
 const options=new Map()
 for(const row of rows)for(const token of row.symptom.split(/[,;]+/))if(symptomKey(token))options.set(symptomKey(token),token.trim())
 for(const [key,label] of options){
 const b=button(choices,label,()=>{
 const values=input.value.split(/[,;]+/).map(x=>x.trim()).filter(Boolean)
 input.value=(terms().includes(key)?values.filter(x=>symptomKey(x)!==key):[...values,label]).join(', ')
 update()})
 b.type='button';b.dataset.key=key}
 function update(){
 for(const el of choices.children)el.setAttribute('aria-pressed',String(terms().includes(el.dataset.key)))
 box.textContent=rows.length?'':'No repairs recorded for this exact model yet. Record a job with its model and symptom to start building history.'
 }
 update();input.oninput=update
 $('repairForm').onsubmit=e=>{
 e.preventDefault();input.blur();update()
 if(!terms().length){box.textContent='Choose or enter a symptom.';return}
 const ranked=rankedHQ(rows,terms())
 if(!ranked.length){box.textContent='No matching job history. Check the model and symptom wording.';return}
 $('repairForm').hidden=true
 const change=button(box,'Edit symptoms',()=>{box.replaceChildren();$('repairForm').hidden=false;sheet.scrollTop=0})
 change.className='link'
 const heading=document.createElement('p');heading.textContent=input.value;box.append(heading)
 sheet.scrollTop=0
 const summary=document.createElement('div');box.append(summary)
 summary.innerHTML='<h3>'+(ranked[0].fixed?'Most likely parts':'No confirmed fixes')+'</h3><small>Based on your jobs for this exact model. Parts covering more symptoms rank first, then those with stronger repair results. A part used is not proof of a fix.</small>'
 for(const g of ranked){
 const el=document.createElement('article');box.append(el)
 el.innerHTML='<strong>'+esc(g.sku+' · '+g.name)+'</strong><p>'+g.fixed+' confirmed · '+g.failed+' unsuccessful · '+(g.jobs.size-g.failed-g.fixed)+' unknown</p>'
 const jobs=document.createElement('details');el.append(jobs)
 jobs.innerHTML='<summary>Prior jobs ('+g.jobs.size+')</summary>'
 for(const job of g.jobs.values()){
 const j=document.createElement('p');j.textContent='Job #'+job[0].job_number+' · '+new Date(job[0].stamp).toLocaleDateString()
 for(const x of job){const line=document.createElement('small');line.textContent=x.symptom+' · '+outcomes[x.outcome];j.append(line)}
 jobs.append(j)}
 button(el,'Part history',()=>partHistory({sku:g.sku,description:g.name}))
 button(el,'Open part',()=>homePart({sku:g.sku,description:g.name,model:code}))
 }
 sheet.scrollTop=0
 }
}


function symptomStep(item,target,done,back){
 paint('<small>Job #'+esc(target.number)+' · '+esc(item.sku)+'</small><h2>What was the symptom?</h2><form id="symForm"><label>Symptom<input required maxlength="120" autocomplete="off" id="sym" placeholder="e.g. Dryer won’t heat"></label><div id="suggestions">Loading symptoms…</div><button class="primary">Next</button><button type="button" class="link" id="symBack">Back</button></form>')
 const field=$('sym'),box=$('suggestions'),form=$('symForm')
 field.value=item.symptom||''
 $('symBack').onclick=back||(()=>item.direct?askNumber(item,'jobs'):choose(item))
 form.onsubmit=e=>{
  e.preventDefault()
  const value=field.value.trim().replace(/\s+/g,' ')
  if(!value){field.setCustomValidity('Enter or choose a symptom.');field.reportValidity();return}
  item.symptom=value;item.useId=crypto.randomUUID();item.useJob=target.id
  done()
 }
 let labels=[],limit=10
 function draw(){
  box.replaceChildren()
  const q=field.value.trim().toLowerCase(),matches=labels.filter(x=>x.toLowerCase().includes(q))
  for(const label of matches.slice(0,limit)){
   const b=button(box,label,()=>{field.value=label;field.setCustomValidity('');form.requestSubmit()})
   b.type='button';b.className='symChip'
  }
  if(matches.length>limit)button(box,'More symptoms',()=>{limit+=20;draw()}).type='button'
 }
 field.oninput=()=>{field.setCustomValidity('');limit=10;draw()}
 historyCall({op:'symptoms',sku:item.sku}).then(rows=>{labels=rows;draw()}).catch(()=>{box.textContent='Suggestions unavailable. Type a symptom above.'})
}
