// Run from the private Android wrapper. Preserve original artwork outside assets.
const fs=require('node:fs')
const {chromium}=require('../../tests/node_modules/playwright-core')
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const page=await browser.newPage()
  const original=fs.readFileSync(fs.existsSync('assets/chip.png')?'assets/chip.png':'chip-original.png')
  const {encoded,width,height}=await page.evaluate(async png=>{
   const image=new Image()
   image.src='data:image/png;base64,'+png
   await image.decode()
   const canvas=document.createElement('canvas')
   let best,score=Infinity
   for(const size of [Math.min(1024,image.width),768,640,512]){
    canvas.width=size;canvas.height=Math.round(size*image.height/image.width)
    const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    for(const q of [.94,.91,.88,.85,.82,.79,.76,.73,.7]){
     const encoded=canvas.toDataURL('image/webp',q).split(',')[1]
     const error=Math.abs(encoded.length*.75-100000)
     if(error<score){best={encoded,width:canvas.width,height:canvas.height};score=error}
    }
    if(score<5000)break
   }
   return best
  },original.toString('base64'))
  const out=Buffer.from(encoded,'base64')
  if(out.toString('ascii',8,12)!=='WEBP'||out.length>130000)throw Error('Check WebP size')
  fs.writeFileSync('assets/chip.webp',out)
  if(fs.existsSync('assets/chip.png')){
   if(fs.existsSync('chip-original.png'))throw Error('Backup already exists')
   fs.renameSync('assets/chip.png','chip-original.png')
  }
  console.log({before:original.length,after:out.length,width,height})
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
