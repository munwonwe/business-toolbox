import { ceil, ratio, reportRecord, sum, change, shiftMonth, daysInMonth } from './engine.mjs'
import { cashKinds, dayShift, monthPerformance, salesSummary, shopMax, weekStart } from './max-model.mjs'

export const isInflow = kind => cashKinds.indexOf(kind) >= 0 && cashKinds.indexOf(kind) < 3

export function cashForecast(events, settings, today, days) {
  const signed = (amount, incoming) => incoming ? amount : -amount
  const horizon = dayShift(today, days - 1)
  const rows = events.map(event => {
    const incoming = isInflow(event.kind)
    const actual = Boolean(event.actualDate && event.actualDate <= today)
    return {
      ...event, incoming, actual,
      overdue: !actual && event.date < today,
      delta: signed(event.amount, incoming),
    }
  })
  const scheduled = rows.filter(row => !row.actual && row.date <= horizon)
  const dates = new Map()
  for (const row of scheduled) {
    const date = row.overdue ? today : row.date
    const pair = dates.get(date) ?? [0, 0]
    pair[row.incoming ? 0 : 1] += row.delta
    dates.set(date, pair)
  }
  const variation = (settings.variance ?? 20) / 100
  const scenarios = [1 + variation, 1, 1 - variation].map(factor => {
    let available = settings.opening
    let shortage = available != null && available < 0 ? today : null
    let low = available
    const points = []
    for (let i = 0; i < days; i++) {
      const day = dayShift(today, i)
      const [income, outflow] = dates.get(day) ?? [0, 0]
      if (available != null) {
        available += income * factor + outflow
        low = Math.min(low, available)
        if (available < 0) shortage ??= day
      }
      points.push(available)
    }
    return { available, shortage, low, points }
  })
  return { horizon, rows, scenarios, safetyGap:settings.safety==null||scenarios[1].low==null?null:Math.max(0,settings.safety-scenarios[1].low), receipts:sum(scheduled.filter(r=>r.incoming).map(r=>r.amount)),
    outflows:sum(scheduled.filter(r=>!r.incoming).map(r=>r.amount)),
    runway:ratio(settings.opening==null?null:Math.max(0,settings.opening-(settings.taxReserve??0)),settings.monthlyBurn),
    reserveGap:settings.opening==null||settings.taxReserve==null?null:Math.max(0, settings.taxReserve-settings.opening) }
}

export function recordedMetrics(shop, today) {
  const {sales}=shopMax(shop)
  const period=shop.profile.month
  const prior=shiftMonth(period,-1)
  const current=monthPerformance(shop,period)
  const previous=monthPerformance(shop,prior)
  const recordCosts=['cogs','variable','fixed','labor','rent']
  const complete=record=>record?.revenue!=null&&!record.unrecorded&&recordCosts.some(key=>record[key]!=null)
  const profit=complete(current)?reportRecord(current).profit:null
  const priorProfit=complete(previous)?reportRecord(previous).profit:null
  const month=salesSummary(sales,today.slice(0,7)+'-01',today)
  const currentRecord=salesSummary(sales,period+'-01',period+'-'+daysInMonth(period))
  return {
    today:salesSummary(sales,today,today).total,
    week:salesSummary(sales,weekStart(today),today).total,
    month:month.total,current,profit,priorProfit,ticket:currentRecord.ticket,
    afterTax:profit!=null&&current.tax!=null?profit-current.tax:null,
    revenueChange:current&&previous&&current.basis===previous.basis?change(current.revenue,previous.revenue):null,
    contributors:complete(current)&&complete(previous)?[
      ['순매출',current.revenue-previous.revenue],
      ...recordCosts.map((key,i)=>[['매출원가','기타 변동비','기타 고정비','인건비','임대료'][i],current[key]!=null&&previous[key]!=null?previous[key]-current[key]:null]),
    ].filter(([,value])=>value!=null).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])):[],
  }
}

export function evaluateDecisions({price,cost,volume,fee=0,newPrice,volumeLoss,adSpend,adOrders,costCut,revenueGoal,ticket,customers}) {
  const available=(...values)=>values.every(value=>Number.isFinite(value))
  const units=available(volume,volumeLoss)?Math.floor(volume*(100-volumeLoss)/100):null
  const base=available(price,cost,fee,volume)?(price*(1-fee/100)-cost)*volume:null
  const proposed=available(newPrice,cost,fee,units)?(newPrice*(1-fee/100)-cost)*units:null
  const margin=available(price,cost,fee)?price*(1-fee/100)-cost:null
  return {
    units,base,proposed,
    delta:available(base,proposed)?proposed-base:null,
    needed:margin>0&&available(adSpend)?ceil(adSpend/margin):null,
    adProfit:available(margin,adSpend,adOrders)?margin*adOrders-adSpend:null,
    annual:available(costCut)?costCut*12:null,
    customers:ceil(ratio(revenueGoal,ticket)),
    ticket:ratio(revenueGoal,customers),
  }
}

export function settlementSummary(rows,period) {
  const groups=new Map()
  for(const row of rows){
    if(!cashKinds.slice(0,2).includes(row.kind)||!row.date.startsWith(period+'-'))continue
    const key=row.channel||row.kind
    const group=groups.get(key)??{channel:key,expected:0,received:null,variance:null,open:0,overdue:0}
    group.expected+=row.amount
    if(row.actual){
      group.received=(group.received??0)+row.actualAmount
      group.variance=(group.variance??0)+row.actualAmount-row.amount
    } else {
      group.open+=row.amount
      if(row.overdue)group.overdue+=row.amount
    }
    groups.set(key,group)
  }
  return [...groups.values()].sort((a,b)=>a.channel.localeCompare(b.channel,'ko'))
}

export function planPace(shop,today,revenueGoal){
  const month=today.slice(0,7)
  const actual=salesSummary(shopMax(shop).sales,month+'-01',today)
  const availableDays=daysInMonth(month)-Number(today.slice(-2))
  const plannedDays=shop.profile.month===month?shop.profile.days:null
  const remaining=plannedDays==null?null:Math.min(availableDays,Math.max(0,plannedDays-actual.days))
  const comparableGoal=shop.profile.month===month?revenueGoal:null
  return {
    month,remaining,
    projected:actual.total==null||remaining==null?null:actual.total+actual.total/actual.days*remaining,
    required:comparableGoal==null||actual.total==null||remaining==null?null:actual.total>=comparableGoal?0:ratio(comparableGoal-actual.total,remaining),
  }
}
