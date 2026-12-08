import test from 'node:test'
import assert from 'node:assert/strict'
import { cashForecast, evaluateDecisions, recordedMetrics } from '../dist/business-model.mjs'
import { blankMax, normalize, salesSummary } from '../dist/max-model.mjs'
import { example, validateBackup } from '../dist/state.mjs'

const today='2026-12-08'
const booking=(date,kind,amount,actual={})=>({date,kind,amount,...actual})

test('30-day forecast handles overdue, actual, zero and boundary entries',()=>{
  const rows=[
    booking('2026-12-07','카드 정산',50),
    booking(today,'급여',180),
    booking(today,'배달 정산',500,{actualDate:today,actualAmount:470}),
    booking('2027-01-06','대출 원금',20),
    booking('2027-01-07','대출 이자',10),
  ]
  const settings={opening:100,variance:20,taxReserve:30,monthlyBurn:35}
  const forecast=cashForecast(rows,settings,today,30)
  assert.equal(forecast.horizon,'2027-01-06')
  assert.equal(forecast.receipts,50)
  assert.equal(forecast.outflows,200)
  assert.equal(forecast.runway,2)
  assert.deepEqual(forecast.scenarios.map(r=>r.available),[-40,-50,-60])
  assert.deepEqual(forecast.scenarios.map(r=>r.shortage),[today,today,today])
  assert.equal(cashForecast(rows,settings,today,60).scenarios[1].available,-60)
  assert.equal(cashForecast(rows,{...settings,opening:null},today,90).scenarios[1].available,null)
  assert.equal(cashForecast([], {...settings,opening:-1},today,30).scenarios[1].shortage,today)
})

test('price, volume and marketing apply marginal costs, including price-based fees',()=>{
  const trial=evaluateDecisions({price:100,cost:40,volume:100,fee:10,newPrice:120,volumeLoss:20,adSpend:120,adOrders:5,costCut:100,revenueGoal:101,ticket:20,customers:5})
  assert.deepEqual(trial,{units:80,base:5000,proposed:5440,delta:440,needed:3,adProfit:130,annual:1200,customers:6,ticket:20.2})
  const missing=evaluateDecisions({price:100,cost:101,adSpend:200,revenueGoal:0,ticket:0})
  assert.equal(missing.needed,null)
  assert.equal(missing.customers,null)
  assert.equal(missing.delta,null)
  assert.equal(evaluateDecisions({price:100,cost:40,volume:0,newPrice:90,volumeLoss:100}).delta,0)
})

test('v1/v2 backups remain readable and v3 data survives validating a JSON round trip',()=>{
  const shop=example()
  const old={version:1,selected:shop.id,shops:[shop]}
  delete shop.max
  assert.equal(validateBackup(old).shops[0].max,undefined)
  shop.max=blankMax()
  delete shop.max.cashPlan
  delete shop.max.cashEvents
  assert.equal(validateBackup(old).shops[0].max.cashPlan.opening,null)
  shop.max.cashPlan={opening:-10,variance:0,taxReserve:0,safety:200,monthlyBurn:30}
  shop.max.cashEvents=[{id:'cash-1',...normalize('cashEvents',{name:'배달',kind:'배달 정산',date:today,amount:123,actualDate:today,actualAmount:0})}]
  const migrated=validateBackup(JSON.parse(JSON.stringify(old)))
  assert.deepEqual(migrated.shops[0].max.cashPlan,shop.max.cashPlan)
  assert.deepEqual(migrated.shops[0].max.cashEvents,shop.max.cashEvents)
  assert.throws(()=>normalize('cashEvents',{name:'배달',kind:'배달 정산',date:today,amount:100,actualAmount:0}),/함께/)
  assert.throws(()=>normalize('cashEvents',{name:'배달',kind:'배달 정산',date:today}),/예정 금액/)
})

test('actual tax and return rates do not infer missing observations',()=>{
  const shop=example()
  const sales=(date,customers,returning)=>normalize('sales',{date,customers,returning,gross:2000,status:'영업',source:'총매출 직접 입력'})
  shop.max=blankMax()
  shop.profile.month='2026-12'
  shop.records=[{month:'2026-12',revenue:1000,cogs:250,tax:null},{month:'2026-11',revenue:900,cogs:200,tax:50}]
  shop.max.sales=[sales(today,20,4),sales('2026-12-07',80,null),sales('2026-12-01',30,0)]
  assert.equal(salesSummary(shop.max.sales,'2026-12-01',today).returningRate,.08)
  assert.equal(recordedMetrics(shop,today).afterTax,null)
  assert.equal(recordedMetrics(shop,today).week,4000)
  assert.deepEqual(recordedMetrics(shop,today).contributors,[['순매출',100],['매출원가',-50]])
  assert.throws(()=>sales(today,4,5),/재방문/)
  assert.equal(normalize('shifts',{worker:'A',date:today,hours:2,wage:30}).band,'미분류')
})
