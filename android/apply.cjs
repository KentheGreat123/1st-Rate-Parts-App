// Run once in a fresh private copy of the 1.38 build tree.
const fs = require('node:fs'), path = require('node:path')
const read = file => fs.readFileSync(file, 'utf8')
function replace(text, match, value) {
  if (text.split(match).length !== 2) throw Error('Expected one ' + match)
  return text.replace(match, () => value)
}
const file = 'assets/index.html'
const html = require('./assemble.cjs').assemble(read(file))
const main = replace(read('Main.java'),'web.addJavascriptInterface(shelf,','web.addJavascriptInterface(new ReleaseBridge(this),"HQRelease");web.addJavascriptInterface(shelf,')
const compile = replace(read('android.ps1'),' Main.java Shelf.java',' Main.java ReleaseBridge.java Shelf.java')
const manifest = replace(read('AndroidManifest.xml'),'android:versionCode="39" android:versionName="1.38"','android:versionCode="40" android:versionName="1.39"')
require('./pdf/build.cjs')
fs.copyFileSync(path.join(__dirname,'ReleaseBridge.java'),'ReleaseBridge.java')
for(const [name, text] of Object.entries({[file]:html,'Main.java':main,'android.ps1':compile,'AndroidManifest.xml':manifest})) fs.writeFileSync(name,text)
