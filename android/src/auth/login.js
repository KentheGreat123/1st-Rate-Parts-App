function msg(s='',ok=false){if(ok&&/^(Saved .*shared inventory|Imported |Transferred |Tool |Minimum saved)/.test(s))verified();$('msg').textContent=s;$('msg').className=ok?'ok':''}
function revealPassword(show){
 $('pw').type=show?'text':'password';
 $('reveal').textContent=show?'Hide':'Show';
 $('reveal').setAttribute('aria-label',show?'Hide password':'Show password');
}
$('reveal').onclick=()=>revealPassword($('pw').type==='password');
document.addEventListener('visibilitychange',()=>{if(document.hidden)revealPassword(false)});
window.addEventListener('blur',()=>revealPassword(false));
const phoneLogin=window.PartsLogin
if(phoneLogin){
 $('rememberInfo').textContent='Confirm with your phone to save one Parts login here. Saving replaces the previous login.'
 $('savedAccount').hidden=!phoneLogin.available()
 $('unlockLogin').onclick=()=>{msg();phoneLogin.unlock()}
 $('forgetLogin').onclick=()=>phoneLogin.forget()
 window.loginReady=state=>{
  if(state==='removed'){$('savedAccount').hidden=true;msg('Saved login removed.',true);return}
  if(state!=='ready'||user||$('enter').disabled)return
  try{
   const [email,password]=JSON.parse(phoneLogin.take())
   if(!email||!password)throw Error()
   signIntoParts([email,password])
  }catch{msg('Could not unlock the saved login. Enter your email and password.')}
 }
}
$('auth').onsubmit=e=>{e.preventDefault();return signIntoParts(null)}
async function signIntoParts(saved){
 revealPassword(false);
 const remember=!saved&&$('remember').checked;
 for(const id of ['email','pw','remember','reveal'])$(id).readOnly=true;
 $('remember').disabled=$('reveal').disabled=true;
 if($('enter').disabled)return; $('enter').disabled=$('unlockLogin').disabled=$('forgetLogin').disabled=true;msg();
 try{
 const [email,password]=saved||[$('email').value.trim(),$('pw').value];
 const res=await sb.auth.signInWithPassword({email,password});
 if(res.error)throw res.error;
 try{await sb.rpc('parts_staff_v1',{p:{op:'activate'}}).abortSignal(AbortSignal.timeout(5000))}catch{}

 if(phoneLogin){
  if(remember)phoneLogin.remember(email,password)
 }else if(/Android/i.test(navigator.userAgent)){
  try{window.prompt(remember?'parts-save':'parts-cancel','')}catch{}
 }
 user=res.data.user;window.SupplierSession?.account(user.id); $('auth').reset();$('signin').hidden=true;$('out').hidden=$('bar').hidden=false;
 $('user').textContent=user.email;const ticket=++epoch;
 channel=sb.channel('inventory-'+ticket).on('postgres_changes',{event:'*',schema:'public',table:'parts_signal',filter:'uid=eq.'+user.id},()=>refresh()).subscribe(s=>{if(epoch===ticket){online=s==='SUBSCRIBED';refresh()}});
 refresh()
 }catch(err){msg(err.message||'Check your connection and try again.')}
 finally{$('enter').disabled=$('unlockLogin').disabled=$('forgetLogin').disabled=false;$('email').readOnly=$('pw').readOnly=$('remember').readOnly=$('reveal').readOnly=false;$('remember').disabled=$('reveal').disabled=false}
};
function clearView(){workspaceMemory.reset();hqReset();openSku=null;showEmpty=false;endReader();closeMenu();lastStock="";clearCart();resetWorkspace();data=null;$('modal').close();$('app').hidden=true;$('list').replaceChildren();$('fields').replaceChildren();$('user').textContent=user?.email||'Parts workspace'}
$('out').onclick=async()=>{await pushHQ.stop();discardShelf();window.SupplierSession?.account('');deviceAction('disable');epoch++;user=null;online=false;clearView();$('bar').hidden=$('out').hidden=true;$('search').value='';tab='home';if(channel)sb.removeChannel(channel);await sb.auth.signOut({scope:'local'}).catch(()=>{});location.reload()};
