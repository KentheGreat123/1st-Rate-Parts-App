async function myEquipment(){
 const root=hubTitle('My equipment',['Settings',personalHQ]);if(canAdjust())hqBtn('Request a tool',()=>hqReview('Tool request',[['name','Which tool?',null,true],['notes','Notes']],{},details=>({op:'create',kind:'Task',id:crypto.randomUUID(),details:{...details,name:'Tool request · '+details.name}}),()=>hqList('Task')))
 try{
 const items=(await toolsCall({op:'read'})).items
 if(!root.isConnected)return
 const mine=items.filter(t=>optionsHQ?.mine?.includes(t.tag)||(hqVan()&&t.location?.toUpperCase().split(' · ')[0]===hqVan()))
 if(!mine.length)root.textContent='No assigned equipment found.'
 for(const t of mine)tile(root,t.name,t.tag+' · '+(t.location||'Assigned'),()=>toolHistory(t))
 }catch{hubFail(root,myEquipment)}
}
