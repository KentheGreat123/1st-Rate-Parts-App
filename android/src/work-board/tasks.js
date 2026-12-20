function hqBoard(){
 const rows=hqState.work.filter(hqActive)
 paint('<h2>Work board</h2><small>'+rows.length+' open · '+(canCreate()?'Team':'My requests')+'</small><div id="hqGrid"></div>')
 for(const [title,fn] of [['Stock alerts · '+hqAlerts().length,hqAlertView],['Parts catalog',hqCatalog],['Orders · '+rows.filter(x=>x.kind==='Order').length,()=>hqList('Order')],['Runs · '+rows.filter(x=>x.kind==='Run').length,()=>hqList('Run')],['Tasks · '+rows.filter(x=>x.kind==='Task').length,()=>hqList('Task')],['Completed',()=>hqList('Closed')]])button($('hqGrid'),title,fn)
 if(canAdjust())hqBtn('＋ New task',()=>hqCreate('Task')).className='primary'
 hqBtn('HQ settings',hqSettings).className='link'
}
function hqList(k){
 const list=hqState.work.filter(x=>k==='Pending'?x.stage==='Pending':k==='Closed'?!hqActive(x):hqActive(x)&&x.kind===k).sort((a,b)=>(a.details.supplier||'').localeCompare(b.details.supplier||''))
 paint('<h2>'+esc(k==='Closed'?'Closed · 30 days':k+' queue')+'</h2><small>Internal tracking only. Supplier purchases and inventory receipts are separate.</small>')
 hqBtn('Back to board',hqBoard)
 if(k==='Task'&&canAdjust())hqBtn('＋ New task',()=>hqCreate('Task'))
 if(['Order','Run'].includes(k)&&canAdjust())hqBtn('Choose a part',hqCatalog)
 if(!list.length)sheet.insertAdjacentHTML('beforeend','<p>No records here yet.</p>')
 let supplier=''
 for(const x of list){
 const d=x.details
 if(d.supplier&&d.supplier!==supplier){supplier=d.supplier;sheet.insertAdjacentHTML('beforeend','<h3>'+esc(supplier)+'</h3>')}
 const a=document.createElement('article');sheet.append(a)
 a.innerHTML='<small>'+esc(x.kind+' · '+x.stage+' · '+new Date(x.stamp).toLocaleDateString())+'</small><strong>'+esc([d.qty&&d.qty+' ×',d.sku,d.name].filter(Boolean).join(' '))+'</strong>'+Object.entries(d).filter(([key,v])=>v&&!['name','sku','qty','assignee'].includes(key)).map(([key,v])=>'<small>'+esc(key+' · '+v)+'</small>').join('')
 if(x.kind==='Order'&&Number(optionsHQ?.team.cap)>0&&(!d.quote||!Number.isFinite(+d.quote*d.qty+Number(d.freight||0))||+d.quote*d.qty+Number(d.freight||0)>Number(optionsHQ.team.cap)))a.insertAdjacentHTML('beforeend','<p class="alertDot">Office review · Check order total and threshold</p>')
 if(!hqActive(x)){if(x.kind==='Order'&&x.stage==='Done'&&canCreate())button(a,'Review stock',()=>hqPart({sku:d.sku,description:d.name}));continue}
 if(!canCreate()&&!(x.kind==='Task'&&canAdjust()))continue
 const go=(label,stage)=>button(a,label,()=>{paint('<h2>'+esc(label)+'?</h2><p>'+esc(d.name)+'</p><small>Updates the board only.</small>');hqBtn('Confirm',()=>hqSave({op:'stage',id:x.id,from:x.stage,stage},()=>hqList(k)));hqBtn('Back',()=>hqList(k))})
 if(x.stage==='Pending'){go('Approve','Ready');go('Decline','Declined')}
 else if(x.stage==='Ready'&&k==='Run')go('Mark dispatched','Dispatched')
 else if(x.stage==='Ready'&&k==='Order')go('Mark ordered','Ordered')
 else go(k==='Order'?'Mark received':'Complete','Done')
 }
}
