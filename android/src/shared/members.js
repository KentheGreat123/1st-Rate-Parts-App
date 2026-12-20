function givenLabel(person,people){
 const name=person.name||'Member'
 return people.filter(x=>x.name===person.name).length>1?name+' · '+person.id.slice(0,4):name
}
function choosePerson(form){
 const sel=form.elements.person
 const wrap=document.createElement('div')
 wrap.className='nameBubbles'
 const label=sel.closest('label')
 sel.hidden=true;sel.required=false;label.after(wrap)
 for(const member of toolState.team){
 const b=button(wrap,givenLabel(member,toolState.team),()=>{
 sel.value=member.id
 for(const other of wrap.children)other.setAttribute('aria-pressed',String(other===b))
 $('toolError').textContent=''
 })
 b.type='button';b.setAttribute('aria-pressed','false')
 }
 if(!wrap.children.length)wrap.textContent='No active members available.'
 const sync=()=>wrap.hidden=label.classList.contains('offStep')
 new MutationObserver(sync).observe(label,{attributes:true,attributeFilter:['class']})
 sync()
}
function serviceText(t){
 return [['inspection','Inspection'],['maintenance','Maintenance']].map(([key,name])=>{
 if(!t[key])return ''
 const day=new Date(t[key]+'T00:00:00'),now=new Date();now.setHours(0,0,0,0)
 return '<small class="'+(day<=now?'serviceDue':'')+'">'+name+' · '+toolDate(t[key])+(day<now?' · Overdue':day.getTime()===now.getTime()?' · Today':'')+'</small>'
 }).join('')
}
async function memberNames(){
 const root=hubTitle('Team members',['Admin',adminHQ]);tile(root,'＋ Add employee','Invite by email',()=>addEmployee());pendingStaff(root)
 try{
 const list=await hubCall({op:'directory'})
 if(!root.isConnected)return
 if(list.length>6)filterChoices(root,'Find a member');const team=bubbleGroup(root,'Members');for(const m of list)bubbleChoice(team,m.name,titles[m.role]+(list.some(y=>y.id!==m.id&&y.name===m.name)?' · '+m.email:''),()=>{
 const page=hubTitle('First name',['Members',memberNames])
 page.innerHTML='<small>'+esc(m.email)+'</small><form><label>First name<input maxlength="48" required></label><button class="primary">Save first name</button><small role="status"></small></form>'
 const form=page.querySelector('form'),input=form.querySelector('input')
 input.value=m.name
 form.onsubmit=async e=>{e.preventDefault();try{
 if(!(await hubCall({op:'name',peer:m.id,name:input.value.trim()}))?.saved)throw Error()
 if(page.isConnected){memberNames();verified()}hubBadge()
 }catch{form.lastChild.textContent='Check the name and connection.'}}
 })
 }catch{hubFail(root,memberNames)}
}
