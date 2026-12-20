function hqCatalog(){
 paint('<h2>Parts catalog</h2><input id="hqSearch" placeholder="Part, model or replacement"><div id="hqMatches"></div>')
 const all=new Map(data.stock.map(x=>[x.sku,x]))
 for(const c of hqState.cards)all.set(c.sku,{sku:c.sku,description:c.details.name,...c.details})
 const render=()=>{const root=$('hqMatches');root.replaceChildren()
 for(const x of [...all.values()].filter(x=>[x.sku,x.description,x.models,x.replacement].join(' ').toLowerCase().includes($('hqSearch').value.toLowerCase())).slice(0,50))button(root,x.sku+' · '+x.description,()=>hqPart(x))}
 $('hqSearch').oninput=render;render()
 if(canCreate())hqBtn('＋ Catalog part',()=>hqEdit())
 hqBtn('Work board',hqBoard)
}
function hqEdit(x){
 const c=hqCard(x?.sku),d={sku:x?.sku,name:x?.description,...c?.details}
 hqReview('Catalog part',[...(!x?[['sku','Part number',null,true]]:[]),['name','Description',null,true],['models','Models, comma separated'],['replacement','Replacement part number'],['supplier','Preferred supplier'],['quote','Quoted unit cost ($)'],['notes','Fit or service notes']],d,details=>({op:'card',rev:c?.rev||0,details}),()=>hqPart({sku:d.sku,description:d.name}))
}
function hqPart(x){
 const c=hqCard(x.sku),d=c?.details||{},p=hqPrefs(),rows=data.stock.filter(y=>y.sku===x.sku)
 paint('<h2>'+esc(x.sku)+'</h2><strong>'+esc(d.name||x.description)+'</strong><article>'+rows.map(y=>'<small>'+esc(y.location)+' · '+y.qty+' on hand</small>').join('')+(rows.length?'':'No stock count')+'</article>'+['models','replacement','supplier','quote','notes'].map(k=>d[k]?'<p>'+esc(k+' · '+d[k])+'</p>':'').join('')+(c?'<small>Catalog updated '+new Date(c.edited).toLocaleDateString()+'</small>':''))
 chipHint(sheet.querySelector('h2 + strong'),x);hqBtn('Stock ledger',()=>ledgerHQ(x.sku,0,true))
 if(data.role==='admin')hqBtn('Open part & estimate',()=>partView({sku:x.sku,description:d.name||x.description}))
 if(d.replacement){const code=d.replacement.toUpperCase(),alt=data.stock.find(y=>y.sku===code)||hqCard(code)?.details;if(alt)hqBtn('Open '+code,()=>hqPart(alt))}
 if(canAdjust()){
 hqBtn('Request supplier order',()=>hqCreate('Order',x))
 if(p.partRun&&rows.some(y=>y.qty)&&!(p.runHideVan&&rows.some(y=>hqBase(y)===hqVan()&&y.qty)))hqBtn('Request part run',()=>hqCreate('Run',x))
 if(rows.length)hqBtn('Manage stock',()=>stockLocations(rows[0]))
 else if(canCreate())hqBtn('Receive into inventory',()=>{closeSheet();stockForm(null,x.sku,d.name||x.description)})}
 if(canCreate())hqBtn('Edit catalog details',()=>hqEdit(x))
 hqBtn('Work board',hqBoard);const actions=document.createElement('div');actions.className='partActions';for(const b of sheet.querySelectorAll(':scope > button'))actions.append(b);sheet.append(actions)
}
