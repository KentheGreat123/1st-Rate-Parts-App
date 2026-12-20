const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const read=p=>fs.readFileSync(__dirname+'/../android/src/'+p+'.js','utf8')
async function test(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const page=await browser.newPage({viewport:{width:360,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(3500)
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<div id="metrics"></div><div class="scanrow"><input id="search"></div><dialog></dialog><p id="savedConnection"></p>'}))
  await page.goto('https://hq.invalid/')
  await page.addScriptTag({content:`
   const $=id=>document.getElementById(id),sheet=document.querySelector('dialog'),esc=String,epoch=1
   const data={role:'technician'},user={id:'tech'},canCreate=()=>false
   function paint(s){sheet.innerHTML=s;if(!sheet.open)sheet.showModal()}
   const calls=[]
   window.PartCamera={start(id){window.camera=id},stop(){}}
   const sb={rpc(name,{p}){return {abortSignal(){calls.push(p);return {data:p.op==='list'?{jobs:[{id:'jobid',job:'42',van:'VAN'}],events:[]}:{ok:true}}}}}}
   `+['shared/buttons','shared/scanner','inventory/scan-queue','inventory/scan'].map(read).join('\n')+'\nvanScans.tick()'})
  assert.deepEqual(errors,[])
  await page.click('#jobScans')
  await page.getByText('#42 · VAN').click()
  await page.fill('#scanSymptom','Noise')
  await page.getByText('Start scanning').click()
  const scan=()=>page.evaluate(()=>window.liveFrame(window.camera,'code','001-AB',0))
  await scan()
  await page.getByText('Scan another').click()
  await page.context().setOffline(true)
  await scan()
  assert.equal(await page.evaluate(()=>calls.filter(p=>p.op==='scan').length),1)
  await page.context().setOffline(false)
  await page.waitForFunction(()=>calls.filter(p=>p.op==='scan').length===2)
  const scans=await page.evaluate(()=>calls.filter(p=>p.op==='scan'))
  assert.notEqual(scans[0].request,scans[1].request)
  assert.ok(scans.every(x=>x.sku==='001-AB'&&x.assignment==='jobid'&&!('qty' in x)))
  assert.deepEqual(errors,[])
  console.log('Passed mobile scan, repeat, leading zeros and reconnect')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
