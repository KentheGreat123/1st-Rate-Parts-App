import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs'
GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([WORKER_TEXT],{type:'text/javascript'}))
window.readServiceBook=async(file,catalog)=>{
 if(!file||file.size>25000000||file.size<5)throw Error('Choose a PDF up to 25 MB.')
 const data=new Uint8Array(await file.arrayBuffer())
 if(String.fromCharCode(...data.slice(0,5))!=='%PDF-')throw Error('Choose a valid PDF.')
 const task=getDocument({data,isEvalSupported:false,useWasm:false,enableXfa:false,disableFontFace:true,maxImageSize:32000000})
 try{
  const pdf=await task.promise
  async function text(n){return (await (await pdf.getPage(n)).getTextContent()).items.map(x=>x.str).join('').toUpperCase().replace(/\s+/g,'')}
  async function render(n,size){
   const page=await pdf.getPage(n)
   const canvas=document.createElement('canvas'),base=page.getViewport({scale:1})
   const viewport=page.getViewport({scale:Math.min(2600,size)/Math.max(base.width,base.height)})
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
   page.cleanup()
   return canvas
  }
  const result={pages:pdf.numPages,render,images:new Map(),dispose:()=>task.destroy()}
  // A plain PDF never inherits unverified part references or hotspots.
  if(!catalog)return result
  const cover=await text(1),source=catalog.model.source
  if(pdf.numPages!==source.pages||!cover.includes(catalog.model.number)||!cover.includes(source.cover))
    throw Error('Use the matching revision for '+catalog.model.number+'.')
  for(const d of catalog.diagrams){
   const title=await text(d.page),index=await text(d.page+1)
   if(!title.includes(d.name.toUpperCase().replace('&','AND').replace(/\s+/g,''))||d.refs.some(r=>!index.includes(r.sku)))
     throw Error('Page '+d.page+' or its part table could not be verified. Check the PDF revision.')
   const thumb=(await render(d.page,440)).toDataURL('image/jpeg',.89)
   result.images.set(d.id,{thumb,render:size=>render(d.page,size),readAt:new Date().toISOString()})
  }
  return result
 }catch(e){await task.destroy();throw e}
}
