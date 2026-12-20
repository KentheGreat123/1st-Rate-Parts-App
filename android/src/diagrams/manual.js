const localCatalogs=__HQ_CATALOGS__.map(({model,sections})=>{
 const source=model.source
 const parts=new Map(),diagrams=sections.map(([page,name,table])=>({
  page,name,id:source.id+'-'+page,verified:true,refs:table.split('\n').map(line=>{
   const [ref,sku,...description]=line.split(' ')
   parts.set(sku,{sku,description:description.join(' '),source:source.id})
   return {ref,sku}
  })
 }))
 return {model,parts,diagrams,offers:new Map(),replacements:new Map(),images:new Map()}
})
