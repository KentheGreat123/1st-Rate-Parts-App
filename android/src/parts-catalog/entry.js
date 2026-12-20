function partSteps(part,editing){
 const f=$('addLine'),std=()=>$('type').value==='standard'
 const pages=[question($('type')),question($('measure')),...['unitCost','unitPrice'].map(k=>({...question($(k)),when:std})),question($('units'))]
 const panel=$('bookPanel')
 const picture=document.createElement('section')
 picture.innerHTML='<h3>Part photo</h3><small>Optional · Shared in Parts only</small><div class="photoSlot"></div>'
 $('price').before(picture)
 const photo=photoControl(part.sku,picture.lastChild)
 if(canCreate()&&!editing)pages.push({nodes:[picture],next:'Continue',go:()=>!photo.busy})
 else picture.hidden=true
 if(panel)pages.push({nodes:[panel],when:std,start:()=>panel.start(),go:()=>panel.allowed()})
 const finish=[...f.children].filter(el=>el.matches('button,small,#price'))
 const details=$('supplier').parentElement
 const more=document.createElement('details')
 more.innerHTML='<summary>Stock and suppliers · '+onHandText()+'</summary>'
 function onHandText(){return details.querySelector('b').textContent}
 details.before(more);more.append(details)
 const small=details.querySelector('small')
 if(small)small.textContent='Supplier pricing is entered manually.'
 walk(f,pages,finish,f)
}
