import test from 'node:test'
import assert from 'node:assert/strict'
import { cashForecast, settlementSummary, planPace } from '../dist/business-model.mjs'
import { blankMax, normalize } from '../dist/max-model.mjs'
import { newShop, validateBackup } from '../dist/state.mjs'

const today='2026-12-28'
const event=(patch={})=>normalize('cashEvents',{
  name:'정산',kind:'카드 정산',date:today,saleDate:'2026-12-27',channel:'매장',
  grossSettlement:500,feeSettlement:30,discountSettlement:50,adsSettlement:20,otherSettlement:10,...patch,
})

test('card and delivery details derive the net amount while preserving an explicit zero',()=>{
  assert.equal(event().amount,390)
  assert.equal(event({amount:0}).amount,0)
  assert.throws(()=>event({adsSettlement:900}),/공제 합계/)
  assert.throws(()=>event({saleDate:'2026-12-29'}),/결제일/)
  assert.throws(()=>event({actualDate:today}),/함께/)
})

test('monthly reconciliation distinguishes settled, outstanding and late without counting paid receipts in the forecast',()=>{
  const rows=[event({actualDate:today,actualAmount:340}),event({date:'2026-12-27'}),event({date:'2027-01-02'}),event({kind:'급여',amount:100})]
  const settings={opening:0,safety:null,variance:0}
  const forecast=cashForecast(rows,settings,today,7)
  assert.equal(forecast.horizon,'2027-01-03')
  assert.equal(forecast.receipts,780)
  assert.equal(forecast.outflows,100)
  assert.deepEqual(settlementSummary(forecast.rows,'2026-12'),[{channel:'매장',expected:780,received:340,variance:-50,open:390,overdue:390}])
  assert.equal(settlementSummary(cashForecast([event({actualDate:today,actualAmount:0})],settings,today,7).rows,'2026-12')[0].received,0)
})

test('month-end pace caps remaining business days and requires same-month targets',()=>{
  const shop=newShop()
  shop.profile.month='2026-12'
  shop.profile.days=20
  shop.max=blankMax()
  assert.equal(planPace(shop,today,500).projected,null)
  shop.max.sales=[normalize('sales',{date:today,status:'영업',source:'총매출 직접 입력',gross:100})]
  assert.deepEqual(planPace(shop,today,500),{month:'2026-12',remaining:3,projected:400,required:400/3})
  assert.equal(planPace(shop,'2026-12-31',500).required,null)
  assert.equal(planPace(shop,today,100).required,0)
  shop.profile.month='2026-11'
  assert.equal(planPace(shop,today,500).remaining,null)
})

test('v3.0 backups keep old finance rows and new tasks and intro settings round-trip by shop',()=>{
  const shop=newShop('가게 하나'), other=newShop('가게 둘')
  shop.max={...blankMax(),cashEvents:[{id:'entry-1',kind:'카드 정산',date:today,name:'기존 정산',amount:300}]}
  delete shop.max.tasks
  const old={version:1,shops:[shop,other],selected:shop.id}
  const migrated=validateBackup(old)
  assert.deepEqual(migrated.shops[0].max.tasks,[])
  assert.equal(migrated.shops[0].max.cashEvents[0].amount,300)
  migrated.introEnabled=false
  migrated.shops[0].max.tasks=[{id:'task-1',...normalize('tasks',{kind:'재고 발주',status:'완료',date:today,name:'원두 발주'})}]
  migrated.shops[0].max.cashEvents.push({id:'entry-2',...event()})
  const restored=validateBackup(JSON.parse(JSON.stringify(migrated)))
  assert.equal(restored.introEnabled,false)
  assert.deepEqual(restored.shops[0].max.tasks,migrated.shops[0].max.tasks)
  assert.equal(restored.shops[0].max.cashEvents[1].channel,'매장')
  assert.equal(restored.shops[1].max,other.max)
  assert.throws(()=>normalize('tasks',{name:'발주',kind:'재고 발주',status:'완료',date:'2026-02-30'}),/형식/)
})
