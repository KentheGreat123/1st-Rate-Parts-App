function readInventoryCsv(text){
 const rows=[],seen=new Set()
 let row=[],field='',quoted=false,closed=false
 function pushField(){row.push(field.trim());field='';closed=false}
 function pushRow(){
  pushField()
  if(row.some(Boolean))rows.push(row)
  if(rows.length>2001)throw Error('Use up to 2,000 inventory rows per file.')
  row=[]
 }
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(quoted){
   if(c==='"'){
    if(text[i+1]==='"'){field+='"';i++}
    else{quoted=false;closed=true}
   }else field+=c
  }else if(c===',')pushField()
  else if(c==='\n')pushRow()
  else if(c==='"'&&!field&&!closed)quoted=true
  else if(c==='"'||(closed&&!/\s/.test(c)))throw Error('Check quotes near row '+(rows.length+1)+'.')
  else field+=c
 }
 if(quoted)throw Error('A quoted field is missing its closing quote.')
 pushRow()
 if(rows.length<2)throw Error('Include column headings and at least one part.')
 const headers=rows.shift().map(h=>h.toLowerCase().replace(/#/g,'number').replace(/[^a-z0-9]/g,''))
 const truck=headers.indexOf('truckname'),bin=headers.indexOf('binname')
 if(['truckname','binname','partnumber','quantity','avgcost','currentcost','listprice'].every(h=>headers.includes(h)))return dashboardRows(headers,rows)
 const indices=[['partnumber','partno','part','sku','partnum','itemcode'],['description','name','partname','partdescription','itemname'],['location','bin','stocklocation','warehouse','truckname'],['quantity','qty','onhand','qtyonhand','quantityonhand','count']].map(keys=>{
  const matches=headers.map((h,i)=>keys.includes(h)?i:-1).filter(i=>i!==-1)
  if(matches.length!==1)throw Error('Include exactly one column for each field — Part Number, Description, Location, Quantity.')
  return matches[0]
 })
 return rows.map((r,i)=>{
  const fail=message=>{throw Error('Row '+(i+2)+' · '+message)}
  if(r.length!==headers.length)fail('Column count does not match the headings.')
  let [sku,description,location,count]=indices.map(index=>r[index])
  if(truck>=0&&bin>=0&&r[bin]){
   if(!location)fail('Missing truck name.')
   location+=' · Bin '+r[bin]
  }
  if(headers.includes('itemname')&&sku&&description.toUpperCase().startsWith(sku.toUpperCase()+' '))description=description.slice(sku.length).trim()
  sku=normal(sku);location=normal(location);description=description.replace(/\n/g,' ')
  if(!sku||sku.length>64||!location||location.length>60||!description||description.length>140||/[\x00-\x1f\x7f]/.test(sku+description+location))fail('Check the part number, description and location.')
  if(!/^\d+$/.test(count)||Number(count)>2147483647)fail('Quantity must be a nonnegative whole number.')
  const key=JSON.stringify([sku,location])
  if(seen.has(key)&&truck<0)fail('Duplicate part and location. Combine those rows first.')
  seen.add(key)
  return {sku,description,location,qty:Number(count),key,row:i+2}
 })
}
