function hqCreate(kind,x){
 const id=crypto.randomUUID(),p=hqPrefs(),req=p.jobOnly&&!canCreate(),c=hqCard(x?.sku)?.details
 const d=x?{sku:x.sku,name:c?.name||x.description,qty:'1',...(x.model?{model:x.model}:{})}:{}
 const f=x?[['qty','Quantity for '+x.sku,'qty',true],['job','Job number',null,req],['model','Model number',null,req],['symptom','Symptom',null,req]]:[['name','Task',null,true],['owner','Responsible person'],['due','Due date']]
 if(kind==='Order'){d.supplier=c?.supplier||'';d.quote=c?.quote||'';f.push(['supplier','Supplier',null,true],['method','Delivery',p.pickup?['Ship','Pickup']:['Ship'],true],['quote','Unit cost ($)'],['freight','Freight ($)'],['ETA','Expected arrival'])}
 if(kind==='Run'){if(optionsHQ?.team.cutoff&&new Date().getHours()>=+optionsHQ.team.cutoff)d.notes='After cutoff · Next service day';d.van=hqVan();if(p.runHideVan&&!d.van)return hqSettings()
 f.push(['source','Collect from',data.stock.filter(y=>y.sku===x.sku&&y.qty).map(y=>y.location),true],['zip','Delivery ZIP',null,!!p.zips],['destination','Delivery location',null,true])}
 f.push(['notes','Notes (optional)'])
 hqReview(kind+(x?' · '+x.sku:''),f,d,details=>({op:'create',kind,id,details}),()=>hqList(kind))
}
