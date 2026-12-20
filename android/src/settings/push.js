// Register only after opt-in. The Android client configuration is returned at runtime.
const pushHQ=(()=>{
 const bridge=window.HQDelivery
 let active='',busy=false,status='Off',retry=0,waiting
 const report=text=>{status=text;const el=$('pushStatus');if(el)el.textContent=text}
 window.hqToken=(id,token)=>{if(waiting?.id===id)waiting.finish(token)}
 window.hqPermissionChanged=()=>sync(true)
 async function stop(){
  active='';retry=0
  if(!bridge)return
  bridge.stop()
  if(waiting)waiting.finish('')
  try{await sb.rpc('hq_device',{device_id:bridge.device(),registration:null}).abortSignal(AbortSignal.timeout(3000))}catch{}
 }
 async function sync(force=false){
  if(!user||!optionsHQ||!bridge||busy)return
  const who=user.id,session=epoch
  if(!meHQ().push||optionsHQ.team.notify===false){
   if(active||force)await stop()
   report('Push is off.');return
  }
  if(!bridge.allowed()){report('Allow HQ notifications in Android settings.');return}
  if(!force&&Date.now()<retry&&!(active===who&&bridge.needsRefresh()))return
  busy=true;retry=Date.now()+60000
  report('Connecting to phone alerts…')
  try{
   const {data:config,error}=await sb.functions.invoke('hq-push',{body:{op:'config'}})
   if(error||!config?.appId||session!==epoch)throw Error()
   const token=await new Promise(resolve=>{
    const id=crypto.randomUUID()
    const timer=setTimeout(()=>window.hqToken(id,''),20000)
    waiting={id,finish:t=>{clearTimeout(timer);waiting=null;resolve(t)}}
    bridge.enroll(JSON.stringify(config),who,id)
   })
   if(!token||session!==epoch||!meHQ().push||!bridge.allowed())throw Error()
   const result=await sb.rpc('hq_device',{device_id:bridge.device(),registration:token}).abortSignal(AbortSignal.timeout(9000))
   if(result.data!==true||result.error||session!==epoch)throw Error()
   bridge.registered(token);active=who;retry=Date.now()+3600000;report('Registered for push on this phone.')
  }catch{active='';if(session===epoch)report('Phone registration unavailable. Check your connection or contact the office.')}
  finally{busy=false}
 }
 function controls(root,p){
  const toggle=settingToggle(root,'Push when HQ is closed',p,'push',false)
  const panel=document.createElement('article');root.append(panel)
  for(const [key,label] of Object.entries({low:'Stock below minimum',chat:'Team chat and direct messages',assignment:'Assigned tasks',tool:'Tools due back'}))settingToggle(panel,label,p,'push_'+key)
  const note=document.createElement('small');note.id='pushStatus';note.setAttribute('role','status')
  note.textContent=bridge?status:'Push requires the updated Android app.'
  panel.append(note)
  const retryButton=button(panel,'Check phone connection',()=>{
   if(!bridge)return
   if(!bridge.allowed())window.PartsShortcut?.command('notifications')
   if(meHQ().push)sync(true);else report('Save preferences to connect this phone.')
  })
  retryButton.className='link'
  const render=()=>panel.hidden=!toggle.checked
  render()
  toggle.addEventListener('change',()=>{render();if(toggle.checked)window.PartsShortcut?.command('notifications')})
 }
 return {sync,stop,controls}
})()
