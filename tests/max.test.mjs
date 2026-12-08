import test from 'node:test'
import assert from 'node:assert/strict'
import {blankMax, normalize, validateMax, salesSummary, targetGap, monthPerformance, priceCase, amortize, expandShop, stockPosition, sensitivity, riskGrid, csvRows, netSales} from '../dist/max-model.mjs'
import {example, newShop, validateBackup, saveState, startState} from '../dist/state.mjs'
import {core, productCost, investment, sum} from '../dist/engine.mjs'
const close=(n,v)=>assert.ok(Math.abs(n-v)<1e-7,`${n} vs ${v}`)
test('A/B: 손익분기점과 가격을 바꿨을 때 기존 이익 유지량',()=>{
 const r=core(10000000,5000000,.4)
 assert.equal(r.profit,1000000)
 close(r.breakeven,5000000/.6)
 close(r.safetyRate,1/6)
 const price=priceCase({price:4500,next:5000,cost:1500,volume:3000})
 assert.equal(price.old,3000)
 assert.equal(price.contribution,3500)
 assert.equal(price.base,9000000)
 assert.equal(price.minimum,2572)
 close(price.drop,1/7)
 assert.equal(priceCase({price:4500,next:1400,cost:1500,volume:3000}).minimum,null)
})
test('C/H: 원재료 수율·동일 재료의 원가 전파 및 확정 기록 유지',()=>{
 const s=example(); const previous=s.records.at(-1).cogs
 s.max=blankMax()
 s.max.materials=[{id:'bean',...normalize('materials',{name:'원두',price:20000,qty:1,unit:'kg',loss:20}),history:[]}]
 for(let i=0;i<2;i++){
   s.products[i].id='p-'+i
   s.max.recipes.push({id:'r-'+i,product:'p-'+i,material:'bean',used:100,unit:'g',loss:null})
 }
 let costs=expandShop(s).products.map(p=>productCost(p).direct)
 assert.equal(costs[0]-850,2500)
 s.max.materials[0].price=28000
 const newer=expandShop(s).products.map(p=>productCost(p).direct)
 assert.deepEqual(newer.map((cost,i)=>cost-costs[i]),[1000,1000,0])
 assert.equal(s.records.at(-1).cogs,previous)
 assert.throws(()=>validateMax({...s.max,recipes:[{...s.max.recipes[0],unit:'ml'}]}),/단위/)
})
test('D: 일별 합산, 휴무, 무기록, 월 실적 원천 및 남은 목표',()=>{
 const row={status:'영업',source:'채널 합산',date:'2026-11-26',cash:130000,card:530000,refund:60000}
 assert.equal(netSales(normalize('sales',row)),600000)
 const s=example();s.max=blankMax()
 s.max.sales=[{id:'x',...normalize('sales',row)},{id:'y',...normalize('sales',{date:'2026-11-25',status:'휴무',source:row.source})}]
 const g=salesSummary(s.max.sales,'2026-11-25','2026-11-27')
 assert.deepEqual([g.days,g.closed,g.total],[1,1,600000])
 assert.equal(salesSummary(s.max.sales,'2026-11-27','2026-11-28').total,null)
 assert.equal(monthPerformance(s,'2026-11').revenue,10000000)
 s.max.periods['2026-11']='일별 판매 합산'
 assert.equal(monthPerformance(s,'2026-11').revenue,600000)
 assert.deepEqual(targetGap(15000000,12400000,5),{gap:2600000,daily:520000})
 assert.equal(targetGap(15000000,12400000,0).daily,null)
 assert.throws(()=>normalize('sales',{...row,date:'2026-02-30'}),/형식/)
 assert.throws(()=>normalize('sales',{...row,refund:700000}),/금액/)
})
test('E/F: 운영 예비자금과 실제 재고 이동',()=>{
 const r=investment({reserve:30e6,recovery:-4e6},null,null)
 close(r.runway,7.5)
 assert.equal(30e6+r.monthly*7,2e6)
 const item={id:'a',initial:100}
 assert.equal(stockPosition(item,[{item:'a',kind:'입고',qty:30},{item:'a',kind:'출고',qty:25},{item:'a',kind:'폐기',qty:5}]),100)
 assert.equal(stockPosition({id:'a'},[]),null)
 assert.throws(()=>normalize('moves',{item:'a',date:'2026-11-25',kind:'폐기',qty:-1}),/수량/)
})
test('G: 대출 상환, 0% 금리와 중도상환',()=>{
 const loan={principal:12e6,rate:6,months:12,grace:0,method:'원금균등'}
 const result=amortize(loan)
 assert.equal(result[0].principal,1e6)
 assert.equal(result[0].interest,60000)
 assert.equal(result[0].payment,1060000)
 assert.equal(result.at(-1).interest,5000)
 assert.equal(sum(result.map(r=>r.interest)),390000)
 assert.equal(result.at(-1).balance,0)
 assert.equal(amortize({...loan,rate:0,method:'원리금균등'})[0].payment,1e6)
 const next=amortize({...loan,method:'만기일시',preMonth:3,prepay:2e6,fee:1000})
 assert.equal(next[2].fee,1000)
 assert.equal(next[2].balance,10e6)
 assert.equal(next.at(-1).principal,10e6)
})
test('민감도 기준점·위험 범위·CSV 줄바꿈',()=>{
 const base={price:4500,unit:1500,volume:3000,fixed:4000000,revenue:13500000,rate:1/3,rent:1300000}
 assert.equal(sensitivity(base,'가격 × 판매량',1,1).profit,5000000)
 assert.equal(sensitivity(base,'판매가격 × 재료비',1,1.1).profit,4550000)
 const risk=riskGrid([0,100],[0,.5],[50,90])
 assert.equal(risk.iterations,729)
 assert.equal(risk.low,-90)
 assert.equal(risk.high,50)
 assert.deepEqual(csvRows('\ufeffdate,memo\r\n2026-11-26,"매출, ""배달""\n한 줄"'),[['date','memo'],['2026-11-26','매출, "배달"\n한 줄']])
 assert.throws(()=>csvRows('a,b\n"c,d'),/닫히지/)
})
test('동일 키의 v1 백업 및 v2 확장 왕복과 참조 보호',()=>{
 const v1=example(), backup={version:1,shops:[v1],selected:v1.id,theme:'light',collapsed:false}
 assert.deepEqual(validateBackup(backup),backup)
 const next=structuredClone(backup), v2=next.shops[0]
 v2.max=blankMax()
 v2.max.sales.push({id:'one',...normalize('sales',{date:'2026-11-26',status:'영업',source:'총매출 직접 입력',gross:0})})
 const extra=newShop('다른 가게')
 next.shops.push(extra)
 let raw
 globalThis.localStorage={getItem:(key)=>{assert.equal(key,'business-toolbox-v1');return raw},setItem:(key,value)=>{assert.equal(key,'business-toolbox-v1');raw=value}}
 saveState(next)
 const restored=startState().data
 assert.equal(restored.shops[0].max.sales[0].gross,0)
 assert.equal(restored.shops[1].max,undefined)
 assert.throws(()=>validateMax({...v2.max,schema:999}),/버전/)
 assert.throws(()=>validateMax({...v2.max,moves:[{id:'x',item:'none',date:'2026-11-26',kind:'폐기',qty:1}]}),/연결/)
})
