const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const vm = require('node:vm')
const {assemble,source} = require('../android/assemble.cjs')
const files = ['shared/permissions','shared/normalize','inventory/minimum','inventory/dashboard-csv','inventory/csv']
const context = vm.createContext({})
for (const file of files) {
  const src = fs.readFileSync(__dirname+'/../android/src/'+file+'.js','utf8')
  vm.runInContext(src, context, {filename:file})
}
const parse = text => context.readInventoryCsv(text)
const header = 'Part Number,Description,Location,Quantity\n'
const row = '00027,"Motor, ""quiet""",Truck 1,3'
test('assembly includes every feature once and keeps configuration outside source',()=>{
  const {app} = source()
  assert.ok(app.startsWith("'use strict';"))
  assert.doesNotMatch(app,/sb_publishable_|https:\/\/[\w-]+\.supabase\.co/)
  const fixture = "</script><script>supabase.createClient('https://fixture.supabase.co','sb_publishable_" +
    "fixture');function readInventoryCsv(){}function showChip(){}</script></html>"
  const result = assemble(fixture)
  assert.equal(assemble(result)===result,true)
  assert.doesNotMatch(result,/__HQ_/)
  assert.throws(()=>assemble('unrelated app'),/wrapper/)
})
test('only office and admin can edit stock, technicians retain team actions',()=>{
  for(const [role,stock,team] of [['admin',true,true],['office',true,true],['technician',false,true],
    ['viewer',false,false],['disabled',false,false],['unknown',false,false]]){
    context.data={role}
    assert.equal(vm.runInContext('canCreate()',context),stock)
    assert.equal(vm.runInContext('canAdjust()',context),team)
  }
})
test('zero stock stays visible only with a minimum',()=>{
  for(const [qty,minimum,expected] of [[0,0,false],[0,1,true],[1,0,true],[2,2,true],[0,undefined,false]])
    assert.equal(context.visibleStock({qty,minimum}),expected)
})
test('CSV keeps leading zeros, quoted fields, BOM and mixed line breaks',()=>{
  const [a,b]=parse('\uFEFF'+header.trim()+'\r\n'+row+'\r\nA1,"Line\nTwo",Shop,0')
  assert.equal(a.sku,'00027')
  assert.equal(a.description,'Motor, "quiet"')
  assert.equal(a.location,'TRUCK 1')
  assert.equal(a.qty,3)
  assert.equal(b.description,'Line Two')
  assert.equal(b.qty,0)
})
test('rejects duplicates, broken quotes, invalid counts and ambiguous headings',()=>{
  assert.throws(()=>parse(header+row+'\n00027,Motor,truck 1,2'),/Duplicate/)
  assert.throws(()=>parse(header+'1,"Broken,X,5'),/closing quote/)
  for (const n of ['-1','1.5','2147483648','1e3','']) assert.throws(()=>parse(header+'1,Part,X,'+n),/Quantity/)
  assert.throws(()=>parse(header.trim()+',Qty\n'+row+',2'),/exactly one/)
  assert.throws(()=>parse(header+'1,Part,X'),/Column count/)
})
test('truck and bin export strips repeated part number',()=>{
  const [part]=parse('itemCode,itemName,truckName,binName,quantity\n0012,0012 Pump,Van 14,A1,4')
  assert.equal(part.description,'Pump')
  assert.equal(part.location,'VAN 14 · BIN A1')
})
test('Encompass month-end file across five locations and 2000-row limit',()=>{
  const columns='truckName,binName,partNumber,quantity,avgCost,currentCost,listPrice\n'
  const rows=Array.from({length:2001},(_,i)=>'Van '+(i%5)+',A,00'+i+' Motor,2 Edit,1,1,2')
  const batch=n=>parse(columns+rows.slice(0,n).join('\n'))
  const imported=batch(1539)
  assert.equal(imported.length,1539)
  assert.equal(new Set(imported.map(x=>x.location)).size,5)
  assert.equal(imported[1].sku,'001')
  assert.equal(imported[1].qty,2)
  assert.equal(batch(2000).length,2000)
  assert.throws(()=>batch(2001),/2,000/)
})
