function addEmployee(d={},i=0,origin=memberNames){
 if(data?.role!=='admin')return
 const root=hubTitle('Add employee',origin===adminHQ?['Admin',adminHQ]:['Team members',memberNames])
 const k=['name','email','role'][i]
 if(i===2){
 root.textContent='Choose access for '+d.name
 for(const role of ['technician','office','viewer'])tile(root,titles[role],role==='office'?'Manage inventory and tools':role==='viewer'?'View records':'Field work',()=>addEmployee({...d,role},3,origin))
 }else if(k){
 root.innerHTML='<form><label>'+(!i?'First name':'Work email')+'<input required maxlength="'+(!i?48:254)+'" type="'+(!i?'text':'email')+'"></label><button class="primary">Next</button></form>'
 const input=root.querySelector('input');input.value=d[k]||''
 root.firstChild.onsubmit=e=>{e.preventDefault();if(input.value.trim())addEmployee({...d,[k]:input.value.trim()},i+1,origin)}
 }else{
 root.innerHTML='<h3>'+esc(d.name)+' · '+titles[d.role]+'</h3><p>'+esc(d.email)+'</p><small>New users receive an invitation by email. Existing verified users can join on their next sign-in. Access expires if unused after 24 hours.</small>'
 const send=button(root,'Invite employee',async()=>{
 send.disabled=true
 try{
 const {data:v,error}=await sb.functions.invoke('hq-invite',{body:d})
 if(!root.isConnected)return
 if(error||!['sent','existing'].includes(v?.status))throw Error()
 root.textContent=v.status==='existing'?'Existing account approved. Sign in to HQ within 24 hours.':'Invitation sent. Copy the invitation link into Accept invitation on the HQ sign-in screen.'
 verified()
 }catch{if(root.isConnected)root.textContent='Invitation unconfirmed. Check Team members for an existing or pending account before retrying.'}
 });send.className='primary'
 }
 if(i)hqBtn('Back',()=>addEmployee(d,i-1,origin))
}
async function pendingStaff(root){
 try{
 const {data:rows,error}=await sb.rpc('parts_staff_v1',{p:{op:'list'}})
 if(error||!root.isConnected||!Array.isArray(rows))return
 for(const x of rows)tile(root,x.first_name+' · Pending',x.email+' · '+titles[x.access],()=>{
 const r=hubTitle('Cancel access?',['Team members',memberNames])
 r.textContent=x.email
 button(r,'Cancel invitation',async()=>{const res=await sb.rpc('parts_staff_v1',{p:{op:'cancel',email:x.email}});if(res.data?.ok)memberNames();else r.textContent='Could not confirm cancellation.'})
 })
 }catch{}
}
