async function teamRoom(){
 if(!canAdjust())return
 const root=hubTitle('Team chat',['Inbox',inboxHQ])
 root.innerHTML='<small>Shared with active technicians, office staff and admins.</small><button type="button" class="link" hidden>Earlier messages</button><div class="threadHQ" role="log"></div><small role="status"></small><form><label>Message the team<textarea required maxlength="1500" rows="2" placeholder="Write a message"></textarea></label><button class="primary">Send to team</button><small role="status"></small></form>'
 const log=root.querySelector('.threadHQ'),older=root.querySelector('button'),form=root.querySelector('form'),field=form.querySelector('textarea'),send=form.querySelector('button'),status=form.querySelector('small'),notice=root.querySelector('[role=status]')
 const session=epoch,who=user.id,records=new Map()
 let loading=false,more=false,retry=null,repeat=false
 async function rpc(p){
  const x=await sb.rpc('parts_team_chat_v1',{p}).abortSignal(AbortSignal.timeout(13000))
  if(x.error||session!==epoch||who!==user?.id||!root.isConnected)throw Error()
  return x.data
 }
 async function refresh(previous=false){
  if(!root.isConnected||document.hidden)return
  if(loading){repeat=true;return}
  loading=true
  try{
   const before=previous?Math.min(...records.keys()):undefined
   const rows=await rpc({op:'read',before})
   if(!Array.isArray(rows))throw Error()
   notice.textContent=''
   if(previous||!records.size||rows.length===50&&!rows.some(x=>records.has(x.seq))){
    if(!previous)records.clear()
    more=rows.length===50
   }
   older.hidden=!more
   if(records.size&&rows.every(x=>records.has(x.seq)))return
   const h=log.scrollHeight,y=log.scrollTop,down=!records.size||h-y-log.clientHeight<45
   rows.forEach(x=>records.set(x.seq,x))
   log.replaceChildren()
   if(!records.size)log.textContent='No team messages yet.'
   for(const x of [...records.values()].sort((a,b)=>a.seq-b.seq)){
    const bubble=document.createElement('article'),meta=document.createElement('small')
    meta.textContent=(x.mine?'You':x.name||'Team member')+' · '+new Date(x.sent).toLocaleString()
    bubble.classList.toggle('mine',!!x.mine);bubble.append(meta,document.createTextNode(x.body));log.append(bubble)
   }
   log.scrollTop=previous?y+log.scrollHeight-h:down?log.scrollHeight:y
  }catch{notice.textContent='Unable to refresh. Check your connection.'}
  finally{loading=false;if(repeat){repeat=false;refresh()}}
 }
 older.onclick=()=>refresh(true)
 form.onsubmit=async e=>{
  e.preventDefault()
  const body=field.value.trim()
  if(!body||send.disabled)return
  if(retry?.body!==body)retry={op:'send',id:crypto.randomUUID(),body}
  send.disabled=field.disabled=true;status.textContent='Sending…'
  try{
   const ack=await rpc(retry)
   if(ack?.id!==retry.id)throw Error()
   retry=null;field.value='';status.textContent='Sent';log.scrollTop=log.scrollHeight;await refresh()
  }catch{status.textContent='Delivery unconfirmed. Retry here to avoid a duplicate.'}
  finally{send.disabled=field.disabled=false}
 }
 root.updateHQ=()=>refresh();const watch=setInterval(()=>{if(!root.isConnected||!sheet.open)clearInterval(watch);else refresh()},5000)
 notice.textContent='Loading messages…'
 await refresh()
}

$('speakHQ').onclick=()=>voiceHQ(homeModel)
