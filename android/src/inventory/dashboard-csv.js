function dashboardRows(headers,rows){
 const cols=['truckname','binname','partnumber','quantity']
 if(cols.some(c=>headers.filter(h=>h===c).length!==1))throw Error('Check dashboard headings.')
 return rows.map((r,i)=>{
  const get=h=>r[headers.indexOf(h)]
  const part=get('partnumber')||'',truck=get('truckname'),bin=get('binname')
  const count=(get('quantity')||'').replace(/\s+Edit$/i,'')
  const location=normal(truck+(bin?' · Bin '+bin:''))
  if(r.length!==headers.length||!truck||location.length>60||!/^\d+$/.test(count)||Number(count)>2147483647||/[\x00-\x1f\x7f]/.test(part+location))throw Error('Check dashboard row '+(i+2)+'.')
  const match=part.match(/^([a-z0-9._/-]*\d[a-z0-9._/-]*)(?:\s+(.+))?$/i)
  const sku=match&&match[1].length<=64?normal(match[1]):''
  const description=match?.[2]||part||'Unknown'
  if(description.length>140)throw Error('Shorten the description on row '+(i+2)+'.')
  return {dashboard:true,sku,location,qty:Number(count),description,row:i+2,key:JSON.stringify([sku,location])}
 })
}
