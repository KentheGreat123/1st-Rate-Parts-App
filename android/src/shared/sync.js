async function call(p){if(p.op!=='read'&&!(p.op==='change'&&canCreate()))throw Error();
 const {data,error}=await sb.rpc('parts_live',{p}).abortSignal(AbortSignal.timeout(13000));if(error)throw error;return data
}
async function refresh(){
 if(!user||sending)return;if(inflight){again=true;return}inflight=true;const ticket=epoch;
 try{
 const next=await call({op:'read'});if(ticket!==epoch||sending)return;
 if(data&&data.role!==next.role){workspaceMemory.reset();hqReset();discardShelf();clearCart();$('modal').close();resetWorkspace();tab='home';msg('Access updated to '+titles[next.role],true)}
 cacheStock(next)
 checkHQRelease();if(browsingSaved){data=next;vanScans.tick();$('returnLive').textContent='Return to live app';$('savedConnection').textContent='Live data is available. These saved copies are read only.';return}
 if(!data)msg();$('bar').hidden=false;data=next;vanScans.tick();$('user').textContent=titles[data.role]+' · '+user.email;
 $('status').className='';$('status').textContent=(online?'● Live':'Auto refresh')+' · '+new Date().toLocaleTimeString();
 $('app').hidden=false;workspaceMemory.restore();render();if(workspaceMemory.ready())workspaceMemory.enter();hqSync()
 }catch(e){if(ticket!==epoch||sending)return;if(offlineFallback(e))return;clearView();$('status').className='warn';$('status').textContent='Not synced';msg(e.message==='Parts access required'?'No active Parts role. Ask your administrator to assign access.':'Cannot refresh. Check your connection or sign in again.')}
 finally{inflight=false;if(again){again=false;refresh()}}
}
$('sync').onclick=()=>refresh();setInterval(()=>{if(!document.hidden)refresh()},6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
