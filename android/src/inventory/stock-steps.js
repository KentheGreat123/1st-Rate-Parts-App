function stockSteps(form,row){
 const fields=form.elements,box=$('fields'),qty=fields.qty
 const pages=row?[question(fields.direction)]:[question(fields.sku),question(fields.description),question(fields.location)]
 if(!row){
  const reader=setupReader(fields.sku,fields.sku.closest('label'))
  pages[0].noFocus=true
  pages[0].start=()=>{document.activeElement?.blur();reader.begin()}
  pages[0].go=()=>{endReader();reader.box.hidden=true;return true}
 }
 pages.push({field:qty,nodes:[$('unitLabel'),qty.parentElement]},question(fields.note))
 if(!row){
  const photoBox=document.createElement('section')
  photoBox.innerHTML='<h3>Add a photo?</h3><small>Optional · Saved separately in Parts.</small><div></div>'
  box.append(photoBox)
  let last='',photo
  pages.push({nodes:[photoBox],start:()=>{
   const id=normal(fields.sku.value)
   if(last!==id){
    last=id
    const slot=document.createElement('div')
    photoBox.lastChild.replaceWith(slot)
    photo=photoControl(id,slot)
   }
  },go:()=>!photo?.busy})
  if(data.role==='admin'){
   const label=document.createElement('label')
   label.innerHTML='<input type="checkbox" role="switch" id="stockBook"> Review Housecall Pro Price Book after saving?'
   box.append(label)
   pages.push({nodes:[label],field:label.firstChild})
  }
 }
 const recap=document.createElement('article')
 $('balance').before(recap)
 walk(form,pages,[recap,$('balance'),box.querySelector(':scope > small'),$('save')],box,()=>{
  form.oninput()
  recap.textContent=[row?.sku||fields.sku.value,row?.description||fields.description.value,row?.location||fields.location.value,fields.note.value].join(' · ')
 })
}
