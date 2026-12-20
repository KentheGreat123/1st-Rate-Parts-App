let hqState=null,hqTicket=0,hqReading=false
const hqLabels={low:'Below minimum alerts',count:'Flag catalog parts without a stock count',defaults:'Suggest default minimums',pickup:'Allow supplier pickup',jobOnly:'Require job, model and symptom for technician requests',partRun:'Allow part runs',runHideVan:'Hide runs for parts on your van',runApprove:'Office approves runs'}
const hqPrefs=()=>({low:true,runApprove:true,...hqState?.policy.prefs})
const hqCard=sku=>hqState?.cards.find(c=>c.sku===sku)
const hqBase=x=>x.location.split(' · ')[0]
const hqVan=()=>localStorage.getItem('hq.place.'+user.id)??meHQ().van??''
const hqAlerts=()=>[...(hqPrefs().low?data.stock.filter(x=>x.minimum>0&&x.qty<x.minimum):[]),...(hqPrefs().count?hqState.cards.filter(c=>!data.stock.some(x=>x.sku===c.sku)).map(c=>({sku:c.sku,description:c.details.name})):[])]
function hqReset(){resetOptions();extraPlaces=[];delete $("user").dataset.first;unreadHQ=0;hqState=null;hqTicket++;hqReading=false;$('hqQuick').textContent='Open HQ';if(sheet.open)closeSheet()}
async function hqRpc(p){
 const result=await sb.rpc('parts_hq_v1',{p}).abortSignal(AbortSignal.timeout(15000))
 if(result.error)throw result.error
 return result.data
}
async function hqSync(force=false){
 if(!user||!data||hqReading&&!force)return
 const n=++hqTicket
 hqReading=true
 try{
 const v=await hqRpc({op:'read'})
 if(n!==hqTicket||!data||!v?.policy)return
 const changed=JSON.stringify(hqState?.cards)!==JSON.stringify(v.cards);hqState=v
 homeTiles();hubBadge().then(()=>loadOptions());placesSync().catch(()=>{});const num=hqAlerts().length;$('hqQuick').innerHTML='Work board · '+v.work.filter(hqActive).length+' open · <span class="'+(num?'alertDot':'')+'">'+num+(num===1?' alert':' alerts')+'</span>'
 if(changed&&tab==='stock'){lastStock='';drawStock()}
 return true
 }catch{}finally{if(n===hqTicket)hqReading=false}
}
const hqActive=x=>!['Done','Declined'].includes(x.stage)
async function hqOpen(fn=hqBoard){
 closeMenu();endReader()
 paint('<h2>Opening HQ…</h2>')
 const seq=sequence,ok=await hqSync(true)
 if(sequence!==seq||!sheet.open)return
 if(ok)fn()
 else{paint('<h2>HQ unavailable</h2><p>Check the connection to shared HQ records.</p>');button(sheet,'Retry',()=>hqOpen(fn))}
}
$('hqNav').onclick=$('hqQuick').onclick=()=>hqOpen()
function hqBtn(title,fn){const b=button(sheet,title,fn);b.style.width='100%';return b}
