function messageSelf(){threadHQ({id:user.id,name:'Message myself'})}
async function composeHQ(){
 const root=hubTitle('New message',['Inbox',inboxHQ])
 if(!canAdjust()){root.textContent='Your account has read-only access.';return}
 root.innerHTML='<h3>Who is this for?</h3><div class="nameBubbles" id="recipients"></div><small id="pickStatus">Loading team…</small>'
 const group=$('recipients'),status=$('pickStatus')
 button(group,'Team chat',teamRoom);button(group,'Message myself',messageSelf)
 try{
 const list=await hubCall({op:'contacts'})
 if(!root.isConnected)return
 for(const person of list)button(group,givenLabel(person,list),()=>threadHQ(person))
 status.textContent=list.length?'Choose a name to write a message.':'You’re the only active member. You can save a private message to yourself now. Other people appear here after their HQ accounts are activated.'
 if(!list.length&&data.role==='admin')tile(root,'Team members','Review active accounts',memberNames)
 }catch{hubFail(status,composeHQ)}
}
async function inboxHQ(){
 const root=hubTitle('Inbox')
 if(canAdjust()){const b=button(root,'＋ New message',composeHQ);b.id='newMessage';b.className='primary'}
 if(canAdjust())tile(root,'Team chat','Shared conversation · all active staff',teamRoom);const people=document.createElement('div');root.append(people)
 people.textContent='Loading conversations…'
 if(canAdjust())tile(root,'Message myself','Private notes saved to your account',messageSelf)
 tile(root,'Notifications','My alerts & reminders',myAlerts)
 tile(root,'Requests & tasks','Review current work',()=>hqOpen())
 let last=''
 const refresh=async()=>{
 try{
 const list=await hubCall({op:'contacts'})
 if(!root.isConnected||JSON.stringify(list)===last)return
 last=JSON.stringify(list)
 people.innerHTML='<h3>Conversations</h3>'
 if(!list.some(x=>x.last))people.append(list.length?'No conversations yet. Choose New message to start.':'No other active team members yet.')
 for(const person of list.filter(x=>x.last).sort((a,b)=>String(b.last).localeCompare(String(a.last))))tile(people,givenLabel(person,list),person.unread?person.unread+' unread':new Date(person.last).toLocaleString(),()=>threadHQ(person))
 }catch{hubFail(people,inboxHQ)}
 }
 root.updateHQ=refresh;await refresh()
}

async function threadHQ(person,offset=0){
 const root=hubTitle(person.name,['Inbox',inboxHQ]),peer=person.id
 try{
 const rows=await hubCall({op:'thread',peer,offset})
 if(!root.isConnected)return
 if(rows.length===50)button(root,'Older messages',()=>threadHQ(person,offset+50))
 if(offset)button(root,'Newer messages',()=>threadHQ(person,offset-50))
 const log=document.createElement('div');root.append(log);log.className='threadHQ'
 if(!rows.length)log.textContent=peer===user.id?'Only you can see these notes.':'No messages yet.'
 for(const x of rows){const bubble=document.createElement('article');log.append(bubble)
 bubble.innerHTML='<small>'+esc(x.mine?'You':person.name)+' · '+new Date(x.sent).toLocaleString()+'</small>'+esc(x.body)}
 log.scrollTop=log.scrollHeight
 if(!offset){
 let loading=false,latest=rows.at(-1)?.id
 const updateThread=async()=>{
 if(loading||!root.isConnected)return
 loading=true
 try{
 const fresh=await hubCall({op:'thread',peer})
 if(!root.isConnected||!fresh.length||latest===fresh.at(-1).id)return
 const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<40
 const pos=log.scrollTop
 log.replaceChildren()
 for(const x of fresh){const bubble=document.createElement('article');log.append(bubble)
 bubble.innerHTML='<small>'+esc(x.mine?'You':person.name)+' · '+new Date(x.sent).toLocaleString()+'</small>'+esc(x.body)}
 latest=fresh.at(-1).id
 log.scrollTop=nearBottom?log.scrollHeight:pos
 const ids=fresh.filter(x=>!x.mine).map(x=>x.id)
 if(ids.length)await hubCall({op:'seen',peer,ids})
 }catch{}finally{loading=false}
 }
 root.updateHQ=updateThread
 }
 button(root,'Refresh messages',()=>root.updateHQ?root.updateHQ():threadHQ(person))
 if(canAdjust()){
 const form=document.createElement('form');root.append(form)
 form.innerHTML='<label>Message<textarea maxlength="1500" required rows="3"></textarea></label><button class="primary">Send message</button><small role="status"></small>'
 if(peer===user.id)form.querySelector('button').textContent='Save private message'
 form.onsubmit=async e=>{e.preventDefault();const body=form.querySelector('textarea').value.trim(),send=form.querySelector('button')
 if(!body||send.disabled)return
 send.disabled=true
 try{const res=await hubCall({op:'send',peer,id:crypto.randomUUID(),body});if(!res?.sent)throw Error()
 if(root.isConnected){threadHQ(person);verified(peer===user.id?'Saved':'Sent')}}catch{form.lastChild.textContent='Send unconfirmed. Refresh messages before trying again.'}}
 }
 const ids=rows.filter(x=>!x.mine).map(x=>x.id)
 if(ids.length)hubCall({op:'seen',peer,ids}).then(hubBadge).catch(()=>{})
 }catch{hubFail(root,()=>threadHQ(person))}
}
