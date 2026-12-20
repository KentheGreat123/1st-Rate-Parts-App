const tonesHQ={Chime:[880,1320],Ping:[1050],Click:[520],Rise:[587,740,880],Silent:[]}
let soundHQ
function feedbackPrefs(){
 try{return {tone:'Chime',motion:true,...JSON.parse(localStorage.getItem('feedback.'+user.id))}}catch{return {tone:'Chime',motion:true}}
}
function prepareHQ(){
 try{soundHQ??=new (window.AudioContext||window.webkitAudioContext)();if(soundHQ.state==='suspended')soundHQ.resume().catch(()=>{})}catch{}
}
document.addEventListener('click',()=>{if(user&&feedbackPrefs().tone!=='Silent')prepareHQ()},true)
function toneHQ(key){
 if(!tonesHQ[key]?.length)return
 try{prepareHQ()
 tonesHQ[key].forEach((freq,i)=>{
 const a=soundHQ,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+.052*i
 o.frequency.value=freq;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.08,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+(key==='Click'?.035:.092))
 o.connect(g).connect(a.destination);o.start(t);o.stop(t+.1)
 })}catch{}
}
function verified(label='Saved'){
 const p=feedbackPrefs()
 toneHQ(p.tone)
 $('saveFlash')?.remove()
 const el=document.createElement('div')
 el.textContent='✓ '+label;el.id='saveFlash';el.setAttribute('role','status')
 const root=document.querySelector('dialog[open]')||document.body
 root.append(el)
 if(p.motion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)el.animate?.([{opacity:0,transform:'translate(-50%,4px)'},{opacity:1,transform:'translate(-50%,0)'}],95)
 setTimeout(()=>el.remove(),850)
}
function feedbackMenu(){
 const root=hubTitle('Confirmation feedback'),pref=feedbackPrefs()
 const save=()=>localStorage.setItem('feedback.'+user.id,JSON.stringify(pref))
 root.innerHTML='<p>After a successful save on this phone</p><div class="nameBubbles"></div><label class="toggle"><input type="checkbox">Animate checkmark</label><small>Uses your phone’s media volume.</small>'
 const group=root.querySelector('div')
 for(const key of Object.keys(tonesHQ)){
 const b=button(group,key,()=>{pref.tone=key;save();for(const el of group.children)el.setAttribute('aria-pressed',String(el===b));toneHQ(key)})
 b.setAttribute('aria-pressed',String(key===pref.tone))}
 const toggle=root.querySelector('input')
 toggle.checked=pref.motion;toggle.onchange=()=>{pref.motion=toggle.checked;save()}
 hqBtn('Preview',()=>verified('Preview'));hqBtn('Done',closeSheet)
}
