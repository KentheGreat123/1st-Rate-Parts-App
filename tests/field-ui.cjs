const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const page=await browser.newPage({viewport:{width:360,height:720}})
  page.setDefaultTimeout(4000)
  const failures=[],requests=[]
  page.on('pageerror',e=>failures.push(e.message))
  await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   requests.push(url.pathname+url.search)
   if(url.pathname==='/invite/fallback.js')return r.fulfill({contentType:'application/javascript',body:read('hosting/invite/fallback.js')})
   return r.fulfill({contentType:'text/html',body:url.pathname==='/invite/'?read('hosting/invite/index.html'):'<button id="joinHQ"></button><dialog id="partSheet"></dialog><div id="prefs"></div>'})
  })
  const token='x'.repeat(64)
  await page.goto('https://1stratehq.com/invite/#token='+token)
  await page.getByText('Copy private invitation').waitFor()
  assert.equal(page.url(),'https://1stratehq.com/invite/')
  assert.equal(requests.some(r=>r.includes(token)),false)
  assert.equal(await page.getByText('Download HQ').getAttribute('href'),'/download/1st-Rate-HQ.apk')
  await page.goto('https://parts.invalid/')
  const src=name=>read('android/src/'+name+'.js')
  await page.addScriptTag({content:`
   const $=id=>document.getElementById(id),epoch=1,liveScan=null
   let user=null,optionsHQ={team:{},my:{push:true}},calls=[],generation=0
   const meHQ=()=>optionsHQ.my
   const sb={auth:{verifyOtp:async()=>{calls.push('verify');return {data:{session:{}}}},
   updateUser:async()=>({}),signOut:async()=>{}},rpc:(name,p)=>{
    if(name==='hq_device')return {abortSignal:async()=>{calls.push(p.registration?'register':'remove');return {data:true}}}
    calls.push(name)
    return {data:name==='hq_invitation_valid'?true:{added:true}}
   },functions:{invoke:async()=>({data:{appId:'fixture'}})}}
   window.HQDelivery={allowed:()=>true,needsRefresh:()=>false,registered(){},device:()=>'mock',stop(){},
     enroll:(cfg,user,id)=>window.hqToken(id,'fake-device-token')}
   `+src('shared/buttons')+'\n'+src('housecall-pro/cart')+'\n'+src('invites/accept')+'\n'+src('settings/push')+'\n'+src('settings/preferences').split('function settingToggle')[1].split('function personalHQ')[0].replace(/^/,'function settingToggle')})
  await page.evaluate(t=>window.hqInvite(t),token)
  assert.equal((await page.evaluate(()=>calls)).length,0)
  await page.fill('#newPass','short')
  await page.click('#activate')
  assert.equal((await page.evaluate(()=>calls)).length,0)
  await page.fill('#newPass','test fixture only')
  await page.click('#activate')
  await page.getByText('Welcome to HQ').waitFor()
  await page.click('#done')
  await page.evaluate(async()=>{user={id:'person'};pushHQ.controls($('prefs'),meHQ());await pushHQ.sync()})
  await page.getByText('Registered for push on this phone.').waitFor()
  assert.equal(await page.locator('#prefs input[type=checkbox]').count(),5)
  await page.uncheck('#pref_push_chat')
  assert.equal(await page.evaluate(()=>meHQ().push_chat),false)
  await page.evaluate(()=>pushHQ.stop())
  assert.deepEqual(await page.evaluate(()=>calls),['verify','hq_invitation_valid','parts_staff_v1','register','remove'])
  assert.deepEqual(failures,[])
  console.log('PASS browser download fallback, invite handling, password check, device registration, four categories and logout')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
