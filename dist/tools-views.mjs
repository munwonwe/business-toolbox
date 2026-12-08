import { lineChart } from './charts.mjs'
import { core, ratio, sum, targetRevenue, daily, orders, productCost, laborCost, channelCost, scenarioResult, investment, ceil, daysInMonth } from './engine.mjs'
import { esc, icon, field, fields, head, panel, link, button, empty, note, number, won, pct, unit, cards, meter, positive, withSign, bars, listItem, table, formula } from './ui.mjs'
import { money, percent, signed, smallInt, text, choice, live, bound, blankResult, signTag, sourceNote, calcContext } from './core-views.mjs'

const list=(arr,renderer,fallback)=>arr.length?arr.map(renderer).join(''):empty(fallback)
const resultSplit=(body,result,explain)=>`<div class="tool-layout"><div>${body}</div><div class="result">${live(result)}${explain}</div></div>`
const quickGoal=(p,key)=>field('profile.'+key,'가게 공통 '+(key==='target'?'목표 월 이익':'입력'),p[key],money)
const shopResult=shop=>calcContext(shop).result
const updateSource=(name,source)=>button(name,`source:${source}`,'check')
const itemActions=(kind,index,copy=false)=>`<div class="actions">${copy?button('복제',`copy:${kind}:${index}`):''}${button('삭제',`del:${kind}:${index}`,'','danger')}</div>`
const feePercent={...percent,max:100}
const signedPct={...percent,min:-100,max:1000}
const safeDisplay=value=>value==null?'계산 불가':won(value)
const ingredientUnits=['g','kg','ml','L','개','팩']

export function productsPage(shop,opts) {
  const editors=list(shop.products,(item,i)=>{
    const f=bound(item,`products.${i}`)
    const ingredients=list(item.ingredients,(ing,j)=>{
      const g=bound(ing,`products.${i}.ingredients.${j}`)
      return listItem(ing.name,'',fields(
        g('name','재료명',text),g('cost','매입 금액',money),g('qty','매입 수량',{min:0.000001,required:true}),g('unit','매입 단위',choice(ingredientUnits)),
        g('used','한 개에 쓰는 양',{hint:'손실 전 실제 필요한 수량'}),g('usedUnit','사용 단위',choice(ingredientUnits)),
        g('loss','재료 손실률',{...percent,max:99.99})
      )+button('재료 삭제',`del-ingredient:${i}:${j}`,'','danger'))
    },'배합으로 계산할 재료를 추가할 수 있어요.')
    return listItem(item.name,item.category,fields(
      f('name','상품·메뉴명',text),f('category','분류',text),f('price','판매가격',{...money,required:true}),f('volume','월 판매량',{unit:'개',...smallInt}),
      f('direct','직접 매입원가',{...money,hint:'아래 재료에서 계산한 금액은 제외하세요.'}),f('pack','포장비',money),f('payment','결제 수수료 정액',money),f('selling','판매 수수료 정액',money),f('feeRate','정률 수수료 합계',feePercent),f('other','기타 개당 변동비',money),
      f('desired','목표 공헌이익률',{...feePercent,max:99.99}),f('trialPrice','비교할 새 판매가격',money),f('discount','할인 행사율',feePercent),f('increase','원재료가 상승률',{...percent,max:1000})
    )+`<h3>재료 배합</h3>${ingredients}<div class="actions">${button('재료 추가',`add-ingredient:${i}`,'plus')}</div>`+itemActions('products',i,true),shop.products.length===1)
  },'상품을 추가하면 판매가, 원가, 수익을 비교할 수 있어요.')
  return head('상품·메뉴 원가 및 마진','각 메뉴가 얼마를 남기는지 계산하고 판매 전략을 비교하세요.',button('상품 추가','add:products','plus','primary'))
    +sourceNote(shop)+resultSplit(productFilters(opts)+panel('상품 입력',note('상품 매출과 변동비는 상품 합계를 적용할 때 함께 반영합니다. 이미 수수료를 정액에 넣었다면 정률에 다시 넣지 마세요.')+editors,
      updateSource('가게 손익에 적용','상품 합계')),'products',
      formula('직접원가 = 직접 매입원가 + 재료 실사용원가 + 포장비','재료 실사용원가 = 매입 금액 × 실사용량 ÷ (매입 수량 × 수율)','공헌이익률은 판매가격, 원가 대비 가산율은 직접원가로 나눕니다.','가격 변경에 따른 결과는 판매량이 그대로인 경우입니다.'))
}
export function productsResult(shop,opts) {
  const items=shop.products.map(item=>({item,result:productCost(item)}))
  const complete=items.filter(({result})=>result)
  const query=opts.productSearch.toLowerCase().trim()
  const visible=items.filter(({item})=>(item.name+' '+item.category).toLowerCase().includes(query))
    .sort((a,b)=>opts.productSort==='월 판매량'?(b.result?.volume??-1)-(a.result?.volume??-1):opts.productSort==='상품 이름'?a.item.name.localeCompare(b.item.name,'ko'):(b.result?.totalContribution??-Infinity)-(a.result?.totalContribution??-Infinity))
  const total=sum(complete.map(({result})=>result.totalContribution))
  const markup=({result:r})=>r ? unit(r.markup==null?null:r.markup*100,'%') : '계산 불가'
  return panel('상품별 수익 비교',note(shop.profile.source==='상품 합계'?'현재 가게 손익에 상품 합계를 반영하고 있어요.':'현재 가게 손익은 '+shop.profile.source+' 기준입니다.')
    +cards([['합계 월 매출',complete.length?won(sum(complete.map(({result:r})=>r.revenue))):'계산 불가'],['합계 월 공헌이익',complete.length?won(total):'계산 불가']])
    +`<div class="section-head"><p>${visible.length}개 상품 · 정렬 ${esc(opts.productSort)}</p></div>`
    +(visible.length?visible.map(entry=>{
      const {item,result:r}=entry
      if(!r) return listItem(item.name,'입력값 확인 필요',note('판매가, 재료 매입 수량, 매입·사용 단위를 확인해 주세요.',true))
      return listItem(item.name,`개당 ${won(r.contribution)} · 월 ${won(r.totalContribution)}`,table(['항목','결과'],[
        ['판매 수량',unit(r.volume,'개')],['직접원가',won(r.direct)],['직접원가율',pct(r.costRate)],['개당 총변동비',won(r.variable)],['개당 공헌이익',won(r.contribution)],
        ['공헌이익률',pct(r.margin)],['직접원가 대비 가산율',markup(entry)],['상품 월 매출',won(r.revenue)],['월 공헌이익',won(r.totalContribution)],
        ['전체 공헌이익 기여도',pct(ratio(r.totalContribution,total))],['목표 공헌이익률 충족 판매가',won(r.suggested,true)],['새 가격 적용 시 월 변화',withSign(r.priceImpact)],['할인 시 월 공헌이익 변화',withSign(r.discountImpact)],['원재료 상승 시 월 변화',withSign(r.materialImpact)]
      ]),visible.length===1)
    }).join(''):empty(query?'검색 결과가 없습니다.':'계산할 상품을 등록해 주세요.')))
    +panel('상품별 월 공헌이익',bars(visible.filter(({result})=>result).slice(0,12).map(({item,result})=>[item.name,result.totalContribution])))
}
export function productFilters(opts) {
  return panel('상품 검색 및 정렬',fields(field('view.productSearch','상품명 또는 분류',opts.productSearch,text),field('view.productSort','정렬 기준',opts.productSort,choice(['월 공헌이익','월 판매량','상품 이름'],false))))
}
export function laborPage(shop) {
  const f=bound(shop.profile)
  const staff=list(shop.staff,(item,i)=>{
    const p=bound(item,`staff.${i}`)
    return listItem(item.name,`${item.type} · ${item.count??1}명`,fields(
      p('name','직원·직군명',text),p('count','같은 조건 직원 수',{unit:'명',min:1,...smallInt}),p('type','급여 기준',choice(['월급','시급'])),
      p('pay',item.type==='시급'?'시급':'월 기본급',{...money,required:true}),
      ...(item.type==='시급'?[p('hours','하루 근무시간',{unit:'시간',max:24}),p('weekDays','주간 근무일',{unit:'일',max:7,integer:true}),p('days','월간 실제 근무일',{unit:'일',max:31,integer:true}),p('paid','월 유급 근무시간 직접 입력',{unit:'시간',max:744,hint:'비워두면 하루 시간 × 월 근무일. 월 근무일도 비우면 주 근무일 × 52 ÷ 12를 기준으로 추정합니다.'})]:[]),
      p('overtime','월 추가 근로수당',money),p('weeklyPay','월 주휴 관련 지급액',money),p('insurance','월 사업주 부담 사회보험료',money),p('retirement','월 퇴직급여 예상 부담액',money),p('other','월 기타 직원 비용',money)
    )+itemActions('staff',i),shop.staff.length===1)
  },'직원을 등록하면 기본급과 사업주 부담액을 합산해 보여줘요.')
  return head('인건비·직원 고용','현재 직원 비용과 신규 채용으로 달라지는 손익을 확인하세요.',button('직원 추가','add:staff','plus','primary'))
    +sourceNote(shop)+resultSplit(panel('직원별 인건비',note('주휴, 사회보험, 추가 근로수당과 퇴직급여는 실제 부담액을 직접 입력하세요.')+staff)
      +panel('추가 채용 가정',fields(f('planHire','신규 직원 월 총비용',{...money,hint:'기본급과 회사 부담액을 포함하세요.'}))+link('공통 비용 설정','break')),'labor',
    formula('직원 비용 = 기본급 + 추가 근로수당 + 주휴 지급액 + 사업주 보험료 + 퇴직 부담액 + 기타 비용','필요 추가 매출 = 고용 월 비용 ÷ 공헌이익률','신규 채용 가정은 현재 가게 기록에 저장된 고정비를 바꾸지 않습니다.'))
}
export function laborResult(shop) {
  const {result:r,p,desired}=calcContext(shop)
  const current=sum(shop.staff.map(item=>laborCost(item)*(item.count??1)))
  const hire=p.planHire ?? null
  const newProfit=r && hire!=null ? r.profit-hire : null
  const nextBreak=r && hire!=null ? targetRevenue(r.fixed+hire,0,r.margin) : null
  const added=r && hire!=null ? targetRevenue(hire,0,r.margin) : null
  const targetGap=r && hire!=null && desired!=null && r.margin>0 ? Math.max(0,(r.fixed+hire+desired)/r.margin-r.revenue) : null
  return panel('등록 직원 비용',cards([['월 인건비',won(current)],['연 인건비',won(current*12)],['순매출 대비 비중',pct(ratio(current,r?.revenue))]])
    +table(['직원','인원','월 1인 비용','월 총비용','연 총비용'],shop.staff.map(item=>{
      const cost=laborCost(item), count=item.count??1
      return [item.name,unit(count,'명'),won(cost),won(cost*count),won(cost*count*12)]
    })))
  +panel('채용 시 손익 변화',cards([['채용 후 영업이익',won(newProfit),newProfit==null?'':signTag(newProfit),'',positive(newProfit)],['채용 후 손익분기점',won(nextBreak,true)],['고용비 충당 추가 매출',won(added,true)],['목표까지 하루 추가 주문',unit(orders(targetGap,p.days,p.ticket),'건')]])+(r&&r.margin<=0?note('공헌이익률이 0% 이하라 추가 매출을 역산할 수 없습니다.',true):''))
}
const channelTypes=['매장 방문','포장 주문','배달 플랫폼','자체 배달','온라인 판매','사용자 지정 채널']
export function channelsPage(shop) {
  const editors=list(shop.channels,(item,i)=>{
    const f=bound(item,`channels.${i}`)
    return listItem(item.name,item.type,fields(
      f('name','채널명',text),f('type','채널 유형',choice(channelTypes)),f('price','상품 판매가격',{...money,required:true}),f('volume','월 주문 수',{unit:'건',...smallInt}),
      f('direct','주문당 상품 원가',money),f('pack','주문당 포장비',money),f('platform','정액 중개 수수료',money),f('platformRate','정률 중개 수수료',feePercent),
      f('payment','정액 결제 수수료',money),f('paymentRate','정률 결제 수수료',feePercent),
      f('base','정률 수수료 적용 금액',choice(['정가','할인 후 주문 매출'])),
      f('feeVat','수수료에 추가되는 VAT 세율',{...percent,max:100,hint:'이미 포함되었거나 순액으로 분석할 때는 비워두세요.'}),
      f('shipping','사업주 부담 배달비',money),f('discount','사업주 부담 할인·쿠폰',money),
      f('promo','할인 반영 기준',choice(['매출 차감','판촉 비용'])),f('credit','고객·플랫폼 추가 부담액',{...money,hint:'매출에 실제 추가 정산되는 금액만 입력하세요.'}),
      f('ad','주문 연동 광고비',money),f('fixed','월 고정 광고비',money),f('other','기타 주문 비용',money)
    )+itemActions('channels',i,true),shop.channels.length===1)
  },'비교할 판매채널을 추가하세요.')
  return head('배달·판매채널 수익','정산서를 기준으로 매장·배달·온라인 주문에서 남는 돈을 비교하세요.',button('채널 추가','add:channels','plus','primary'))
    +sourceNote(shop)+resultSplit(panel('판매채널 입력',note('수수료와 정산 조건은 계약값을 직접 입력하세요. 같은 수수료나 할인은 한 번만 반영하세요.')+editors,updateSource('가게 손익에 적용','채널 합계')),'channels',
    formula('주문당 공헌이익 = 할인 및 추가 정산 반영 매출 − 주문당 변동비','채널별 관리 수익 = 주문당 공헌이익 × 주문 수 − 채널 월 고정 광고비','최소 판매가는 입력한 주문량과 수수료 구간이 유지되고 채널 고정 광고비도 충당하는 가격입니다.'))
}
export function channelsResult(shop) {
  const base=shop.channels.find(item=>item.type==='매장 방문')
  const benchmark=base?channelCost(base):null
  const items=shop.channels.map(item=>({item,result:channelCost(item)}))
  return panel('주문 수익과 월 정산',
    list(items,({item,result:r})=>{
      if(!r) return listItem(item.name,'입력값 확인 필요',note('판매가와 할인 차감 후 매출을 확인해 주세요.',true))
      return listItem(item.name,`주문당 ${won(r.contribution)} · ${pct(r.rate)}`,table(['항목','금액'],[
        ['주문당 순매출',won(r.net)],['주문당 변동비',won(r.variable)],['주문당 공헌이익',won(r.contribution)],['공헌이익률',pct(r.rate)],
        ['월 매출',won(r.revenue)],['월 공헌이익',won(r.totalContribution)],['채널 고정비 차감 후',won(r.profit)],
        ['매장 방문 대비 주문당 차이',benchmark?withSign(r.contribution-benchmark.contribution):'매장 방문 채널을 등록해 주세요.'],
        ['주문량 10% 증가 시 월 이익 변화',withSign(r.contribution*r.count*.1)],['채널 비용 충당 최소 가격',won(r.minimum,true)]
      ]),true)
    },'비교할 판매채널을 등록해 주세요.')) + panel('채널별 월 수익',bars(items.filter(({result})=>result).map(({item,result})=>[item.name,result.profit])))
}
export function simulationPage(shop) {
  const editors=list(shop.scenarios,(item,i)=>{
    const prefix=`scenarios.${i}`
    const f=bound(item,prefix)
    return listItem(item.name,'가상 조건',fields(
      f('name','시나리오 이름',text),f('useSchedule','영업일·시간 변경 반영',choice(['직접 주문량 적용','일정에 비례'])),
      f('price','평균 판매가격 변경률',signedPct),f('volume','월 주문 수 변경률',signedPct),f('demand','추가 고객 수 변화율',{...signedPct,hint:'월 주문 수와 별개로 고객 변화 요인을 시험할 때 사용하세요.'}),
      f('material','기존 개당 변동비 변경률',signedPct),
      f('fee','추가 수수료 변화',{unit:'%p',min:-100,max:1000,hint:'변경 매출에 적용. 전체 매출 기준으로 환산해 주세요.'}),
      f('rent','월 임대료 증감',signed),f('staff','월 인건비 증감',signed),f('ad','월 광고비 증감',signed),f('fixed','기타 월 고정비 증감',signed),
      f('days','새 월 영업일',{unit:'일',max:daysInMonth(shop.profile.month),integer:true}),f('hours','새 하루 영업시간',{unit:'시간',max:24}),f('target','새 월 목표 수익',money),
      f('mix','첫 상품에서 두 번째로 이동할 판매량 비율',{...feePercent,hint:'가게 매출 원천을 상품 합계로 설정하고 상품 2개 이상을 등록한 경우 적용됩니다.'}),
      f('stepAt','인건비가 늘어나는 하루 주문 수',{unit:'건',...smallInt}),f('stepCost','임계치 도달 시 추가 월 고정비',money)
    )+`<details class="formula"><summary>주문 수 슬라이더</summary>${field(prefix+'.volume','월 주문 수 증감 빠른 조절 (%)',Math.max(-100,Math.min(100,item.volume??0)),{type:'range',min:-100,max:100})}</details>`+itemActions('scenarios',i),i===0)
  },'가상 조건을 추가할 수 있어요.')
  return head('경영 시뮬레이터','가격·방문·비용이 바뀌면 월 이익이 얼마나 달라질까요?',button('시나리오 추가','add:scenarios','plus','primary'))
    +sourceNote(shop)+resultSplit(panel('가상 조건',note('가상 변경은 실제 가게 매출·비용이나 월별 실적을 변경하지 않습니다.')+editors),'simulation',
    formula('가격, 주문 수, 고객 수는 독립적으로 곱해 반영합니다. 같은 주문 변화 가정은 한 항목에만 넣으세요.','일정에 비례 모드는 영업일과 시간 비율만큼 주문과 비용이 변한다고 가정합니다.','개당 변동비는 주문량에 따라 변하고, 수수료 증감은 시나리오 매출에 적용합니다.','조건별 추가 인건비는 설정한 일평균 주문이 임계치에 도달할 때 고정비에 합산합니다.'))
}
export function simulationResult(shop) {
  const {result:r,p,profit}=calcContext(shop)
  if(!r) return blankResult()
  const current={...r,days:p.days,hours:p.hours,target:p.target}
  const scenarios=[['현재 상태',current],...shop.scenarios.map(item=>[item.name,scenarioResult(shop,r,item)])]
  return panel('월 영업이익 비교',bars(scenarios.map(([name,value])=>[name,value.profit])))
    +panel('시나리오 상세 비교',scenarios.map(([name,s])=>{
      const desired=s.target==null?null:s.target+(p.targetType==='대표자 보수 차감 후'?profit.owner:0)
      const target=s.margin>0?targetRevenue(s.fixed,desired,s.margin):null
      return listItem(name,`월 영업이익 ${won(s.profit)}`,table(['항목','예상값'],[
        ['월 매출',won(s.revenue)],['월 고정비',won(s.fixed)],['월 변동비',won(s.variable)],['영업이익',won(s.profit)],['이익률',pct(s.profitRate)],
        ['손익분기점',won(s.breakeven,true)],['하루 목표 매출',won(daily(target,s.days),true)],['현재 대비 이익 변화',withSign(s.profit-r.profit)],['매출 안전마진',won(s.safety)],['안전마진율',pct(s.safetyRate)]
      ]),true)
    }).join(''))
}
export function investmentPage(shop) {
  const f=bound(shop.start,'start')
  const first=[['deposit','임대 보증금'],['rights','권리금'],['interior','인테리어'],['equipment','시설·기계·장비'],['furniture','가구·집기'],['franchise','가맹비'],['training','교육비'],['stock','초기 상품·재료'],['marketing','개업 광고비'],['license','인허가 비용'],['reserve','초기 운영 예비자금'],['other','기타 창업비']]
  return head('창업비·투자금 회수','가게를 여는 데 필요한 돈과 투자금 회수 기간을 계산하세요.',button('입력 초기화','reset:start'))
    +sourceNote(shop)+resultSplit(panel('초기 투자비',fields(...first.map(([key,label])=>f(key,label,money)),f('includeDeposit','회수 대상에 보증금',choice(['제외','포함']))))
      +panel('자금 조달과 월 회수 현금',fields(f('equity','자기자본',money),f('loan','대출금',money),f('funding','기타 자금 조달',money),
      f('annualRate','대출 연 금리',{...percent,max:100,hint:'대출금에 적용하는 단순 월 이자를 계산합니다.'}),f('interest','월 이자 직접 입력',money),f('principal','월 대출 원금 상환',money),
      f('addback','감가상각 등 비현금 비용 환입',money),f('reinvest','월 재투자·시설 구매',money),f('tax','월 실제 세금 납부',money),
      f('recovery','월 회수 가능 현금 직접 입력',{...signed,hint:'비우면 영업이익에서 위 월 현금 조정액을 적용합니다.'}),f('reserveMonths','목표 비상 대응 기간',{unit:'개월',max:120,integer:true})
      )),'investment',formula('단순 회수 기간 = 회수 대상 초기 투자비 ÷ 월 회수 가능 현금','반환 보증금은 기본 회수 대상에서 제외됩니다. 보증금 회수 시점과 향후 투자 비용에 따라 실제 기간이 달라질 수 있습니다.','월 회수 가능 현금은 입력 조건이 일정하다고 가정합니다. 초기 운영 예비자금은 투자비와 별도로 표시합니다.'))
}
export function investmentResult(shop) {
  const {result:r,profit}=calcContext(shop)
  const x=investment(shop.start,r,profit)
  const chartEnd=Math.min(120,Math.max(12,ceil(x.months)??0))
  const step=Math.ceil(chartEnd/12)
  const series=Array.from({length:Math.ceil(chartEnd/step)+1},(_,i)=>Math.min(chartEnd,i*step))
  const oneMonthRecovery=x.months!=null ? 100/x.months : null
  const progress=oneMonthRecovery==null?'':`<div class="recovery-progress"><div class="meter-label"><span>한 달 예상 회수율</span><b data-animated="예상 회수율">${pct(oneMonthRecovery/100)}</b></div>${meter(oneMonthRecovery,'한 달 예상 회수율')}</div>`
  return panel('필요 자금과 회수',`<div class="result-callout"><span>예상 투자금 회수</span><b>${x.months==null?'계산 불가':unit(ceil(x.months),'개월')}</b><small>${x.months==null?x.recoverable<=0?'회수할 초기 투자비를 입력해 주세요.':'월 회수 가능 현금이 양수여야 합니다.':`단순 회수 ${unit(x.months,'개월')}`}</small></div>`
    +progress+cards([['총 창업 필요 자금',won(x.needed)],['보증금 제외 초기 투자',won(x.sunk)],['회수 대상 투자금',won(x.recoverable)],['자기자본 투입',won(shop.start.equity??0)],['월 예상 영업이익',won(x.profit)],['월 회수 가능 현금',won(x.monthly)],['자금 조달 후 부족액',won(Math.max(x.gap,0))],['예상 월 이자',won(x.interest)],['예비자금으로 운영 가능',unit(x.runway,'개월')],['목표 기간 최소 예비자금',won(x.reserveNeeded)]])
  )+(x.monthly==null?'':lineChart('영업 개시 후 누적 회수','초기 회수 대상 투자금 대비 · 단위 만 원',series.map(i=>`${i}월`),[{name:'누적 현금',values:series.map(i=>i*x.monthly-x.recoverable)}]))
}
export function diagnosisPage(shop, indicators='') {
  const {result:r,p,target,profit,desired}=calcContext(shop)
  const investments=investment(shop.start,r,profit)
  const staff=sum(shop.staff.map(item=>laborCost(item)*(item.count??1)))
  const products=shop.products.map(item=>[item.name,productCost(item)]).filter(([,m])=>m).sort((a,b)=>b[1].totalContribution-a[1].totalContribution)
  const channels=shop.channels.map(item=>[item.name,channelCost(item)]).filter(([,m])=>m).sort((a,b)=>b[1].profit-a[1].profit)
  const cashInputs=Object.values(shop.cash).some(value=>typeof value==='number') || shop.profile.depreciation!=null
  const conclusions=r?[
    r.breakeven==null?'손익분기점을 계산할 수 없어요. 총변동비와 매출을 먼저 확인해 주세요.':r.safety<0?`손익분기점까지 월 ${won(-r.safety,true)}의 매출이 더 필요해요.`:r.safety>0?`현재 매출에서 약 ${pct(r.safetyRate)} 줄면 손익분기점에 도달해요.`:'현재 매출이 손익분기점과 같아요.',
    `월 영업이익은 ${won(r.profit)}으로 ${signTag(r.profit)} 상태예요.`,
    target==null?'목표 수익을 입력하면 달성 여부를 확인할 수 있어요.':r.revenue>=target?'현재 매출이 목표 수익에 필요한 매출에 도달했어요.':`목표 수익을 달성하려면 매출 ${won(target-r.revenue,true)}이 더 필요해요.`,
    `운영 비용 중 고정비는 ${won(r.fixed)}, 순매출 중 변동비 비중은 ${pct(r.rate)}입니다.`,
    shop.staff.length?`등록한 직원의 월 인건비는 ${won(staff)}이고 매출의 ${pct(ratio(staff,r.revenue))}입니다.`:'',
    p.rentBudget==null?'':`등록한 임대료는 ${won(p.rentBudget)}이고 매출의 ${pct(ratio(p.rentBudget,r.revenue))}입니다.`,
    products.length?`월 공헌이익이 가장 큰 상품은 ${products[0][0]}(${won(products[0][1].totalContribution)})이에요.`:'',
    channels.length?`현재 입력 중 채널 고정비 차감 후 가장 많이 남는 채널은 ${channels[0][0]}(${won(channels[0][1].profit)})이에요.`:'',
    profit.residual==null||!cashInputs?'':`잔여 현금은 ${won(profit.residual)}이에요.`+(r.profit>0&&profit.residual<0?' 영업은 흑자지만 별도 지출로 인해 현금은 감소합니다.':''),
    investments.recoverable>0?(investments.months==null?'월 회수 가능 현금이 부족해 투자금 회수 기간을 계산할 수 없어요.':`현재 가정에서 예상 투자금 회수 기간은 약 ${unit(investments.months,'개월')}입니다.`):'',
    p.planHire>0&&desired!=null&&r.profit>=desired&&r.profit-p.planHire<desired?'추가 채용 후에는 현재 매출에서 목표 수익을 달성하기 어려울 수 있어요.':''
  ]:[]
  const values=[]
  if(r) {
    values.push(['원가율 1%p 낮추기',Math.min(r.variable,r.revenue*.01)],['원가율 5%p 낮추기',Math.min(r.variable,r.revenue*.05)],['월 고정비 10만 원 절감',Math.min(r.fixed,100000)],['판매량 10% 증가',r.contribution*.10])
    if(p.ticket>0) values.push(['평균 판매가 500원 인상',r.revenue/p.ticket*500])
    if(channels.length>=2) {
      const first=channels.at(-1)[1], best=channels[0][1]
      values.push(['수익 하위 채널 주문 10%를 상위 채널로 이동',(best.contribution-first.contribution)*first.count*.1])
    }
  }
  return head('종합 경영 진단','현재 가게에서 이익과 현금에 영향을 주는 숫자를 확인하세요.',link('시뮬레이터로 가기','simulation','slider','primary'))+indicators
    +sourceNote(shop)+`<div class="columns equal">`
    +panel('입력값으로 확인한 경영 상태',r?`<ul class="diag">${conclusions.filter(Boolean).map(line=>`<li>${icon('check')}<span>${esc(line)}</span></li>`).join('')}</ul>`:blankResult())
    +panel('개선안을 적용했을 때 예상 이익 변화',r?bars(values)+note('원가·가격·판매량 등 조건을 하나씩 바꾼 가정입니다. 가격 인상은 주문 수와 개당 비용 유지가 전제입니다.'):blankResult())+`</div>`
    +formula('입력한 가게 수치와 선택한 모델로 계산합니다. 임대료·인건비 비중에 업종 평균이나 판정 점수를 적용하지 않습니다.','판매 채널 비중의 변화는 채널의 주문당 공헌이익과 고정비가 유지된다는 가정입니다.')
}
