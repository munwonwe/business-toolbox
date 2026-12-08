import { lineChart } from './charts.mjs'
import { operating, pnl, targetRevenue, ceil, daily, hourly, orders, daysInMonth, sum, ratio, shiftMonth, reportRecord, change } from './engine.mjs'
import { hints, industries } from './state.mjs'
import { esc, icon, field, fields, head, panel, link, button, empty, note, number, won, pct, unit, cards, meter, positive, withSign, donut, listItem, table, formula } from './ui.mjs'

export const money={unit:'원'}
export const percent={unit:'%'}
export const signed={unit:'원',min:-1e13}
export const smallInt={integer:true,max:1e6}
export const text={type:'text'}
export const choice=(choices,refresh=true)=>({type:'select',choices,refresh})
export const live=key=>`<div data-live="${key}"></div>`
export const bound=(data,path='profile')=>(key,label,options={})=>field(path+'.'+key,label,data[key],options)
export const monthLabel=month=>`${month.slice(0,4)}년 ${Number(month.slice(5))}월`
export const blankResult=()=>empty('필수 항목을 입력하면 계산 결과가 여기에 표시됩니다.')
export const signTag=value=>value>0 ? '흑자' : value<0 ? '적자' : '손익 균형'
export const sourceNote=s=>s.demo ? note('가상 예시 데이터입니다. 실제 수치를 입력하려면 새 가게를 만들어 주세요.') : ''

export function calcContext(shop) {
  const result=operating(shop)
  const profit=pnl(shop,result)
  const desired=shop.profile.target == null ? null : shop.profile.target+(shop.profile.targetType==='대표자 보수 차감 후' ? profit.owner : 0)
  const target=result ? targetRevenue(result.fixed,desired,result.margin) : null
  return { result, profit, desired, target, p:shop.profile }
}
function marginWarning(result) {
  if(result.margin==null) return note('매출이 0원이거나 판매량이 없어 공헌이익률을 구할 수 없습니다. 비용 비율 또는 양수 매출을 입력해 주세요.',true)
  if(result.margin<=0) return note('변동비가 매출 이상입니다. 현재 비용 구조에서는 매출을 늘려도 고정비를 회수할 수 없습니다.',true)
  return ''
}
export function trend(shop, months, title='월별 매출·영업이익 추이', describe='등록한 월별 실적 · 단위 만 원') {
  const lookup=new Map(shop.records.map(item=>[item.month,item]))
  if (!months.some(month=>lookup.has(month))) return panel(title,empty('이 기간의 월별 기록을 추가하면 그래프가 표시됩니다.'))
  const values=months.map(month=>lookup.get(month))
  return lineChart(title,describe,months.map(month=>`${Number(month.slice(5))}월`),[
    {name:'매출',values:values.map(item=>item?.revenue ?? null)},
    {name:'영업이익',values:values.map(item=>item ? reportRecord(item).profit : null),dashed:true}
  ],{keyLabel:'월', detail:months.map((month,i)=>[month,values[i] ? won(values[i].revenue) : '기록 없음',values[i] ? won(reportRecord(values[i]).profit) : '기록 없음'])})
}
export function breakChart(result, profit=false, target=null) {
  if (!result || result.margin==null) return ''
  const max=Math.max(10000,result.revenue*1.35,(result.breakeven??0)*1.23,(target??0)*1.13)
  const axis=[0,max/4,max/2,max*3/4,max,result.revenue]
  if(result.breakeven!=null && result.breakeven<=max) axis.push(result.breakeven)
  if(target!=null) axis.push(target)
  const points=[...new Set(axis)].sort((a,b)=>a-b)
  const breakeven=points.indexOf(result.breakeven)
  const labelPoints=new Set(axis.slice(0,5))
  return lineChart(profit?'매출에 따른 예상 영업이익':'매출·총비용 교차점',profit?'현재 변동비율과 고정비 유지 · 단위 만 원':result.margin>0?'교차점 왼쪽은 적자, 오른쪽은 흑자 · 단위 만 원':'공헌이익률 0% 이하 · 단위 만 원',
    points.map(n=>labelPoints.has(n)?number(n/10000,0):''),profit?[{name:'예상 영업이익',values:points.map(value=>value*result.margin-result.fixed),hidePoints:true}]:[
      {name:'매출',values:points,hidePoints:true},
      {name:'총비용',values:points.map(value=>result.fixed+value*result.rate),dashed:true,hidePoints:true}
    ],{xFractions:points.map(n=>n/max),shade:breakeven<0?null:breakeven,mark:points.indexOf(result.revenue),target:target==null?null:points.indexOf(target),keyLabel:'매출 구간',detail:points.map(value=>[won(value),...(profit?[won(value*result.margin-result.fixed)]:[won(value),won(result.fixed+value*result.rate)])])})
}
export function dashboard(shop, widgets='') {
  const { result:r,profit,target,p }=calcContext(shop)
  const day=daily(r?.breakeven,p.days)
  const dailyTarget=daily(target,p.days)
  const remaining=target==null ? null : target-(r?.revenue??0)
  const salesProgress=ratio(r?.revenue,target)
  const profitProgress=ratio(p.targetType==='대표자 보수 차감 후'?profit.afterOwner:r?.profit,p.target)
  const attainment=r?.attainment ?? null
  const status=r ? signTag(r.profit) : '데이터 입력 필요'
  const textLine=r ? day==null ? '영업일 수를 입력하면 하루 기준 최소 매출을 볼 수 있어요.' : `적자를 피하려면 하루 평균 ${won(day,true)}의 매출이 필요해요.` : '월 매출과 비용을 입력하면 가게의 손익을 바로 볼 수 있어요.'
  const track=(label,value,description)=>`<div class="pace-row"><div class="pace-heading"><span class="pace-label">${label}</span><b data-animated="${label}">${value==null?'—':pct(value)}</b></div>${meter(value==null?null:value*100,label)}<small>${description}</small></div>`
  const hero=`<div class="dashboard-overview"><section class="hero" data-profit="${r?.profit<0?'loss':r?.profit>0?'gain':'even'}">
    <div class="hero-context"><span class="shop-identity">${icon('shop')}${esc(shop.name)}</span><span class="pill hero-status">${icon(r?.profit>0?'check':'status')}${status}</span>${shop.demo?'<span class="sample-label">가상 예시</span>':''}</div>
    <div class="hero-amount"><h2 class="snapshot-label">이번 달 예상 영업이익</h2><strong data-animated="예상 영업이익" class="${r?'':'value-unavailable'}">${r?won(r.profit):'계산 전'}</strong><p>${textLine}</p></div>
    <div class="hero-bottom"><div class="hero-revenue"><span>현재 월 매출</span><b data-animated="현재 월 매출">${won(r?.revenue)}</b></div><div class="actions">${shop.demo?button('내 가게 시작','new','plus'):link('손익 상세 보기','monthly','','alt')}</div></div>
  </section><section class="panel pace">
    <div class="section-head"><h2>매출 달성 현황</h2><span class="metric-icon" aria-hidden="true">${icon('target')}</span></div>
    ${track('손익분기점 달성률',attainment,r?.breakeven==null?'매출과 비용을 입력하면 표시돼요.':'월 기준 '+won(r.breakeven,true))}
    ${track('목표 수익 달성률',profitProgress,salesProgress==null?'목표 수익을 입력하면 표시돼요.':remaining>0?`목표 매출 ${pct(salesProgress)} · ${won(remaining,true)} 남음`:`목표 매출 ${pct(salesProgress)} · 달성`)}
    <div class="pace-total"><span>목표 수익에 필요한 매출</span>${target==null?link('목표 입력','goal','','subtle'):`<b data-animated="목표 필요 매출">${won(target,true)}</b>`}</div>
  </section></div>`
  const months=Array.from({length:6},(_,i)=>shiftMonth(p.month,i-5))
  return head('경영 대시보드',`${shop.name} · ${monthLabel(p.month)}`,button('경영 보고서','print','document')+link('데이터 입력','break','edit','primary'))
    + hero + `<div class="section-head dashboard-label"><h2>핵심 운영 지표</h2><p>월 운영 기준</p></div>`
    + `<div class="priority">${cards([
      ['월 손익분기점',won(r?.breakeven,true),'적자를 피하는 최소 매출','target'],
      ['하루 최소 필요 매출',won(day,true),p.days>0?`월 ${p.days}일 영업 기준`:'영업일을 입력해 주세요','calendar'],
      ['하루 목표 매출',won(dailyTarget,true),p.target!=null?`월 목표 수익 ${won(p.target)}`:'목표 수익을 입력해 주세요','invest'],
      ['현재 매출의 안전마진',pct(r?.safetyRate),r?.safety==null?'손익분기점까지의 거리':`분기점 대비 ${withSign(r.safety)}`,'status',positive(r?.safetyRate)]
    ])}</div>`
    + widgets
    + `<div class="columns">${trend(shop,months,'매출·이익 추이',`${months[0]} ~ ${p.month} · 단위 만 원`)}${panel('비용 구성',r?donut([['고정비',r.fixed],['변동비',r.variable]]):blankResult(),'')}</div>`
    + `<div class="section-head"><h2>수익과 매출 여유</h2></div>`
    + `<div class="secondary-kpis">${cards([['예상 세후 이익',won(profit.after),'이자와 세금을 반영한 계획값','wallet'],['계획 원가율',pct(ratio(r?.cogs,r?.revenue)),'원가 ÷ 순매출','percent'],['월 금융비용',won(shop.cash.interest),'계획 이자','wallet'],['월 총비용',won(r?.total),'고정비와 변동비 합계','wallet'],['영업이익률',pct(r?.profitRate),'영업이익 ÷ 순매출','percent'],['대표자 목표 수익',won(p.target),'관리 방식 '+p.targetType,'target'],['공헌이익률',pct(r?.margin),'변동비 차감 후 비율','chart']])}</div>`
    + (r?marginWarning(r):'')
    + `<div class="columns equal">${breakChart(r,false,target)}${breakChart(r,true,target)}</div>`
    + panel('빠른 실행',`<div class="tool-links">${[['원가와 마진','products','cube'],['고용 후 이익','labor','people'],['가상 상황 비교','simulation','slider'],['목표 매출 역산','goal','target'],['월 실적 기록','records','calendar'],['종합 경영 진단','diagnosis','spark']].map(([label,route,pict])=>`<a href="#${route}" class="tool-link">${icon(pict)}${label}</a>`).join('')}</div>`)
}
function costForm(shop) {
  const add=button('비용 추가','add:costs','plus')
  const recommended=hints[industries.indexOf(shop.industry)]
  return panel('상세 비용 항목',note(`추천 입력 항목 · ${recommended}`) + note('혼합비용은 고정과 변동 항목으로 나눠 입력하세요. 선택한 매출 원천이 상품 또는 채널이면 그 목록의 변동비를 적용합니다.')
    + (shop.costs.length?shop.costs.map((item,i)=>{
      const prefix=`costs.${i}`
      const f=bound(item,prefix)
      return listItem(item.name,`${item.kind} · ${item.type==='매출 비율'&&item.kind==='변동비'?unit(item.rate,'%'):won(item.amount)}`,
        fields(f('name','비용 이름',text),f('kind','비용 분류',choice(['고정비','변동비'])),item.kind==='변동비' ? f('category','변동비 구분',choice(['상품·재료 원가','기타 변동비'],false)) : '',item.kind==='변동비' ? f('type','입력 방식',choice(['금액','매출 비율'])) : '',
          item.kind==='변동비' && item.type==='매출 비율' ? f('rate','매출 대비 비율',{...percent,max:1000}) : f('amount','월 비용 금액',money),
          item.kind==='변동비' && item.type==='매출 비율' ? '' : f('vat','이미 포함된 공제 가능 VAT 세율',{...percent,max:100,hint:'불공제·면세 비용은 비워두세요.'}),
          `<label class="toggle"><input type="checkbox" data-field="${prefix}.active" data-type="checkbox" ${item.active?'checked':''}> 계산에 포함</label>`)
        +`<div class="actions">${button('비용 삭제',`del:costs:${i}`,'','danger')}</div>`)
    }).join(''):empty('임대료, 통신비, 재료비 등 비용을 직접 추가할 수 있어요.')),add)
}
export function baseForm(shop) {
  const p=shop.profile
  const f=bound(p)
  const mode=`<div class="tabs" aria-label="입력 모드">${['간편','상세'].map(mode=>`<button type="button" data-action="mode:${mode}" aria-pressed="${p.mode===mode}">${mode} 모드</button>`).join('')}</div>`
  return panel('가게 운영 정보',mode + fields(
    f('month','분석 월',{type:'month',refresh:true,required:true}),
    f('source','매출·변동비 입력 원천',choice(['직접 입력','상품 합계','채널 합계'])),
    p.source==='직접 입력'?f('revenue','월 총판매액',{...money,required:true}):'',
    p.source==='직접 입력'?f('refund','할인·환불 차감액',{...money,hint:'차감할 총액을 양수로 입력하세요.'}):'',
    f('days','월 영업일 수',{unit:'일',max:daysInMonth(p.month),integer:true}),
    f('hours','하루 영업시간',{unit:'시간',max:24}),
    f('ticket','평균 주문금액',money), f('visits','평균 하루 주문 수',{unit:'건',...smallInt}),
    p.mode==='간편'?f('fixed','월 총고정비',{...money,required:true,hint:'임대료, 인건비 등 월 비용 합계'}):'',
    p.mode==='간편'&&p.source==='직접 입력'?f('rate','변동비율',{...percent,max:1000,required:true,hint:'예: 40은 매출의 40%입니다.'}):'',
    p.mode==='상세' && p.source==='직접 입력' ? f('vatRate','매출에 이미 포함된 VAT 세율',{...percent,max:100,hint:'단일 세율인 총판매액과 할인에 적용합니다.'}) : '',
    p.mode==='상세' && p.source==='직접 입력' ? f('revenueAdjustment','면세·혼합 매출 조정액',{...signed,hint:'직접 정규화한 순매출과의 차액을 넣으세요.'}) : '',
    p.mode==='상세' ? f('laborSource','직원 인건비 포함 방식',{...choice(['총고정비에 포함','등록 직원 합산']),hint:'등록 직원 합산을 선택하면 기본 비용에 동일 급여를 포함하지 마세요.'}) : ''
  ) + (p.mode==='간편'&&p.source==='직접 입력'&&((p.vatRate??0)>0||p.revenueAdjustment) ? note('상세 모드에서 입력한 부가세와 순매출 조정액을 반영하고 있어요.') : '')
  + (p.mode==='간편'&&p.laborSource==='등록 직원 합산' ? note('등록 직원 인건비를 별도로 더하고 있어요. 월 총고정비에는 같은 인건비를 다시 넣지 마세요.') : '')
  + (p.source==='직접 입력'?'':note(p.source==='상품 합계'?'상품의 월 매출·변동비 합계를 적용합니다.':'채널의 매출·변동비 및 고정 광고비 합계를 적용합니다. 고정 광고비는 기본 고정비에서 빼 주세요.')))
  + (p.mode==='상세'?costForm(shop):'')
}
export function breakPage(shop) {
  return head('손익분기점 계산기','적자를 피하려면 한 달, 하루, 시간당 얼마를 팔아야 할까요?',button('입력 초기화','reset:profile'))
  + sourceNote(shop) + `<div class="tool-layout"><div>${baseForm(shop)}</div><div class="result">${live('break')}${formula('공헌이익률 = 1 − 변동비율','손익분기점 매출 = 총고정비 ÷ 공헌이익률','하루 최소 주문 수 = 일일 손익분기점 ÷ 평균 주문금액, 올림','비용과 매출은 동일한 기간과 부가세 기준으로 입력하세요. 최소 필요액 표시는 원 단위로 올립니다.')}</div></div>`
}
export function breakResult(shop) {
  const {result:r,p,target}=calcContext(shop)
  if(!r) return blankResult()
  return panel('손익분기점 결과',marginWarning(r)+`<div class="result-callout"><span>월 최소 필요 매출</span><b>${won(r.breakeven,true)}</b></div>`
    +cards([['하루 필요 매출',won(daily(r.breakeven,p.days),true),p.days>0?'':'영업일 수가 1일 이상이어야 합니다.'],['시간당 필요 매출',won(hourly(r.breakeven,p.days,p.hours),true),p.hours>0?'':'하루 영업시간을 입력해 주세요.'],['하루 필요 주문 수',unit(orders(r.breakeven,p.days,p.ticket),'건'),p.ticket>0?'':'평균 주문금액이 필요합니다.'],['월 영업이익',won(r.profit),signTag(r.profit),'',positive(r.profit)],['손익분기점과 차이',withSign(r.safety),'현재 매출 − 손익분기점'],['안전마진율',pct(r.safetyRate),'손익 여유 ÷ 순매출'],['영업이익률',pct(r.profitRate),'영업이익 ÷ 순매출'],['손익분기점 달성률',pct(r.attainment),'현재 매출 ÷ 손익분기점'],['공헌이익',won(r.contribution)],['공헌이익률',pct(r.margin),'1 − 변동비율'],['총 운영비',won(r.total),`변동비 ${won(r.variable)}`]]))
    + panel('운영 계획으로 환산',cards([['주간 필요 매출',won(r.breakeven==null?null:r.breakeven*12/52,true),'월 기준 × 12 ÷ 52'],['하루 필요 고객·판매 수량',unit(orders(r.breakeven,p.days,p.ticket),'건'),'고객 1명 또는 상품 1개당 1주문 가정'],['월 최대 매출 감소 여유',won(r.safety==null?null:Math.max(0,r.safety)),'손익 균형까지']])) + breakChart(r,false,target)
}
export function monthlyPage(shop) {
  const c=bound(shop.cash,'cash')
  const p=bound(shop.profile)
  const actual=shop.cash.mode==='실제 입출금'
  return head('월 매출·수익 분석','영업이익, 세후이익과 실제로 손에 남는 현금을 확인하세요.',button('입력 초기화','reset:cash'))
    +sourceNote(shop)+`<div class="tool-layout"><div>`
    +panel('장부와 대표자 노동 대가',fields(shop.profile.source==='직접 입력'?p('cogsBreakdown','총변동비 중 상품·재료 원가',{...money,hint:'총변동비에 이미 포함된 금액입니다. 상세 비용에 원가를 분류했다면 그 합계가 우선 적용됩니다.'}):'',p('depreciation','월 감가상각비',{...money,hint:'영업비용에 반영하며 현금 지출은 아닙니다.'}),c('interest','발생한 대출 이자',money),c('nonOperating','기타 영업외 순수익·비용',signed),c('tax','예상 소득 관련 세금',money),p('ownerType','대표자 보수 기준',choice(['월 목표 보수','시급 × 근무시간'])),shop.profile.ownerType==='월 목표 보수'?p('owner','대표자 월 목표 보수',money):p('ownerHourly','대표자 목표 시급',money)+p('ownerHours','대표자 월 근무시간',{unit:'시간',max:744})),link('매출·비용 수정','break'))
    +panel('실제 현금흐름',fields(c('mode','현금흐름 계산 방식',choice(['손익에서 추정','실제 입출금'])),
      ...(actual?[c('inflow','실제 현금 유입',{...money,required:true}),c('outflow','실제 운영 지출',{...money,required:true,hint:'아래에서 별도 입력하는 지출은 제외하세요.'})]:[c('working','재고·미수금·미지급금 현금 조정',{...signed,hint:'현금 증가 +, 현금 감소 −'}),c('vatFloat','입출금에 포함된 VAT 순유입',{...signed,hint:'VAT를 제외한 손익에서 시작한 경우, 받은 VAT에서 지급한 매입 VAT를 뺀 값을 입력하세요.'})]),
      c('paidInterest','실제 대출 이자 지급',{...money,hint:'비워두면 발생 이자를 사용합니다.'}),c('principal','대출 원금 상환',money),c('capex','신규 시설·장비 구매',money),c('paidTax','실제 소득 관련 세금 납부',money),c('vatPaid','별도 VAT 순납부액',{...signed,hint:'환급은 음수. 이미 지출에 반영했거나 VAT 순유입과 순납부를 모두 제외할 경우엔 비워두세요.'}),c('draw','대표자 개인 인출',money)))
    +`</div><div class="result">${live('monthly')}${formula('세전이익 = 영업이익 − 발생 이자 + 영업외 순수익·비용','추정 현금은 세전이익에 감가상각과 발생 이자를 더하고 실제 이자, 세금, 원금, 투자, 사업주 인출 등을 반영합니다.','대표자 목표 보수는 노동 대가를 보기 위한 관리 항목입니다. 세무 신고용 확정 세액은 계산하지 않습니다.')}</div></div>`
}
export function monthlyResult(shop) {
  const {result:r,profit:q,p}=calcContext(shop)
  const c=shop.cash
  return panel('손익과 현금 결과',`<div class="result-callout"><span>${c.mode==='실제 입출금'?'실제':'추정'} 잔여 현금</span><b>${won(q.residual)}</b></div>`
    +cards([['월 영업이익',won(r?.profit),r?signTag(r.profit):'','',positive(r?.profit)],['세전이익',won(q.pretax)],['예상 세후이익',won(q.after)],['보수 차감 후 수익',won(q.afterOwner),`목표 보수 ${won(q.owner)}`]])
    +(r?.cogsInvalid?note('상품·재료 원가가 전체 변동비보다 큽니다. 원가 분류 금액을 확인해 주세요.',true):'')
    + table(['항목','월 금액'],[
      ['총판매액',p.source==='직접 입력'?won(p.revenue):p.source],['할인·환불 차감',p.source==='직접 입력'?won(p.refund??0):'원천에 반영'],['순매출',won(r?.revenue)],
      ['상품·재료 원가',won(r?.cogs)],['기타 변동비',won(r?.cogs==null?null:r.variable-r.cogs)],['변동비 합계',won(r?.variable)],['고정 운영비',r?won(r.fixed-(p.depreciation??0)):'계산 불가'],['감가상각',won(p.depreciation??0)],
      ['발생 이자',won(c.interest??0)],['영업외 순수익·비용',won(c.nonOperating??0)],['예상 소득 관련 세금',won(c.tax??0)],['실제 대출 원금 상환',won(c.principal??0)],['실제 소득 관련 세금 납부',won(c.paidTax??0)]
    ]))
}
export function goalPage(shop) {
  const p=bound(shop.profile)
  return head('목표 수익 계산기','원하는 월 이익을 내려면 하루 매출과 주문이 얼마나 필요할까요?',button('목표 초기화','reset:goal'))
    +sourceNote(shop)+`<div class="tool-layout"><div>${panel('목표와 처리 용량',fields(
      p('target','목표 월 수익',{...money,required:true}),p('targetType','목표 계산 기준',choice(['영업이익','대표자 보수 차감 후'])),
      p('capacity','시간당 처리 가능 주문',{unit:'건',max:100000}),p('rentBudget','총고정비에 포함된 임대료',money)
    ))}${baseForm(shop)}</div><div class="result">${live('goal')}${formula('목표 매출 = (월 고정비 + 목표 영업이익) ÷ 공헌이익률','대표자 보수 차감 후를 선택하면 목표 수익에 대표자 목표 보수를 더합니다.','감당할 수 있는 임대료는 현재 매출과 다른 고정비가 유지된다는 가정으로 역산합니다.')}</div></div>`
}
export function goalResult(shop) {
  const {result:r,target,desired,p,profit}=calcContext(shop)
  if(!r) return blankResult()
  const needed=orders(target,p.days,p.ticket)
  const maxOrders=p.capacity==null||p.hours==null?null:p.capacity*p.hours
  const headroom=desired==null?null:r.profit-desired
  const costCap=desired==null||r.revenue<=0?null:(r.revenue-r.fixed-desired)/r.revenue
  const currentOrders=p.visits!=null&&p.days>0?p.visits*p.days:null
  return panel('목표 매출 결과',marginWarning(r)
    +`<div class="result-callout"><span>월 목표 매출</span><b>${won(target,true)}</b></div>`
    +cards([['하루 목표 매출',won(daily(target,p.days),true)],['시간당 목표 매출',won(hourly(target,p.days,p.hours),true)],['하루 필요 주문',unit(needed,'건')],['현재 대비 추가 매출',target==null?'계산 불가':won(Math.max(0,target-r.revenue),true)],['이익 목표 달성률',pct(ratio(p.targetType==='대표자 보수 차감 후'?profit.afterOwner:r.profit,p.target))],['최대 월 임대료',headroom==null||p.rentBudget==null||p.rentBudget>r.fixed?'계산 불가':won(Math.max(0,headroom+p.rentBudget))],['추가 고용비 여력',headroom==null?'계산 불가':won(Math.max(0,headroom))],['추가 고정비 여력',headroom==null?'계산 불가':won(Math.max(0,headroom))],['허용 총변동비율',pct(costCap),costCap<0?'현재 매출에서 고정비와 목표를 함께 충당하기 어려워요.':'현재 매출 기준'],['필요 객단가',won(ratio(target,currentOrders),true),'현재 일 주문 수 유지'],['월 필요 주문',unit(ceil(ratio(target,p.ticket)),'건'),'현재 객단가 기준']])
    +(needed==null||maxOrders==null?'':note(needed>maxOrders?`목표는 하루 ${number(needed)}건이 필요해요. 현재 용량은 하루 ${number(maxOrders)}건입니다.`:`현재 하루 처리 용량 ${number(maxOrders)}건 내에서 목표 주문 수를 감당할 수 있어요.`,needed>maxOrders)))
}
export function recordsMetrics(shop) {
  const p=shop.profile
  const period=shop.recordsMonth || p.month
  const year=period.slice(0,4)
  const selected=shop.records.filter(item=>item.month.startsWith(year)).sort((a,b)=>b.month.localeCompare(a.month))
  const complete=selected.filter(item=>item.revenue!=null)
  const lookup=new Map(shop.records.map(item=>[item.month,item]))
  const current=lookup.get(period)
  const prev=lookup.get(shiftMonth(period,-1))
  const last=lookup.get(shiftMonth(period,-12))
  const target=calcContext(shop).target
  const accumulatedRevenue=sum(complete.map(item=>item.revenue))
  const accumulatedProfit=sum(complete.map(item=>reportRecord(item).profit))
  const avgCost=ratio(sum(complete.map(item=>reportRecord(item).cost)),complete.length)
  return {selected,complete, current, prev,last,target,accumulatedRevenue,accumulatedProfit,avgCost,year}
}
export function recordsPage(shop) {
  const {selected,complete,current,prev,last,target,accumulatedRevenue,accumulatedProfit,avgCost,year}=recordsMetrics(shop)
  const months=Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}`)
  return head('월별 경영 실적','실제로 기록한 달의 매출, 비용과 이익 추이를 확인하세요.',button('CSV 내보내기','csv','download')+button('실적 추가','record','plus','primary'))
    +sourceNote(shop)+panel('분석 기간',fields(field('recordsMonth','비교 기준 월',shop.recordsMonth || shop.profile.month,{type:'month',refresh:true,required:true})))
    +cards([['연간 누적 매출',won(complete.length?accumulatedRevenue:null),`${complete.length}개월 기록`,'wallet'],['연간 누적 이익',won(complete.length?accumulatedProfit:null),'기록된 월 기준','chart'],['월평균 매출',won(ratio(accumulatedRevenue,complete.length)),'기록된 월 평균','calendar'],['월평균 비용',won(avgCost),'기록된 월 평균','wallet']])
    +trend(shop,months,`${year}년 매출·이익 추이`,'비어 있는 달은 미기록 · 단위 만 원')
    +panel('선택한 월의 변화',table(['비교 항목','결과'],[
      ['전월 대비 매출',pct(change(current?.revenue,prev?.revenue))],['전년 동월 대비 매출',pct(change(current?.revenue,last?.revenue))],
      ['전월 대비 영업이익',pct(change(current?reportRecord(current).profit:null,prev?reportRecord(prev).profit:null))],['전년 동월 대비 영업이익',pct(change(current?reportRecord(current).profit:null,last?reportRecord(last).profit:null))],
      ['목표 매출 달성률',pct(ratio(current?.revenue,target))],
    ])+note('기록이 없거나 비교 기준이 0원인 항목의 증감률은 계산할 수 없습니다.'))
    +panel('월별 실적 목록',table(['월','매출','영업일','운영비','영업이익','세금','현금흐름','메모','관리'],selected.map(item=>{
      const r=reportRecord(item)
      return [item.month,won(item.revenue),unit(item.days,'일'),won(r.cost),won(r.profit),won(item.tax),won(item.cash),item.memo,{html:`<div class="actions">${button('수정',`record:${item.month}`)}${button('삭제',`record-del:${item.month}`,'','danger')}</div>`}]
    }),{none:'이 연도의 실적이 없습니다. 실적 추가로 시작해 보세요.'}))
}
