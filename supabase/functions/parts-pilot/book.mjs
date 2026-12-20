const validId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,150}$/.test(s)
const key=s=>String(s??"").trim().toUpperCase()
const path="/api/price_book/"
function check(ok,msg="Could not verify the entire Price Book. No changes made."){if(!ok)throw Object.assign(new Error(msg),{name:"BookError"})}
async function pages(get,kind,query=""){
 const rows=[]
 let total,count
 for(let page=1;page<=100;page++){
   const r=await get(path+kind+"?page="+page+"&page_size=100&sort_by=name&sort_direction=asc"+query)
   check(Array.isArray(r?.data)&&Number(r.page)===page&&Number.isInteger(r.total_count)&&Number.isInteger(r.total_pages_count),"Incomplete catalog check 1")
   if(page===1){total=r.total_pages_count;count=r.total_count}
   check(total===r.total_pages_count&&count===r.total_count&&total<=100,"Incomplete catalog check 2")
   rows.push(...r.data)
   if(page>=total)break
 }
 check(rows.length===count && new Set(rows.map(x=>x.uuid)).size===count && rows.every(x=>validId(x.uuid)),"Incomplete catalog check 3 "+kind+" "+rows.length+"/"+count+" unique "+new Set(rows.map(x=>x.uuid)).size)
 return rows
}
export const categoryRows=(get,id)=>pages(get,"materials","&material_category_uuid="+id)
export async function catalog(get,skus){
 const cats=[],seen=new Set(),matches=skus.map(()=>[]),legacy=skus.map(()=>[])
 let work=(await pages(get,"material_categories")).map(x=>({...x,label:x.name}))
 let count=0
 while(work.length){
   const batch=work.splice(0,3)
   await Promise.all(batch.map(async c=>{
    check(validId(c.uuid)&&c.name&&!seen.has(c.uuid)&&seen.size<120,"Incomplete catalog check 4")
    seen.add(c.uuid);cats.push({id:c.uuid,name:c.label})
    const rows=await categoryRows(get,c.uuid)
    count+=rows.length
    for(const r of rows){
     check(r.material_category_uuid===c.uuid,"Incomplete catalog check 5")
     skus.forEach((s,i)=>{
       if(key(r.part_number)===key(s))matches[i].push(r)
       else if(!key(r.part_number)&&key(r.name).split(/[^A-Z0-9-]+/).includes(key(s)))legacy[i].push(r)
     })
    }
    const kids=await pages(get,"material_categories","&parent_uuid="+c.uuid)
    for(const kid of kids){check(kid.parent_uuid===c.uuid,"Unexpected subcategory");work.push({...kid,label:c.label+" / "+kid.name})}
   }))
 }
 check(cats.length,"Create a material category in Housecall Pro first.")
 cats.sort((a,b)=>a.name.localeCompare(b.name))
 return {cats,count,found:matches.map((list,i)=>{
    check(list.length<=1,"Multiple Price Book materials match "+skus[i]+". Resolve the duplicate numbers in Housecall Pro first.")
    check(list.length||!legacy[i].length,"A possible match has "+skus[i]+" in its name. Set its Part Number in Housecall Pro before continuing.")
    return list[0]||null
 })}
}
