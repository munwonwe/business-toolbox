export const sum = values => values.reduce((a, b) => a + (b ?? 0), 0)
export const ratio = (value, base) => value != null && base > 0 ? value / base : null
export const ceil = value => value == null ? null : Math.ceil(value - Math.min(1e-7, Math.abs(value) * Number.EPSILON * 4))
export const vat = (amount, includedRate = 0) => amount / (1 + includedRate / 100)
export const daily = (value, days) => value == null ? null : ratio(value, days)
export const hourly = (value, days, hours) => daily(value, days) == null ? null : ratio(daily(value, days), hours)
export const orders = (value, days, ticket) => daily(value, days) == null ? null : ceil(ratio(daily(value, days), ticket))
export function parseNumeric(raw, options = {}) {
  const { min = 0, max = 1e13, integer = false } = options
  const plain = String(raw).trim()
  if (!plain) return { value: null }
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(plain)) return { error: '올바른 숫자를 입력해 주세요.' }
  const value = Number(plain.replaceAll(',', ''))
  if (!Number.isFinite(value) || value < min || value > max) return { error: `${min.toLocaleString('ko-KR')}~${max.toLocaleString('ko-KR')} 범위로 입력해 주세요.` }
  if (integer && !Number.isInteger(value)) return { error: '정수로 입력해 주세요.' }
  return { value }
}
export function core(revenue, fixed, rate, explicitVariable = null) {
  if (revenue == null || fixed == null || (rate == null && explicitVariable == null)) return null
  const variable = explicitVariable ?? revenue * rate
  const margin = rate == null ? null : 1 - rate
  const profit = revenue - variable - fixed
  const breakeven = margin > 0 ? fixed / margin : null
  return {
    revenue, fixed, variable, rate, margin, profit, breakeven, total: fixed + variable,
    contribution: revenue - variable, profitRate: ratio(profit, revenue),
    attainment: breakeven === null ? null : ratio(revenue, breakeven),
    safety: breakeven === null ? null : revenue - breakeven,
    safetyRate: breakeven === null ? null : ratio(revenue - breakeven, revenue),
  }
}
export const targetRevenue = (fixed, profit, margin) => margin > 0 && profit != null ? (fixed + profit) / margin : null
export const laborCost = worker => (worker.pay ?? 0) * (worker.type === '시급' ? (worker.paid ?? ((worker.hours ?? 0) * (worker.days ?? ((worker.weekDays ?? 0) * 52 / 12)))) : 1)
  + sum([worker.overtime, worker.weeklyPay, worker.insurance, worker.retirement, worker.other])
export const UNIT = { g: ['mass', 1], kg: ['mass', 1000], ml: ['volume', 1], L: ['volume', 1000], '개': ['pieces', 1], '팩': ['pack', 1] }
export function ingredientCost(item) {
  const [dimension, factor] = UNIT[item.unit]
  const [usedDimension, usedFactor] = UNIT[item.usedUnit]
  if (dimension !== usedDimension || !(item.qty > 0) || item.loss >= 100) return null
  return (item.cost ?? 0) * (item.used ?? 0) * usedFactor / (item.qty * factor * (1 - (item.loss ?? 0) / 100))
}
export function productCost(product) {
  const ingredients = product.ingredients.map(ingredientCost)
  if (product.price == null || ingredients.includes(null)) return null
  const materials = sum([product.direct, ...ingredients])
  const direct = materials + (product.pack ?? 0)
  const fixedUnit = sum([direct, product.payment, product.selling, product.other])
  const feeRate = (product.feeRate ?? 0) / 100
  const variable = fixedUnit + product.price * feeRate
  const contribution = product.price - variable
  const volume = product.volume ?? 0
  const desired = (product.desired ?? 0) / 100
  const trialPrice = product.trialPrice
  const discounted = product.price * (1 - (product.discount ?? 0) / 100)
  const materialIncrease = sum([product.direct, ...ingredients]) * (product.increase ?? 0) / 100
  return { direct, rawCost:materials * volume, variable, contribution, margin: ratio(contribution, product.price), costRate: ratio(direct, product.price),
    markup: ratio(product.price - direct, direct), revenue: product.price * volume, totalVariable: variable * volume,
    totalContribution: contribution * volume, volume,
    suggested: 1 - feeRate - desired > 0 ? fixedUnit / (1 - feeRate - desired) : null,
    discountImpact: (discounted * (1 - feeRate) - fixedUnit - contribution) * volume,
    materialImpact: -materialIncrease * volume,
    priceImpact: trialPrice == null ? null : (trialPrice - product.price) * (1 - feeRate) * volume,
  }
}
export function channelCost(channel) {
  if (channel.price == null) return null
  const discount = channel.discount ?? 0
  const credit = channel.credit ?? 0
  const netOffset = credit - (channel.promo === '매출 차감' ? discount : 0)
  const net = channel.price + netOffset
  if (net < 0) return null
  const feeBase = channel.base === '할인 후 주문 매출' ? net : channel.price
  const paymentRate = (channel.paymentRate ?? 0) / 100
  const platformRate = (channel.platformRate ?? 0) / 100
  const multiplier = 1 + (channel.feeVat ?? 0) / 100
  const flatFees = sum([channel.payment, channel.platform]) * multiplier
  const rate = (paymentRate + platformRate) * multiplier
  const costs = sum([channel.direct, channel.pack, channel.shipping, channel.ad, channel.other, flatFees, channel.promo === '판촉 비용' ? discount : 0])
  const variable = costs + feeBase * rate
  const contribution = net - variable
  const count = channel.volume ?? 0
  const monthlyFixed = channel.fixed ?? 0
  const minimum = rate < 1 && (count > 0 || monthlyFixed === 0)
    ? Math.max(0, -netOffset, (costs + (count > 0 ? monthlyFixed / count : 0) - netOffset * (channel.base === '할인 후 주문 매출' ? 1 - rate : 1)) / (1 - rate))
    : null
  return { net, rawCost:(channel.direct ?? 0) * count, variable, contribution, rate: ratio(contribution, net), count, revenue: net * count,
    totalVariable: variable * count, totalContribution: contribution * count, profit: contribution * count - monthlyFixed, minimum }
}
export function operating(store) {
  const p = store.profile
  const grouped = (store.costs ?? []).filter(item => item.active !== false)
  const products = store.products.map(productCost)
  const channels = store.channels.map(channelCost)
  const useProducts = p.source === '상품 합계'
  const useChannels = p.source === '채널 합계'
  const selected = useProducts ? products : useChannels ? channels : null
  if (selected && (!selected.length || selected.includes(null))) return null
  const gross = p.revenue
  if (!selected && (gross == null || (p.refund ?? 0) > gross)) return null
  const revenue = selected ? sum(selected.map(item => item.revenue)) : vat(gross - (p.refund ?? 0), p.vatRate ?? 0) + (p.revenueAdjustment ?? 0)
  if (revenue < 0) return null
  const detailFixed = sum(grouped.filter(item => item.kind === '고정비').map(item => vat(item.amount ?? 0, item.vat ?? 0)))
  const fixedBase = p.mode === '상세' ? detailFixed : p.fixed
  if (fixedBase == null) return null
  const fixed = fixedBase + (p.laborSource === '등록 직원 합산' ? sum(store.staff.map(worker => laborCost(worker) * (worker.count ?? 1))) : 0)
    + (useChannels ? sum(store.channels.map(item => item.fixed)) : 0) + (p.depreciation ?? 0)
  const details = grouped.filter(item => item.kind === '변동비')
  const flat = sum(details.filter(item => item.type === '금액').map(item => vat(item.amount ?? 0, item.vat ?? 0)))
  const rated = sum(details.filter(item => item.type === '매출 비율').map(item => item.rate)) / 100
  const variable = selected ? sum(selected.map(item => item.totalVariable)) : p.mode === '상세' ? flat + revenue * rated : null
  const rate = variable != null ? (revenue > 0 ? variable / revenue : (variable === 0 && !selected ? rated : null)) : p.rate == null ? null : p.rate / 100
  const summary = core(revenue, fixed, rate, variable)
  if (!summary) return null
  const cogsEntries = details.filter(item => item.category === '상품·재료 원가')
  const cogs = selected ? sum(selected.map(item => item.rawCost))
    : p.mode === '상세' && cogsEntries.length ? sum(cogsEntries.map(item => item.type === '금액' ? vat(item.amount ?? 0, item.vat ?? 0) : revenue * (item.rate ?? 0) / 100))
    : p.cogsBreakdown
  return {...summary,cogs:cogs != null && cogs <= summary.variable + 1e-8 ? cogs : null,cogsInvalid:cogs != null && cogs > summary.variable+1e-8}
}
export function pnl(store, result) {
  const p = store.profile
  const cash = store.cash
  const interest = cash.interest ?? 0
  const tax = cash.tax ?? 0
  const pretax = result == null ? null : result.profit - interest + (cash.nonOperating ?? 0)
  const owner = p.ownerType === '시급 × 근무시간' ? (p.ownerHourly ?? 0) * (p.ownerHours ?? 0) : p.owner ?? 0
  const paidInterest = cash.paidInterest ?? interest
  const cashBefore = cash.mode === '실제 입출금' ? (cash.inflow == null || cash.outflow == null ? null : cash.inflow - cash.outflow)
    : pretax == null ? null : pretax + (p.depreciation ?? 0) + interest + (cash.working ?? 0) + (cash.vatFloat ?? 0)
  const residual = cashBefore == null ? null : cashBefore - sum([paidInterest, cash.principal, cash.capex, cash.paidTax, cash.vatPaid, cash.draw])
  return { pretax, after: pretax == null ? null : pretax - tax, owner, afterOwner: result == null ? null : result.profit - owner, residual }
}
export function scenarioResult(store, base, scenario) {
  if (!base) return null
  const p = store.profile
  const value = field => scenario[field] ?? 0
  const days = scenario.days ?? p.days
  const hours = scenario.hours ?? p.hours
  const exposure = scenario.useSchedule === '일정에 비례' && p.days > 0 && p.hours > 0 ? (days ?? p.days) / p.days * (hours ?? p.hours) / p.hours : 1
  const volume = (1 + value('volume') / 100) * exposure
  const price = 1 + value('price') / 100
  const demand = 1 + value('demand') / 100
  const shift = value('mix') / 100
  let revenueBase = base.revenue
  let variableBase = base.variable
  if (shift > 0 && store.products.length > 1) {
    const [from, to] = store.products
    const first = productCost(from)
    const second = productCost(to)
    if (first && second && p.source === '상품 합계') {
      const moved = first.volume * shift
      revenueBase += moved * (to.price - from.price)
      variableBase += moved * (second.variable - first.variable)
    }
  }
  const revenue = revenueBase * volume * price * demand
  const variable = Math.max(0, variableBase * volume * demand * (1 + value('material') / 100) + revenue * value('fee') / 100)
  const extra = scenario.stepAt != null && days > 0 && p.ticket > 0 && revenue / (p.ticket * price) / days >= scenario.stepAt ? value('stepCost') : 0
  const fixed = Math.max(0, base.fixed + sum([scenario.rent, scenario.staff, scenario.ad, scenario.fixed]) + extra)
  const rate = revenue > 0 ? variable / revenue : variable > 0 ? null : base.rate
  return { ...core(revenue, fixed, rate, variable), days, hours, target: scenario.target ?? p.target }
}
export function investment(start, base, cash) {
  const sunk = sum([start.rights, start.interior, start.equipment, start.furniture, start.franchise, start.training, start.stock, start.marketing, start.license, start.other])
  const initial = sunk + (start.deposit ?? 0)
  const needed = initial + (start.reserve ?? 0)
  const funding = sum([start.equity, start.loan, start.funding])
  const interest = start.interest ?? (start.loan ?? 0) * (start.annualRate ?? 0) / 1200
  const monthly = start.recovery ?? (base == null ? null : base.profit + (start.addback ?? 0) - sum([interest, start.principal, start.reinvest, start.tax]))
  const recoverable = start.includeDeposit === '포함' ? initial : sunk
  const months = recoverable > 0 ? ratio(recoverable, monthly) : null
  return { sunk, needed, initial, funding, gap: needed - funding, interest, monthly, recoverable, months,
    runway: monthly < 0 ? (start.reserve ?? 0) / -monthly : null,
    reserveNeeded: monthly == null ? null : Math.max(0, -monthly) * (start.reserveMonths ?? 3),
    profit: base?.profit ?? null, cash: cash?.residual ?? null,
  }
}
export function reportRecord(item) {
  const cost = sum([item.cogs, item.variable, item.fixed, item.labor, item.rent])
  return { cost, profit: item.revenue == null ? null : item.revenue - cost }
}
export const change = (current, old) => current != null && old != null && old !== 0 ? (current - old) / Math.abs(old) : null
export function shiftMonth(month, count) {
  const [year, index] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, index - 1 + count, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}
export function daysInMonth(month) {
  const [year, index] = month.split('-').map(Number)
  return new Date(Date.UTC(year, index, 0)).getUTCDate()
}
