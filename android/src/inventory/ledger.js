async function ledgerHQ(q='',offset=0,exact=false){
 const root=hubTitle('Parts ledger')
 root.innerHTML='<form class="row"><input aria-label="Part, location or reason" placeholder="Part, location or reason" maxlength="100"><button class="primary">Find</button></form><div id="ledgerRows">Loading…</div>'
 const form=root.firstChild,rows=root.lastChild
 form.firstChild.value=q;form.onsubmit=e=>{e.preventDefault();ledgerHQ(form.firstChild.value.trim())}
 try{
 const rec=await hubCall({op:'ledger',q,offset,exact:exact?'yes':'no'})
 if(!root.isConnected)return
 rows.textContent=rec.length?'':'No stock movements found.'
 for(const x of rec.slice(0,40)){
 const b=tile(rows,x.sku+' · '+(x.delta>0?'+':'')+x.delta+' → '+x.balance,x.location+' · '+x.note,()=>hqOpen(()=>hqPart(data.stock.find(y=>y.sku===x.sku)||{sku:x.sku,description:x.sku})))
 const stamp=document.createElement('small');stamp.textContent=x.who+' · '+new Date(x.stamp).toLocaleString();b.lastChild.append(stamp)}
 if(offset)button(rows,'Previous',()=>ledgerHQ(q,offset-40,exact))
 if(rec.length>40)button(rows,'Next',()=>ledgerHQ(q,offset+40,exact))
 }catch{hubFail(rows,()=>ledgerHQ(q,offset,exact))}
}
