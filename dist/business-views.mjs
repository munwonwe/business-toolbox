import { cashForecast, evaluateDecisions, recordedMetrics, settlementSummary, planPace } from './business-model.mjs'
import { asDate, dayNow, dayShift, expandShop, shopMax, stockPosition } from './max-model.mjs'
import { channelCost, productCost, ratio, vat, sum } from './engine.mjs'
import { calcContext } from './core-views.mjs'
import { lineChart } from './charts.mjs'
import { guidance } from './guidance.mjs'
import { button, cards, esc, formula, head, html, link, note, number, panel, pct, table, won } from './ui.mjs'

const input=(key,label,value,max=1e13)=>`<label class="mx-control"><span>${esc(label)}</span><input type="number" min="0" max="${max}" step="any" inputmode="decimal" data-mx="${key}" value="${esc(value??'')}"></label>`
const select=(key,label,options,value)=>`<label class="mx-control"><span>${esc(label)}</span><select data-mx="${key}">${options.map(([id,caption])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(caption)}</option>`).join('')}</select></label>`
const monthControl=(key,label,value)=>`<label class="mx-control"><span>${esc(label)}</span><input type="month" data-mx="${key}" value="${esc(value)}"></label>`
const monthFor=(value,fallback)=>asDate(value+'-01')?value:fallback
const treatment=row=>row.actual?'완료':row.overdue?'기한 초과':'예정'
const actionsFor=(kind,id)=>button('수정','mx-edit:'+kind+':'+id,'edit')+button('삭제','mx-delete:'+kind+':'+id,'','danger')
const optional=(value,fallback=null)=>value===''?null:value==null?fallback:Number(value)

export function cashflowPage(shop,view){
  const max=shopMax(shop)
  const today=dayNow()
  const horizons=[7,30,60,90]
  const days=horizons.includes(Number(view.cashDays))?Number(view.cashDays):30
  const settings=max.cashPlan
  const projection=cashForecast(max.cashEvents,settings,today,days)
  const {rows,scenarios,receipts,outflows,runway,reserveGap,safetyGap,horizon}=projection
  const scenariosLabels=['낙관','기준','비관']
  const chartIndices=Array.from({length:days},(_,i)=>i).filter(i=>days===7||i%7===0||i===days-1)
  const actions=button('일정 추가','mx-edit:cashEvents','plus','primary')+button('잔액·가정 설정','mx-cash-plan','settings')
  const scenarioRows=scenarios.map((row,i)=>[scenariosLabels[i],won(row.available),won(row.low),row.shortage??(settings.opening==null?'잔액 필요':'부족 없음')])
  const period=monthFor(view.settlementMonth,today.slice(0,7))
  const settlementRows=settlementSummary(rows,period)
  const filter=['전체','미완료','기한 초과','완료'].includes(view.cashStatus)?view.cashStatus:'전체'
  const realized=rows.filter(r=>r.actual&&r.actualDate.startsWith(period+'-'))
  const realizedTotal=incoming=>{
    const selected=realized.filter(r=>r.incoming===incoming)
    return selected.length?sum(selected.map(r=>r.actualAmount)):null
  }
  const filtered=rows.filter(r=>filter==='전체'||(filter==='미완료'?!r.actual:treatment(r)===filter))
  return head('현금흐름 · 정산','입출금 일정과 정산 내역을 바탕으로 자금 부족 시점을 확인하세요.',actions)
    +note('수동 입력 또는 CSV 가져오기 기반입니다. 은행·카드사와 자동 연동되지 않습니다. 오늘 잔액에는 이미 입출금된 금액을 포함하세요.')
    +panel('현금 전망',select('cashDays','전망 기간',horizons.map(n=>[n,n+'일']),days)+cards([
      ['오늘 잔액',won(settings.opening)],['미완료 입금 예정',won(receipts)],['미완료 출금 예정',won(outflows)],['기준 기말 잔액',won(scenarios[1].available),horizon],
    ])+table(['가정','기말 잔액','최저 잔액','첫 부족일'],scenarioRows)
       +formula(`일별 잔액 = 전일 잔액 + 예정 입금 − 예정 출금. 오늘을 포함한 ${days}일이며, 기한 초과분은 오늘 일정에 반영합니다.`,
        `낙관·비관의 미완료 입금만 기준 대비 ±${settings.variance}% 조정하고 출금은 동일하게 유지합니다. 완료 기록은 오늘 잔액에 포함된 것으로 봅니다.`))
    +(settings.opening==null?'':lineChart('현금 잔액 흐름',days===7?'일별 표시 · 단위 만 원':'주간 표시 · 단위 만 원',chartIndices.map(i=>dayShift(today,i).slice(5)),scenarios.map((row,i)=>({name:scenariosLabels[i],values:chartIndices.map(j=>row.points[j]),dashed:i!==1}))))
    +panel('준비금과 운영 여력',cards([
      ['세금 준비금 목표',won(settings.taxReserve)],['세금 목표 대비 잔액 부족분',won(reserveGap)],['안전 운영자금 목표',won(settings.safety)],['안전 목표 대비 최대 부족분',won(safetyGap),'기준 시나리오의 최저 잔액 기준'],['운영 가능 기간',runway==null?'—':number(runway,1)+'개월','(오늘 잔액 − 세금 목표) ÷ 월 순유출'],
    ]))
    +panel('채널별 월 정산 보고서',monthControl('settlementMonth','정산 보고 월',period)
      +cards([['선택 월 실제 입금',won(realizedTotal(true)),'실제 처리일 기준'],['선택 월 실제 출금',won(realizedTotal(false)),'실제 처리일 기준']])
      +table(['채널','예정액','실제 입금','완료 건 차액','미정산','기한 초과'],settlementRows.map(r=>[r.channel,won(r.expected),won(r.received),won(r.variance),won(r.open),won(r.overdue)]),{none:'선택 월의 카드·배달 정산 일정이 없습니다.'})
      +note('예정일 기준으로 합산합니다. 차액은 완료된 항목의 실제액에서 예정액을 뺀 값입니다.'))
    +panel('입출금 일정 및 정산',select('cashStatus','진행 상태',['전체','미완료','기한 초과','완료'].map(s=>[s,s]),filter)
      +table(['예정일','이름','구분','예정액','상태','실제 날짜','실제 금액','차이','관리'],
        [...filtered].sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,r.name,r.channel?r.kind+' · '+r.channel:r.kind,won(r.amount),treatment(r),r.actualDate||'—',won(r.actualAmount),won(r.actual?r.actualAmount-r.amount:null),
          html(actionsFor('cashEvents',r.id))]),{none:'조건에 맞는 입출금 일정이 없습니다.'})
      +button('정산 CSV 가져오기','mx-cash-import','download')+button('정산 CSV 내보내기','mx-export:cashEvents','download'))
}

export function improvePage(shop,view){
  const expanded=expandShop(shop)
  const candidates=expanded.products.map((p,i)=>[p,i,productCost(p)]).filter(([, ,result])=>result)
  const [product,,cost]=candidates.find(([,i])=>String(i)===view.decisionProduct)??candidates[0]??[]
  const { result, target }=calcContext(expanded)
  const metrics=recordedMetrics(shop,dayNow())
  const values={
    price:optional(view.decisionPrice,product?.price),cost:optional(view.decisionCost,cost&&product.price>0?cost.variable-product.price*(product.feeRate??0)/100:null),
    fee:optional(view.decisionFee,product?.feeRate??0),volume:optional(view.decisionVolume,product?.volume),
    newPrice:optional(view.decisionNew,product?.price),volumeLoss:optional(view.decisionLoss,0),
    adSpend:optional(view.decisionAd),adOrders:optional(view.decisionOrders),costCut:optional(view.decisionCut),
    revenueGoal:optional(view.decisionGoal,target),ticket:optional(view.decisionTicket,metrics.ticket??shop.profile.ticket),
    customers:optional(view.decisionCustomers),
  }
  const trial=evaluateDecisions(values)
  const savingRate=optional(view.decisionSavingRate,10)
  const costRows=shop.costs.filter(item=>item.active!==false).map(item=>{
    const basis=item.kind==='변동비'&&item.type==='매출 비율'
      ?result?.revenue!=null&&item.rate!=null?result.revenue*item.rate/100:null
      :item.amount==null?null:vat(item.amount,item.vat??0)
    const saving=basis==null||savingRate==null?null:basis*savingRate/100
    return [item.name,item.kind,won(basis),won(saving),won(saving==null?null:saving*12)]
  })
  const channelRows=shop.channels.map(c=>[c,channelCost(c)]).filter(([,v])=>v)
  return head('경영 개선 분석','등록한 상품과 실제 월 실적을 바탕으로 개선안을 비교하세요.',link('가격·할인 분석','pricing','percent'))
    +panel('월간 이익 변동 요인',metrics.contributors.length
      ?table(['비교 항목','이번 달 기록 − 전월 기준의 이익 영향'],metrics.contributors.map(([label,value])=>[label,won(value)]))
       +note('양수는 이익 개선 방향입니다. 두 달 모두 입력된 비용만 비교하고 세금과 금융비용은 제외합니다.')
      :note('두 달의 매출과 비용을 직접 월간 실적으로 기록하면 비교할 수 있습니다.'),link('월별 실적 입력','records','calendar'))
    +panel('가격·판매량과 광고 효과',note('입력값에 정해진 공식을 적용하는 규칙 기반 분석입니다. 각 개선 효과는 가정이 독립적이므로 그대로 더하지 마세요.')+
      (candidates.length?select('decisionProduct','가정에 사용할 상품',candidates.map(([p,i])=>[String(i),p.name]),String(candidates.find(([p])=>p===product)?.[1])):note('상품을 등록하면 기존 가격과 원가를 가져옵니다. 아래에 직접 입력할 수도 있습니다.'))
      +`<div class="mx-inputs">${input('decisionPrice','현재 판매가 (원)',values.price)}${input('decisionCost','정률 수수료 제외 건당 변동비 (원)',values.cost)}${input('decisionFee','매출 비례 수수료율 (%)',values.fee,100)}${input('decisionVolume','현재 월 판매량 (개)',values.volume)}${input('decisionNew','변경 판매가 (원)',values.newPrice)}${input('decisionLoss','판매량 감소율 (%)',values.volumeLoss,100)}${input('decisionAd','광고비 (원)',values.adSpend)}${input('decisionOrders','광고로 늘어날 주문 수',values.adOrders)}</div>`
      +`<div class="mx-recalc">${cards([['변경 후 판매량',trial.units==null?'—':number(trial.units)+'개'],['현재 월 공헌이익',won(trial.base)],['변경 후 월 공헌이익',won(trial.proposed)],['가격 변경 효과',won(trial.delta)],['광고비 회수 필요 주문',trial.needed==null?'—':number(trial.needed)+'건'],['광고비 차감 후 추가 공헌이익',won(trial.adProfit)],['가정상 광고 추가 매출',won(values.price!=null&&values.adOrders!=null?values.price*values.adOrders:null)],['가정상 광고 투자수익률',pct(ratio(trial.adProfit,values.adSpend))]])}</div>`
      +formula('건당 공헌이익 = 판매가 × (1 − 수수료율) − 건당 변동비', '변경 판매량은 현재 수량에 감소율을 적용한 뒤 내립니다. 광고 효과에는 현재 가격의 건당 공헌이익을 적용합니다.'))
    +panel('비용 절감과 목표 매출',
      `<div class="mx-inputs">${input('decisionCut','월 비용 절감액 (원)',values.costCut)}${input('decisionGoal','월 목표 매출 (원)',values.revenueGoal)}${input('decisionTicket','평균 주문금액 (원)',values.ticket)}${input('decisionCustomers','월 예상 주문 수',values.customers)}</div>`
      +`<div class="mx-recalc">${cards([['월 이익 개선액',won(values.costCut)],['연 이익 개선액',won(trial.annual)],['목표 달성 필요 주문',trial.customers==null?'—':number(trial.customers)+'건'],['필요 평균 주문금액',won(trial.ticket,true)],['계획 고정비',won(result?.fixed)],['계획 변동비',won(result?.variable)]])}</div>`
      +formula('절감 효과는 매출과 다른 비용이 동일하다는 가정입니다. 필요 주문 수는 목표 매출 ÷ 객단가를 올림합니다.'))
    +panel('검토할 개선안과 실행 업무',
      `<div class="mx-recalc">${table(['개선안','현재·가정','월 효과','연 효과','실행'],[
        ['판매가 변경',`${won(values.price)} → ${won(values.newPrice)} · 주문 감소 ${values.volumeLoss==null?'—':values.volumeLoss+'%'}`,won(trial.delta),won(trial.delta==null?null:trial.delta*12),html(button('가격 검토 일정','mx-plan:price','calendar'))],
        ['월 비용 절감',`월 비용 ${won(values.costCut)} 절감 가정`,won(values.costCut),won(trial.annual),html(button('비용 검토 일정','mx-plan:cost','calendar'))],
        ['광고 집행',`광고비 ${won(values.adSpend)} · 추가 주문 ${values.adOrders??'—'}건`,won(trial.adProfit),'—',html(button('광고 검토 일정','mx-plan:ads','calendar'))],
      ])}</div>`+note('연 효과는 동일한 가정을 12개월 유지할 때의 값입니다. 광고 효과는 한 번의 집행 기준이며, 각 개선안은 독립적으로 비교하세요.'))
    +panel('비용 항목별 절감 효과',input('decisionSavingRate','항목별 가정 절감률 (%)',savingRate,100)
      +`<div class="mx-recalc">${table(['등록 항목','구분','월 비용','월 절감','연 절감'],costRows,{none:'상세 비용 항목을 추가하면 항목별 절감액이 표시됩니다.'})}</div>`
      +note('각 항목을 따로 줄일 때의 효과입니다. 현재 월 계산에 적용되는 비용 원천은 운영 설정에 따라 다릅니다.')+link('비용 구조','costs','chart'))
    +panel('상품 기여도와 판매채널 수익',table(['상품','건당 공헌이익','월 공헌이익','설정한 원재료비 인상 영향'],candidates.map(([p,,r])=>[p.name,won(r.contribution),won(r.totalContribution),won(r.materialImpact)]),{none:'원가와 판매가를 등록하면 표시됩니다.'})
      +table(['판매채널','월 순매출','월 공헌이익','채널 고정비 차감 후'],channelRows.map(([c,r])=>[c.name,won(r.revenue),won(r.totalContribution),won(r.profit)]),{none:'판매채널을 등록하면 표시됩니다.'})
      +link('상품 설정','products','cube')+link('채널 설정','channels','truck'))
}

export function guidesPage(_shop,view){
  const category=guidance.some(group=>group.title===view.guideCategory)?view.guideCategory:'전체'
  const groups=category==='전체'?guidance:guidance.filter(group=>group.title===category)
  return head('사장님 정보센터','업종·사업자 유형·지역에 맞는 최신 요건과 일정을 공식 기관에서 확인하세요.')
    +select('guideCategory','안내 분야',['전체',...guidance.map(group=>group.title)].map(title=>[title,title]),category)
    +`<div class="guide-grid">${groups.map(group=>panel(group.title,group.items.map(item=>`<article class="guide-entry"><h3>${esc(item.name)}</h3><p>${esc(item.summary)}</p><p class="small">${esc(item.condition)} · 기준일은 공식 페이지의 공고·안내일</p><a class="btn subtle" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.source)} 공식 안내 ↗</a></article>`).join(''))).join('')}</div>`
    +panel('매월 확인할 항목',`<ul class="guide-checklist"><li>매출과 카드·배달 입금 내역을 맞추고 누락된 거래를 확인합니다.</li><li>직원 근무시간, 급여 지급과 매입 증빙을 정리합니다.</li><li>신고·납부 여부와 기한은 사업자 유형에 맞게 조회하고 입출금 일정에 입력합니다.</li><li>정책자금은 대상 업종, 지역, 접수 상태와 공고 원문을 확인합니다.</li></ul>`+link('입출금 일정 열기','cashflow','wallet'))
}

export function tasksPage(shop,view){
  const today=dayNow()
  const max=shopMax(shop)
  const period=monthFor(view.taskMonth,today.slice(0,7))
  const moneyRows=cashForecast(max.cashEvents,max.cashPlan,today,7).rows
  const rows=[
    ...max.tasks.map(row=>({...row,source:'tasks',status:row.status==='완료'?'완료':row.date<today?'기한 초과':'할 일'})),
    ...moneyRows.map(row=>({...row,source:'cashEvents',status:treatment(row)})),
  ].filter(row=>row.date.startsWith(period+'-')).sort((a,b)=>a.date.localeCompare(b.date))
  return head('경영 일정','신고 준비, 발주, 계약 갱신과 입출금 예정일을 한 곳에서 확인하세요.',
    button('업무 추가','mx-edit:tasks','plus','primary')+button('입출금 일정 추가','mx-edit:cashEvents','calendar'))
    +panel('월간 운영 일정',monthControl('taskMonth','표시할 월',period)
      +table(['예정일','업무','구분','상태','예정 금액','메모','관리'],rows.map(row=>[
        row.date,row.name,row.kind,row.status,row.source==='cashEvents'?won(row.amount):'—',row.memo,
        html((row.source==='tasks'?button(row.status==='완료'?'할 일로 이동':'완료 처리','mx-task-toggle:'+row.id,'check'):'')+actionsFor(row.source,row.id)),
      ]),{none:'선택 월에 등록한 업무와 입출금 일정이 없습니다.'})
      +note('입출금 일정은 현금흐름과 같은 기록을 사용합니다. 이 화면에서 날짜와 상태를 확인할 수 있습니다.')
      +link('현금흐름으로 이동','cashflow','wallet'))
}

export function healthPanel(shop){
  const expanded=expandShop(shop)
  const {result,target,p}=calcContext(expanded)
  const today=dayNow()
  const records=recordedMetrics(shop,today)
  const max=shopMax(shop)
  const cash=cashForecast(max.cashEvents,max.cashPlan,today,30)
  const understock=max.stock.filter(item=>{
    const qty=stockPosition(item,max.moves)
    return qty!=null&&item.minimum!=null&&qty<item.minimum
  })
  const pace=planPace(shop,today,target)
  const r=records.current?.unrecorded?null:records.current
  const rows=[
    ['계획 수익성',result?won(result.profit):null,'계획 순매출 − 변동비 − 고정비','monthly'],
    ['매출 안정성',records.revenueChange==null?null:pct(records.revenueChange),'같은 실적 원천의 전월 대비 순매출 변화','sales'],
    ['현금흐름',cash.scenarios[1].low==null?null:won(cash.scenarios[1].low),'이 달력의 기록을 반영한 향후 30일 최저 예상 잔액','cashflow'],
    ['재고 부담',max.stock.some(item=>item.minimum!=null&&stockPosition(item,max.moves)!=null)?understock.length+'개':null,'최소 수량 미만 품목 수','stock'],
    ['기록 원가율',ratio(r?.cogs,r?.revenue)==null?null:pct(ratio(r.cogs,r.revenue)),'실적 원가 ÷ 선택 월 기록 순매출','materials'],
    ['기록 인건비율',ratio(r?.labor,r?.revenue)==null?null:pct(ratio(r.labor,r.revenue)),'실적 인건비 ÷ 선택 월 기록 순매출','workforce'],
    ['기록 임대료율',ratio(r?.rent,r?.revenue)==null?null:pct(ratio(r.rent,r.revenue)),'실적 임대료 ÷ 선택 월 기록 순매출','costs'],
    ['계획 금융비용률',ratio(shop.cash.interest,result?.revenue)==null?null:pct(ratio(shop.cash.interest,result.revenue)),'등록한 계획 이자 ÷ 계획 순매출','loans'],
  ]
  const priorities=[
    [cash.scenarios[1].shortage,'첫 자금 부족일 확인','cashflow'],
    [result?.profit<0,'적자 개선 가정 비교','improve'],
    [understock.length,'최소 수량 미만 품목 점검','stock'],
    [records.revenueChange<0,'전월보다 감소한 실적 확인','sales'],
  ].filter(([when])=>when)
  return panel('운영 지표와 우선 확인 항목',note('각 지표는 선택 가게의 기록 또는 계획값을 사용합니다. 자료가 비어 있으면 데이터 부족으로 표시합니다.')
    +table(['영역','측정값','계산 근거','상세'],rows.map(([label,value,basis,route])=>[label,value??'데이터 부족',basis,html(link(label+' 상세',route,'','subtle'))]))
    +`<div class="actions">${priorities.map(([,title,route])=>link(title,route,'check')).join('')||'현재 표시할 우선 조건이 없습니다.'}</div>`
    +note(pace.projected==null?'이번 달 매출과 영업일 계획을 입력하면 월말 추정을 볼 수 있습니다.':`${p.month} 예상 월말 순매출 ${won(pace.projected)} · 남은 예정 영업일 ${pace.remaining}일 · 목표까지 하루 필요 매출 ${won(pace.required)}`))
}

export function dashboardOutlook(shop){
  const today=dayNow()
  const max=shopMax(shop)
  const forecast=cashForecast(max.cashEvents,max.cashPlan,today,7)
  const pace=planPace(shop,today,calcContext(expandShop(shop)).target)
  return panel('이번 주 자금과 월말 전망',cards([
    ['입력한 현재 잔액',won(max.cashPlan.opening)],
    ['7일 입금 예정',won(forecast.receipts)],
    ['7일 첫 부족일',forecast.scenarios[1].shortage??(max.cashPlan.opening==null?'데이터 부족':'부족 없음')],
    ['기록 기반 월말 매출 추정',won(pace.projected),'기록일 평균 × 남은 예정 영업일을 현재 기록에 더한 값'],
    ['남은 영업일의 하루 목표',won(pace.required,true),'미달액 ÷ 남은 예정 영업일'],
  ])+`<div class="actions">${link('현금흐름 상세','cashflow','wallet')}${link('건강진단','diagnosis','spark')}${link('일정 보기','tasks','calendar')}</div>`)
}
