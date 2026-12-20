// Retain the private build's markup, vendor bundle and client configuration.
// Only the feature sources in this checkout supply application logic.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const order = require('./order.json')
function read(file) {
  return fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n')
}
function source() {
  const files = [...order,'src/home/greeting.js']
  const actual = fs.readdirSync(path.join(__dirname,'src'),{recursive:true})
    .filter(f=>f.endsWith('.js')).map(f=>'src/'+f.replaceAll('\\','/')).concat('update.js')
  if (new Set(files).size !== files.length || actual.sort().join() !== files.sort().join())
    throw Error('Check for missing or duplicate entries in android/order.json')
  const app = order.map(read).join('\n').replace('__HQ_CATALOGS__',()=>JSON.stringify(require('./data/catalog.json')))
  const greeting = read('src/home/greeting.js')
  for (const script of [app,greeting]) {
    if (/<\/script/i.test(script)) throw Error('Unsafe inline script boundary')
    new vm.Script(script)
  }
  return {app,greeting}
}
function assemble(html) {
  const {app,greeting} = source()
  const start = html.lastIndexOf('</script><script>')
  const end = html.indexOf('</script></html>',start)
  if (start<0 || end<0) throw Error('Expected HQ Android HTML wrapper')
  const offset = start+'</script><script>'.length
  const old = html.slice(offset,end)
  const config = old.match(/supabase\.createClient\('(https:\/\/[a-z0-9-]+\.supabase\.co)','(sb_publishable_[\w-]+)'/)
  if (!config || !old.includes('function readInventoryCsv(') || !old.includes('function showChip('))
    throw Error('Expected an existing HQ build with client configuration')
  const script = app.replaceAll('__HQ_ORIGIN__',config[1]).replaceAll('__HQ_PUBLIC_CLIENT__',config[2])
  return html.slice(0,offset).replace(/HCP pilot limited to estimate [0-9]+/g,"HCP estimates")+'\n'+script+'</script>\n<script>\n'+greeting+html.slice(end)
}
module.exports={assemble,source}
if (require.main===module) {
  const file = 'assets/index.html'
  const original = fs.readFileSync(file,'utf8')
  const result = assemble(original)
  if (process.argv.includes('--compare')) {
    const lines = s=>s.split(/\r?\n/).filter(line=>line.trim()).join('\n')
    if (lines(original)!==lines(result)) throw Error('Nonblank source lines changed')
    console.log('All nonblank lines identical in the original and assembled app')
  } else {
    if (!fs.readFileSync('Main.java','utf8').includes('"HQRelease"')) throw Error('Run apply.cjs first')
    require('./pdf/build.cjs')
    fs.writeFileSync(file,result)
  }
}
