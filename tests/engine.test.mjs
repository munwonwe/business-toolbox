import test from 'node:test'
import assert from 'node:assert/strict'
import { core, targetRevenue, daily, hourly, orders, parseNumeric, operating, pnl, scenarioResult, investment, ingredientCost, productCost, channelCost, laborCost, reportRecord, daysInMonth, shiftMonth, change, ceil } from '../dist/engine.mjs'
import { newShop, example, fresh, validateBackup, saveState, startState, csv } from '../dist/state.mjs'
import { xlsx } from '../dist/xlsx.mjs'
import { writeFile } from 'node:fs/promises'
const near = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-6, `${actual} vs ${expected}`)
const base = () => core(1e7,5e6,.4)
test('1. 기본 손익분기점과 표시 올림',()=>{
  const r=base()
  assert.equal(r.variable,4e6)
  assert.equal(r.total,9e6)
  assert.equal(r.contribution,6e6)
  assert.equal(r.profit,1e6)
  assert.equal(r.profitRate,.1)
  assert.equal(r.margin,.6)
  near(r.breakeven,25000000/3)
  near(daily(r.breakeven,26),320512.8205128205)
  near(hourly(r.breakeven,26,10),32051.28205128205)
  assert.equal(orders(r.breakeven,26,10000),33)
  assert.equal(ceil(r.breakeven),8333334)
  assert.equal(ceil(daily(r.breakeven,26)),320513)
  near(r.attainment,1.2)
  near(r.safetyRate,1/6)
})
test('2. 목표 수익 역산',()=>{
  near(targetRevenue(5e6,3e6,.6),40000000/3)
  near(targetRevenue(5e6,3e6,.6)-1e7,10000000/3)
})
test('3. 적자 상태의 이익률',()=>{
  const r=core(8e6,5e6,.4)
  assert.equal(r.variable,3.2e6)
  assert.equal(r.total,8.2e6)
  assert.equal(r.profit,-2e5)
  assert.equal(r.profitRate,-.025)
})
test('4. 신규 고용과 부담 회수 매출',()=>{
  const r=core(1e7,7e6,.4)
  assert.equal(r.fixed,7e6)
  assert.equal(r.profit,-1e6)
  near(r.breakeven,35000000/3)
  near(targetRevenue(2e6,0,.6),10000000/3)
  const worker={...fresh('staff'),type:'시급',pay:10000,hours:8,days:20,weekDays:3,insurance:100000,weeklyPay:100000}
  assert.equal(laborCost(worker),1800000)
  assert.equal(laborCost({...worker,paid:100}),1200000)
  near(laborCost({...worker,days:null}),1240000)
})
test('5. 상품 원가, 단위 변환, 마진과 할인',()=>{
  const p={...fresh('products'),price:4500,direct:750,pack:100,payment:90,volume:100}
  const r=productCost(p)
  assert.equal(r.direct,850)
  assert.equal(r.variable,940)
  assert.equal(r.contribution,3560)
  near(r.margin,3560/4500)
  assert.equal(r.discountImpact,-45000)
  assert.equal(productCost({...p,price:500}).contribution,-440)
  const ing={...fresh('ingredients'),cost:9000,qty:1,unit:'kg',used:50,usedUnit:'g',loss:10}
  near(ingredientCost(ing),500)
  assert.equal(ingredientCost({...ing,usedUnit:'ml'}),null)
  assert.equal(ingredientCost({...ing,loss:100}),null)
})
test('6. 배달 정산, 할인 구분, 최소 판매가',()=>{
  const c={...fresh('channels'),price:20000,direct:7000,pack:500,platform:2000,payment:600,shipping:2000,discount:1000,volume:100}
  const r=channelCost(c)
  assert.equal(r.net,19000)
  assert.equal(r.variable,12100)
  assert.equal(r.contribution,6900)
  near(r.rate,6900/19000)
  assert.equal(r.minimum,13100)
  assert.equal(channelCost({...c,promo:'판촉 비용'}).contribution,6900)
  const withRate={...c,platformRate:4, paymentRate:2,feeVat:10,base:'할인 후 주문 매출',credit:500,fixed:50000}
  const result=channelCost(withRate)
  near(channelCost({...withRate,price:result.minimum}).profit,0)
})
test('7. 투자 회수와 예비금은 비용과 조달을 중복 합산하지 않음',()=>{
  const s={...newShop().start,interior:5e7,deposit:1e7,reserve:5e6,equity:35e6,loan:3e7,annualRate:12,recovery:3e6}
  const r=investment(s,base())
  near(r.months,50/3)
  assert.equal(ceil(r.months),17)
  assert.equal(r.needed,65e6)
  assert.equal(r.gap,0)
  assert.equal(r.interest,300000)
  assert.equal(investment({...s,recovery:0},base()).months,null)
  assert.equal(investment({...s,recovery:-1e6},base()).runway,5)
})
test('8. 비정상 입력, 0 값 및 미기록 기간',()=>{
  for(const rate of [1,1.2]) assert.equal(core(1e7,5e6,rate).breakeven,null)
  assert.equal(core(0,5e6,.4).profitRate,null)
  assert.equal(core(0,5e6,.4).profit,-5e6)
  assert.equal(core(100,0,.4).breakeven,0)
  assert.equal(core(100,0,.4).attainment,null)
  assert.equal(orders(100,0,10),null)
  assert.equal(orders(100,1,0),null)
  assert.equal(parseNumeric(' ').value,null)
  assert.equal(parseNumeric('4,500').value,4500)
  for(const input of ['oops','1,00','-1','900719925474099100']) assert.ok(parseNumeric(input).error)
  assert.ok(parseNumeric('29',{max:daysInMonth('2026-02'),integer:true}).error)
  assert.equal(daysInMonth('2028-02'),29)
  assert.equal(shiftMonth('2026-01',-1),'2025-12')
  assert.equal(change(120,null),null)
  assert.equal(change(120,0),null)
})
test('공통 가게, 모드 전환, VAT 및 원천 중복 처리',()=>{
  const shop=example()
  assert.equal(operating(shop).profit,1e6)
  shop.profile.mode='상세'
  assert.equal(operating(shop).profit,1e6)
  Object.assign(shop.profile,{revenue:11e6,vatRate:10})
  near(operating(shop).profit,1e6)
  shop.profile.source='상품 합계'
  const product=operating(shop)
  near(product.variable,shop.products.reduce((acc,p)=>acc+productCost(p).totalVariable,0))
  shop.profile.source='채널 합계'
  const channel=operating(shop)
  near(channel.variable,shop.channels.reduce((acc,c)=>acc+channelCost(c).totalVariable,0))
  const blank=newShop()
  assert.equal(operating(blank),null)
})
test('현금흐름과 대표 보수 분리',()=>{
  const shop=example()
  shop.profile.depreciation=1e5
  shop.profile.owner=3e5
  Object.assign(shop.cash,{interest:1e5,tax:1e5,paidInterest:5e4,principal:2e5,paidTax:2e4,capex:1e5,working:-8e4,draw:5e4})
  const value=pnl(shop,operating(shop))
  assert.equal(value.pretax,800000)
  assert.equal(value.after,700000)
  assert.equal(value.afterOwner,600000)
  assert.equal(value.residual,500000)
  Object.assign(shop.cash,{mode:'실제 입출금',inflow:1e6,outflow:300000})
  assert.equal(pnl(shop,operating(shop)).residual,280000)
})
test('시뮬레이션의 가격·판매량 및 유효 가게 값 격리',()=>{
  const shop=example()
  const snapshot=structuredClone(shop)
  const variable={...fresh('scenarios'),price:10,volume:-10,stepAt:30,stepCost:100000}
  const result=scenarioResult(shop,operating(shop),variable)
  near(result.revenue,9.9e6)
  near(result.variable,3.6e6)
  near(result.fixed,5.1e6)
  near(result.profit,1.2e6)
  assert.deepEqual(shop,snapshot)
  assert.equal(reportRecord(shop.records.at(-1)).profit,1e6)
})
test('로컬 저장, 백업 검증 및 CSV/XLSX 형식',async()=>{
  let stored
  globalThis.localStorage={getItem:()=>stored,setItem:(k,v)=>stored=v}
  const shop=example()
  shop.scenarios[0].volume=null
  const extra=newShop('실제 가게')
  const backup={version:1,shops:[shop,extra],selected:extra.id,theme:'dark',collapsed:false}
  saveState(backup)
  assert.deepEqual(startState().data,backup)
  assert.throws(()=>validateBackup({...backup,version:2}),/v1/)
  assert.throws(()=>validateBackup({...backup,shops:[shop,shop]}),/중복/)
  assert.throws(()=>validateBackup({...backup,shops:[{...shop,profile:{...shop.profile,days:31}}]}),/영업일/)
  assert.throws(()=>validateBackup({...backup,shops:[{...shop,profile:{...shop.profile,revenue:-1}}]}),/허용 범위/)
  stored='invalid'
  assert.match(startState().error,/자동 저장/)
  assert.equal(csv([['한글','=SUM(1,2)',-3]]),'\ufeff"한글","\'=SUM(1,2)","-3"')
  const book=xlsx([['항목','금액'],['한글 테스트',123]])
  const content=Buffer.from(await book.arrayBuffer())
  assert.equal(content.readUInt32LE(0),0x04034b50)
  assert.ok(content.includes(Buffer.from('한글 테스트')))
  if(process.env.TOOLBOX_QA_XLSX) await writeFile(process.env.TOOLBOX_QA_XLSX,content)
})
