// Invoked by security.cjs after two authorized stock adjustments.
// This fixture starts with 6 units of A at VAN, revision 3.
const assert = require('node:assert/strict')
module.exports = async function stockChecks({exec,value,call,id,change}) {
  const signIn = user => exec("reset role;set app.uid='"+id(user)+"';set role authenticated")
  const balances = async () => {
    const {stock} = await call('live',{op:'read'})
    return stock.map(s=>[s.location,s.qty,s.version])
  }
  const transfer = p => call('transfer_v1',{sku:'A',from:'VAN',to:'SHOP',qty:2,sourceVersion:3,targetVersion:0,...p})
  await signIn(1)
  assert.deepEqual(await balances(),[['VAN',6,3]])
  for (const bad of [{qty:0},{qty:-1},{to:'van'}]) await assert.rejects(transfer(bad),/different locations/)
  for (const bad of [{qty:7},{sourceVersion:2},{targetVersion:3}]) await assert.rejects(transfer(bad),/Stock changed/)
  await assert.rejects(call('live',{...change,delta:-7,version:3}),/insufficient quantity/)
  assert.equal((await transfer()).ok,true)
  assert.deepEqual(await balances(),[['SHOP',2,1],['VAN',4,4]])
  await assert.rejects(transfer(),/Stock changed/)
  await signIn(0)
  assert.equal((await transfer({from:'SHOP',to:'VAN',qty:2,sourceVersion:1,targetVersion:4})).ok,true)
  const after=[['SHOP',0,2],['VAN',6,5]]
  assert.deepEqual(await balances(),after)
  // VAN is processed before ZONE. Fail the second write after debit.
  await exec("reset role;alter table parts_hq.stock add constraint fixture_reject check(location<>'ZONE');set role authenticated")
  await assert.rejects(transfer({to:'ZONE',sourceVersion:5}),/fixture_reject/)
  assert.deepEqual(await balances(),after)
  const batch=[{...change,location:'SHOP',version:2,delta:1,request:id(8)},
               {...change,version:5,delta:-7,request:id(9)}]
  await assert.rejects(call('csv_v1',batch),/insufficient quantity/)
  assert.deepEqual(await balances(),after)
  assert.equal((await call('live',{op:'read'})).moves.length,6)
  batch[1].delta=-1
  await call('csv_v1',batch)
  assert.deepEqual(await balances(),[['SHOP',1,3],['VAN',5,6]])
  await exec('reset role')
  console.log('Passed new/existing locations, count conservation, stale versions, negative stock and atomic transfer and CSV rollback')
}
