// Run inside the private wrapper after assemble.cjs and compress.cjs.
const fs=require('node:fs'),path=require('node:path')
const field=__dirname
const copy=(name,to=name)=>fs.copyFileSync(path.join(field,name),to)
if(!fs.existsSync('assets/chip.webp')||fs.existsSync('assets/chip.png'))throw Error('Run compress.cjs first')
fs.mkdirSync('native',{recursive:true})
for(const file of 'Shelf Supplier SavedLogin LiveReader Scan Jumper Decoder ReleaseBridge'.split(' '))fs.copyFileSync(file+'.java','native/'+file+'.java')
for(const file of ['HQMessaging.java','Invites.java'])copy(file,'native/'+file)
for(const file of ['build.gradle','settings.gradle','keep.pro'])copy(file)
fs.writeFileSync('gradle.properties','android.useAndroidX=true\norg.gradle.jvmargs=-Xmx2048m\n')
const main=fs.readFileSync('Main.java','utf8')
 .replaceAll('chip.png','chip.webp').replace('WebResourceResponse("image/png",null,getAssets().open("chip.webp")','WebResourceResponse("image/webp",null,getAssets().open("chip.webp")')
 .replace(' public void onCreate(Bundle b){',` private final Invites invites=new Invites(this);
 @Override protected void onNewIntent(android.content.Intent next){
  super.onNewIntent(next);setIntent(next);invites.receive(next);
 }
 public void onCreate(Bundle b){`)
 .replace('super.onCreate(b);','super.onCreate(b);invites.receive(getIntent());')
 .replace('web.addJavascriptInterface(new ReleaseBridge','web.addJavascriptInterface(new HQMessaging.Bridge(this),"HQDelivery");web.addJavascriptInterface(new ReleaseBridge')
 .replace('v.clearHistory();','v.clearHistory();if("https://parts.invalid/".equals(url))invites.ready();')
 .replace('if(n==73)reader.permission();','if(n==73)reader.permission();if(n==908 && web!=null)web.evaluateJavascript("window.hqPermissionChanged?.()",null);')
if(!main.includes('invites.ready()')||!main.includes('private final Invites')||!main.includes('"HQDelivery"'))throw Error('Unexpected private wrapper')
fs.writeFileSync('native/Main.java',main)
const manifest=fs.readFileSync('AndroidManifest.xml','utf8')
if(!manifest.includes('android:name=".HQMessaging$Startup"')){
 fs.writeFileSync('AndroidManifest.xml',manifest.replace(' package="com.firstrate.parts.estimates"','')
 .replace('<application ','<application android:name=".HQMessaging$Startup" ')
 .replace('<activity android:name=".Supplier"',`<meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false"/>
 <service android:name=".HQMessaging" android:exported="false">
  <intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT"/></intent-filter>
 </service>
 <activity android:name=".Supplier"`)
 .replace(/<\/intent-filter>\s*<\/activity><\/application>/,`</intent-filter>
 <intent-filter android:autoVerify="true">
  <action android:name="android.intent.action.VIEW"/>
  <category android:name="android.intent.category.DEFAULT"/>
  <category android:name="android.intent.category.BROWSABLE"/>
  <data android:scheme="https" android:host="1stratehq.com" android:path="/invite/"/>
 </intent-filter></activity></application>`))
}
if(!fs.readFileSync('AndroidManifest.xml','utf8').includes('android:autoVerify="true"'))throw Error('Missing App Links')
fs.writeFileSync('AndroidManifest.xml',fs.readFileSync('AndroidManifest.xml','utf8').replace(/<uses-sdk[^>]+>/,'').replace(/ android:versionCode="[0-9]+" android:versionName="[^"]+"/,''))
const file='assets/index.html'
fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('chip.png','chip.webp'))
