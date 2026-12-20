const fs=require('node:fs'), path=require('node:path'), es=require('esbuild')
const worker=fs.readFileSync(require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs'),'utf8')
es.buildSync({entryPoints:[path.join(__dirname,'reader.js')],bundle:true,format:'iife',platform:'browser',target:'chrome120',minify:true,define:{WORKER_TEXT:JSON.stringify(worker)},outfile:'assets/diagram-pdf.js',legalComments:'inline'})
fs.copyFileSync(require.resolve('pdfjs-dist/LICENSE'),'assets/PDFJS-LICENSE.txt')
