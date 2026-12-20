const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const js = require('fs').readFileSync(__dirname+'/../android/update.js','utf8')
async function run(){
 const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try {
  const page = await browser.newPage({viewport:{width:360,height:640}})
  page.setDefaultTimeout(3000)
  await page.route('**/*', r=>r.fulfill({contentType:'text/html',body:'<body></body>'}))
  const url='https://drive.google.com/file/d/example/view'
  async function launch(code,required=false,link=url,installed=39){
   await page.goto('https://parts.invalid/')
   await page.evaluate(({code,required,link,installed})=>{
    window.HQRelease={installed:()=>installed,open:url=>window.clicked=url}
    window.sb={auth:{getSession:async()=>({data:{session:{}}})},rpc:name=>({abortSignal:async()=>{
     if(!code || name!=='parts_release_v1') throw Error('offline')
     return {data:{version_code:code,version_name:'1.39',download_url:link,required}}
    }})}
   },{code,required,link,installed})
   await page.addScriptTag({content:js})
  }
  const visible=()=>page.locator('dialog[open]').count()
  for(const n of [0,38,39]){await launch(n);assert.equal(await visible(),0)}
  await launch(40,true,'https://drive.google.com.other.invalid/');assert.equal(await visible(),0)
  await launch(40);await page.getByText('Update',{exact:true}).click()
  assert.equal(await page.evaluate(()=>window.clicked),url)
  await page.getByText('Later').click();assert.equal(await visible(),0)
  await launch(40,true);await page.keyboard.press('Escape')
  await page.getByText('Check again').click();assert.equal(await visible(),1)
  await launch(0);assert.equal(await visible(),1)
  await launch(0,false,url,40);assert.equal(await visible(),0)
  console.log('Passed offline, older, current, invalid link, optional, required, retry, cached requirement and updated install')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
