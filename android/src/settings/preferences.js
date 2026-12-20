let optionsHQ=null,startApplied=false,prefBusy=false,activityTime=Date.now(),alertLast='',prefGeneration=0
const meHQ=()=>optionsHQ?.my||{}
function resetOptions(){
 optionsHQ=null;prefGeneration++;startApplied=prefBusy=false;alertLast='';activityTime=Date.now()
 $('quickHQ').hidden=true;$('floatHQ').hidden=true
}
async function prefsRPC(p){
 const who=user?.id,n=epoch
 const v=await sb.rpc('parts_preferences_v1',{p}).abortSignal(AbortSignal.timeout(14000))
 if(!who||who!==user?.id||n!==epoch||v.error||!v.data)throw v.error||Error()
 return v.data
}
async function loadOptions(force=false){
 if(!data||!user||prefBusy&&!force)return
 const ticket=++prefGeneration;prefBusy=true
 try{
 const v=await prefsRPC({op:'read'})
 if(ticket!==prefGeneration||!v.my||!v.team)return
 optionsHQ=v;applyOptions();pushHQ.sync();return true
 }catch{}finally{if(ticket===prefGeneration)prefBusy=false}
}
function optionActions(){
 return {Scan:()=>{hubGo('home');homeMode(false);if(liveScan?.field!==homeField)$('homeScan').click()},
 Messages:inboxHQ,Shop:()=>hqOpen(shopHQ),Tasks:()=>hqOpen(()=>hqList('Task')),Alerts:myAlerts,
 ...(data.role==='admin'?{Cart:showCart,'Housecall Pro':()=>hubGo('estimates')}:{})}
}
function applyOptions(){
 if(!data||!optionsHQ)return
 const p=meHQ(),acts=optionActions()
 for(const [id,key] of [['quickHQ','bar'],['floatHQ','fab']]){
 const b=$(id),action=p[key]
 b.hidden=!Object.hasOwn(acts,action)
 if(!b.hidden){b.onclick=acts[action];b.textContent=action;b.title=action}
 }
 if(!startApplied){
 startApplied=true;activityTime=Date.now()
 if(tab==='home'&&!sheet.open&&!$('modal').open&&!homeField.value&&!liveScan){
 if(['stock','tools','historyTab'].includes(p.start))$(p.start).click()
 else if(p.start==='model')homeMode(true)
 }
 }
 homeTiles()
 const a=alertEntries()
 const signature=a.map(x=>x[2]).join(';')
 const daily='dailyHQ.'+user.id,day=new Date().toDateString()
 if(signature&&signature!==alertLast&&p.phone&&optionsHQ.team.notify!==false){
 const digest=optionsHQ.team.digest||p.digest
 if(!digest||localStorage.getItem(daily)!==day){
 if(window.PartsShortcut?.alertHQ?.(a.length)&&digest)localStorage.setItem(daily,day)
 }
 }
 alertLast=signature
}
function alertEntries(){
 const p=meHQ(),a=[]
 if(!hqState||!data)return a
 if(p.messages!==false&&unreadHQ)a.push([unreadHQ+' unread messages',inboxHQ,'msg'+unreadHQ])
 if(p.low!==false){
 const groups=new Map()
 for(const x of hqAlerts()){
 if(!x.location)continue
 const van=hqBase(x)
 if(data.role==='admin'?(Array.isArray(p.watch)&&!p.watch.includes(van)):(hqVan()&&hqVan()!==van))continue
 if(!groups.has(van))groups.set(van,[])
 groups.get(van).push(x)
 }
 for(const [van,list] of groups)a.push([van+' · '+list.length+' below minimum',()=>hqAlertView(van),JSON.stringify([van,list.map(x=>[x.sku,x.location,x.qty,x.minimum])])])
 }
 for(const x of hqState.work){
 const kind=x.kind
 if(p[kind]===false)continue
 if(kind==='Task'&&!hqActive(x))continue
 if(kind==='Task'&&x.details.due&&new Date(x.details.due+'T00:00:00').getTime()>Date.now()+86400000)continue
 if(kind!=='Task'&&(x.actor!==user.id||Date.now()-Date.parse(x.stamp)>7*86400000))continue
 if(kind==='Task'&&x.actor!==user.id&&(x.details.assignee?x.details.assignee!==user.id:String(x.details.owner||'').toLowerCase()!==String($('user').dataset.first||'').toLowerCase()))continue
 a.push([kind+' · '+x.details.name+' · '+(x.details.due||x.stage),()=>hqList(hqActive(x)?kind:'Closed'),x.id+x.stage])
 }
 if(p.tools!==false)for(const x of optionsHQ?.dates||[])a.push([x.name+' · Due '+toolDate(x.due),()=>hubGo('tools'),x.tag+x.due])
 for(const x of optionsHQ?.usage||[])a.push([x.sku+' · '+x.jobs+' jobs in '+x.days+' days',()=>partHistory({sku:x.sku,description:hqCard(x.sku)?.details.name||data.stock.find(y=>y.sku===x.sku)?.description||x.sku}),x.sku+x.jobs])
 return a
}
function myAlerts(){
 if(!hqState)return hqOpen(myAlerts)
 const root=hubTitle('My alerts',['Inbox',inboxHQ]),rows=alertEntries()
 if(!rows.length)root.textContent='You’re all caught up.'
 for(const [label,fn] of rows)tile(root,label,'View details',fn)
 hqBtn('Notification settings',()=>optionPage('alerts'))
}
function settingSelect(root,label,state,k,opts){
 const wrap=document.createElement('label');wrap.textContent=label
 const sel=document.createElement('select');sel.id='pref_'+k
 for(const [value,title] of Object.entries(opts)){const option=document.createElement('option');option.value=value;option.textContent=title;sel.append(option)}
 sel.value=state[k]||'';sel.onchange=()=>state[k]=sel.value
 wrap.append(sel);root.append(wrap);return sel
}
function settingToggle(root,label,p,key,def=true){
 const wrap=document.createElement('label');wrap.className='toggle'
 const input=document.createElement('input');input.id='pref_'+key;input.type='checkbox';input.checked=p[key]??def;input.onchange=()=>p[key]=input.checked
 wrap.append(input,document.createTextNode(label));root.append(wrap);return input
}
function personalHQ(){
 const root=hubTitle('My settings')
 tile(root,'Home layout','Choose, arrange and resize cards',customHQ)
 tile(root,'Start screen & shortcuts','Bottom bar and movable shortcut',()=>optionPage('start'))
 tile(root,'Notifications','My van, orders, runs, tools, messages and tasks',()=>optionPage('alerts'))
 tile(root,'My van & tools','Choose your location and review equipment',()=>optionPage('van'))
 tile(root,'Confirmation feedback','Sound and checkmark',feedbackMenu)
 if(data.role==='admin')tile(root,'Shared rules','Alerts, usage, session and order settings',()=>optionPage('team'))
}
async function optionPage(mode,origin=personalHQ){
 const shared=mode==='team'
 const root=hubTitle(({team:'Shared rules',start:'Start & shortcuts',alerts:'My notifications',van:'My van & tools'})[mode],origin===adminHQ?['Admin',adminHQ]:['My settings',personalHQ])
 root.textContent='Loading…'
 const ok=await loadOptions(true)
 if(!root.isConnected)return
 if(!ok)return hubFail(root,()=>optionPage(mode))
 root.replaceChildren()
 const rev=shared?optionsHQ.version:optionsHQ.rev
 const p=JSON.parse(JSON.stringify(shared?optionsHQ.team:meHQ()))
 if(mode==='start'){
 settingSelect(root,'Open after sign-in',p,'start',{'':'Home · Part lookup',model:'Home · Model lookup',stock:'Inventory',tools:'Tools',historyTab:'Parts history'})
 const choices={'':'Off',...Object.fromEntries(Object.keys(optionActions()).map(x=>[x,x]))}
 const one=settingSelect(root,'Bottom shortcut',p,'bar',choices)
 const two=settingSelect(root,'Movable shortcut inside HQ',p,'fab',choices)
 for(const [a,b,key] of [[one,two,'fab'],[two,one,'bar']])a.addEventListener('change',()=>{if(a.value===b.value)p[key]=b.value=''})
 }else if(mode==='alerts'){
 for(const [k,title] of Object.entries({low:data.role==='admin'?'Below minimum by location':'Below minimum on my van',Order:'My supplier orders',Run:'Part runs to me',tools:'My tool dates within a week',messages:'Unread messages',Task:'My tasks due within a day'}))settingToggle(root,title,p,k)
 if(data.role==='admin'){
 const block=document.createElement('article');root.append(block)
 block.innerHTML='<strong>Locations to watch</strong><small>Each bin uses its own minimum. Zero turns off its alert.</small>'
 if(!hqPrefs().low)block.insertAdjacentHTML('beforeend','<p>Below-minimum alerts are off in Admin → Team controls.</p>')
 const all=settingToggle(block,'All locations, including new ones',{all:!Array.isArray(p.watch)},'all')
 const box=document.createElement('div');block.append(box)
 const places=[...new Set(stockPlaces().map(x=>x.split(' · ')[0]))]
 function render(){
 box.replaceChildren()
 if(all.checked){delete p.watch;return}
 p.watch=Array.isArray(p.watch)?p.watch.filter(x=>places.includes(x)):[]
 for(const [i,place] of places.entries()){
 const b=settingToggle(box,place,{},'van'+i,p.watch.includes(place))
 b.onchange=()=>{p.watch=p.watch.filter(x=>x!==place);if(b.checked)p.watch.push(place)}
 }
 }
 all.onchange=render;render()
 }
 pushHQ.controls(root,p)
 const phone=settingToggle(root,'Phone alerts while HQ is running',p,'phone',false)
 phone.addEventListener('change',()=>{if(phone.checked)window.PartsShortcut?.command('notifications')})
 settingToggle(root,'One daily summary while HQ is running',p,'digest',false)
 root.insertAdjacentHTML('beforeend','<small>See these in Inbox → Notifications. Phone alerts require notification permission and an active connection. Push uses separate categories above. Stock alerts follow your location settings.</small>')
 if(optionsHQ.team.notify===false)root.insertAdjacentHTML('beforeend','<small>The administrator has paused phone alerts.</small>')
 }else if(mode==='van'){
 p.van=hqVan()
 const sel=settingSelect(root,'Truck or location',p,'van',{'':'All locations',...Object.fromEntries(stockPlaces().map(x=>[x.split(' · ')[0],x.split(' · ')[0]]))})
 const bins=document.createElement('p');root.append(bins)
 const show=()=>{bins.textContent=sel.value?stockPlaces().filter(x=>x.startsWith(sel.value+' · ')).map(x=>x.split(' · ')[1]).join(' · ')||'No bins yet.':''}
 sel.addEventListener('change',show);show()
 if(canCreate())tile(root,'Manage trucks & bins','Add or rename locations',placeList)
 tile(root,'My equipment','Tools assigned to me or my location',myEquipment)
 }else{
 if(data.role!=='admin')return
 settingToggle(root,'Allow phone alerts for the team',p,'notify')
 settingToggle(root,'Limit in-app phone alerts to one daily summary',p,'digest',false)
 settingSelect(root,'Automatic sign-out',p,'idle',{'':'No timer',30:'30 minutes idle',240:'4 hours idle',shift:'End of shift · 7 pm local'})
 settingSelect(root,'Same-day run cutoff',p,'cutoff',{'':'None',12:'Noon',14:'2 pm',16:'4 pm'})
 const cap=document.createElement('label');cap.textContent='Flag orders above ($) for office review'
 cap.innerHTML+='<input id="orderCap" type="number" min="1" max="9999999" placeholder="No threshold">'
 root.append(cap);cap.lastChild.value=p.cap||'';cap.lastChild.oninput=e=>p.cap=e.target.value
 const rules=document.createElement('div');root.append(rules)
 p.usage=p.usage||[]
 function renderRules(){
 rules.innerHTML='<h3>Repeat-use alerts</h3><small>Count distinct jobs per part. Leave the part number blank to watch every part.</small>'
 for(const rule of p.usage){
 const row=document.createElement('article');rules.append(row)
 row.innerHTML='<label>Part number<input maxlength="64" placeholder="Any part"></label><label>Jobs<input type="number" min="1" max="9999"></label>'
 const [sku,times]=row.querySelectorAll('input')
 sku.value=rule.sku;times.value=rule.times;sku.oninput=()=>rule.sku=normal(sku.value);times.oninput=()=>rule.times=times.value
 settingSelect(row,'Within',rule,'days',{7:'7 days',14:'14 days',30:'30 days',60:'60 days',90:'90 days'})
 settingToggle(row,'Enabled',rule,'enabled')
 button(row,'Remove rule',()=>{p.usage=p.usage.filter(x=>x!==rule);renderRules()})
 }
 if(p.usage.length<20)button(rules,'＋ Add rule',()=>{p.usage.push({sku:'',times:'3',days:'30',enabled:true});renderRules()})
 }
 renderRules()
 }
 const err=document.createElement('p');err.setAttribute('role','alert');root.append(err)
 const save=hqBtn(shared?'Save team rules':'Save preferences',async()=>{
 if(mode==='alerts'&&p.low!==false&&p.watch?.length===0){err.textContent='Choose a location or turn off minimum alerts.';return}
 save.disabled=true
 try{
 const v=await prefsRPC({op:shared?'team':'personal',settings:p,rev})
 if(!v?.ok)throw Error()
 if(!root.isConnected)return
 if(mode==='van')localStorage.setItem('hq.place.'+user.id,p.van)
 optionsHQ[shared?'team':'my']=p;optionsHQ[shared?'version':'rev']=v.rev
 alertLast='';applyOptions();origin();verified();pushHQ.sync(true)
 }catch(e){if(root.isConnected){save.disabled=false;err.textContent=e.code==='P0001'?e.message:'Save unconfirmed. Reopen settings to check.'}}
 })
 save.className='primary'
}
