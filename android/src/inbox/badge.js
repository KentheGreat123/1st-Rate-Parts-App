async function hubBadge(){
 try{await $('hubBody')?.updateHQ?.();const v=await hubCall({op:'badge'});if(Number.isInteger(v?.unread)){if(v.first&&$('hqHello')){$('user').dataset.first=v.first;$('hqHello').querySelector('b').textContent=v.first}unreadHQ=v.unread;homeTiles()}}catch{}
}
function hubStatus(){
 const state=$('status').textContent;if($('connectionInfo'))$('connectionInfo').textContent=state
 $('hubStatus').textContent=$('bar').hidden?'':state.includes('Offline')?'Offline':state.includes('Not synced')?'Not synced':state.includes('Live')?'● Live':state.includes('Auto')?'● Synced':''
}
new MutationObserver(hubStatus).observe($('status'),{childList:true,subtree:true})
new MutationObserver(hubStatus).observe($('bar'),{attributes:true,attributeFilter:['hidden']})
$('hubStatus').onclick=()=>{if(data)hubGo('settings');else if(user){hubTitle('Account');hqBtn('Refresh',()=>{closeSheet();refresh()});hqBtn('Sign out',()=>$('out').click())}}


window.addEventListener('offline',()=>offlineFallback({}))
window.addEventListener('online',()=>{if(user)refresh()})
