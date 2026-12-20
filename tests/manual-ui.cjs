const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const pdfDir=path.resolve(__dirname,'../android/pdf')
const {PDFDocument}=require(pdfDir+'/node_modules/pdf-lib')
const read=name=>fs.readFileSync(path.resolve(__dirname,'../android/src/'+name+'.js'),'utf8')
async function test(){
 const doc=await PDFDocument.create()
 doc.addPage().drawText('First page')
 doc.addPage().drawText('Second page')
 const buffer=Buffer.from(await doc.save())
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(6000)
  const viewer=require(pdfDir+'/node_modules/esbuild').buildSync({
   entryPoints:[pdfDir+'/reader.js'],bundle:true,format:'iife',platform:'browser',target:'chrome120',minify:true,write:false,
   define:{WORKER_TEXT:JSON.stringify(fs.readFileSync(pdfDir+'/node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs','utf8'))}
  }).outputFiles[0].contents
  await p.route('**/*',route=>route.request().url().endsWith('/diagram-pdf.js')
   ?route.fulfill({contentType:'application/javascript',body:Buffer.from(viewer)})
   :route.fulfill({contentType:'text/html',body:'<button id="editHub"></button><dialog id="partSheet"></dialog>'}))
  await p.goto('https://parts.invalid/')
  await p.addScriptTag({content:`
   const $=id=>document.getElementById(id),esc=String,epoch=1,liveScan=null,tab='home',localCatalogs=[]
   let generation=0,data={role:'admin'},saved=[],blob,submissions=0
   function adminHQ(){} function verified(){} function closeMenu(){} function endReader(){}
   function hqBtn(label,action){return button(sheet,label,action)}
   const sb={rpc:(name,{p})=>({abortSignal:async()=>{
    if(p.op==='publish')saved.push({...p,id:'manual'})
    return {data:saved.filter(x=>x.model===p.model)}
   }}),storage:{from:()=>({upload:async(k,f)=>{blob=f;return {}},download:async()=>({data:blob})})},
   functions:{invoke:async()=>{submissions++;return {error:true}}}}
   `+['shared/buttons','shared/hub','housecall-pro/cart','housecall-pro/confirmation','diagrams/library','diagrams/catalog'].map(read).join('\n')})
  assert.deepEqual(errors,[]);await p.evaluate(()=>manualLibrary.publish())
  for(const [name,value] of [['brand','Acme'],['model','S-002'],['title','Repair guide']])await p.fill('[name='+name+']',value)
  await p.setInputFiles('[name=pdf]',{name:'wrong.pdf',mimeType:'application/pdf',buffer:Buffer.from('wrong!')})
  await p.getByText('Save manual').click()
  await p.getByText('Choose a valid PDF.').waitFor()
  await p.setInputFiles('[name=pdf]',{name:'two.pdf',mimeType:'application/pdf',buffer})
  await p.getByText('Save manual').click()
  await p.getByText('View manuals').waitFor()
  await p.evaluate(()=>{data.role='technician';return catalogHQ.lookup('s-002')})
  await p.getByText('Repair guide').click()
  await p.getByText('Page 1 of 2').waitFor()
  await p.getByText('Next',{exact:true}).click()
  await p.getByText('Page 2 of 2').waitFor()
  assert.equal(await p.locator('canvas').count(),1)
  await p.evaluate(()=>{catalogHQ.reset();finalReview({number:'A-098',items:[{sku:'001'}]},
    {ticket:'fake',target:{number:'A-098'},lines:[{name:'Fuse',quantity:1,unit_cost:100,unit_price:200}]},
    {target:{number:'A-098',kind:'estimates'}},true)})
  await p.fill('#verifyNumber','A-099')
  assert(await p.isDisabled('#sendPilot'))
  await p.fill('#verifyNumber','A-098')
  assert(await p.isEnabled('#sendPilot'))
  assert.equal(await p.evaluate(()=>submissions),0)
  assert.deepEqual(errors,[])
  console.log('PASS invalid PDF, admin upload, technician lookup, two PDF pages and dynamic confirmation without submission')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e.message);process.exitCode=1})
