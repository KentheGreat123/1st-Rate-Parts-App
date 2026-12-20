function inviteToken(raw){
 const url=new URL(raw.trim())
 let value
 if(url.origin==='https://1stratehq.com'&&url.pathname==='/invite/'&&!url.search&&!url.username&&!url.password){
  value=/^#token=([A-Za-z0-9_-]{32,256})$/.exec(url.hash)?.[1]
 }else if(url.origin==='__HQ_ORIGIN__'&&url.pathname==='/auth/v1/verify'&&url.searchParams.get('type')==='invite'){
  value=url.searchParams.get('token')
 }
 if(!value||!/^[a-zA-Z0-9_-]{32,256}$/.test(value))throw Error('Invalid invitation.')
 return value
}
$('joinHQ').onclick=()=>{
 paint('<h2>Accept invitation</h2><p>Paste the private link from your HQ invitation email.</p><input type="password" autocomplete="off" id="inviteLink" placeholder="Paste invitation link"><button class="primary" id="verifyLink">Next</button><small id="inviteErr"></small>')
 $('verifyLink').onclick=()=>{
  try{window.hqInvite(inviteToken($('inviteLink').value))}
  catch{$('inviteErr').textContent='Paste the original HQ invitation link.'}
 }
}
let joiningHQ=false
window.hqInvite=token_hash=>{
 if(joiningHQ||!/^[A-Za-z0-9_-]{32,256}$/.test(token_hash))return
 if(user){if(!sending&&!saving)paint('<h2>Already signed in</h2><p>Sign out before opening an invitation for another account. Then tap your email link again.</p>');return}
 paint('<h2>Create your password</h2><input type="password" autocomplete="new-password" id="newPass" placeholder="At least 12 characters"><button id="activate" class="primary">Join HQ</button><small role="status" id="joinErr"></small>')
 const go=$('activate'),notice=$('joinErr')
 let ready=false,passwordSaved=false
 const clear=()=>{if(ready)sb.auth.signOut({scope:'local'}).catch(()=>{});ready=false}
 sheet.addEventListener('close',clear,{once:true})
 go.onclick=async()=>{
  const pass=$('newPass').value
  if(!passwordSaved&&pass.length<12){notice.textContent='Use at least 12 characters.';return}
  if(joiningHQ)return
  joiningHQ=go.disabled=$('done').disabled=true
  const cancel=sheet.oncancel
  sheet.oncancel=e=>e.preventDefault()
  notice.textContent='Checking invitation…'
  try{
   if(!ready){
    const res=await sb.auth.verifyOtp({token_hash,type:'invite'})
    if(!res.data?.session){notice.textContent='This invitation could not be verified. Check your connection or ask the office for a fresh invitation.';return}
    ready=true
   }
   const valid=await sb.rpc('hq_invitation_valid')
   if(valid.error)throw Error()
   if(!valid.data){notice.textContent='This invitation has expired or was cancelled. Contact the office.';clear();return}
   if(!passwordSaved){
    const saved=await sb.auth.updateUser({password:pass})
    if(saved.error){notice.textContent='Choose a stronger password and try again.';return}
    passwordSaved=true
    $('newPass').value='';$('newPass').hidden=true
   }
   const joined=await sb.rpc('parts_staff_v1',{p:{op:'activate'}})
   if(!joined.data?.added)throw Error()
   clear()
   paint('<h2>Welcome to HQ</h2><p>Password saved. Close and sign in with your work email.</p>')
  }catch{
   notice.textContent=passwordSaved?'Password saved. Sign in to finish joining, or contact the office.':'Could not finish joining. Check your connection and try again.'
  }finally{
   joiningHQ=false;sheet.oncancel=cancel;go.disabled=false;if($('done'))$('done').disabled=false
  }
 }
}
