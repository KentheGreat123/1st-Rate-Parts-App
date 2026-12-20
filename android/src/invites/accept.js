$('joinHQ').onclick=()=>{
 paint('<h2>Accept invitation</h2><p>Copy the link from your HQ invitation email without opening it.</p><input type="password" autocomplete="off" id="inviteLink" placeholder="Paste invitation link"><button class="primary" id="verifyLink">Next</button><small id="inviteErr"></small>')
 $('verifyLink').onclick=async e=>{
 const b=e.target;b.disabled=true
 try{
 const u=new URL($('inviteLink').value.trim())
 if(u.origin!=='__HQ_ORIGIN__'||u.pathname!=='/auth/v1/verify'||u.searchParams.get('type')!=='invite'||!u.searchParams.get('token'))throw Error()
 const token_hash=u.searchParams.get('token')
 paint('<h2>Create your password</h2><input type="password" autocomplete="new-password" id="newPass" placeholder="At least 12 characters"><button id="activate" class="primary">Join HQ</button><small id="joinErr"></small>')
 let ready=false
 $('activate').onclick=async ev=>{
 const go=ev.target,pass=$('newPass').value
 if(pass.length<12){$('joinErr').textContent='Use at least 12 characters.';return}
 go.disabled=true
 try{
 if(!ready){const res=await sb.auth.verifyOtp({token_hash,type:'invite'});if(!res.data?.session)throw Error();ready=true}
 if((await sb.auth.updateUser({password:pass})).error)throw Error()
 const joined=await sb.rpc('parts_staff_v1',{p:{op:'activate'}})
 await sb.auth.signOut({scope:'local'})
 if(go.isConnected)paint('<h2>Password saved</h2><p>'+(joined.data?.added?'Close and sign in to HQ.':'Sign in to check your team access.')+'</p>')
 }catch{if(go.isConnected){go.disabled=false;$('joinErr').textContent='Check your invitation and password. Ask your administrator if the link expired.'}}
 }
 }catch{b.disabled=false;$('inviteErr').textContent='Paste the original HQ invitation link.'}
 }
}
